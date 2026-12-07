// V40.56.1 — O CARTÃO ABERTO NÃO FECHA AO ROLAR NEM AO IR PRA OUTRO DIA, e DOIS TOQUES abrem e fecham o cartão.
// Pedidos dele em 06/12: 19h35 (com a foto de um cartão aberto na agenda do celular), "quando expandir um cartao e mexer
// na tela pra cima ou pra baixo ou para outro dia faz esse cartao retrair"; 20h00, "vamos por também pra expandir e retrair
// cartao com touch duplo ou clique duplo". Até a V40.56.0, o cartão fechava quando saía da tela rolando (V40.2.18), e
// também ao voltar de outro dia com ele fora da tela. A) rolar; B) outro dia e de volta (com o toque e os dois toques no
// vazio do outro dia); C) o que continua fechando; D) dois toques (ou clique duplo) no cartão; E) a versão.
// Uso: TZ='America/Sao_Paulo' node tests/test_v40561.js <repo> <dados-ficticios.json>
const fs = require('fs'), path = require('path');
const boot = require('./boot_app');
const REPO = process.argv[2], DADOS = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };

(async () => {
  const B = await boot(REPO, DADOS.data), { w, $ } = B, d = w.document, ev = (x) => w.eval(x);
  const J = (x) => JSON.parse(ev('JSON.stringify(' + x + ')'));
  const D16 = '2026-11-16', D17 = '2026-11-17', D18 = '2026-11-18';
  const sc = () => $('timeline-scroll');
  const sheetOpen = () => !$('bottom-sheet').classList.contains('translate-y-full');
  const free = () => [...d.querySelectorAll('#blocks-container .block-item.bg-hatched')];
  const elOf = (id) => [...d.querySelectorAll('#blocks-container .block-item')].find((e) => e.dataset.blockId === id) || null;
  const isOpen = (id) => ev(`!!(db.find((b) => b.id === ${JSON.stringify(id)}) || {}).expanded`);
  const openShown = (id) => { const e = elOf(id); return !!(e && e.querySelector('.blk-bar') && e.querySelector('.ph-caret-up')); };
  const tap = (el, y, x) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, clientX: x == null ? 60 : x, clientY: y || 0 }));
  const go = (ds) => { ev(`agGoDate('${ds}')`); };
  const toggle = (id) => w.toggleExpandBlock(id, { stopPropagation() {} });
  // No jsdom não existe tela: pra "rolar até o cartão sair da tela", o getBoundingClientRect do cartão aberto diz que ele
  // está fora (acima ou abaixo) e a agenda dispara o evento de rolagem, como no celular.
  const proto = w.Element.prototype, rectOrig = proto.getBoundingClientRect;
  let fora = null; // { id, top }
  proto.getBoundingClientRect = function () {
    if (fora && this.dataset && this.dataset.blockId === fora.id) return { top: fora.top, bottom: fora.top + 240, left: 60, right: 380, width: 320, height: 240, x: 60, y: fora.top };
    if (fora && this.id === 'timeline-scroll') return { top: 0, bottom: 844, left: 0, right: 390, width: 390, height: 844, x: 0, y: 0 };
    return rectOrig.call(this);
  };
  const rolar = async (px) => { sc().scrollTop += px; sc().dispatchEvent(new w.Event('scroll')); await sleep(260); }; // (o fechar antigo esperava 120 ms)

  const realDe = (ds) => J(`db.filter((b) => b.date === '${ds}' && b.type !== 'empty' && !b.cards && !b.completed).sort((a, c) => a.startMin - c.startMin).map((b) => ({ id: b.id, t: b.title, mb: (b.microblocks || []).length }))`);
  const d16 = realDe(D16), d17 = realDe(D17);
  const X = d16.find((b) => b.mb >= 2) || d16[0], O = d16.find((b) => b.id !== X.id), Y = d17[0];

  // ======================================================================================================
  console.log('A) Rolar a agenda pra cima ou pra baixo:');
  go(D16); toggle(X.id); await sleep(0);
  ok(isOpen(X.id) && openShown(X.id), `abriu o cartão "${X.t}" (${X.mb} itens no checklist): a barra Editar | Duplicar | Arquivar | Apagar e o ▲`);
  await rolar(150);
  ok(isOpen(X.id), 'rolou um pouco (o cartão ainda na tela): continua aberto');
  fora = { id: X.id, top: -900 };
  await rolar(900);
  ok(isOpen(X.id) && openShown(X.id), 'rolou pra baixo até o cartão sair da tela por cima: continua aberto (até a V40.56.0 fechava)');
  fora = { id: X.id, top: 2000 };
  await rolar(-1800);
  ok(isOpen(X.id) && openShown(X.id), 'rolou pra cima até ele sair por baixo: continua aberto');
  fora = null;
  await rolar(900);
  ok(isOpen(X.id) && openShown(X.id), 'voltou até ele: está aberto, do jeito que ficou');
  ok(!/setupScrollCollapse/.test(fs.readFileSync(path.join(REPO, 'app.js'), 'utf8')), 'o app.js não tem mais o "fechar ao rolar" (setupScrollCollapse, da V40.2.18)');

  // ======================================================================================================
  console.log('\nB) Ir pra outro dia e voltar:');
  ev('agShiftDays(1)'); await sleep(0);
  ok(ev('getActiveDateStr()') === D17 && isOpen(X.id) && !elOf(X.id), 'deslizou pro dia seguinte (17/11): o cartão do dia 16 continua aberto (só não está na tela)');
  await rolar(700);
  ok(isOpen(X.id), 'rolou a agenda no outro dia: continua aberto');
  tap(sc(), 300);
  ok(isOpen(X.id), 'tocou num lugar vazio do outro dia: não fecha o do dia 16 (ele não está na tela)');
  const f17 = free();
  if (f17.length) { tap(f17[0], 30); ok(isOpen(X.id), 'tocou no Tempo Livre do outro dia: também não fecha'); }
  ev('agShiftDays(-1)'); await sleep(0);
  ok(ev('getActiveDateStr()') === D16 && isOpen(X.id) && openShown(X.id), 'deslizou de volta pro dia 16: o cartão está lá, aberto');
  // a volta com ele fora da tela (o caso da foto: foi pro outro dia, rolou lá e voltou): rolar atrás dele não fecha
  fora = { id: X.id, top: -650 };
  await rolar(-100);
  ok(isOpen(X.id), 'voltou com o cartão fora da tela e rolou atrás dele: continua aberto (até a V40.56.0 fechava aqui)');
  fora = null;
  // dois toques no vazio de outro dia funcionam com o cartão aberto no dia 16
  go(D18); await sleep(0);
  ev('closeAllSheets(); tlTapPrev = null;');
  const f18 = free();
  ok(f18.length >= 1 && isOpen(X.id), 'foi pro dia 18 (livre) pelo calendário: o cartão do dia 16 continua aberto');
  tap(f18[0], 450); tap(f18[0], 450);
  ok(sheetOpen() && /Inserir às/.test($('commit-intent-btn').textContent), 'dois toques no Tempo Livre do dia 18 abrem o + ("' + $('commit-intent-btn').textContent.trim() + '"): o cartão aberto no outro dia não atrapalha');
  ok(isOpen(X.id), 'e o cartão do dia 16 continua aberto');
  ev('closeAllSheets(); if (pendingIntent) cancelPendingTask(); tlTapPrev = null;'); await sleep(0);
  go(D16); await sleep(0);
  ok(isOpen(X.id) && openShown(X.id), 'voltou pro dia 16: aberto');

  // ======================================================================================================
  console.log('\nC) O que continua fechando (com o cartão na tela):');
  tap(sc(), 300);
  ok(!isOpen(X.id) && !openShown(X.id), 'tocar num lugar vazio da agenda, com ele na tela: fecha');
  toggle(X.id); await sleep(0);
  const fl = free();
  if (fl.length) { tap(fl[0], 30); ok(!isOpen(X.id), 'tocar no Tempo Livre, com ele na tela: fecha'); toggle(X.id); await sleep(0); }
  ev('tlTapPrev = null;');
  if (fl.length) { const g = free()[0]; tap(g, 30); tap(g, 30); ok(!sheetOpen() && !isOpen(X.id), 'dois toques no Tempo Livre com ele aberto na tela: o primeiro só fecha (não abre o +)'); ev('closeAllSheets(); tlTapPrev = null;'); toggle(X.id); await sleep(0); }
  if (O) { const eo = elOf(O.id); tap(eo, 10); ok(isOpen(X.id), 'tocar em outro cartão (sem abrir ele): não fecha (V40.2.19, o dedo que só encosta pra rolar)'); }
  toggle(X.id); await sleep(0);
  ok(!isOpen(X.id) && !openShown(X.id), 'o ▲ do próprio cartão: fecha');
  toggle(X.id); ev('agShiftDays(1)'); await sleep(0);
  if (Y) { toggle(Y.id); await sleep(0); ok(isOpen(Y.id) && !isOpen(X.id), 'abriu um cartão no dia 17: o do dia 16 fecha (um aberto por vez)'); toggle(Y.id); }
  ev('agShiftDays(-1)'); toggle(X.id); await sleep(0);
  ev('setTlDays(2)'); await sleep(0);
  ok(!isOpen(X.id), '2 dias na tela: fecha (como antes)');
  ev('setTlDays(1)'); await sleep(0);
  ok(ev('getActiveDateStr()') === D16 && !ev('db.some((b) => b.expanded)'), 'de volta a 1 dia: nenhum aberto');

  // ======================================================================================================
  console.log('\nD) Dois toques (ou clique duplo) no cartão abrem e fecham ele:');
  const dbl = (t, x2) => { tap(t, 40); tap(t, 40, x2); };
  const titulo = (id) => elOf(id).querySelector('.block-title');
  ev('collapseAllBlocks(); tlCardTapPrev = null;'); await sleep(0);
  dbl(titulo(X.id));
  ok(isOpen(X.id) && openShown(X.id), 'dois toques no cartão fechado: abre (o checklist e a barra Editar | Duplicar | Arquivar | Apagar)');
  dbl(titulo(X.id));
  ok(!isOpen(X.id) && !openShown(X.id), 'dois toques no cartão aberto: fecha');
  w.toggleExpandBlock(O.id, { stopPropagation() {} }); await sleep(0);
  dbl(titulo(X.id));
  ok(isOpen(X.id) && !isOpen(O.id), 'dois toques num cartão com outro aberto: abre ele e fecha o outro (um aberto por vez)');
  ev('collapseAllBlocks(); tlCardTapPrev = null;'); await sleep(0);
  tap(titulo(X.id), 40);
  ok(!isOpen(X.id), 'um toque só: não faz nada (o dedo que encosta pra rolar)');
  await sleep(500); tap(titulo(X.id), 40);
  ok(!isOpen(X.id), 'dois toques devagar (mais de meio segundo entre eles): não abre');
  await sleep(500); tap(titulo(X.id), 40); tap(titulo(O.id), 40);
  ok(!isOpen(X.id) && !isOpen(O.id), 'um toque em cada cartão: não abre nenhum');
  await sleep(500); dbl(titulo(X.id), 160);
  ok(!isOpen(X.id), 'dois toques longe um do outro (dois dedos diferentes): não abre');
  await sleep(500); ev('tlCardTapPrev = null;'); tap(titulo(X.id), 40); titulo(X.id).dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, clientX: 60, clientY: 40, detail: 2 }));
  ok(isOpen(X.id), 'clique duplo do mouse (o app aberto no computador): abre');
  dbl(elOf(X.id).querySelector('.drag-handle'));
  ok(isOpen(X.id), 'dois toques na alça de arrastar: não fecha');
  const mbIn = d.getElementById('micro-input-' + X.id);
  dbl(mbIn);
  ok(isOpen(X.id) && !!mbIn, 'dois toques no "+ Adicionar Check": não fecha (é campo de escrever)');
  const mbRow = elOf(X.id).querySelector('.mb-item span'), mbAntes = J(`db.find((b) => b.id === '${X.id}').microblocks.map((m) => !!m.done)`);
  dbl(mbRow);
  ok(isOpen(X.id) && JSON.stringify(J(`db.find((b) => b.id === '${X.id}').microblocks.map((m) => !!m.done)`)) === JSON.stringify(mbAntes), 'dois toques num item do checklist: não fecha nem marca nada');
  ev('collapseAllBlocks(); tlCardTapPrev = null;'); await sleep(0);
  ev("pendingIntent = { id: 'bl_na_mao', title: 'Na mão', duration: 30, theme: 'blue', type: 'focus' };");
  dbl(titulo(X.id));
  ok(!isOpen(X.id), 'com uma tarefa na mão: não abre (o toque é pra soltar ela)');
  ev('pendingIntent = null; tlCardTapPrev = null;');
  // o cartão de 5 min já abre com um toque: os dois toques não podem abrir e fechar
  ev(`db.push({ id: 'f_t561_5', title: 'Cinco minutos', date: '${D18}', startMin: 600, duration: 5, type: 'focus', theme: 'blue', completed: false, expanded: false, linkedNoteIds: [], microblocks: [] }); saveDb(); agGoDate('${D18}');`); await sleep(0);
  const cinco = elOf('f_t561_5');
  ok(!!cinco && typeof cinco.onclick === 'function', 'o cartão de 5 min (uma linha só) abre com um toque, como antes');
  tap(cinco, 5); const cinco2 = elOf('f_t561_5'); tap(cinco2.querySelector('.block-title') || cinco2, 5);
  ok(isOpen('f_t561_5'), 'dois toques no cartão de 5 min: abre e continua aberto (o 1º toque já abriu)');
  ev(`collapseAllBlocks(); db = db.filter((b) => b.id !== 'f_t561_5'); saveDb(); agGoDate('${D16}'); tlCardTapPrev = null;`); await sleep(0);
  // dias lado a lado: o toque abre o dia (com o cartão aberto); o 2º toque não fecha
  ev('setTlDays(2)'); await sleep(0);
  const mini = [...d.querySelectorAll('#blocks-container .tl-mini')].find((e) => e.dataset.miniId === X.id);
  ok(!!mini, 'com 2 dias na tela o cartão é o resumo (tl-mini)');
  tap(mini, 10); await sleep(0); const xe = elOf(X.id); if (xe) tap(xe.querySelector('.block-title'), 10);
  ok(ev('tlDays') === 1 && isOpen(X.id) && openShown(X.id), 'dois toques nele: o 1º abre o dia com o cartão aberto e o 2º não fecha');
  ev('collapseAllBlocks(); tlCardTapPrev = null;'); await sleep(0);
  // sublista: dois toques no nome dela abrem; nos cartões de dentro, não
  ev(`db.push({ id: 'f_t561_s', title: 'Sublista teste', date: '${D18}', startMin: 840, duration: 60, type: 'focus', theme: 'blue', completed: false, expanded: false, linkedNoteIds: [], microblocks: [], cards: [{ id: 'cd_t561a', title: 'Cartão A', done: false, microblocks: [] }, { id: 'cd_t561b', title: 'Cartão B', done: false, microblocks: [] }] }); saveDb(); agGoDate('${D18}');`); await sleep(0);
  const sub = elOf('f_t561_s');
  dbl(sub.querySelector('.sub-card'));
  ok(!isOpen('f_t561_s') && !sheetOpen(), 'sublista: dois toques num cartão de dentro não abrem a sublista');
  ev('tlCardTapPrev = null;');
  dbl(elOf('f_t561_s').querySelector('.block-title') || elOf('f_t561_s'));
  ok(isOpen('f_t561_s') && openShown('f_t561_s'), 'sublista: dois toques no nome dela abrem');
  dbl(elOf('f_t561_s').querySelector('.block-title') || elOf('f_t561_s'));
  ok(!isOpen('f_t561_s'), 'e dois toques de novo fecham');
  ev(`collapseAllBlocks(); closeAllSheets(); db = db.filter((b) => b.id !== 'f_t561_s'); saveDb(); agGoDate('${D16}'); tlCardTapPrev = null;`); await sleep(0);
  // os dois toques no vazio continuam abrindo o +
  const gv = free()[0];
  if (gv) { tap(gv, 450); tap(gv, 450); ok(sheetOpen() && !ev('db.some((b) => b.expanded)'), 'dois toques no Tempo Livre: continuam abrindo o + (e não abrem cartão nenhum)'); ev('closeAllSheets(); if (pendingIntent) cancelPendingTask(); tlTapPrev = null;'); }

  // ======================================================================================================
  console.log('\nE) Versão:');
  proto.getBoundingClientRect = rectOrig;
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (da V40.56.2 em diante, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(56\.([1-9]|\d\d+)|5[7-9]\.\d+|[6-9]\d\.\d+)$/.test(vNum) && /\/\/ V10\.71 - v40\.56\.1 /.test(sw) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8')) && new RegExp(`version: 'v${vRe}'`).test(fs.readFileSync(path.join(REPO, 'app.js'), 'utf8')), `v${vNum} (da V40.56.1 em diante) no sw.js, nos dois selos e no app.js`);
  ok(/V10\.71 - v40\.56\.1 \(Pedido dele em 06\/12, 19h35/.test(sw), 'o comentário da V40.56.1 no sw.js');
  const errs = B.errors.filter((e) => !/Not implemented: (window\.(scrollTo|alert)|navigation)/.test(e));
  ok(!errs.length, 'nenhum erro no celular' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  try { w.close(); } catch (e) {}
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
