import { mkdir, copyFile, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const files = [
  '.nojekyll', 'index.html', 'styles.css', 'app.js', 'SOURCES.md',
  'src/validator.js', 'src/codes.js'
];

// dist is generated output only; source files are never modified.
await rm(output, { recursive: true, force: true });
await mkdir(new URL('src/', output), { recursive: true });
for (const file of files) {
  await copyFile(new URL(file, root), new URL(file, output));
}
console.log('Static release files are ready in dist/.');
