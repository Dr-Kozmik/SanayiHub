import type { Ref, Relation } from './types';

export const graphWidth = 1000;
export const graphHeight = 560;

export function arrangeCompanies(relations: Relation[]) {
  const companies = new Map<string, Ref>();
  for (const { giver, receiver } of relations) {
    companies.set(giver.id, giver);
    companies.set(receiver.id, receiver);
  }

  const nodes = [...companies.values()].map((company, index) => {
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    const radius = Math.sqrt((index + 1) / companies.size) * 300;
    return {
      ...company,
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      dx: 0,
      dy: 0,
      degree: 0,
    };
  });
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edgesByPair = new Map<
    string,
    {
      from: (typeof nodes)[number];
      to: (typeof nodes)[number];
      relations: Relation[];
    }
  >();
  for (const relation of relations) {
    const from = byId.get(relation.giver.id)!;
    const to = byId.get(relation.receiver.id)!;
    const pair = [from.id, to.id].sort().join('/');
    const edge = edgesByPair.get(pair);
    if (edge) {
      edge.relations.push(relation);
    } else {
      from.degree++;
      to.degree++;
      edgesByPair.set(pair, { from, to, relations: [relation] });
    }
  }

  const edges = [...edgesByPair.values()];
  for (let step = 0; step < 100; step++) {
    for (const node of nodes) {
      node.dx = -node.x * 0.035;
      node.dy = -node.y * 0.045;
    }
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]!;
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j]!;
        const x = a.x - b.x;
        const y = a.y - b.y;
        const distance = Math.max(8, Math.hypot(x, y));
        const push = 2100 / (distance * distance * distance);
        a.dx += x * push;
        b.dx -= x * push;
        a.dy += y * push;
        b.dy -= y * push;
      }
    }
    for (const { from, to } of edges) {
      const x = from.x - to.x;
      const y = from.y - to.y;
      const pull = (Math.hypot(x, y) - 58) * 0.0016;
      from.dx -= x * pull;
      to.dx += x * pull;
      from.dy -= y * pull;
      to.dy += y * pull;
    }
    const speed = 1.25 - step / 100;
    for (const node of nodes) {
      node.x += Math.max(-18, Math.min(18, node.dx)) * speed;
      node.y += Math.max(-18, Math.min(18, node.dy)) * speed;
    }
  }
  const maxX = Math.max(40, ...nodes.map((n) => Math.abs(n.x)));
  const maxY = Math.max(40, ...nodes.map((n) => Math.abs(n.y)));
  const scale = Math.min(3.2, 435 / maxX, 215 / maxY);
  for (const node of nodes) {
    node.x = graphWidth / 2 + node.x * scale;
    node.y = graphHeight / 2 + node.y * scale;
  }
  return { nodes, edges };
}
