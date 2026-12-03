// Saves the KayKit picture sheet (tools/art/kaykit_lookbook.html) as a PNG. Starts its own static server on the repo root.
//   node tools/art/kaykit_lookbook.js out.png [adv|skel|hex]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), MIME = { html: 'text/html', js: 'text/javascript', png: 'image/png', jpg: 'image/jpeg', glb: 'model/gltf-binary', gltf: 'model/gltf+json', bin: 'application/octet-stream', ttf: 'font/ttf', woff2: 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': MIME[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
srv.listen(0, async () => { const b = await chromium.launch({ args: process.env.SW ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })   /* the PC's graphics card; SW=1 = software drawing */, pg = await (await b.newContext({ viewport: { width: 1800, height: 1150 } })).newPage();
  pg.on('pageerror', e => console.log('ERR', e.message)); pg.on('console', m => m.type() === 'error' && console.log('console', m.text()));
  await pg.goto('http://localhost:' + srv.address().port + '/tools/art/kaykit_lookbook.html?set=' + (process.argv[3] || 'adv') + (process.env.DBG ? '&dbg=1' : '') + (process.argv[4] || ''))   /* 4th argument = extra query, e.g. "&look=plain" or "&s_ao=1.6" */; await pg.waitForFunction(() => window.READY, null, { timeout: 90000 }).catch(async () => { console.log('STUCK AT', await pg.title()); process.exit(1); });
  { const mi = await pg.evaluate(() => window.MAPINFO); if (mi) console.log('map', JSON.stringify(mi)); }
  if (process.env.DBG) console.log((await pg.evaluate(() => window.DBG || [])).join(String.fromCharCode(10)));
  await pg.locator('#wrap').screenshot({ path: process.argv[2] || 'kaykit_lookbook.png' }); await b.close(); srv.close(); });
