// 글: https://databasedtalk.com/articles/measurement-error.html
// 실행: node control-point-error.js <app.js 경로>
const {X, N, palm, read, reseed} = require('./palm-lib');
const n = 20000, f1 = x => x.toFixed(1);
const KEYS = {'heart.end':'감정선 끝 위치', 'heart.curve':'감정선 곡률', 'heart.len':'감정선 길이', 'head.len':'두뇌선 길이', 'head.slope':'두뇌선 기울기', 'life.len':'생명선 길이', 'life.sweep':'생명선 반경', headlife:'생명선·두뇌선 시작 간격', 'fate.origin':'운명선 시작점', 'fate.reach':'운명선 끝점'};
reseed(1);
const palms = Array.from({length:n}, () => palm()), base = palms.map(read);
const jit = (p, s) => { const uv = {}; for (const t in p.uv) uv[t] = p.uv[t].map(q => [q[0] + N(0, s), q[1] + N(0, s) / p.geo.palmRatio]); return {...p, uv}; };
const mean3 = (p, s) => { const r = [jit(p, s).uv, jit(p, s).uv, jit(p, s).uv], uv = {}; for (const t in p.uv) uv[t] = p.uv[t].map((_, i) => [0, 1].map(d => (r[0][t][i][d] + r[1][t][i][d] + r[2][t][i][d]) / 3)); return {...p, uv}; };
// 새끼 뿌리 점을 dx만큼 옮겨 손바닥 폭을 잘못 잡은 경우
const width = (p, dx) => { const r = p.geo.palmRatio, f = {O:[0, 0], U:[1 + dx, 0], V:[.5 - (1 + dx) / 2, r]}, uv = {}; for (const t in p.uv) uv[t] = p.uv[t].map(q => X.toUV(f, [q[0], q[1] * r])); return {...p, uv, geo:{...p.geo, palmRatio:Math.hypot(...f.V) / (1 + dx)}}; };
function test(name, fn) {
  reseed(2);
  const flip = {}, cnt = {}; let any = 0, changed = 0, kept = 0, rules = 0, score = 0, dl = 0, dl2 = 0, da2 = 0;
  palms.forEach((p, i) => {
    const b = base[i], q = read(fn(p)); let c = 0;
    for (const k in KEYS) { if (b.F[k] == null) continue; cnt[k] = (cnt[k] || 0) + 1; if (b.F[k] !== q.F[k]) { flip[k] = (flip[k] || 0) + 1; c++; } }
    any += c > 0; changed += c;
    const ids = new Set(q.E.hits.map(r => r.id)); rules += b.E.hits.length; kept += b.E.hits.filter(r => ids.has(r.id)).length;
    for (const A of X.AREAS) score += Math.abs(b.E.areas[A.id].score - q.E.areas[A.id].score) / 6;
    const e = q.V.head.len - b.V.head.len; dl += e; dl2 += e * e; da2 += (q.V.head.angle - b.V.head.angle) ** 2;
  });
  console.log(`\n[${name}] 구간이 하나라도 바뀐 손 ${f1(100 * any / n)}% · 바뀐 구간 평균 ${(changed / n).toFixed(2)}개 · 유지된 규칙 ${f1(100 * kept / rules)}% · 영역 지수 변화 평균 ${f1(score / n)}점`);
  console.log(`  두뇌선 길이 오차 평균 ${(dl / n).toFixed(3)}W, 표준편차 ${Math.sqrt(dl2 / n - (dl / n) ** 2).toFixed(3)}W · 기울기 오차 ${f1(Math.sqrt(da2 / n))}도`);
  console.log('  ' + Object.keys(KEYS).map(k => `${KEYS[k]} ${f1(100 * (flip[k] || 0) / cnt[k])}%`).join(' | '));
}
const only = process.argv[3];
const T = {j1:['점 오차 1%', p => jit(p, .01)], j2:['점 오차 2%', p => jit(p, .02)], j3:['점 오차 3%', p => jit(p, .03)], j5:['점 오차 5%', p => jit(p, .05)], avg:['점 오차 2%, 세 번 그어 평균', p => mean3(p, .02)], w:['손바닥 폭을 5% 좁게', p => width(p, -.05)]};
for (const k in T) if (!only || only === k) test(...T[k]);
if (!only || only === 'edge') { // 경계까지의 거리별로 두뇌선 길이 구간이 바뀔 확률
  reseed(3); const e = [0, .01, .02, .03, .05, .08, 9], h = e.map(() => [0, 0]);
  palms.forEach((p, i) => { const l = base[i].V.head.len, d = Math.min(Math.abs(l - .6), Math.abs(l - .82)), j = e.findIndex((x, a) => d >= x && d < e[a + 1]); for (let r = 0; r < 3; r++) { h[j][0]++; h[j][1] += read(jit(p, .02)).F['head.len'] !== base[i].F['head.len']; } });
  console.log('\n[경계까지 거리별, 점 오차 2%] ' + e.slice(0, -1).map((x, j) => `${x}W~ ${f1(100 * h[j][1] / h[j][0])}%`).join(' | '));
}
