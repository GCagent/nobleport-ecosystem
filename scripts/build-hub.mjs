// Build an explicit set of six files. Review all content before sharing any preview.
import { readFile, writeFile, mkdir, realpath } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
const root = await realpath('.');
const output = resolve(root,'hub-dist');
const files = ['index.html', 'ai-voices/stephanie_ai_boston_intro.wav',
  'dashboards/defi-dashboard.html','dashboards/essex-county.html',
  'tokenomics/NBPT_Ultra_Scarce_Model.md','operations-monitor/index.html'];
const inputs = new Map();
for (const name of files) {
  const path = resolve(root,name);
  if (await realpath(path) !== path) throw Error('Unexpected link in '+name);
  let b = await readFile(path);
  if (!b.length) throw Error('Empty file '+name);
  if (name === 'index.html') {
    let text=b.toString().replace(/<link[^>]+rel="preload"[^>]+as="audio"[^>]*>/g,'')
      .replace('<audio controls','<audio preload="none" controls');
    if (!files.slice(1).every(item=>text.includes('"'+item+'"'))) throw Error('Recheck homepage links');
    b=Buffer.from(text);
  }
  if (name === 'dashboards/essex-county.html') {
    const text=b.toString().replace('<link rel="stylesheet" href="/static/style.css">',
      '<style>body{font:1.1rem/1.6 system-ui;color:#132f49;margin:8vh auto;max-width:44rem;padding:1rem}h1{line-height:1.2}</style>')
      .replace('Total Properties: {{ total }}','The listings feed is offline. No property count is available.')
      .replace('</main>','<p><a href="../index.html">Back to NoblePort</a></p></main>');
    if (text.includes('{{') || text.includes('/static/style.css')) throw Error('Unresolved Essex template');
    b=Buffer.from(text);
  }
  if (name === 'operations-monitor/index.html') {
    b=Buffer.from(b.toString().replaceAll('../index_optimized.html','../index.html'));
  }
  inputs.set(name,b);
}
// A fresh output directory prevents unrelated files from entering the build.
await mkdir(output);
for (const [path,b] of inputs) {
  const destination = resolve(output,path);
  await mkdir(dirname(destination),{recursive:true});
  await writeFile(destination,b,{flag:'wx'});
}
