// V40.56.3 — O CARTÃO EMPURRADO PRA BEIRADA FAZ O QUADRO CORRER PRO LADO (uma lista por vez).
// Pedido dele em 07/12 (17h00, com a foto de um cartão arrastado até a borda com 2 listas na tela): "quando arrasta pra
// borda lateral quero que corra pro lado pra poder mover direto pras listas que não aparecem". Até a V40.56.2 só o dedo
// contava (na faixa de 30 px), 0,45 s parado e depois 0,9 s por lista; com o cartão encostado na borda e o dedo no meio
// dele, o quadro não andava. A) as regras no código; B) o blEdgeStep com a tela simulada; C) o arrasto de verdade (jsdom);
// D) a versão. (O arrasto com o dedo de verdade, no Chrome: tests/navegador/toque_listas.js, seções C, P e S.)
// Uso: TZ='America/Sao_Paulo' node tests/test_v40563.js <repo> <dados-ficticios.json>
const fs = require('fs'), path = require('path');
const boot = require('./boot_app');
const REPO = process.argv[2], DADOS = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };

(async () => {
  const app = fs.readFileSync(path.join(REPO, 'app.js'), 'utf8');
  console.log('A) As regras no código:');
  ok(/const BL_EDGE_PX = 30, BL_EDGE_WAIT = 300, BL_EDGE_AGAIN = 550, BL_ARM_PX = 12, BL_EDGE_OUT = 0\.15;/.test(app), 'a beirada: 30 px pro dedo, 0,3 s até o 1º passo, 0,55 s entre os passos (eram 0,45 s e 0,9 s) e 15% do cartão pra fora');
  ok(/function blEdgeStep\(st, x, comCartao\)/.test(app) && /blEdgeStep\(st, st\.lastX, true\)/.test(app) && /blEdgeStep\(st, st\.x\); \/\/ V40\.53\.0: pelo dedo/.test(app), 'o cartão usa o dedo ou ele mesmo empurrado pra fora; a lista arrastada pelo nome, só o dedo');

  const B = await boot(REPO, DADOS.data), { w, $ } = B, d = w.document, ev = (x) => w.eval(x);
  ev('openListSheet()'); await sleep(30);
  const W = $('backlog-columns-wrapper');
  ok(!!W, 'o quadro aberto (Pessoal)');
  // a tela: o quadro de 0 a 390 px, listas de 187 px com o vão, 10 listas (1.870 px); a rolagem anda na hora ou "devagar"
  let sl = 0, devagar = false;
  const chamadas = [];
  Object.defineProperty(W, 'scrollLeft', { configurable: true, get: () => sl, set: (v) => { sl = Math.max(0, Math.min(1870 - 390, Number(v) || 0)); } });
  Object.defineProperty(W, 'clientWidth', { configurable: true, get: () => 390 });
  Object.defineProperty(W, 'scrollWidth', { configurable: true, get: () => 1870 });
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
  const novo = () => ({ armed: true, edgeSide: 0, edgeSince: 0, edgeWait: ev('BL_EDGE_WAIT'), ghost });
  // roda o blEdgeStep como o relógio do arrasto (a cada 16 ms) por `ms`
  const segura = async (st, x, comCartao, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { w.blEdgeStep(st, x, comCartao); await sleep(16); } };

  console.log('\nB) O blEdgeStep com a tela simulada (390 px, listas de 187 px):');
  let st = novo(); st.armed = false; fantasma = [300, 163];
  await segura(st, 385, true, 400);
  ok(sl === 0 && !faixa(), 'o dedo ainda não saiu do lugar (não armado): nada anda, mesmo na beirada');
  st = novo(); fantasma = [200, 163];
  await segura(st, 280, true, 700);
  ok(sl === 0 && !faixa(), 'o cartão em cima da lista da direita, dentro da tela: nada anda');
  st = novo(); fantasma = [227, 163]; // encostado na borda (0 px pra fora), como na foto
  await segura(st, 308, true, 700);
  ok(sl === 0 && !faixa(), 'o cartão encostado na borda: ainda não anda (dá pra soltar na lista da direita)');
  st = novo(); fantasma = [245, 163]; // 18 px pra fora (11%)
  await segura(st, 326, true, 700);
  ok(sl === 0 && !faixa(), 'passando 18 px da borda (11% do cartão): ainda não');
  st = novo(); fantasma = [255, 163]; // 28 px pra fora (17%)
  await segura(st, 336, true, 200);
  ok(sl === 0 && faixa(), 'passando 28 px (17% do cartão): a faixa aparece e o quadro espera um instante');
  await segura(st, 336, true, 200);
  ok(sl === 187, `0,3 s depois: anda UMA lista (${sl}px)`);
  await segura(st, 336, true, 350);
  ok(sl === 187, 'e espera antes da próxima');
  await segura(st, 336, true, 300);
  ok(sl === 374, `continuou lá: anda mais uma (${sl}px), 0,55 s depois (V40.56.3: "corra pro lado")`);
  await segura(st, 336, true, 1200);
  ok(sl === 748, `segue andando de lista em lista enquanto o cartão fica lá (${sl}px)`);
  fantasma = [120, 163];
  await segura(st, 200, true, 900);
  ok(sl === 748 && !faixa(), 'puxou o cartão de volta: a faixa some e o quadro para');
  st = novo(); fantasma = [-30, 163];
  await segura(st, 50, true, 400);
  ok(sl === 561 && faixa(), `o cartão empurrado pra fora pela esquerda: volta uma lista (${sl}px)`);
  st = novo(); fantasma = [200, 163];
  await segura(st, 378, true, 400);
  ok(sl === 748, 'o dedo na faixa de 30 px da direita continua valendo (com o cartão dentro da tela)');
  st = novo(); fantasma = [255, 163];
  await segura(st, 336, false, 700);
  ok(sl === 748 && !faixa(), 'a lista arrastada pelo nome (sem o cartão) só anda pelo dedo: larga, ela passa da borda trocando com a da direita');
  st = novo(); fantasma = null;
  await segura(st, 200, true, 600);
  ok(sl === 748 && !faixa(), 'cartão sem tamanho (ainda não desenhado): não conta');
  // rolagem "devagar": o passo seguinte conta da lista do passo anterior, não de onde a rolagem está
  devagar = true; chamadas.length = 0; sl = 0;
  st = novo(); fantasma = [255, 163];
  await segura(st, 336, true, 950);
  ok(JSON.stringify(chamadas.slice(0, 2)) === JSON.stringify([187, 374]), `com a rolagem ainda andando, cada passo vai uma lista além do anterior (${chamadas.slice(0, 3).join(', ')})`);
  devagar = false;
  st = novo(); sl = 1870 - 390; fantasma = [255, 163];
  const ant = chamadas.length;
  await segura(st, 336, true, 700);
  ok(sl === 1480 && chamadas.length === ant, 'na última lista, não tem pra onde andar: fica');
  w.blEdgeMark(0);

  console.log('\nC) O arrasto do cartão (o relógio de 16 ms chama com o cartão):');
  proto.getBoundingClientRect = rectOrig; ghost.remove();
  const src = fs.readFileSync(path.join(REPO, 'app.js'), 'utf8');
  const tick = src.slice(src.indexOf('st.edgeTimer = setInterval(() => {'), src.indexOf('}, 16);', src.indexOf('st.edgeTimer = setInterval(() => {')));
  ok(/blEdgeStep\(st, st\.lastX, true\)/.test(tick), 'o relógio do arrasto do cartão passa o cartão (o fantasma) pro blEdgeStep');
  const colTick = src.slice(src.indexOf('function colDragTick() {'), src.indexOf('function colDragStop() {'));
  ok(/blEdgeStep\(st, st\.x\);/.test(colTick) && !/blEdgeStep\(st, st\.x, true\)/.test(colTick), 'o da lista pelo nome, não');

  console.log('\nD) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (da V40.56.4 em diante, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(56\.([3-9]|\d\d+)|5[7-9]\.\d+|[6-9]\d\.\d+)$/.test(vNum) && /\/\/ V10\.73 - v40\.56\.3 /.test(sw) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8')) && new RegExp(`version: 'v${vRe}'`).test(app), `v${vNum} (da V40.56.3 em diante) no sw.js, nos dois selos e no app.js`);
  ok(/V10\.73 - v40\.56\.3 \(Pedido dele em 07\/12, 17h00/.test(sw), 'o comentário da V40.56.3 no sw.js');
  const errs = B.errors.filter((e) => !/Not implemented: (window\.(scrollTo|alert)|navigation)/.test(e));
  ok(!errs.length, 'nenhum erro no celular' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  try { w.close(); } catch (e) {}
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
