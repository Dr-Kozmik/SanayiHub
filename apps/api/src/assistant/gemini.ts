import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Injectable } from '@nestjs/common';
import { GoogleGenAI, type Content, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import { z } from 'zod';
import { DbService } from '../db.service.js';
import type { Actor } from '../auth/actor.js';
import { intentSchema, type Intent } from './intent.js';
import { declarations, relevant } from './tool-registry.js';
import type { Card } from './response.schema.js';

export const PROMPT_VERSION = 'sim-tools-1';
const system = readFileSync(new URL('./assistant.rules.md', import.meta.url), 'utf8');
const limit = (key: string, fallback: number, max: number) => {
  const n = Number(process.env[key]);
  return Number.isSafeInteger(n) && n > 0 ? Math.min(n, max) : fallback;
};
const digest = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const choice = z.strictObject({ sources: z.array(z.number().int().positive()).min(1).max(10) });
const plan = z.object({
  calls: z
    .array(z.object({ name: z.string(), args: z.record(z.string(), z.unknown()) }))
    .min(1)
    .max(8),
  choice,
  hash: z.string(),
});
type Run = (name: string, args: unknown) => Promise<Card[]>;
type Reply = Pick<GenerateContentResponse, 'candidates' | 'usageMetadata'>;
@Injectable()
export class GeminiService {
  private active = 0;
  private cooldown = 0;
  private inflight = new Set<string>();
  constructor(private db: DbService) {}
  get enabled() {
    return process.env.GEMINI_ENABLED === 'true' && !!process.env.GEMINI_API_KEY && !!process.env.GEMINI_MODEL;
  }
  generate = (request: GenerateContentParameters): Promise<Reply> =>
    new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { retryOptions: { attempts: 1 } } }).models.generateContent(
      request,
    );
  private async request(
    userId: string,
    contents: Content[],
    instruction: string,
    config: GenerateContentParameters['config'],
    deadline: number,
  ) {
    const timeout = deadline - Date.now();
    if (
      timeout <= 0 ||
      this.active >= 2 ||
      Date.now() < this.cooldown ||
      JSON.stringify(contents).length > limit('GEMINI_MAX_INPUT_CHARS', 12000, 24000)
    )
      throw Error('limit');
    this.active++;
    try {
      if (!(await this.reserve(userId))) throw Error('quota');
      const signal = AbortSignal.timeout(timeout);
      const result = await Promise.race([
        this.generate({
          model: process.env.GEMINI_MODEL!,
          contents,
          config: {
            ...config,
            systemInstruction: system + '\n' + instruction,
            temperature: 0,
            abortSignal: signal,
            maxOutputTokens: limit('GEMINI_MAX_OUTPUT_TOKENS', 1024, 4096),
          },
        }),
        new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(Error('timeout')), { once: true })),
      ]);
      const u = result.usageMetadata;
      await this.db
        .$executeRaw`UPDATE "AiUsage" SET successes=successes+1,"inputTokens"="inputTokens"+${u?.promptTokenCount ?? 0},"outputTokens"="outputTokens"+${u?.candidatesTokenCount ?? 0},"thinkingTokens"="thinkingTokens"+${u?.thoughtsTokenCount ?? 0} WHERE day=CURRENT_DATE AND scope IN (${userId},'global')`;
      return result.candidates?.[0]?.content;
    } catch (e) {
      if (Number((e as { status?: number }).status) >= 429) this.cooldown = Date.now() + 60000;
      throw e;
    } finally {
      this.active--;
    }
  }
  private deadline() {
    return Date.now() + limit('GEMINI_TIMEOUT_MS', 10000, 30000);
  }
  /** Backwards-compatible intent parser, never used without opt-in by the HTTP handler. */
  async classify(text: string, userId: string): Promise<Intent | null> {
    if (!this.enabled) return null;
    const key = digest([PROMPT_VERSION, 'intent', userId, process.env.GEMINI_MODEL, text]);
    try {
      const cached = await this.db.aiCache.findUnique({ where: { key } });
      if (cached) return intentSchema.parse(cached.output);
      const answer = await this.request(
        userId,
        [{ role: 'user', parts: [{ text }] }],
        'Sadece niyet sınıflandır. Araç seçimi yerine verilen niyet şemasını kullan.',
        { responseMimeType: 'application/json', responseJsonSchema: z.toJSONSchema(intentSchema) },
        this.deadline(),
      );
      const output = intentSchema.parse(JSON.parse(answer?.parts?.find((p) => p.text && !p.thought)?.text ?? 'null'));
      await this.db.aiCache.createMany({ data: [{ key, output }], skipDuplicates: true });
      return output;
    } catch {
      return null;
    }
  }
  async consult(actor: Actor, zoneId: string, text: string, context: { intent?: string; count: number }, run: Run) {
    if (!this.enabled) return null;
    const tools = relevant(text);
    const key = digest([
      PROMPT_VERSION,
      system,
      process.env.GEMINI_MODEL,
      actor.userId,
      actor.companyId,
      actor.companyZoneId,
      actor.accessScope,
      actor.specialty,
      actor.managedZoneIds,
      actor.isCompanyAdmin,
      actor.isPlatformAdmin,
      zoneId,
      text,
      context,
    ]);
    if (this.inflight.has(key)) return null;
    this.inflight.add(key);
    const deadline = this.deadline();
    const handles = new Map<string, string>();
    function handle(id?: string) {
      if (!id) return undefined;
      const token = randomUUID();
      handles.set(token, id);
      return token;
    }
    function resolve(args: Record<string, unknown>) {
      const parsed = { ...args };
      if (typeof parsed.id === 'string') parsed.id = handles.get(parsed.id) ?? parsed.id;
      if (Array.isArray(parsed.ids)) parsed.ids = parsed.ids.map((id) => handles.get(id) ?? id);
      return parsed;
    }
    const select = (indices: number[], cards: Card[]) =>
      [...new Set(indices)].map((n) => {
        const item = cards[n - 1];
        if (!item) throw Error('invalid source');
        return item;
      });
    const execute = async (name: string, args: unknown) => {
      const t = tools.find((t) => t.name === name);
      if (!t) throw Error('tool not allowed');
      return (await run(name, t.schema.parse(args))).slice(0, 5);
    };
    try {
      const cached = await this.db.aiCache.findUnique({ where: { key } });
      if (cached && Date.now() - cached.createdAt.getTime() < 300000) {
        const entry = plan.parse(cached.output);
        const fresh: Card[] = [];
        for (const call of entry.calls) fresh.push(...(await execute(call.name, call.args)));
        if (entry.hash === digest(fresh)) return select(entry.choice.sources, fresh);
      }
      const contents: Content[] = [{ role: 'user', parts: [{ text: JSON.stringify({ text, context }) }] }];
      const cards: Card[] = [];
      const calls: z.infer<typeof plan>['calls'] = [];
      const rounds = limit('GEMINI_TOOL_ROUNDS', 4, 4);
      for (let turn = 0; turn <= rounds; turn++) {
        const content = await this.request(
          actor.userId,
          contents,
          '',
          turn === rounds
            ? { responseMimeType: 'application/json' }
            : { tools: [{ functionDeclarations: declarations(tools) }], automaticFunctionCalling: { disable: true } },
          deadline,
        );
        if (!content?.parts?.length) return null;
        const functions = content.parts.flatMap((p) => (p.functionCall ? [p.functionCall] : []));
        if (!functions.length) {
          const decision = choice.parse(JSON.parse(content.parts.find((p) => p.text && !p.thought)?.text ?? 'null'));
          const chosen = select(decision.sources, cards);
          const output = JSON.parse(JSON.stringify({ calls, choice: decision, hash: digest(cards) }));
          await this.db.aiCache.upsert({ where: { key }, create: { key, output }, update: { output, createdAt: new Date() } });
          return chosen;
        }
        if (turn === rounds || calls.length + functions.length > 8) return null;
        // Preserve all original parts, signatures and parallel call ordering.
        contents.push(content);
        const parts = [];
        for (const f of functions) {
          if (!f.name) return null;
          const args = resolve(f.args ?? {});
          const rows = await execute(f.name, args);
          calls.push({ name: f.name, args });
          // Never forward local documents, names, coordinates or private measurements.
          const results = rows.map((r) => ({
            index: cards.push(r),
            type: r.type,
            id: handle(r.id),
            companyId: handle(r.companyId),
            listingId: handle(r.listingId),
            origin: r.origin === 'DEMO' || r.origin === 'RESEARCH' ? r.origin : undefined,
          }));
          parts.push({
            functionResponse: { name: f.name, id: f.id, response: { status: rows.length ? 'ok' : 'missing_data', results } },
          });
        }
        contents.push({ role: 'user', parts });
      }
    } catch {
      return null;
    } finally {
      this.inflight.delete(key);
    }
    return null;
  }
  async reserve(userId: string) {
    const minute = 'minute:' + Math.floor(Date.now() / 60000) + ':' + userId;
    const limits: [string, number][] = [
      [minute, limit('GEMINI_USER_PER_MINUTE', 8, 60)],
      [userId, limit('GEMINI_USER_DAILY_LIMIT', 5, 100)],
      ['global', limit('GEMINI_DAILY_CALL_LIMIT', 50, 1000)],
    ];
    try {
      await this.db.$transaction(async (tx) => {
        for (const [scope, max] of limits) {
          const n = await tx.$executeRaw`INSERT INTO "AiUsage" (day,scope,attempts) VALUES (CURRENT_DATE,${scope},1)
 ON CONFLICT (day,scope) DO UPDATE SET attempts="AiUsage".attempts+1 WHERE "AiUsage".attempts<${max}
            AND ("AiUsage"."inputTokens" + "AiUsage"."outputTokens" + "AiUsage"."thinkingTokens") < ${limit('GEMINI_DAILY_TOKEN_LIMIT', 150000, 10000000)}`;
          if (!n) throw Error('quota');
        }
      });
      return true;
    } catch {
      return false;
    }
  }
}
