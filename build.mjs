// Bundles src/ into a single self-contained index.html (Three.js and the sound samples included).
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// `import SAMPLES from 'virtual:samples'` gives { rifle: [Uint8Array, ...], explosion: [...], ... }, one entry per
// assets/sounds/<key>-<n>.mp3. Dropping another numbered file in that folder adds a variant on the next build.
const samples = {
  name: 'samples',
  setup(b) {
    b.onResolve({ filter: /^virtual:samples$/ }, () => ({ path: 'samples', namespace: 'samples' }));
    b.onLoad({ filter: /.*/, namespace: 'samples' }, () => {
      const dir = resolve('assets/sounds'), files = readdirSync(dir).filter((f) => f.endsWith('.mp3')).sort();
      const groups = {};
      files.forEach((f, i) => (groups[f.replace(/(-\d+)?\.mp3$/, '')] ||= []).push('s' + i));
      const imports = files.map((f, i) => `import s${i} from ${JSON.stringify('./' + f)};`).join('\n');
      const table = Object.entries(groups).map(([k, v]) => `${JSON.stringify(k)}:[${v}]`).join(',');
      return { resolveDir: dir, contents: `${imports}\nexport default {${table}};` };
    });
  },
};

const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none', plugins: [samples], loader: { '.mp3': 'binary' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('src/index.template.html', 'utf8').replace('/*__JS__*/', () => js);

writeFileSync('index.html', html);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
