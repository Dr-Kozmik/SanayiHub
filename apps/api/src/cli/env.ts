import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
config({ path: fileURLToPath(new URL('../../../../.env', import.meta.url)), quiet: true });
export const repoPath = (path: string) => fileURLToPath(new URL(`../../../../${path}`, import.meta.url));
