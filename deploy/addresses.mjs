// Run after the API build. Keep unlicensed point coordinates out of the API layer.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readCandidates } from '../apps/api/dist/directory/location.js';

const [, , source, output] = process.argv;
const addresses = readCandidates(pathToFileURL(source));
if (!addresses.size) throw Error('Missing AOSB address records');
const candidates = [...addresses.values()].flat().map(
  ({ recordId, status, officialAddress, officialSource, evidence }) =>
    ({ recordId, status, officialAddress, officialSource, evidence }),
);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify({ candidates }), { flag: 'wx' });
if (readCandidates(pathToFileURL(output)).size !== addresses.size)
  throw Error('Address coverage changed during packaging');
