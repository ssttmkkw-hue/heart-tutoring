// V0.17 会员日常与中期剧情 / V0.18 告白三幕：挑哪一段演（ChatGPT 稿，12/17 实装）
// ─ 记忆：一段剧情真正演完，记 flags.m_<编号>（巧合记 click/ok/leave，其余记 1），剧本里用 @if m_C01=="click" 回扣。
//   d_<编号>＝演出那天（连续情感链要隔天）。告白三幕的 Q 记 m_Q_<组合键>。
// ─ 权重：E/M/L＝第一/二/三幕里的相对权重（0＝这一幕不演）。先按条件筛，再按权重抽。
// ─ 不改原有数值：巧合仍走 S.chance 的判定和增益；日常戏的 @rel/@trust 写在剧本里，每段只演一次。
import { G } from './state.js';
import { CAST, MEN, WOMEN } from './cast.js';
import * as S from './sim.js';
import { cond } from './player.js';
import { CHANCE17, DAILY17 } from './v17data.js';

export const mem = id => G.flags['m_' + id];
export function remember(id, v = 1) { G.flags['m_' + id] = v; G.flags['d_' + id] = G.sim.day; }

const rng = () => Math.random();
function wpick(list, wOf) {
  const tot = list.reduce((t, e) => t + wOf(e), 0);
  if (!tot) return null;
  let r = rng() * tot;
  for (const e of list) { r -= wOf(e); if (r < 0) return e; }
  return list[list.length - 1];
}
const act = s => S.actOf(s);
const minA = (s, a, b) => Math.min(S.R(s, a, b).affinity, S.R(s, b, a).affinity);
const inCouple = (s, id) => s.couples.some(c => c.a === id || c.b === id);
const together = (s, a, b) => s.couples.some(c => (c.a === a && c.b === b) || (c.a === b && c.b === a));
const two = (l, a, b) => (l.a === a && l.b === b) || (l.a === b && l.b === a);
export const pairKey = (a, b) => [a, b].sort().join('__');

// 两个人有没有过一场「真实的共同活动」：约会、聊开了的巧合、双十一同组、集体活动里互动最多的一对、演过的 V0.17 双人戏
export function sharedActivity(s, a, b) {
  if (s.log.some(l => (l.type === 'date' && two(l, a, b)) || (l.type === 'chance' && l.outcome === 'click' && two(l, a, b)))) return true;
  if (s.log.some(l => l.type === 'group' && (l.top || []).some(p => two({ a: p[0], b: p[1] }, a, b)))) return true;
  if (s.duo && two(s.duo, a, b)) return true;
  return CHANCE17.some(e => two(e, a, b) && mem(e.id) === 'click') || DAILY17.some(e => e.pair && two({ a: e.pair[0], b: e.pair[1] }, a, b) && mem(e.id));
}

// ───────── 命运巧合：这一对有没有专属的偶遇（没有就用旧的通用池） ─────────
export function chancePick(s, m, f) {
  const k = act(s) - 1;
  // 第二段（A≥26 的那几段）要两人已经有点熟、真的一起做过事
  const ok = e => e.m === m && e.f === f && mem(e.id) == null && e.w[k] > 0 && (!e.minA || (minA(s, m, f) >= e.minA && sharedActivity(s, m, f)));
  return wpick(CHANCE17.filter(ok), e => e.w[k]);
}

// ───────── 营业日早上的会员动态：F 女会员个人戏 / R 连续情感 / H 隐藏 / Q 告白前的共同经历 ─────────
const needOk = n => { const [id, v] = n.split('='); const m = mem(id); return v ? String(m) === v : m != null; };
// F / H 段里的「实际的某人」和额外条件：都按真实记录找；找不到，这段就不演（F25、H04 允许没有人）
const refused = s => s.log.filter(l => l.type === 'invite' && l.dared && l.accepted === false && (l.to === 'ruan_li' || l.from === 'ruan_li'))
  .map(l => l.to === 'ruan_li' ? l.from : l.to).find(id => MEN.includes(id));
