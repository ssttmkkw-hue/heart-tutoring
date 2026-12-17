// 把 dev/v17_*.json（剧本转写时整理的触发条件）合成 public/js/v17data.js：node dev/build-v17data.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const read = f => fs.existsSync(path.join(dir, f)) ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : [];
const ch = read('v17_chance.json').map(e => ({ id: e.id, label: e.label, title: e.title, m: e.m, f: e.f, a: e.m, b: e.f, w: e.w, ...(e.minA ? { minA: e.minA } : {}) }));
const daily = [...read('v17_daily_f.json').map(e => ({ ...e, file: 'daily17_f' })), ...read('v17_daily_r.json').map(e => ({ ...e, file: 'daily17_r' }))]
  .map(e => {
    const o = { id: e.id, kind: e.id[0], file: e.file, label: e.label, title: e.title, who: e.who || [], w: e.w };
    if (e.pair) o.pair = e.pair;
    if (e.minA) o.minA = e.minA;
    if (e.needs?.length) o.needs = e.needs;
    if (e.needsAny?.length) o.needsAny = e.needsAny;
    if (e.shared) o.shared = true;
    if (e.couple && e.couple !== 'single') o.couple = e.couple;
    if (e.pair && !e.couple) o.couple = 'single';
    if (e.cond) o.cond = e.cond;
    return o;
  });
const out = `// 自动生成：node dev/build-v17data.mjs（来源 dev/v17_*.json）。V0.17 的命运巧合 / 会员日常的触发条件\n` +
  `export const CHANCE17 = ${JSON.stringify(ch)};\nexport const DAILY17 = ${JSON.stringify(daily)};\n`;
fs.writeFileSync(path.join(dir, '..', 'public', 'js', 'v17data.js'), out.replace(/\},\{/g, '},\n  {'));
console.log(`v17data.js：巧合 ${ch.length} 段，日常 ${daily.length} 段`);
