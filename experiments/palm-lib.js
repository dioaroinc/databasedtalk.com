// 글에 쓴 실험의 공통 코드. 손금 측정의 실제 계산 함수(app.js)를 그대로 불러와 가상 손에 적용한다.
// 준비: https://github.com/dioaroinc/palm-metric 을 받아 커밋 e56df89 로 맞춘 뒤, 실행할 때 app.js 경로를 넘긴다.
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(process.argv[2] || 'app.js', 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('app.js에서 찾지 못함: ' + a); return src.slice(i, j); };
const code = [
  cut('const esc =', 'const LANG ='), cut('const median =', '/* ---------- line types'),
  cut('const LT = {', 'const CLAR ='), cut('const fromUV =', '/* ---------- image processing'),
  cut('function orient(', '/* ---------- screens'), cut('const MOVIES = [', 'function movieHTML(')
].join('\n') + '\n;({features, runEngine, matchMovie, toUV, TPL, RULES, MOVIES, AREAS, clamp})';
const X = vm.runInNewContext(code, {Math, LATIN:false, LANG:'ko'});

// 시드가 있는 난수: 다시 실행해도 같은 숫자가 나온다
let seed = 1;
const reseed = n => { seed = n; };
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const N = (m, d) => m + d * Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

// 가상 손: 선마다 보통 위치(TPL)를 부드럽게 변형한다. k는 손끼리 다른 정도. 실제 사람의 분포가 아니라 가정이다.
function palm(k = 1) {
  const palmRatio = X.clamp(N(1.13, .07 * k), .95, 1.4), fingerRatio = X.clamp(N(.8, .06 * k), .6, 1.05), uv = {}, meta = {};
  for (const t in X.TPL) {
    if (t === 'fate' && rnd() < .35) continue;
    if (t === 'sun' && rnd() < .55) continue;
    const P = X.TPL[t], ou = N(0, .02 * k), ov = N(0, .02 * k), eu = N(0, .07 * k), ev = N(0, .07 * k), b = N(0, .03 * k), len = X.clamp(1 + N(0, .12 * k), .6, 1.25);
    const across = t === 'heart' || t === 'head';
    uv[t] = P.map((p, i) => {
      const q = i / (P.length - 1), w = b * Math.sin(Math.PI * q);
      return [P[0][0] + (p[0] - P[0][0]) * len + ou + eu * q * q + (across ? 0 : w), P[0][1] + (p[1] - P[0][1]) * len + ov + ev * q * q + (across ? w : 0)];
    });
    const c = rnd();
    meta[t] = {clarity:c < .3 ? 'deep' : c < .75 ? 'mid' : 'faint', breaks:rnd() < .15 ? 1 : 0, fork:rnd() < .2};
  }
  return {uv, meta, geo:{palmRatio, fingerRatio}};
}
const read = p => { const {F, V} = X.features(p.uv, p.meta, p.geo); return {F, V, E:X.runEngine(F, V, 3)}; };
module.exports = {X, N, palm, read, reseed};
