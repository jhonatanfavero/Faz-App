// V40.52.0 — quatro pedidos dele de 29/11, numa versão só:
//   1) TAREFAS SEM DURAÇÃO nos Quadros ("vamos deixar eles sem duração e não vamos deixar preenchido automaticamente");
//      a duração é pedida só quando a tarefa vai pra um horário da agenda (escolheu "Ao tocar no horário": a folha /
//      o popover "Quanto tempo?", com o que acontece em cada tempo: "até 10:30", "↓ empurra 2" ou "não cabe"). Na
//      sublista entra sem tempo. Os cartões ficam mais baixinhos ("tirando a duração os cartões vão ficar mais
//      estreitos"). No PC, o Agendar pede a Duração (começa vazia).
//   2) NOTAS NOS CARTÕES DAS LISTAS ("Nos dois"): a Ficha da tarefa (celular e PC) com Notas; vão junto pro bloco e
//      voltam com ele pra lista; o Editar do bloco no celular também com Notas. Nuvem: tarefas.linked_note_ids.
//   3) SEMANA EM JANELA ("PC e celular"): no PC, N dias a partir do dia de referência (N = o zoom), as setas andam N;
//      no celular, deslizar anda os dias da tela e a tira são 7 dias a partir do dia aberto (test_v40490/test_agenda_dias).
//   4) ARRASTAR OS ITENS DO CHECKLIST pra mudar a ordem (Rotinas e cartões; celular e PC), pela alcinha ⋮⋮.
// Uso: TZ='America/Sao_Paulo' node tests/test_v40520.js <repo> <dados-ficticios.json>
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const boot = require('./boot_app');
const { makeServer, makeCreateClient } = require('./mock_supabase');
const REPO = process.argv[2], DADOS = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const CORE = require(path.resolve(REPO, 'sync.js'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };
const T = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
async function waitFor(fn, ms = 8000, step = 40) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return true; } catch (e) {} await sleep(step); } return false; }
const EU = 'aaaaaaaa-1111-4111-8111-111111111111';

