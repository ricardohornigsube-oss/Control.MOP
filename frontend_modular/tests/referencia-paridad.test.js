import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const original = join(root, 'vista_referencia');
const published = join(root, 'frontend_modular/public/referencia');

async function filesIn(directory, base = directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await filesIn(path, base));
    else if (entry.isFile()) result.push(relative(base, path));
    else throw new Error(`Tipo de archivo no admitido: ${path}`);
  }
  return result.sort();
}

test('la referencia preparada para AWS conserva los archivos y contenidos originales', async () => {
  const sourceFiles = await filesIn(original);
  const deployedFiles = await filesIn(published);
  assert.deepEqual(deployedFiles, sourceFiles, 'Los archivos de referencia no coinciden');
  for (const file of sourceFiles) {
    assert.deepEqual(
      await readFile(join(published, file)),
      await readFile(join(original, file)),
      `El contenido difiere: ${file}`,
    );
  }
});
