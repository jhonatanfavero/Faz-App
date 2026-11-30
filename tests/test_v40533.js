// V40.53.3 — celular: deslizar a agenda pro lado anda UM dia, com 1, 2 ou 3 dias na tela (escolha dele em 30/11,
// "Celular também", junto com as setas do PC da V40.53.2: "independente da quantidade de dias ... avance um dia").
// Na V40.52.0 andava os dias da tela (com 3, três). A tira de cima continua andando 7 (pra pular a semana).
// Uso: TZ='America/Sao_Paulo' node test_v40533.js <repo> <dados-ficticios.json>
const fs = require('fs'), path = require('path'), boot = require('./boot_app');
const REPO = process.argv[2], backup = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const B = await boot(REPO, backup.data), { w, $ } = B, d = w.document;
  const ev = (x) => w.eval(x);
  const cols = () => [...d.querySelectorAll('#blocks-container .tl-col')].map((c) => c.dataset.date.slice(5)).join(' ');
  const go = (y, m, dd) => ev(`activeDateObj = new Date(${y}, ${m}, ${dd}); runRealTimeEngine(); renderTimeline();`);
  const fire = (target, type, pts, changed) => { const e = new w.Event(type, { bubbles: true, cancelable: true }); e.touches = pts.map(([clientX, clientY]) => ({ clientX, clientY })); e.changedTouches = (changed || pts).map(([clientX, clientY]) => ({ clientX, clientY })); target.dispatchEvent(e); };
  const sc = $('timeline-scroll');
  const esq = () => { fire(sc, 'touchstart', [[300, 400]]); fire(sc, 'touchmove', [[180, 408]]); fire(sc, 'touchend', []); };
  const dir = () => { fire(sc, 'touchstart', [[100, 400]]); fire(sc, 'touchmove', [[220, 405]]); fire(sc, 'touchend', []); };

  console.log('A) Deslizar a agenda pro lado:');
  ev('setTlDays(3)'); go(2026, 10, 29);
  ok(cols() === '11-29 11-30 12-01', '3 dias na tela: 29, 30 e 1');
  esq(); await sleep(10);
  ok(cols() === '11-30 12-01 12-02' && ev('getActiveDateStr()') === '2026-11-30', 'pra esquerda: anda um dia (30, 1 e 2), não os 3');
  esq(); await sleep(10);
  ok(cols() === '12-01 12-02 12-03', 'de novo: mais um (1, 2 e 3)');
  dir(); await sleep(10); dir(); await sleep(10);
  ok(cols() === '11-29 11-30 12-01', 'pra direita, duas vezes: volta um de cada vez (29, 30 e 1)');
  ev('setTlDays(2)'); await sleep(10);
  ok(cols() === '11-29 11-30', '2 dias: 29 e 30');
  esq(); await sleep(10);
  ok(cols() === '11-30 12-01', 'com 2 dias também anda um (30 e 1)');
  ev('setTlDays(1)'); await sleep(10);
  esq(); await sleep(10);
  ok(ev('getActiveDateStr()') === '2026-12-01', 'com 1 dia, um dia (como sempre)');
  fire(sc, 'touchstart', [[100, 400]]); fire(sc, 'touchmove', [[160, 600]]); fire(sc, 'touchend', []); await sleep(10);
  ok(ev('getActiveDateStr()') === '2026-12-01', 'rolar pra baixo não troca o dia');

  console.log('\nB) A tira de cima continua andando 7 (pra pular a semana):');
  const strip = $('header-filters-row'), sd = ev('getActiveDateStr()');
  fire(strip, 'touchstart', [[300, 60]]); fire(strip, 'touchend', [], [[150, 64]]); await sleep(10);
  const next = new Date(sd + 'T12:00:00'); next.setDate(next.getDate() + 7);
  ok(ev('getActiveDateStr()') === next.toISOString().slice(0, 10), 'arrastar a tira pra esquerda: 7 dias pra frente (' + ev('getActiveDateStr()') + ')');

  console.log('\nC) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (da V40.53.4 em diante, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(53\.([3-9]|\d\d)|5[4-9]\.\d+|[6-9]\d\.\d+)$/.test(vNum) && /\/\/ V10\.66 - v40\.53\.3 /.test(sw) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8')) && new RegExp(`version: 'v${vRe}'`).test(fs.readFileSync(path.join(REPO, 'app.js'), 'utf8')), `v${vNum} (da V40.53.3 em diante) no sw.js, nos dois selos e no app.js`);
  ok(B.errors.length === 0, 'nenhum erro de página' + (B.errors.length ? ': ' + B.errors[0].slice(0, 200) : ''));

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  try { w.close(); } catch (e) {}
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); console.log(`\n==== RESULTADO: ${pass} passaram, ${fail + 1} falharam ====`); process.exit(1); });
