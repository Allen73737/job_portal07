// Writes the landing page's HTML into the built index.html, so it can be read before any script runs.
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const file = `${process.argv[2] || 'dist'}/index.html`;
const nothing = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, {
  localStorage: nothing,
  sessionStorage: nothing,
  document: { getElementById: () => null, documentElement: { classList: { contains: () => false } } },
});

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true }, ssr: { noExternal: [/^react-router/], resolve: { conditions: ['module', 'import', 'default'] } } });
try {
  const { render } = await vite.ssrLoadModule('/src/prerender.jsx');
  const page = await readFile(file, 'utf8');
  const empty = '<div id="root"></div>';
  if (!page.includes(empty)) throw new Error('index.html has no empty #root');
  await writeFile(file, page.replace(empty, () => `<div id="root" data-prerendered>${render()}</div>`));
  console.log('Landing page pre-rendered');
} catch (err) {
  // The site still works without this step, so it must not stop a release
  console.error('Pre-rendering skipped:', err);
} finally {
  await vite.close();
}
process.exit(0);
