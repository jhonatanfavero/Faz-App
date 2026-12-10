// V40.56.4 — A FAIXA DA BEIRADA SÓ ACENDE DO LADO EM QUE O QUADRO AINDA ANDA.
// Print dele em 07/12, 19h40: o cartão empurrado pra direita na GJM, a última lista do quadro, a faixa acesa e o quadro
// parado ("Será que não atualizou ainda Claude?"). Não tinha lista à direita: a faixa acendia mesmo assim. Agora, na última
// lista (ou indo pra ela), a da direita não acende; na primeira, a da esquerda também não; chegando no fim com o dedo lá,
// ela apaga e não volta a piscar enquanto a rolagem termina. A) as regras no código; B) o blEdgeStep com a tela simulada;
// C) a versão. (O arrasto com o dedo de verdade, no Chrome: tests/navegador/toque_listas.js, seção T.)
// Uso: TZ='America/Sao_Paulo' node tests/test_v40564.js <repo> <dados-ficticios.json>
const fs = require('fs'), path = require('path');
const boot = require('./boot_app');
const REPO = process.argv[2], DADOS = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };

(async () => {
  const app = fs.readFileSync(path.join(REPO, 'app.js'), 'utf8');
  console.log('A) As regras no código:');
  const fn = app.slice(app.indexOf('function blEdgeStep(st, x, comCartao) {'), app.indexOf('function blEdgeMark(side, wr) {'));
  ok(/const side = \(want > 0 && from >= max - 2\) \|\| \(want < 0 && from <= 2\) \? 0 : want;/.test(fn) && fn.indexOf('const side =') < fn.indexOf('blEdgeMark(side, wr)'), 'o lado só vale se o quadro ainda anda pra lá, e isso é decidido antes de acender a faixa');
  ok(/if \(side \|\| !want\) st\.edgeTo = null;/.test(fn), 'chegando no fim com o dedo lá, o destino da rolagem fica guardado (a faixa não volta a piscar)');

  const B = await boot(REPO, DADOS.data), { w, $ } = B, d = w.document, ev = (x) => w.eval(x);
  ev('openListSheet()'); await sleep(30);
  const W = $('backlog-columns-wrapper');
  // a tela: o quadro de 0 a 390 px, listas de 187 px com o vão; `largura` é o quanto rola (10 listas: 1.870 px, fim em 1.480)
  let sl = 0, devagar = false, largura = 1870;
  const chamadas = [];
  Object.defineProperty(W, 'scrollLeft', { configurable: true, get: () => sl, set: (v) => { sl = Math.max(0, Math.min(largura - 390, Number(v) || 0)); } });
  Object.defineProperty(W, 'clientWidth', { configurable: true, get: () => 390 });
  Object.defineProperty(W, 'scrollWidth', { configurable: true, get: () => largura });
  W.scrollTo = (o) => { chamadas.push(o.left); if (!devagar) W.scrollLeft = o.left; };
  w.blStep = () => 187;
  const proto = w.Element.prototype, rectOrig = proto.getBoundingClientRect;
  const box = (l, t, wd, h) => ({ left: l, top: t, right: l + wd, bottom: t + h, width: wd, height: h, x: l, y: t });
  let fantasma = null; // [esquerda, largura] do cartão arrastado
  const ghost = d.createElement('div'); ghost.className = 'bl-ghost'; d.body.appendChild(ghost);
  proto.getBoundingClientRect = function () {
    if (this === W) return box(0, 60, 390, 600);
    if (this === ghost) return fantasma ? box(fantasma[0], 200, fantasma[1], 44) : box(0, 0, 0, 0);
    return rectOrig.call(this);
  };
  const faixa = () => !$('bl-edge').classList.contains('hidden');
  const esq = () => $('bl-edge').classList.contains('left');
  const novo = () => ({ armed: true, edgeSide: 0, edgeSince: 0, edgeWait: ev('BL_EDGE_WAIT'), ghost });
  // roda o blEdgeStep como o relógio do arrasto (a cada 16 ms) por `ms`; `cada` olha a faixa a cada volta
  const segura = async (st, x, comCartao, ms, cada) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { w.blEdgeStep(st, x, comCartao); if (cada) cada(); await sleep(16); } };
  const DIR = [255, 163], ESQ = [-30, 163]; // o cartão 17% pra fora pela direita / pela esquerda

  console.log('\nB) O blEdgeStep com a tela simulada (390 px, listas de 187 px, fim em 1.480 px):');
  // (1) o print: na última lista, o cartão empurrado pra direita (o dedo dentro e o dedo na faixa)
  sl = 1480; chamadas.length = 0;
  let st = novo(), acendeu = false; fantasma = DIR;
  await segura(st, 336, true, 900, () => { if (faixa()) acendeu = true; });
  ok(!acendeu && sl === 1480 && !chamadas.length, 'na última lista, o cartão empurrado pra fora pela direita (o print): a faixa não acende e o quadro fica');
  st = novo(); fantasma = [200, 163];
  await segura(st, 378, true, 900, () => { if (faixa()) acendeu = true; });
  ok(!acendeu && sl === 1480 && !chamadas.length, 'na última lista, o dedo na faixa de 30 px da direita: também não');
  // (2) dali, pela esquerda: acende desse lado e volta uma lista
  st = novo(); fantasma = ESQ;
  await segura(st, 50, true, 200);
  ok(faixa() && esq() && sl === 1480, 'da última lista, o cartão empurrado pela esquerda: a faixa acende desse lado e espera um instante');
  await segura(st, 50, true, 200);
  ok(sl === 1309, `0,3 s depois: volta UMA lista (${sl}px)`);
  // (3) na primeira lista: a da esquerda não acende; a da direita sim
  sl = 0; chamadas.length = 0; acendeu = false;
  st = novo(); fantasma = ESQ;
  await segura(st, 50, true, 900, () => { if (faixa()) acendeu = true; });
  ok(!acendeu && sl === 0 && !chamadas.length, 'na primeira lista, o cartão empurrado pela esquerda: a faixa não acende');
  st = novo(); fantasma = [200, 163];
  await segura(st, 10, true, 900, () => { if (faixa()) acendeu = true; });
  ok(!acendeu && sl === 0, 'na primeira lista, o dedo na faixa da esquerda: também não');
  st = novo(); fantasma = DIR;
  await segura(st, 336, true, 400);
  ok(faixa() && !esq() && sl === 187, `na primeira lista, pela direita: a faixa acende e o quadro anda (${sl}px)`);
  // (4) chegando no fim com o cartão lá (a rolagem na hora): a faixa apaga no passo que chega e não volta
  sl = 1309; chamadas.length = 0;
  st = novo(); fantasma = DIR;
  await segura(st, 336, true, 200);
  ok(faixa() && sl === 1309, 'a uma lista do fim, empurrado pra direita: a faixa acende (ainda tem lista desse lado)');
  let depois = 0, acesaDepois = 0, chegou = false; // (conta da volta seguinte à do passo: na do passo, ela ainda estava acesa da espera)
  await segura(st, 336, true, 1400, () => { if (chegou) { depois++; if (faixa()) acesaDepois++; } if (sl === 1480) chegou = true; });
  ok(sl === 1480 && chamadas.length === 1 && depois > 20 && !acesaDepois, `andou até a última (${sl}px, um passo só) e, chegando, a faixa apagou e não voltou (${depois} voltas olhando)`);
  // (5) o mesmo com a rolagem suave ainda andando: a faixa apaga quando o último passo sai, sem piscar no caminho
  devagar = true; sl = 1309; chamadas.length = 0;
  st = novo(); fantasma = DIR;
  await segura(st, 336, true, 200);
  let piscou = 0, voltas = 0, saiu = false;
  await segura(st, 336, true, 1400, () => { if (saiu) { voltas++; if (faixa()) piscou++; } if (chamadas.length) saiu = true; });
  ok(JSON.stringify(chamadas) === '[1480]' && voltas > 20 && !piscou && sl === 1309, `com a rolagem ainda andando: um passo só, até a última (${chamadas.join(', ')}), e a faixa não pisca enquanto ela não chega (${voltas} voltas)`);
  sl = 1480; devagar = false;
  await segura(st, 336, true, 300);
  ok(!faixa() && JSON.stringify(chamadas) === '[1480]', 'a rolagem chegou: continua sem faixa e sem passo novo');
  // (6) de lá: o meio desliga, e a esquerda funciona normal (o destino guardado não atrapalha)
  fantasma = [120, 163];
  await segura(st, 200, true, 300);
  ok(!faixa() && sl === 1480, 'o cartão de volta pro meio: nada');
  fantasma = ESQ;
  await segura(st, 50, true, 400);
  ok(faixa() && esq() && sl === 1309, `pela esquerda, de novo: volta uma lista (${sl}px)`);
  // (7) a lista arrastada pelo nome (só o dedo): o mesmo
  sl = 1480; acendeu = false;
  st = novo(); fantasma = null;
  await segura(st, 378, false, 700, () => { if (faixa()) acendeu = true; });
  ok(!acendeu && sl === 1480, 'a lista arrastada pelo nome, na última lista, com o dedo na beirada da direita: a faixa não acende');
  st = novo();
  await segura(st, 10, false, 400);
  ok(faixa() && esq() && sl === 1309, `e pela esquerda volta uma lista (${sl}px)`);
  // (8) quadro que cabe inteiro na tela (2 listas): nenhum lado acende
  largura = 390; sl = 0; acendeu = false;
  st = novo(); fantasma = DIR;
  await segura(st, 336, true, 500, () => { if (faixa()) acendeu = true; });
  st = novo(); fantasma = ESQ;
  await segura(st, 50, true, 500, () => { if (faixa()) acendeu = true; });
  ok(!acendeu && sl === 0, 'quadro que cabe inteiro na tela: nenhuma faixa, nos dois lados');
  // (9) o resto continua como na V40.56.3: no meio do quadro, encostar não anda; 17% pra fora anda
  largura = 1870; sl = 561; chamadas.length = 0; acendeu = false;
  st = novo(); fantasma = [227, 163];
  await segura(st, 308, true, 700, () => { if (faixa()) acendeu = true; });
  ok(!acendeu && sl === 561, 'no meio do quadro, o cartão encostado na borda: ainda não anda (V40.56.3)');
  st = novo(); fantasma = DIR;
  await segura(st, 336, true, 400);
  ok(faixa() && sl === 748, `e 17% pra fora: anda uma lista (${sl}px)`);
  w.blEdgeMark(0);
  proto.getBoundingClientRect = rectOrig; ghost.remove();

  console.log('\nC) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (da V40.56.5 em diante, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(56\.([4-9]|\d\d+)|5[7-9]\.\d+|[6-9]\d\.\d+)$/.test(vNum) && /\/\/ V10\.74 - v40\.56\.4 /.test(sw) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8')) && new RegExp(`version: 'v${vRe}'`).test(app), `v${vNum} (da V40.56.4 em diante) no sw.js, nos dois selos e no app.js`);
  ok(/V10\.74 - v40\.56\.4 \(Print dele em 07\/12, 19h40/.test(sw), 'o comentário da V40.56.4 no sw.js');
  const errs = B.errors.filter((e) => !/Not implemented: (window\.(scrollTo|alert)|navigation)/.test(e));
  ok(!errs.length, 'nenhum erro no celular' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  try { w.close(); } catch (e) {}
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
