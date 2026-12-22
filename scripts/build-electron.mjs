import { build } from 'esbuild';
import './create-icon.mjs';

await Promise.all([
  build({ entryPoints: ['electron/main.ts'], outfile: 'dist-electron/main.js', bundle: true, platform: 'node', format: 'esm', external: ['electron'], target: 'node22' }),
  build({ entryPoints: ['electron/preload.ts'], outfile: 'dist-electron/preload.cjs', bundle: true, platform: 'node', format: 'cjs', external: ['electron'], target: 'node22' }),
]);
