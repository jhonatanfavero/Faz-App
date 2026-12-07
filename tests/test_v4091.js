// V40.9.1 → V40.53.1 no app real (jsdom): arrastar o cartão entre as listas (com 1 ou 2 listas na tela), Arquivar e
// Excluir (V40.53.1: em cima), a beirada do quadro (anda UMA lista, só com o dedo parado lá) e o sync desse movimento.
// A geometria de verdade (toque real, rolagem, tamanhos) é conferida no Chrome (tests/navegador/toque_listas.js);
// aqui fica a lógica, com uma geometria falsa e previsível.
// Uso: TZ='America/Sao_Paulo' node test_v4091.js <repo> <backup.json>
const fs = require('fs'), boot = require('./boot_app');
const REPO = process.argv[2], backup = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')), UID = '11111111-2222-3333-4444-555555555555';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };
const waitFor = async (fn, ms = 9000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return true; } catch (e) {} await sleep(50); } return false; };

// Geometria falsa: o quadro tem 340×600 em (0,60); as listas começam em x=12, com vão de 8px: 2 na tela = 150px cada,
// 1 na tela = 300px (a próxima aparece 20px na direita). Dentro da lista: o nome em cima (40px) e cada cartão (ou o
// espaço tracejado) com 44px a cada 50px a partir de y=100. O topo das Listas (← nome ⋯) de y=8 a 52 e, no lugar dele,
// Arquivar | Excluir (V40.53.1; eram embaixo, de y=560 a 634).
function fakeGeometry(w) {
  const Z = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
  const W = () => w.document.getElementById('backlog-columns-wrapper');
  const two = () => W().classList.contains('bl-two');
  const cw = () => (two() ? 150 : 300);
  const colX = (col) => { const cs = [...W().children].filter((c) => c.dataset.columnId); return 12 + cs.indexOf(col) * (cw() + 8); };
  w.Element.prototype.getBoundingClientRect = function () {
    if (this.id === 'list-sheet') return box(0, 0, 340, 660);
    if (this.id === 'backlog-columns-wrapper') return box(0, 60, 340, 600);
    if (this.id === 'list-topbar') return box(0, 8, 340, 44);
    if (this.id === 'bl-drop-zones') return this.classList.contains('hidden') ? Z : box(12, 8, 316, 44);
    if (this.id === 'bl-drop-arq') return box(12, 8, 154, 44);
    if (this.id === 'bl-drop-exc') return box(174, 8, 154, 44);
    const col = this.closest ? this.closest('#backlog-columns-wrapper > [data-column-id]') : null;
    if (!col) return Z;
    const left = colX(col) - (W().scrollLeft || 0);
    if (this === col) return box(left, 60, cw(), 600);
    if (this.closest('.zoom-col-head')) return box(left, 60, cw(), 40);
    const cards = col.querySelector('.bl-cards');
    if (!cards || !cards.contains(this)) return box(left, 600, cw(), 40); // o pé (Adicionar cartão)
    const child = [...cards.children].find((ch) => ch === this || ch.contains(this));
    let y = 100;
    for (const ch of cards.children) {
      if (ch === child) break;
      if (ch.classList.contains('bl-src-gone')) continue;
      y += 50;
    }
    return box(left + 6, y, cw() - 12, child && child.classList.contains('bl-src-gone') ? 0 : 44);
  };
  Object.defineProperty(w.HTMLElement.prototype, 'offsetLeft', { configurable: true, get() { return this.parentElement && this.parentElement.id === 'backlog-columns-wrapper' && this.dataset.columnId ? colX(this) : 0; } });
  Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return this.parentElement && this.parentElement.id === 'backlog-columns-wrapper' && this.dataset.columnId ? cw() : 0; } });
  const wr = W();
  let sl = 0;
  Object.defineProperty(wr, 'scrollLeft', { configurable: true, get: () => sl, set: (v) => { sl = Math.max(0, Math.min(wr.scrollWidth - 340, Number(v) || 0)); } });
  Object.defineProperty(wr, 'clientWidth', { configurable: true, get: () => 340 });
  Object.defineProperty(wr, 'scrollWidth', { configurable: true, get: () => { const n = [...wr.children].filter((c) => c.dataset.columnId).length; return Math.max(340, 12 + n * (cw() + 8) + (two() ? 4 : 18)); } });
  wr.scrollTo = function (o) { this.scrollLeft = o && o.left != null ? o.left : this.scrollLeft; };
}