(async () => {
  const A = await boot(REPO, DADOS.data), w = A.w, d = w.document, $ = A.$, ev = (x) => w.eval(x);
  const J = (x) => JSON.parse(ev('JSON.stringify(' + x + ')'));
  const hid = (id) => $(id).classList.contains('hidden');
  const tick = () => sleep(12);
  const opts = () => [...d.querySelectorAll('#fx-pick-list [data-fx-k]')];
  const opt = (k) => opts().find((b) => b.getAttribute('data-fx-k') === k);
  const lastToast = () => (w.__toasts || []).slice(-1)[0] || '';
  const task = (id) => J(`backlogDb.find((t) => t.id === '${id}') || null`);
  const DAY = '2026-12-23';
  const blocks = () => J(`db.filter((b) => b.date === '${DAY}').sort((a, b) => a.startMin - b.startMin).map((b) => [b.id, b.startMin, b.duration])`);
  // grip: arrastar pela alcinha (o jsdom não mede: cada linha ganha 50 px de altura, uma embaixo da outra)
  const ckDrag = (boxSel, from, toY, cancel) => {
    const rows = [...d.querySelectorAll(boxSel + ' .fx-ckrow')];
    rows.forEach((r, i) => { r.getBoundingClientRect = () => ({ top: i * 50, bottom: i * 50 + 50, height: 50, left: 0, right: 300, width: 300 }); });
    const g = rows[from].querySelector('[data-ck-grip]'), y0 = from * 50 + 25;
    const pe = (type, y) => { const e = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientY: y, button: 0 }); g.dispatchEvent(e); };
    pe('pointerdown', y0); pe('pointermove', y0 + 10); pe('pointermove', toY); pe(cancel ? 'pointercancel' : 'pointerup', toY);
  };

  console.log('A) Celular: o cartão da Lista sem duração (e mais baixinho)');
  ev(`notesDb = [{ id: 'note_a', title: 'Medidas do lote', content: 'Frente 12 m', createdAt: 1 }, { id: 'note_b', title: '', content: 'Telefone do cartório 3333-4444 e o horário', createdAt: 2 }]; saveNotes();`);
  ev(`backlogDb.push({ id: 'bl_t1', title: 'Ligar pro cartório', columnId: 'col_geral', microblocks: [] },
      { id: 'bl_t2', title: 'Revisar a planta', columnId: 'col_geral', microblocks: [{ title: 'Cotas', done: false }, { title: 'Recuo', done: true }, { title: 'Enviar', done: false }], linkedNoteIds: ['note_a'] },
      { id: 'bl_t3', title: 'Tarefa antiga de 45', columnId: 'col_geral', microblocks: [], duration: 45 }); saveBacklog(); activeColumnId = 'col_geral';`);
  ev("openListSheet(); switchListTab('backlog');"); await tick();
  const card = (id) => d.querySelector(`[data-bl-card="${id}"]`);
  const head = (id) => card(id).firstElementChild;
  ok(!d.querySelector('[data-bl-card] .ph-clock') && ![...d.querySelectorAll('[data-bl-card]')].some((c) => /\d+m\b|\d+h\b/.test(T(c.querySelector('.bl-card-sub')))), 'nenhum cartão mostra duração (nem o "⏱ 30m")');
  ok(!card('bl_t1').querySelector('.bl-card-sub') && T(card('bl_t1').querySelector('.bl-cn')) === 'Ligar pro cartório', 'cartão sem checklist nem nota: só o nome (V40.53.0: e a mãozinha)');
  const sp = [...card('bl_t2').querySelectorAll('.bl-card-sub .bl-sp')];
  ok(sp.map(T).join('|') === '1/3|1' && sp[0].querySelector('.ph-check-square') && sp[1].querySelector('.ph-note-pencil'), 'com checklist e nota: "☑ 1/3" e "📝 1" embaixo do nome (V40.53.0: o checklist não aparece mais no cartão)');
  ok(/^\d+ ite(m|ns)$/.test(T($('list-btn-count'))) && !$('list-btn-time'), 'o botão da Lista: só quantas ("' + T($('list-btn-count')) + '"), sem o total de horas');

  console.log('\nB) Celular: a Ficha da tarefa (sem Duração; com Notas)');
  ev("openBacklogForm('bl_t2')"); await tick();
  ok(!$('bl-form-dur-label') && !/Duração/.test(T($('backlog-form-view').querySelector('.fx-card'))), 'a Ficha não tem mais a linha Duração');
  ok(!hid('bl-form-notes-wrap') && [...$('bl-form-notes').querySelectorAll('[data-note]')].map(T).join() === 'Medidas do lote', 'as Notas da tarefa: "Medidas do lote"');
  ev('fxNoteLink("task")'); await tick();
  ok(!hid('fx-pick-modal') && T($('fx-pick-title')) === 'Vincular nota' && opts().map((b) => b.getAttribute('data-fx-k')).join() === '__new,note_b' && T(opt('note_b')) === 'Telefone do cartório 3333-4444 e o horár…', '"Vincular nota": a folha com "Nova nota" e as que ainda não estão nela (sem título: o começo do texto)');
  opt('note_b').click(); await tick();
  ok(J("backlogDb.find((t) => t.id === 'bl_t2').linkedNoteIds").join() === 'note_a,note_b' && $('bl-form-notes').querySelectorAll('[data-note]').length === 2 && lastToast() === 'Nota vinculada!', 'tocou: vinculou na hora (sem o Salvar) e a lista mostra as 2');
  ev("viewLinkedNote('bl_t2', 'note_a')"); await tick();
  ok(!hid('linked-note-view-modal') && T($('linked-note-view-title')) === 'Medidas do lote', 'tocar numa nota abre ela (ler, Editar, Desvincular)');
  ev('unlinkNoteFromBlock()'); await tick();
  ok(J("backlogDb.find((t) => t.id === 'bl_t2').linkedNoteIds").join() === 'note_b' && hid('linked-note-view-modal') && $('bl-form-notes').querySelectorAll('[data-note]').length === 1 && !$('overlay').classList.contains('opacity-0'), 'Desvincular: sai da tarefa (a Ficha continua aberta, com o fundo)');
  // arrastar o checklist: Cotas (0) pra baixo do Recuo (1)
  ckDrag('#bl-form-microblocks', 0, 80);
  ok(J('currentBlMicroblocks').map((m) => m.title).join() === 'Recuo,Cotas,Enviar' && [...d.querySelectorAll('#bl-form-microblocks .bl-mb-input')].map((i) => i.value).join() === 'Recuo,Cotas,Enviar', 'arrastar "Cotas" pela alcinha pra baixo do "Recuo": a ordem muda na Ficha');
  ckDrag('#bl-form-microblocks', 2, 10, true);
  ok(J('currentBlMicroblocks').map((m) => m.title).join() === 'Recuo,Cotas,Enviar', 'arrasto cancelado pelo sistema (pointercancel): a ordem fica');
  ev('saveBacklogForm()'); await tick();
  ok(task('bl_t2').microblocks.map((m) => m.title + (m.done ? '*' : '')).join() === 'Recuo*,Cotas,Enviar' && task('bl_t2').duration === undefined, 'Salvar: grava a ordem nova (o feito vai junto com o item) e continua sem duração');
  ev("openBacklogForm('bl_t3')"); await tick(); $('backlog-input').value = 'Tarefa antiga (editada)'; ev('saveBacklogForm()'); await tick();
  ok(task('bl_t3').title === 'Tarefa antiga (editada)' && task('bl_t3').duration === 45, 'editar uma tarefa que tinha duração não mexe nela (fica guardada, sem uso)');
  ev('openBacklogForm()'); await tick();
  ok(hid('bl-form-notes-wrap'), 'Nova tarefa: sem a seção Notas (só depois de existir)');
  $('backlog-input').value = 'Tarefa nova sem tempo'; ev('saveBacklogForm()'); await tick();
  ok(J("backlogDb.find((t) => t.title === 'Tarefa nova sem tempo')").duration === undefined, 'tarefa nova nasce sem duração');

  console.log('\nC) Celular: a mão sem duração e o "Quanto tempo?"');
  const per0 = ev('JSON.stringify(periodsDb)');
  ev(`periodsDb = []; activeDateObj = new Date(2026, 11, 23); db = db.filter((b) => b.date !== '${DAY}');
      [['f_x1', 540, 60], ['f_x2', 600, 30], ['f_x3', 660, 60], ['f_x4', 1380, 50]].forEach(([id, s, du]) => db.push({ id, type: 'focus', title: id.toUpperCase(), startMin: s, duration: du, date: '${DAY}', microblocks: [], completed: false, theme: 'focus', tagId: null, linkedNoteIds: [], expanded: false }));
      saveDb(); closeAllSheets(); renderTimeline();`);
  ev("scheduleBacklogItem('bl_t2')"); await tick();
  ok(J('pendingIntent.duration') === null && J('pendingIntent.linkedNoteIds').join() === 'note_b' && ev('handAsks()') === true, 'Agendar: a tarefa vai pra mão sem duração (e leva as notas dela)');
  ok(hid('floating-durs') && !hid('floating-ask') && /O tempo você escolhe ao tocar no horário/.test(T($('floating-ask'))), 'a faixa da mão sem os botões de tempo: "O tempo você escolhe ao tocar no horário"');
  const field = (st) => [...d.querySelectorAll('#blocks-container .block-item')].find((e) => e.classList.contains('bg-hatched') && Math.abs(parseFloat(e.style.top) - (ev(`tlY(${st})`) + 1)) < 2);
  const f1030 = field(630);
  ok(!!f1030 && f1030.classList.contains('animate-pulse-drop'), 'o vago de 30 min (10:30–11:00) pisca: dá pra tocar (com o menor tempo, 5 min)');
  f1030.click(); await tick();
  const dopt = () => [...d.querySelectorAll('#fx-pick-list .fx-dopt')].map((b) => b.getAttribute('data-fx-k') + ':' + b.classList[1] + ':' + T(b.querySelector('span')));
  ok(!hid('fx-pick-modal') && T($('fx-pick-title')) === 'Quanto tempo?' && T($('fx-pick-sub')) === 'Qua 23/12 · começa às 10:30' && $('fx-pick-list').classList.contains('fx-dgrid'), 'tocar no vago abre a folha "Quanto tempo?" ("' + T($('fx-pick-sub')) + '")');
  ok(dopt().join(' | ') === '5:ok:até 10:35 | 10:ok:até 10:40 | 15:ok:até 10:45 | 30:ok:até 11:00 | 45:push:↓ empurra 1 | 60:push:↓ empurra 1 | 90:push:↓ empurra 1 | 120:push:↓ empurra 1 | 180:push:↓ empurra 1', 'os 9 tempos e o que acontece em cada: ' + dopt().join(' | '));
  ok(J('db.length') && blocks().length === 4 && !!task('bl_t2'), 'abrir a folha não muda nada ainda');
  opt('45').click(); await tick();
  const placed = J(`db.find((b) => b.date === '${DAY}' && b.title === 'Revisar a planta')`);
  ok(placed && placed.startMin === 630 && placed.duration === 45 && J('pendingIntent') === null && !task('bl_t2'), 'escolheu 45 min: entra às 10:30 com 45 min e sai da Lista');
  ok(J(`db.find((b) => b.id === 'f_x3').startMin`) === 675 && placed.linkedNoteIds.join() === 'note_b' && placed.microblocks.map((m) => m.title).join() === 'Recuo,Cotas,Enviar', 'o de baixo (11:00) desceu só o necessário (11:15); as notas e o checklist foram junto');
  ok(J('undoStack[undoStack.length - 1].label') === 'Encaixada · 1 bloco desceu', 'um passo só no Desfazer ("' + J('undoStack[undoStack.length - 1].label') + '")');
  ev('fazUndo()'); await tick();
  ok(!!task('bl_t2') && J(`db.find((b) => b.id === 'f_x3').startMin`) === 660 && blocks().length === 4, 'Desfazer: a tarefa volta pra Lista e o bloco de baixo volta pro lugar');
  // fim do dia: o que não cabe fica apagado e só avisa
  ev("scheduleBacklogItem('bl_t1')"); await tick();
  field(1430).click(); await tick();
  ok(dopt().slice(0, 3).join(' | ') === '5:ok:até 23:55 | 10:ok:até 24:00 | 15:nao:não cabe' && opt('180').getAttribute('aria-disabled') === 'true', 'no fim do dia (23:50): 5 e 10 min cabem; do 15 em diante "não cabe" (apagados)');
  opt('30').click(); await tick();
  ok(!hid('fx-pick-modal') && lastToast() === 'Não cabe aqui: escolha menos tempo 👇' && J('pendingIntent.title') === 'Ligar pro cartório', 'tocar num "não cabe": só avisa, a folha fica aberta e a tarefa na mão');
  opt('10').click(); await tick();
  ok(J(`db.find((b) => b.date === '${DAY}' && b.title === 'Ligar pro cartório')`).startMin === 1430 && J(`db.find((b) => b.date === '${DAY}' && b.title === 'Ligar pro cartório')`).duration === 10, 'escolheu 10 min: entra às 23:50');
  ev('fazUndo()'); await tick();
  // o "↓" entre blocos colados (10:00): tudo empurra
  ev("scheduleBacklogItem('bl_t1')"); await tick();
  const pill = [...d.querySelectorAll('#blocks-container .tl-push')].find((p) => p.dataset.pushStart === '600');
  ok(!!pill, 'entre os blocos colados (10:00) aparece o "↓"');
  pill.click(); await tick();
  ok(dopt().every((x) => /:push:↓ empurra \d/.test(x)) && T($('fx-pick-sub')) === 'Qua 23/12 · começa às 10:00', 'tocar no "↓" abre a folha às 10:00, com todo tempo empurrando os de baixo');
  ev('fxPickClose(); cancelPendingTask()'); await tick();
  // com Períodos: a parte tocada aparece na linha de cima
  ev(`periodsDb = ${per0}; renderTimeline();`);
  ev("scheduleBacklogItem('bl_t1')"); await tick();
  const tarde = d.querySelector('#blocks-container .tl-pz[data-per-name="Tarde"]');
  ok(!!tarde && tarde.dataset.perStart === '720' && T(tarde) === 'Tarde · 12:00', 'com Períodos: as partes do vago, sem "empurra" nem "não cabe" (o tempo ainda não foi escolhido)');
  tarde.click(); await tick();
  ok(T($('fx-pick-sub')) === 'Qua 23/12 · Tarde · começa às 12:00' && dopt()[8] === '180:ok:até 15:00', 'tocar na Tarde: "Qua 23/12 · Tarde · começa às 12:00"');
  ev('fxPickClose(); cancelPendingTask()'); await tick();
  // a mão de antes (rotina, +, cópia) continua com a duração dela
  ev(`taskToClone = db.find((b) => b.id === 'f_x2'); cloneManual();`); await tick();
  ok(J('pendingIntent.duration') === 30 && !hid('floating-durs') && hid('floating-ask'), 'a mão do Copiar continua com a duração dele (e os botões de tempo)');
  ev('cancelPendingTask()'); await tick();

  console.log('\nD) Celular: sublista, Voltar pra lista e apagar nota');
  ev(`db.push({ id: 'f_sub', type: 'focus', title: 'Pendências', startMin: 900, duration: 60, date: '${DAY}', microblocks: [], completed: false, theme: 'focus', tagId: null, linkedNoteIds: [], expanded: false, cards: [] }); saveDb(); renderTimeline();`);
  ev("scheduleBacklogItem('bl_t2')"); await tick();
  ev("dropIntoSublist('f_sub')"); await tick();
  ok(!hid('goal-confirm-modal') && /1 nota vinculada/.test(T($('goal-confirm-modal'))) && J("db.find((b) => b.id === 'f_sub').cards").length === 0, 'tarefa com nota entrando na sublista: pergunta antes (cartão de sublista não tem nota)');
  $('goal-confirm-btn').click(); await tick();
  const sc = J("db.find((b) => b.id === 'f_sub').cards");
  ok(sc.length === 1 && sc[0].title === 'Revisar a planta' && sc[0].duration === undefined && !task('bl_t2'), 'confirmou: entrou na sublista sem duração e saiu da Lista');
  // arrastar o checklist do cartão da sublista
  ev("openSublistCard('f_sub', '" + sc[0].id + "', { stopPropagation() {} })"); await tick();
  ckDrag('#sub-card-mbs', 2, 10);
  ok(J('subCardEdit.mbs').map((m) => m.title).join() === 'Enviar,Recuo,Cotas', 'no cartão da sublista: arrastar o 3º item pro topo');
  ev('saveSubCard()'); await tick();
  ok(J("db.find((b) => b.id === 'f_sub').cards[0].microblocks").map((m) => m.title).join() === 'Enviar,Recuo,Cotas', 'Salvar grava a ordem nova no cartão');
  // bloco com nota volta pra lista com ela
  ev(`db.find((b) => b.id === 'f_x2').linkedNoteIds = ['note_a']; saveDb(); deletingTaskId = 'f_x2'; moveToBacklog();`); await tick();
  const back = J('backlogDb[backlogDb.length - 1]');
  ok(back.title === 'F_X2' && back.linkedNoteIds.join() === 'note_a', '"Mover pra Lista": a tarefa volta com a nota do bloco');
  ev("deleteNote('note_a')"); await tick();
  ok(!J('backlogDb').some((t) => (t.linkedNoteIds || []).includes('note_a')), 'apagar a nota tira ela das tarefas também (como dos blocos)');

  console.log('\nE) Celular: Notas no Editar do bloco; arrastar o checklist da rotina');
  ev("openEditModal('f_x1')"); await tick();
  ok(!hid('edit-task-modal') && T($('edit-notes')) === 'Nenhuma nota vinculada.' && /Vincular nota/.test(T($('edit-task-modal'))), 'o Editar do bloco tem a seção Notas ("Nenhuma nota vinculada.")');
  ev('fxNoteLink("block")'); await tick();
  ok($('fx-pick-modal').style.zIndex === '70' && $('overlay').style.zIndex === '65', 'a folha sobe por cima do Editar (70, com o fundo no 65)');
  opt('note_b').click(); await tick();
  ok(J("db.find((b) => b.id === 'f_x1').linkedNoteIds").join() === 'note_b' && T($('edit-notes')) === 'Telefone do cartório 3333-4444 e o horár…', 'vinculou no bloco, na hora');
  ev("viewLinkedNote('f_x1', 'note_b')"); await tick();
  ok($('linked-note-view-modal').style.zIndex === '70' && $('overlay').style.zIndex === '65', 'abrir a nota pelo Editar: por cima dele');
  ev('closeLinkedNoteView()'); await tick();
  ok(!hid('edit-task-modal') && $('overlay').style.zIndex === '' && !$('overlay').classList.contains('opacity-0'), 'fechou a nota: o Editar continua, com o fundo escuro atrás dele');
  ev('cancelEdit()'); await tick();
  const rt = J('routinesDb[0]');
  ev(`routinesDb[0].microblocks = [{ title: 'Alongar' }, { title: 'Correr' }, { title: 'Banho' }]; saveRoutinesDb(); openRoutineForm(routinesDb[0].id);`); await tick();
  ok(d.querySelectorAll('#rt-form-microblocks [data-ck-grip]').length === 3 && !d.querySelector('#rt-form-microblocks .fx-bul'), 'a rotina: a alcinha ⋮⋮ no lugar do pontinho');
  ckDrag('#rt-form-microblocks', 0, 140);
  ok([...d.querySelectorAll('#rt-form-microblocks .rt-mb-input')].map((i) => i.value).join() === 'Correr,Banho,Alongar', 'arrastar "Alongar" pro fim');
  ev('saveRoutine()'); await tick();
  ok(J(`routinesDb.find((r) => r.id === '${rt.id}').microblocks`).map((m) => m.title).join() === 'Correr,Banho,Alongar', 'Salvar grava a ordem nova da rotina');
  const css = fs.readFileSync(path.join(REPO, 'style.css'), 'utf8');
  ok(/\.fx-grip \{[^}]*touch-action: none/.test(css) && /\.fx-dgrid \{ display: grid; grid-template-columns: repeat\(3/.test(css), 'CSS: a alcinha não deixa a tela rolar ao arrastar; a grade do "Quanto tempo?" com 3 por linha');
  ok(A.errors.length === 0, 'sem erro no celular' + (A.errors.length ? ': ' + A.errors[0] : ''));

  console.log('\nF) PC: cartão sem duração, Notas na tarefa, o Agendar com a Duração');
  const S = makeServer();
  S.addUser('eu@teste.com', 'senha123', EU);
  const DJ = (k) => JSON.parse(DADOS.data[k]);
  const p0 = CORE.plan({ local: { tarefas: DJ('tb_backlog_db'), listas: DJ('tb_backlog_columns'), tags: DJ('tb_tags_db'), blocos: DJ('tb_master_db'), rotinas: DJ('tb_routines_db'), notas: DJ('tb_notes_db'), financas: DJ('tb_financial_db') }, base: null, remote: {}, firstSync: true });
  for (const k of CORE.KINDS) for (const row of (p0.push[k] || [])) S.tables[k].set(EU + '|' + row.id, { ...row, user_id: EU, updated_at: new Date(Date.now() + ++S.clock).toISOString() });
  S.storedSession = { access_token: 'tok', user: { id: EU, email: 'eu@teste.com', user_metadata: { faz_hours: [7, 24] } } };
  const errors = [], vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', (...a) => { const msg = a.map(String).join(' '); if (!msg.startsWith('[Faz kanban]')) errors.push(msg); });
  let page = fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8');
  const inline = ['faz-config.js', 'metas.js', 'assistente.js', 'sync.js'].map((f) => '<script>' + (f === 'sync.js' ? 'window.FAZ_SYNC_CORE_ONLY = true;' : '') + fs.readFileSync(path.join(REPO, f), 'utf8') + '</script>').join('');
  page = page.replace(/<script src="[^"]*"><\/script>/g, '').replace('<head>', '<head><script>window.tailwind = {};</script>' + inline);
  const dom = new JSDOM(page, {
    url: 'https://jhonatanfavero.github.io/Faz-App/kanban.html', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(cw) {
      const RD = cw.Date, FIX = new RD(2026, 10, 16, 10, 20, 0).getTime();
      let n = 0;
      cw.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(FIX + n); } static now() { return FIX + (n += 7); } };
      cw.supabase = { createClient: makeCreateClient(S) };
      cw.CSS = cw.CSS || {}; cw.CSS.escape = cw.CSS.escape || ((s) => String(s).replace(/["\\]/g, '\\$&'));
      cw.HTMLElement.prototype.scrollIntoView = function () {};
      cw.HTMLElement.prototype.scrollTo = function () {};
    },
  });
  const cw = dom.window, cd = cw.document, Q = (id) => cd.getElementById(id);
  const click = (el) => el.dispatchEvent(new cw.MouseEvent('click', { bubbles: true, cancelable: true, clientX: 400, clientY: 300 }));
  const change = (el, v) => { el.value = v; el.dispatchEvent(new cw.Event('change', { bubbles: true })); };
  const vis = (id) => !Q(id).classList.contains('hidden');
  const row = (k, id) => S.get(k, EU, id);
  await waitFor(() => cd.querySelectorAll('#columns .card').length > 0, 8000);
  ok(!cd.querySelector('#columns .card .ph-clock') && ![...cd.querySelectorAll('#columns section.col header')].some((h) => /planejad/.test(h.textContent)), 'os cartões e os cabeçalhos das listas sem duração (nem "planejados")');
  const notes = S.alive('notas', EU);
  const tk = S.alive('tarefas', EU).find((t) => !t.archived && (t.microblocks || []).length >= 2);
  click(cd.querySelector(`#columns .card[data-id="${tk.id}"]`)); await sleep(30);
  ok(vis('modal-task') && !vis('f-dur-wrap') && vis('f-notes-wrap') && /Nenhuma nota vinculada/.test(T(Q('f-notes'))), 'o cartão da tarefa: sem a linha Duração; com Notas ("Nenhuma nota vinculada.")');
  click(Q('f-note-link')); await sleep(20);
  click(cd.querySelector(`#f-note-opts [data-note-pick="${notes[0].id}"]`));
  await waitFor(() => (row('tarefas', tk.id).linked_note_ids || []).length === 1);
  ok(JSON.stringify(row('tarefas', tk.id).linked_note_ids) === JSON.stringify([notes[0].id]) && cd.querySelectorAll('#f-notes [data-note-open]').length === 1, 'vincular uma nota à tarefa: vai pra nuvem na hora (tarefas.linked_note_ids)');
  // arrastar o checklist (pela alcinha)
  const titles0 = tk.microblocks.map((m) => m.title);
  const rowsPc = [...cd.querySelectorAll('#f-mbs .fx-ckrow')];
  rowsPc.forEach((r, i) => { r.getBoundingClientRect = () => ({ top: i * 50, bottom: i * 50 + 50, height: 50, left: 0, right: 300, width: 300 }); });
  const gp = rowsPc[0].querySelector('[data-ck-grip]');
  ['pointerdown', 'pointermove', 'pointerup'].forEach((t, i) => gp.dispatchEvent(new cw.MouseEvent(t, { bubbles: true, cancelable: true, button: 0, clientY: [25, 85, 85][i] })));
  ok([...cd.querySelectorAll('#f-mbs [data-mb-title]')].map((x) => x.value).join('|') === [titles0[1], titles0[0]].concat(titles0.slice(2)).join('|'), 'PC: arrastar o 1º item do checklist pra baixo do 2º');
  click(Q('f-save'));
  await waitFor(() => (row('tarefas', tk.id).microblocks || [])[0].title === titles0[1]);
  ok(row('tarefas', tk.id).microblocks.map((m) => m.title).join('|') === [titles0[1], titles0[0]].concat(titles0.slice(2)).join('|'), 'Salvar grava a ordem nova na nuvem');
  // Agendar
  click(cd.querySelector(`#columns .card[data-id="${tk.id}"] [data-sched]`)); await sleep(30);
  ok(vis('f-sched') && Q('f-sched-dur').value === '' && /Escolha quanto tempo/.test(T(Q('f-sched-info'))), 'Agendar: a Duração começa vazia ("' + T(Q('f-sched-info')) + '")');
  change(Q('f-sched-date'), '2026-11-25'); change(Q('f-sched-time'), '10:00');
  click(Q('f-sched-ok')); await sleep(30);
  ok(!row('tarefas', tk.id).deleted && /Escolha quanto tempo/.test(T(Q('toast'))), 'sem a duração, "Colocar na agenda" só pede ela');
  change(Q('f-sched-dur'), '45');
  ok(/das 10:00 às 10:45/.test(T(Q('f-sched-info'))), 'escolheu 45 min: "' + T(Q('f-sched-info')) + '"');
  click(Q('f-sched-ok'));
  await waitFor(() => row('tarefas', tk.id).deleted === true);
  const nb = S.alive('blocos', EU).find((b) => b.title === tk.title && b.date === '2026-11-25');
  ok(nb && nb.start_min === 600 && nb.duration === 45 && JSON.stringify(nb.linked_note_ids) === JSON.stringify([notes[0].id]), 'agendou: o bloco com os 45 min e a nota da tarefa');

  console.log('\nG) PC: a mão sem duração e o "Quanto tempo?"');
  const t2 = S.alive('tarefas', EU).find((t) => !t.archived && !t.deleted);
  click(Q('tab-listas')); await sleep(30);
  click(cd.querySelector(`#columns .card[data-id="${t2.id}"] [data-hand]`)); await sleep(40);
  ok(vis('ag-place') && /o tempo você escolhe ao clicar no horário/.test(T(Q('ag-place-meta'))), 'a mão: "· o tempo você escolhe ao clicar no horário"');
  const gap = cd.querySelector('#ag-cols .ag-gap[data-gap-day="2026-11-18"]');
  click(gap); await waitFor(() => vis('ag-dur-pop'));
  const pcOpts = () => [...cd.querySelectorAll('#ag-dur-grid .ag-dur-opt')].map((b) => b.dataset.dur + ':' + b.classList[1]);
  ok(vis('ag-dur-pop') && /começa às/.test(T(Q('ag-dur-sub'))) && pcOpts().length === 9 && cd.querySelector('#ag-dur-grid .ag-dur-opt b').textContent === '5 min', 'clicar no "Colocar às" abre o popover "Quanto tempo?" ali (' + T(Q('ag-dur-sub')) + '; ' + pcOpts().join(' ') + ')');
  const st2 = +gap.dataset.gapStart, nBl = S.alive('blocos', EU).length;
  click(cd.querySelector('#ag-dur-grid [data-dur="30"]'));
  await waitFor(() => row('tarefas', t2.id).deleted === true);
  const nb2 = S.alive('blocos', EU).find((b) => b.title === t2.title && b.date === '2026-11-18');
  ok(nb2 && nb2.start_min === st2 && nb2.duration === 30 && !vis('ag-dur-pop') && !vis('ag-place') && S.alive('blocos', EU).length === nBl + 1, 'escolheu 30 min: colocou e soltou a mão');
  // não cabe: só avisa
  const t3 = S.alive('tarefas', EU).find((t) => !t.archived && !t.deleted);
  click(Q('tab-listas')); await sleep(30);
  click(cd.querySelector(`#columns .card[data-id="${t3.id}"] [data-hand]`)); await sleep(40);
  click(cd.querySelector('#ag-cols .ag-day-btn[data-day="2026-11-18"]')); await sleep(40);
  Q('ag-timeline').dispatchEvent(new cw.MouseEvent('click', { bubbles: true, clientX: 400, clientY: 3.2 * (23 * 60 + 50 - 420) }));
  await waitFor(() => vis('ag-dur-pop'));
  ok(/começa às 23:50/.test(T(Q('ag-dur-sub'))) && cd.querySelector('#ag-dur-grid [data-dur="15"]').classList.contains('nao') && cd.querySelector('#ag-dur-grid [data-dur="10"]').classList.contains('ok'), 'às 23:50: 10 min cabe, 15 em diante "não cabe"');
  click(cd.querySelector('#ag-dur-grid [data-dur="60"]')); await sleep(20);
  ok(vis('ag-dur-pop') && /Não cabe aqui/.test(T(Q('toast'))) && !row('tarefas', t3.id).deleted, 'clicar num "não cabe": avisa e o popover fica aberto');
  cd.body.dispatchEvent(new cw.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok(!vis('ag-dur-pop') && vis('ag-place'), 'Esc fecha o popover (a tarefa continua na mão)');
  click(Q('ag-place-cancel'));

  console.log('\nH) PC: a Semana em janela de N dias');
  Object.defineProperty(Q('board'), 'clientWidth', { get: () => 1440, configurable: true }); // (o jsdom não mede: a tela de 1440 px)
  Object.defineProperty(Q('ag-week'), 'clientWidth', { get: () => 1440, configurable: true });
  click(cd.querySelector('.ag-view[data-view="week"]')); click(Q('ag-today')); await sleep(30);
  const days = () => [...cd.querySelectorAll('#ag-cols .ag-list')].map((l) => l.dataset.day.slice(5)).join(' ');
  ok(days() === '11-16 11-17 11-18 11-19 11-20 11-21 11-22' && T(Q('ag-label')) === '16 a 22 de nov', 'Hoje (segunda 16): 7 dias a partir de hoje');
  click(Q('zoom-in')); await sleep(20);
  const n1 = cd.querySelectorAll('#ag-cols .ag-list').length;
  for (let i = 0; i < 6 && cd.querySelectorAll('#ag-cols .ag-list').length > 3; i++) { click(Q('zoom-in')); await sleep(10); }
  ok(cd.querySelectorAll('#ag-cols .ag-list').length === 3 && days() === '11-16 11-17 11-18' && !Q('ag-cols').classList.contains('zoomed') && n1 === 6, '+ no zoom: menos dias na janela (6, ..., 3), sem rolar pro lado');
  click(Q('ag-next')); await sleep(20);
  ok(days() === '11-17 11-18 11-19' && T(Q('ag-label')) === '17 a 19 de nov', 'a seta anda um dia (17 a 19; V40.53.2, eram os 3 da tela)');
  cd.body.dispatchEvent(new cw.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  ok(days() === '11-18 11-19 11-20', 'a seta do teclado também (18 a 20)');
  click(Q('zoom-reset')); await sleep(20);
  ok(cd.querySelectorAll('#ag-cols .ag-list').length === 7 && days().startsWith('11-18'), 'voltar ao normal: 7 dias, a partir do mesmo dia');
  ok(/V40\.52\.0: "QUANTO TEMPO\?"/.test(page) && /V40\.52\.0 — SEMANA EM JANELA DE DIAS/.test(page) && /V40\.52\.0: ARRASTAR OS ITENS DO CHECKLIST/.test(page), 'os comentários da V40.52.0 no kanban.html');
  ok(errors.length === 0, 'sem erro no PC' + (errors.length ? ': ' + errors[0].slice(0, 300) : ''));
  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO NO TESTE:', e); process.exit(1); });
