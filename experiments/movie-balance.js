// 글: https://databasedtalk.com/articles/recommendation-balance.html
// 실행: node movie-balance.js <app.js 경로>
const {X, palm, read, reseed} = require('./palm-lib');
const M = X.MOVIES, K = M.length, n = 30000;
const len = v => Math.hypot(...v) || 1, sum = a => a.reduce((x, y) => x + y, 0);
const W = M.map(m => { const a = sum(m.w) / 6, w = m.w.map(x => x - a), l = len(w); return w.map(x => x / l); });
// 손 n개 × 주인공 K명의 유사도 (app.js의 matchMovie에서 보정값을 빼기 전 점수와 같다)
function scores(k, seed) {
  reseed(seed); const S = new Float32Array(n * K);
  for (let i = 0; i < n; i++) {
    const {F, E} = read(palm(k)), raw = X.AREAS.map(A => (E.areas[A.id].score - 50) / 45), mean = sum(raw) / 6, d = raw.map(x => x - mean + mean * .25), l = len(d);
    for (let j = 0; j < K; j++) {
      let s = 0; for (let q = 0; q < 6; q++) s += W[j][q] * d[q]; s /= l;
      for (const f in M[j].f) { const v = M[j].f[f]; if (F[f] === v || (v === true && F[f] && F[f] !== 'no')) s += .06; }
      S[i * K + j] = s;
    }
    if (i < 300) { let b = 0; for (let j = 1; j < K; j++) if (S[i * K + j] - M[j].b > S[i * K + b] - M[b].b) b = j; const t = X.matchMovie(E, F).top.m; if (t !== M[b] && Math.abs(S[i * K + b] - M[b].b - S[i * K + M.indexOf(t)] + t.b) > 1e-5) throw new Error('서비스 계산과 다름'); }
  }
  return S;
}
function share(S, b) { const c = new Array(K).fill(0); let gap = 0; for (let i = 0; i < n; i++) { let m = -9, q = 0, r = -9; for (let j = 0; j < K; j++) { const s = S[i * K + j]; if (s > r) r = s; if (s - b[j] > m) { m = s - b[j]; q = j; } } c[q]++; gap += r - S[i * K + q]; } return {p:c.map(x => x / n), gap:gap / n}; }
function show(name, S, b) { const {p, gap} = share(S, b), o = [...p].sort((x, y) => y - x); console.log(`${name}: 한 번도 안 나온 주인공 ${o.filter(x => !x).length}명 · 1위 비율 ${(100 * o[0]).toFixed(1)}% (${M[p.indexOf(o[0])].film}) · 상위 10명 ${(100 * sum(o.slice(0, 10))).toFixed(1)}% · 사실상 후보 수 ${Math.exp(-sum(o.map(q => q ? q * Math.log(q) : 0))).toFixed(0)}명 · 포기한 유사도 평균 ${gap.toFixed(3)}`); }
const none = M.map(() => 0), now = M.map(m => m.b), train = scores(1, 11);
// 다시 맞추기: 많이 나온 주인공은 문턱을 올리고 적게 나온 주인공은 내리는 일을 300번 반복한다
let re = [...now];
for (let t = 0; t < 300; t++) { const {p} = share(train, re), lr = .05 * .985 ** t; re = re.map((x, j) => x + lr * Math.max(-1.5, Math.min(1.5, Math.log((p[j] + 1e-4) * K)))); }
console.log('주인공', K, '명, 가상 손', n, '개씩');
for (const [name, S] of [['맞출 때 쓰지 않은 같은 종류의 손', scores(1, 7)], ['서로 더 다른 손', scores(1.5, 8)], ['서로 더 비슷한 손', scores(.6, 9)]]) { console.log('\n' + name); show(' 보정 없음', S, none); show(' 현재 보정', S, now); show(' 다시 맞춘 보정', S, re); }
