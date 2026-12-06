import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';

const html = await readFile(new URL('./demo.html', import.meta.url));
const result = await build({
  entryPoints: [new URL('./demo.ts', import.meta.url).pathname],
  bundle: true,
  format: 'esm',
  write: false,
});
const javascript = result.outputFiles[0].contents;
const port = 4173;
const icons = new Map(await Promise.all(['pycharm', 'clion', 'intellij-idea', 'webstorm'].map(async (id) => [
  `/icons/${id}.svg`, await readFile(new URL(`./icons/${id}.svg`, import.meta.url)),
])));

createServer((request, response) => {
  if (request.url === '/' || request.url === '/demo.html') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end(html);
  } else if (request.url === '/demo.js') {
    response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
    response.end(javascript);
  } else if (icons.has(request.url)) {
    response.writeHead(200, { 'Content-Type': 'image/svg+xml' });
    response.end(icons.get(request.url));
  } else {
    response.writeHead(404);
    response.end();
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`Probna igra: http://localhost:${port}/`);
});