(async () => {
  const A = await boot(REPO, backup.data), { w, server, L, $ } = A;
  server.addUser('j@t.com', 'senha123', UID);
  const doc = w.document, W = () => $('backlog-columns-wrapper');
  const cols = w.eval('backlogColumnsDb.map(c => c.id)');
  const names = w.eval('backlogColumnsDb.map(c => c.name)');
  const idsOf = (c) => w.eval(`backlogDb.filter(x => getItemColumn(x) === '${c}').map(x => x.id)`);
  const item = (id) => w.eval(`JSON.parse(JSON.stringify(backlogDb.find(x => x.id === '${id}') || null))`);
  const snapshot = () => w.eval("backlogDb.map(x => x.id + ':' + getItemColumn(x)).join('|')");
  const formOpen = () => !$('backlog-form-view').classList.contains('hidden');
  const card = (id) => doc.querySelector(`[data-bl-card="${id}"]`);
  const colEl = (c) => doc.querySelector(`#backlog-columns-wrapper > [data-column-id="${c}"]`);
  const boxOf = (c) => colEl(c).querySelector('.bl-cards');
  const fire = (target, type, pts) => { const e = new w.Event(type, { bubbles: true, cancelable: true }); e.touches = pts.map(([clientX, clientY]) => ({ clientX, clientY })); target.dispatchEvent(e); return e; };
  const step = () => (W().classList.contains('bl-two') ? 158 : 308);
  const X = (ci) => 12 + ci * step() + (W().classList.contains('bl-two') ? 75 : 150) - W().scrollLeft, Y = (k) => 100 + k * 50;
  const L2 = (k) => L(k);
  fakeGeometry(w);
  w.openListSheet(); await sleep(120);
  if (cols.length < 3 || idsOf(cols[0]).length < 5 || idsOf(cols[1]).length < 4) { console.log('backup de teste precisa de 3 listas, com 5+ e 4+ cartões nas duas primeiras'); process.exit(2); }

  console.log('A) 1 ou 2 listas na tela (V40.53.0: o 1½ e o 3 saíram; fica no ⋯ do quadro):');
  ok(!W().classList.contains('bl-two') && W().querySelectorAll('.bl-col').length === cols.length, 'começa com 1 lista na tela (a beiradinha da próxima)');
  ok(W().querySelectorAll('.bl-col > .zoom-col-head').length === cols.length && [...W().querySelectorAll('.zoom-col-head .bl-cname')].map((e) => e.textContent).join() === names.join() && W().querySelectorAll('.bl-col > .bl-foot .bl-add').length === cols.length, 'cada lista com o nome e o número em cima e o "+ Adicionar cartão" no fim');
  w.setBacklogZoom(2); await sleep(30);
  ok(W().classList.contains('bl-two') && L2('tb__lista_afastada') === '1' && L2('tb__lista_zoom') === '2', '2 listas: guarda a escolha no aparelho');
  w.setBacklogZoom(1.5); await sleep(30);
  ok(!W().classList.contains('bl-two') && L2('tb__lista_afastada') === '0' && L2('tb__lista_zoom') === '1', 'o 1½ de antes vira 1');
  w.setBacklogZoom(3); await sleep(30);
  ok(W().classList.contains('bl-two') && L2('tb__lista_zoom') === '2', 'o 3 de antes vira 2');
  w.toggleBacklogZoom(); await sleep(30);
  ok(!W().classList.contains('bl-two'), 'liga/desliga: 2 → 1');
  w.openBoardMenu(); await sleep(10);
  const seg = [...doc.querySelectorAll('#fx-pick-list .fx-seg button')];
  ok(seg.map((b) => b.textContent).join() === '1,2' && seg[0].getAttribute('aria-checked') === 'true' && seg[1].getAttribute('aria-checked') === 'false', 'o ⋯ do quadro tem "Listas na tela: 1 | 2" (o 1 marcado)');
  seg[1].click(); await sleep(30);
  ok(W().classList.contains('bl-two') && $('fx-pick-modal').classList.contains('hidden'), 'tocar no 2: duas listas, e a folha fecha');
  ok(!/lista_afastada|lista_zoom/.test(JSON.stringify(w.collectFazData())), 'a preferência de tela não entra no backup');
  // pinça: fechar os dedos = 2 listas; abrir = 1 (uma troca por gesto)
  const pinca = async (de, para) => { fire(W(), 'touchstart', de); fire(W(), 'touchmove', para); fire(W(), 'touchmove', para.map(([x, y]) => [x + 3, y])); await sleep(30); fire(W(), 'touchend', []); };
  await pinca([[100, 300], [200, 300]], [[60, 300], [240, 300]]);
  ok(!W().classList.contains('bl-two'), 'pinça abrindo: 2 → 1');
  await pinca([[100, 300], [200, 300]], [[60, 300], [240, 300]]);
  ok(!W().classList.contains('bl-two'), 'no 1, abrir os dedos não faz nada');
  await pinca([[60, 300], [240, 300]], [[100, 300], [200, 300]]);
  ok(W().classList.contains('bl-two'), 'pinça fechando: 1 → 2');
  await pinca([[60, 300], [240, 300]], [[100, 300], [200, 300]]);
  ok(W().classList.contains('bl-two'), 'no 2, fechar os dedos não faz nada (não dá a volta)');
  W().scrollLeft = 0;

  console.log('\nB) Mover cartão (regra):');
  w.eval(`backlogDb.find(x => x.id === '${idsOf(cols[0])[1]}').color = '#ec4899'; saveBacklog(); renderBacklog();`);
  const mv = idsOf(cols[0])[1], before0 = item(mv), tgt = idsOf(cols[1])[2];
  w.__toasts = [];
  w.moveBacklogCardTo(mv, cols[1], tgt);
  const c1 = idsOf(cols[1]), after0 = item(mv);
  ok(c1.indexOf(mv) === 2 && c1[3] === tgt && !idsOf(cols[0]).includes(mv), 'pra outra lista, antes do cartão escolhido: fica exatamente na frente dele');
  ok(after0.columnId === cols[1] && after0.color === '#ec4899' && after0.title === before0.title && JSON.stringify(after0.microblocks) === JSON.stringify(before0.microblocks) && after0.tagId === before0.tagId, 'só a lista muda: nome, cor, tag e checklist vão junto');
  ok((w.__toasts || []).join() === `Movido pra ${names[1]}!` && JSON.parse(L('tb_backlog_db')).find((x) => x.id === mv).columnId === cols[1], 'avisa "Movido pra …" e grava no aparelho');
  w.moveBacklogCardTo(mv, cols[2], null);
  const c2 = idsOf(cols[2]);
  ok(c2[c2.length - 1] === mv, 'sem cartão de referência: entra no fim da lista');
  w.__toasts = [];
  const same = idsOf(cols[1]);
  w.moveBacklogCardTo(same[0], cols[1], same[3]);
  const same2 = idsOf(cols[1]);
  ok(same2.indexOf(same[0]) === 2 && same2[3] === same[3] && same2.length === same.length && (w.__toasts || []).length === 0, 'na mesma lista: reordena com precisão e não mostra aviso');
  const snap = snapshot();
  w.moveBacklogCardTo('nao_existe', cols[1], null); w.moveBacklogCardTo(mv, 'col_nao_existe', null); w.moveBacklogCardTo(mv, cols[2], mv);
  ok(snapshot() === snap, 'cartão ou lista inexistente (ou "antes dele mesmo") não muda nada');

  console.log('\nC) Arrastar com o dedo (2 listas na tela):');
  const a0 = idsOf(cols[0]), b0 = idsOf(cols[1]);
  const src = card(a0[1]).querySelector('.bl-cn');
  fire(src, 'touchstart', [[X(0), Y(1) + 20]]); await sleep(460);
  ok(!!doc.querySelector('body > .bl-ghost') && card(a0[1]).classList.contains('bl-src') && !doc.querySelector('.zoom-slot'), 'segurar 0,4s: o cartão "sai" e acompanha o dedo; sem mover ainda não abre espaço');
  ok(!$('bl-drop-zones').classList.contains('hidden') && $('bl-drop-zones').style.top === '8px' && !$('bl-drop-zones').style.bottom && W().classList.contains('bl-drag'), 'aparecem Arquivar e Excluir em cima, no lugar do topo das Listas (e o quadro fica sem o encaixe enquanto arrasta)');
  const mvEv = fire(src, 'touchmove', [[X(1), Y(2) + 5]]);
  const slot = doc.querySelector('.zoom-slot');
  ok(mvEv.defaultPrevented && !!slot && slot.parentNode === boxOf(cols[1]) && slot.nextElementSibling === card(b0[2]) && card(a0[1]).classList.contains('bl-src-gone'), 'levar pra outra lista abre o espaço antes do cartão sob o dedo; o original some da lista de origem');
  ok(doc.querySelector('.bl-ghost').style.left !== '' && !doc.querySelector('.bl-ghost').hasAttribute('data-bl-card') && !doc.querySelector('.bl-ghost [onclick]') && doc.querySelector('.bl-ghost').classList.contains('bl-ghost-two'), 'o cartão flutuante é só visual (não é clicável nem conta como cartão; letra das 2 listas)');
  fire(src, 'touchmove', [[X(1), 548]]); // (abaixo do último cartão)
  ok(doc.querySelector('.zoom-slot').parentNode === boxOf(cols[1]) && boxOf(cols[1]).lastElementChild === doc.querySelector('.zoom-slot'), 'abaixo do último cartão: espaço no fim da lista');
  fire(src, 'touchmove', [[X(0), Y(1) + 20]]);
  ok(!doc.querySelector('.zoom-slot') && !card(a0[1]).classList.contains('bl-src-gone'), 'voltar pro lugar de origem fecha o espaço e o cartão reaparece');
  fire(src, 'touchmove', [[X(1), Y(2) + 5]]);
  w.__toasts = [];
  fire(src, 'touchend', []); await sleep(40);
  const b1 = idsOf(cols[1]);
  ok(b1.indexOf(a0[1]) === 2 && b1[3] === b0[2] && !doc.querySelector('.bl-ghost') && !doc.querySelector('.zoom-slot') && w.eval('_dragState === null') && $('bl-drop-zones').classList.contains('hidden') && !W().classList.contains('bl-drag'), 'soltar: o cartão cai exatamente onde o espaço estava e a tela fica limpa');
  ok((w.__toasts || []).join() === `Movido pra ${names[1]}!`, 'aviso "Movido pra …"');
  card(a0[1]).click();
  ok(!formOpen(), 'o clique que sobra do arrasto não abre o cartão');
  card(a0[1]).click();
  ok(formOpen(), 'o toque seguinte abre normalmente');
  w.closeBacklogForm(); await sleep(40);
  const snapC = snapshot(), a1 = idsOf(cols[0]);
  const src2 = card(a1[0]).querySelector('.bl-cn');
  fire(src2, 'touchstart', [[X(0), Y(0) + 20]]); await sleep(460);
  fire(src2, 'touchmove', [[X(1), Y(1) + 5]]);
  const hadSlot = !!doc.querySelector('.zoom-slot');
  fire(src2, 'touchcancel', []); await sleep(40);
  ok(hadSlot && snapshot() === snapC && !doc.querySelector('.bl-ghost') && !doc.querySelector('.zoom-slot') && !doc.querySelector('.bl-src, .bl-src-gone') && $('bl-drop-zones').classList.contains('hidden'), 'toque cancelado pelo sistema não move nada e limpa a tela');
  fire(src2, 'touchstart', [[X(0), Y(0) + 20]]); await sleep(460);
  fire(src2, 'touchmove', [[X(1), Y(1) + 5]]);
  w.renderBacklog(); await sleep(80);
  ok(!doc.querySelector('.bl-ghost') && w.eval('_dragState === null') && snapshot() === snapC && $('bl-drop-zones').classList.contains('hidden'), 'se a tela for redesenhada no meio do arrasto, ele é encerrado sem mover nada (nada fica "preso")');
  const src3 = card(a1[0]).querySelector('.bl-cn');
  fire(src3, 'touchstart', [[X(0), Y(0) + 20]]); await sleep(120);
  fire(src3, 'touchmove', [[X(0) + 30, Y(0) + 20]]); await sleep(420);
  ok(!doc.querySelector('.bl-ghost') && w.eval('_dragState === null'), 'mexer o dedo antes de 0,4s é rolagem comum: não começa arrasto');
  fire(src3, 'touchend', []);
  const hand = card(a1[0]).querySelector('.bl-hand');
  fire(hand, 'touchstart', [[X(0), Y(0) + 20]]); await sleep(460);
  ok(w.eval('_dragState === null') && !doc.querySelector('.bl-ghost'), 'segurar a mãozinha não arrasta (ela só agenda)');
  fire(hand, 'touchend', []);

  console.log('\nD) Arquivar e Excluir (V40.53.1: em cima):');
  const a2 = idsOf(cols[0]), nArq = w.eval('archiveDb.length');
  let s4 = card(a2[0]).querySelector('.bl-cn');
  fire(s4, 'touchstart', [[X(0), Y(0) + 20]]); await sleep(460);
  fire(s4, 'touchmove', [[60, 30]]);
  ok($('bl-drop-arq').classList.contains('over') && !$('bl-drop-exc').classList.contains('over') && !doc.querySelector('.zoom-slot') && card(a2[0]).classList.contains('bl-src-gone'), 'em cima de Arquivar: ele acende e nenhuma lista recebe');
  fire(s4, 'touchmove', [[280, 20]]);
  ok($('bl-drop-exc').classList.contains('over') && !$('bl-drop-arq').classList.contains('over'), 'em cima de Excluir: só ele acende');
  fire(s4, 'touchmove', [[60, 30]]);
  fire(s4, 'touchend', []); await sleep(40);
  ok(!idsOf(cols[0]).includes(a2[0]) && w.eval('archiveDb.length') === nArq + 1 && w.eval(`archiveDb[0].item.id === '${a2[0]}'`) && $('bl-drop-zones').classList.contains('hidden'), 'soltou em Arquivar: a tarefa foi pros Arquivados e os campos somem');
  s4 = card(a2[1]).querySelector('.bl-cn');
  fire(s4, 'touchstart', [[X(0), Y(0) + 20]]); await sleep(460);
  fire(s4, 'touchmove', [[280, 30]]);
  fire(s4, 'touchend', []); await sleep(40);
  ok(!w.eval(`backlogDb.some(x => x.id === '${a2[1]}')`) && w.eval('archiveDb.length') === nArq + 1, 'soltou em Excluir: apagada na hora (não vai pros Arquivados)');
  await sleep(20);
  ok(w.eval('(undoStack[undoStack.length - 1] || {}).label') === 'Tarefa excluída', 'o Desfazer diz "Tarefa excluída"');
  w.fazUndo(); await sleep(40);
  ok(idsOf(cols[0]).includes(a2[1]), 'Desfazer traz de volta');
  s4 = card(a2[2]).querySelector('.bl-cn');
  fire(s4, 'touchstart', [[X(0), Y(0) + 20]]); await sleep(460);
  fire(s4, 'touchmove', [[280, 30]]);
  fire(s4, 'touchmove', [[X(1), Y(1)]]);
  ok(!$('bl-drop-exc').classList.contains('over') && !!doc.querySelector('.zoom-slot'), 'saiu de cima de Excluir pra uma lista: apaga o destaque e o espaço volta');
  fire(s4, 'touchcancel', []); await sleep(30);

  console.log('\nE) A beirada (o conserto da foto: o quadro andava sozinho na hora e o cartão caía 2 ou 3 listas pra frente):');
  w.setBacklogZoom(1); await sleep(30);
  W().scrollLeft = 0; w.renderBacklog(); await sleep(30);
  const a3 = idsOf(cols[0]), s5 = card(a3[0]).querySelector('.bl-cn');
  fire(s5, 'touchstart', [[X(0) + 120, Y(0) + 20]]); await sleep(460);
  await sleep(600);
  ok(W().scrollLeft === 0, 'segurou o cartão perto da borda direita, sem mexer: o quadro não anda (o dedo ainda não saiu do lugar)');
  fire(s5, 'touchmove', [[330, Y(1)]]); await sleep(220);
  ok(W().scrollLeft === 0 && !$('bl-edge').classList.contains('hidden'), 'dedo na beirada da direita: a faixa aparece e o quadro espera um instante (0,3 s)');
  ok(w.eval('_dragState.overColEl.dataset.columnId') === cols[1], '...e o alvo já é a lista da beiradinha (a próxima), não a de 2 ou 3 pra frente');
  await sleep(330);
  ok(W().scrollLeft === 308, `parado lá: o quadro anda UMA lista (${W().scrollLeft}px)`);
  await sleep(500);
  ok(W().scrollLeft === 616, `e segue andando enquanto o dedo fica lá, uma lista por vez (V40.56.3: "corra pro lado"; ${W().scrollLeft}px)`);
  fire(s5, 'touchmove', [[150, Y(1)]]); await sleep(30);
  ok($('bl-edge').classList.contains('hidden') && w.eval('_dragState.overColEl.dataset.columnId') === cols[2], 'saiu da beirada: a faixa some, o quadro para e o alvo é a lista que está na tela (a 3ª)');
  await sleep(700);
  ok(W().scrollLeft === 616, 'longe da beirada, o quadro não anda mais');
  fire(s5, 'touchend', []); await sleep(40);
  ok(idsOf(cols[2]).includes(a3[0]), 'soltou: o cartão foi direto pra 3ª lista, que não aparecia quando ele pegou o cartão');
  ok(w.eval('blStep()') === 308, '(o quadro anda a largura de uma lista mais o vão)');

  console.log('\nF) Sincronização do movimento:');
  w.openConfigSheet(); w.openConfigSync(); await waitFor(() => server.createClientCalls === 1);
  $('sync-email').value = 'j@t.com'; $('sync-password').value = 'senha123'; await w.fazSyncLogin(); await waitFor(() => !!L('tb__sync'));
  const syncDone = async () => { const st = L('tb__sync'); w.fazSyncNow(); await waitFor(() => L('tb__sync') !== st); };
  await syncDone(); await sleep(200);
  w.setBacklogZoom(2); await sleep(60);
  const m0 = idsOf(cols[0])[2], dest = idsOf(cols[1])[1], rowBefore = { ...server.get('tarefas', UID, m0) };
  server.log.length = 0;
  w.moveBacklogCardTo(m0, cols[1], dest);
  await waitFor(() => server.log.some((l) => l.op === 'upsert' && l.t === 'tarefas'), 9000); await sleep(300);
  const ups = server.log.filter((l) => l.op === 'upsert');
  const rowAfter = server.get('tarefas', UID, m0), rowDest = server.get('tarefas', UID, dest), prevId = idsOf(cols[1])[idsOf(cols[1]).indexOf(m0) - 1];
  ok(ups.length === 1 && ups[0].t === 'tarefas' && ups[0].n === 1 && ups[0].ids[0] === m0, 'mover um cartão sobe 1 linha só pra nuvem (o próprio cartão)');
  ok(rowAfter.column_id === cols[1] && rowAfter.position < rowDest.position && (!prevId || server.get('tarefas', UID, prevId).position < rowAfter.position) && rowAfter.title === rowBefore.title, 'na nuvem: lista nova e posição entre os dois vizinhos');
  server.patch('tarefas', UID, m0, { column_id: cols[0], position: server.get('tarefas', UID, idsOf(cols[0])[0]).position - 1 });
  await syncDone();
  ok(idsOf(cols[0])[0] === m0 && W().classList.contains('bl-two') && card(m0).closest('[data-column-id]').dataset.columnId === cols[0], 'movimento feito no PC chega no celular (e continua com 2 listas na tela)');
  ok(!/afastada|lista_zoom/.test(JSON.stringify([...server.users.values()].map((u) => u.meta))) && !/afastada|lista_zoom/.test(L('tb__sync')), 'a preferência de tela não vai pra nuvem');

  console.log('\nG) Abrir o app com a escolha de antes:');
  const abrirCom = async (pref) => { const R = await boot(REPO, { ...backup.data, ...pref }); R.w.openListSheet(); await sleep(120); const wr = R.$('backlog-columns-wrapper'); const out = { two: wr.classList.contains('bl-two'), heads: wr.querySelectorAll('.zoom-col-head').length, errs: R.errors.length, dados: R.L('tb_backlog_db') === backup.data.tb_backlog_db }; try { R.w.close(); } catch (e) {} return out; };
  const g0 = await abrirCom({ tb__lista_afastada: '1' });
  ok(g0.two && g0.heads === cols.length && g0.dados && !g0.errs, 'afastado da versão antiga (sem nível): abre com 2 listas, sem mexer nos dados');
  const g15 = await abrirCom({ tb__lista_afastada: '1', tb__lista_zoom: '1.5' });
  ok(!g15.two && !g15.errs, 'estava no 1½: abre com 1 lista (a beiradinha)');
  const g3 = await abrirCom({ tb__lista_afastada: '1', tb__lista_zoom: '3' });
  ok(g3.two && !g3.errs, 'estava no 3: abre com 2');
  const gLixo = await abrirCom({ tb__lista_afastada: '1', tb__lista_zoom: 'lixo' });
  ok(gLixo.two && !gLixo.errs, 'nível estragado no aparelho: 2, sem erro');
  const gNorm = await abrirCom({ tb__lista_afastada: '0', tb__lista_zoom: '3' });
  ok(!gNorm.two && !gNorm.errs, 'guardado como "normal": 1 lista');

  const errs = [...A.errors];
  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====` + (errs.length ? '\nERROS DE PÁGINA: ' + errs.slice(0, 3).join(' | ').slice(0, 600) : ''));
  try { w.close(); } catch (e) {}
  process.exit(fail || errs.length ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); process.exit(2); });