const RECO = { gu_yanchuan: 'su_tang', lu_yang: 'wen_ning', xu_zhiyuan: 'tang_keke', shen_yizhou: 'bai_yingyue', chen_mo: 'ruan_li' };
const H09_PAIR = s => {      // 非推荐组合、两人都单身、A≥26、这对的专属巧合聊开过
  for (const e of CHANCE17) {
    if (RECO[e.m] === e.f || mem(e.id) !== 'click') continue;
    if (!s.joined[e.m] || !s.joined[e.f] || inCouple(s, e.m) || inCouple(s, e.f) || minA(s, e.m, e.f) < 26) continue;
    return [e.m, e.f];
  }
  return null;
};
const X_PICK = {
  F18: s => refused(s),
  F20: s => !inCouple(s, 'ruan_li') && MEN.find(id => s.joined[id] && !inCouple(s, id) && minA(s, id, 'ruan_li') >= 26 && sharedActivity(s, id, 'ruan_li')),
  F25: s => MEN.find(id => s.joined[id] && !inCouple(s, id) && minA(s, id, 'bai_yingyue') >= 20 && sharedActivity(s, id, 'bai_yingyue')) || '',
  H04: s => refused(s) || '',
  H05: s => ({ C14: 'chen_mo', C15: 'gu_yanchuan', C16: 'shen_yizhou', C17: 'xu_zhiyuan' })[['C14', 'C15', 'C16', 'C17'].find(id => mem(id) === 'click')],
  H06: s => { const c = s.couples.find(c => c.a === 'bai_yingyue' || c.b === 'bai_yingyue'); return c && (c.a === 'bai_yingyue' ? c.b : c.a); },
  H07: s => mem('D06') ? 'wen_ning' : null,
  H09: H09_PAIR,
};
const EXTRA = {
  F04: s => s.log.some(l => l.type === 'group' && (l.ids || []).includes('su_tang')),
  F10: s => s.log.some(l => (l.type === 'date' || l.type === 'chance') && [l.a, l.b].includes('tang_keke')),
  H10: s => s.couples.length >= 1 && new Set([...CHANCE17, ...DAILY17].filter(e => mem(e.id) != null && mem(e.id) !== 'leave').flatMap(e => e.pair || (e.m ? [e.m, e.f] : e.who))).size >= 2,
};
function eligible(e, s, k) {
  if (mem(e.id) != null || !(e.w[k] > 0)) return false;
  if (!(e.who || []).every(id => s.joined[id])) return false;
  if (e.pair) {
    const [a, b] = e.pair;
    if (!s.joined[a] || !s.joined[b]) return false;
    const cp = e.couple || 'single';
    if (cp === 'single' && (inCouple(s, a) || inCouple(s, b))) return false;
    if (cp === 'together' && !together(s, a, b)) return false;
    if (e.minA && minA(s, a, b) < e.minA) return false;
    if (e.shared && !sharedActivity(s, a, b)) return false;
  }
  if ((e.needs || []).some(n => !needOk(n))) return false;
  if ((e.needsAny || []).length && !e.needsAny.some(needOk)) return false;
  if (e.kind === 'R' && (e.needs || []).some(n => G.flags['d_' + n.split('=')[0]] === s.day)) return false;   // 同一条链不在同一天连演
  if (e.cond && !cond(e.cond)) return false;
  if (X_PICK[e.id] && X_PICK[e.id](s) == null) return false;     // '' 表示「没有人也能演」
  if (X_PICK[e.id] && X_PICK[e.id](s) === false) return false;
  if (EXTRA[e.id] && !EXTRA[e.id](s)) return false;
  return true;
}
// 告白前的最后一次共同经历（V0.18 Q）：最有戏、已经在意彼此的一对
async function qPick(s, hasScene) {
  if (act(s) < 2) return null;
  for (const p of S.topPairs(s, 2)) {
    const key = pairKey(p.a, p.b);
    if (mem('Q_' + key) != null || minA(s, p.a, p.b) < 26 || S.pairStage(s, p.a, p.b) < 2 || !sharedActivity(s, p.a, p.b)) continue;
    const file = await hasScene('pre_' + key);
    if (file) return { id: 'Q_' + key, kind: 'Q', file, label: 'pre_' + key, title: '告白之前', pair: [p.a, p.b] };
  }
  return null;
}
export async function dailyPick(s, hasScene) {
  const k = act(s) - 1;
  const q = await qPick(s, hasScene);
  if (q && rng() < 0.6) return q;
  const list = DAILY17.filter(e => eligible(e, s, k));
  // 连续情感链有下一段时优先（R 权重 ×2），隐藏戏条件苛刻、满足了也优先一点
  const e = wpick(list, e => e.w[k] * (e.kind === 'R' ? 2 : e.kind === 'H' ? 1.5 : 1)) || q;
  return e;
}
// 演之前：把动态人物写进变量
export function prepare(e, s) {
  const F = G.flags, N = id => CAST[id].name;
  F.X = ''; F.PM = F.PM || ''; F.PF = F.PF || '';
  if (e.id === 'H09') { const [m, f] = X_PICK.H09(s); F.PM = N(m); F.PF = N(f); }
  else if (X_PICK[e.id]) { const x = X_PICK[e.id](s); F.X = x ? N(x) : ''; }
}
