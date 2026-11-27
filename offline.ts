import { readdirSync, statSync, writeFileSync } from 'fs';
import { join, relative } from 'path';
import { createHash } from 'crypto';
import type { Plugin } from 'vite';
import { swSource } from './src/ui/swSource';

// Fase 32: el juego funciona sin internet después de abrirlo una vez. Al compilar, este plugin escribe `dist/sw.js`
// (service worker) con la lista de todos los archivos de `dist/` (JS, wasm, CSS, iconos): al instalarse los guarda
// todos (también los modelos que se cargan con import()) y después los sirve desde la caché; las páginas (con
// cualquier ?consulta) son siempre index.html. La versión de la caché es un hash de la lista y su contenido: con cada
// compilación nueva se instala otra y se borra la vieja. Sin dependencias.

function files(dir: string, root = dir): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p, root) : [relative(root, p).replace(/\\/g, '/')];
  });
}

export function offline(): Plugin {
  let outDir = 'dist';
  return {
    name: 'gruas-offline',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir; },
    closeBundle() {
      const list = files(outDir).filter((f) => f !== 'sw.js').sort();
      const h = createHash('sha1');
      for (const f of list) h.update(f).update(String(statSync(join(outDir, f)).size)).update(String(statSync(join(outDir, f)).mtimeMs));
      writeFileSync(join(outDir, 'sw.js'), swSource(list, h.digest('hex').slice(0, 12)));
    },
  };
}
