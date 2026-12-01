// Writes a content hash into sw.js so every deploy gets a new cache version.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const swPath = join(root, 'sw.js');
let sw = readFileSync(swPath, 'utf8');
const files = [...sw.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]).filter((f) => f && !f.endsWith('/'));
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(root, f)));
const version = hash.digest('hex').slice(0, 12);
sw = sw.replace(/const VERSION = '[^']*';/, `const VERSION = '${version}';`);
writeFileSync(swPath, sw);
console.log('sw.js version', version, `(${files.length} files)`);
