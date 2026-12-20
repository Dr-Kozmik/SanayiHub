import { validateApi } from './check.mjs';
validateApi(process.env);
await import('../apps/api/dist/main.js');
