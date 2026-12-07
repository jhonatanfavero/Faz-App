// V40.53.0 — QUADROS NO CELULAR, NO JEITO DO TRELLO (pedido dele em 29/11, com fotos do quadro MKT no 1½: "o display
// está com muita informação, corta as listas e os textos dos cartões"). Escolhas dele nas fotos: "A: beiradinha" (uma
// lista e a beiradinha da próxima, ou 2 inteiras), a mãozinha de Agendar continua no cartão e "Sim, todas iguais" (as
// telas do Menu só com o ← em cima, sem a fileira de abas).
//   - o topo (← nome ⋯), a lista dos quadros, o ⋯ do quadro, o nome / número / ⋯ de cada lista;
//   - "+ Adicionar cartão" no fim da lista: só o nome (Enter adiciona e o campo fica aberto), como no PC;
//   - o cartão (nome, linha de baixo e a mãozinha; sem Mover e Apagar); a Ficha com Lista e Agendar.
// O arrastar (qualquer zoom, Arquivar/Excluir, a beirada) fica no test_v4091.js; o toque de verdade, no toque_listas.js.
// Uso: TZ='America/Sao_Paulo' node tests/test_v40530.js <repo> <dados-ficticios.json>
const fs = require('fs'), path = require('path');
const boot = require('./boot_app');
const REPO = process.argv[2], DADOS = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };
const T = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const EU = 'aaaaaaaa-1111-4111-8111-111111111111', ELA = 'bbbbbbbb-2222-4222-8222-222222222222';

(async () => {
  const A = await boot(REPO, DADOS.data), w = A.w, d = w.document, $ = A.$, ev = (x) => w.eval(x);
  const J = (x) => JSON.parse(ev('JSON.stringify(' + x + ')'));
  const shown = (id) => !!$(id) && !$(id).classList.contains('hidden');
  const sheetOpen = () => !$('list-sheet').classList.contains('translate-y-full');
  const tick = () => sleep(15);
  const title = () => T($('list-title'));
  const cols = () => [...d.querySelectorAll('#backlog-columns-wrapper > .bl-col')].map((c) => c.dataset.columnId);
  const col = (id) => d.querySelector(`#backlog-columns-wrapper > [data-column-id="${id}"]`);
  const card = (id) => d.querySelector(`[data-bl-card="${id}"]`);
  const idsOf = (c) => J(`backlogDb.filter((x) => getItemColumn(x) === '${c}').map((x) => x.id)`);
  const key = (el, k, extra) => { const e = new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, extra || {})); el.dispatchEvent(e); return e; };
  const QD = [
    { id: 'qd_home', nome: 'HOME SWEET HOME', dono: EU, souDono: true, listas: [], membros: [{ membro: EU, email: 'voce@email.com', papel: 'dono' }, { membro: ELA, email: 'ela@email.com', papel: 'membro' }] },
    { id: 'qd_mkt', nome: 'MKT', dono: EU, souDono: true, listas: [], membros: [{ membro: EU, email: 'voce@email.com', papel: 'dono' }] }
  ];
  const fake = (q) => ev(`window.__qdReal = window.__qdReal || window.fazQuadros; window.fazQuadros = Object.assign({}, window.__qdReal, { estado: () => ({ configurado: true, logado: true, off: false, uid: '${EU}', email: 'voce@email.com', quadros: ${JSON.stringify(q)}, carregado: ${q !== null} }), atualizar: () => Promise.resolve({ ok: true }) });`);

  console.log('A) O topo só com o ← (sem a fileira de abas) e o caminho Menu → Quadros → quadro:');
  ok(!$('list-tabs') && !d.querySelector('[id^="btn-list-"]') && !$('qb-tabs') && !$('backlog-column-head') && !$('backlog-column-dots') && !$('backlog-new-task-btn') && !$('backlog-zoom-menu') && !$('column-move-modal') && !$('hub-title'), 'saíram: as abas de cima, as abas dos quadros, o cabeçalho da lista, as bolinhas, o "+ Nova Tarefa", o menu da lupa e a janelinha do Mover');
  ev('openHub()'); await tick();
  ok(title() === 'Menu' && !shown('list-menu-btn') && shown('list-close-btn') && !shown('board-more-btn') && !shown('qb-new-btn'), 'Menu: o título "Menu" e o X');
  d.querySelector('#hub-grid [data-hub="backlog"]').click(); await tick();
  ok(title() === 'Quadros' && shown('qb-list-view') && !shown('backlog-list-view') && shown('list-menu-btn') && !shown('list-close-btn') && shown('qb-new-btn') && !shown('board-more-btn'), 'Quadros (do Menu): a lista dos quadros, com o ← e o "+ Quadro"');
  ok($('list-sheet').classList.contains('lt-full'), 'nos Quadros a tela vai de ponta a ponta (a beiradinha encosta na borda)');
  d.querySelector('#qb-rows .qbl-row[data-board=""]').click(); await tick();
  ok(title() === 'Pessoal' && !shown('qb-list-view') && shown('backlog-list-view') && shown('board-more-btn') && !shown('qb-new-btn') && cols().length === J('backlogColumnsDb.length'), 'tocou no Pessoal: o quadro, com o ← e o ⋯ (o nome do quadro em cima)');
  $('list-menu-btn').click(); await tick();
  ok(title() === 'Quadros' && shown('qb-list-view'), 'o ← do quadro volta pra lista dos quadros');
  $('list-menu-btn').click(); await tick();
  ok(title() === 'Menu' && shown('view-hub'), 'o ← da lista dos quadros volta pro Menu');
  for (const [tab, nome] of [['routines', 'Rotinas'], ['notes', 'Notas'], ['financial', 'Finanças'], ['goals', 'Metas'], ['assistant', 'Assistente']]) {
    ev(`hubGo('${tab}')`); await tick();
    const okTab = title() === nome && shown('list-menu-btn') && !shown('list-close-btn') && !shown('board-more-btn') && !$('list-sheet').classList.contains('lt-full');
    $('list-menu-btn').click(); await tick();
    ok(okTab && shown('view-hub'), `${nome}: o ← e "${nome}" em cima; o ← volta pro Menu`);
  }
  ev('closeAllSheets(); openListSheet()'); await tick();
  ok(sheetOpen() && title() === 'Pessoal' && shown('backlog-list-view'), 'aberta por dentro do app (openListSheet): direto no quadro da lista');
  ok(ev('navButton(document.getElementById("list-sheet"))') === null && ev('navBack()') === true && !sheetOpen(), '...e o voltar do celular fecha (volta pra onde veio)');

  console.log('\nB) A lista dos quadros:');
  ev("openHub(); hubGo('backlog')"); await tick();
  ok([...d.querySelectorAll('#qb-rows .qbl-row')].length === 1 && /Entre na sua conta/.test(T($('qb-rows'))), 'sem conta: só o Pessoal e o aviso de entrar na conta');
  $('qb-new-btn').click(); await tick();
  ok((w.__toasts || []).some((m) => /Entre na sua conta/.test(m)), '"+ Quadro" sem conta: pede pra entrar');
  ev(`backlogColumnsDb.push({ id: 'col_mk1', name: 'FEED NOVEMBRO', isDefault: false, createdAt: 2, quadroId: 'qd_mkt' }, { id: 'col_mk2', name: 'FEED DEZEMBRO', isDefault: false, createdAt: 3, quadroId: 'qd_mkt' }); saveBacklogColumns();
      backlogDb.push({ id: 'bl_mk1', title: 'SEMANA 16 A 20 NOV', columnId: 'col_mk1', color: '#b91c1c', microblocks: [] }, { id: 'bl_mk2', title: 'CARROSEL C FOTOS', columnId: 'col_mk1', microblocks: [{ title: 'Fotos', done: true }, { title: 'Vídeos', done: false }, { title: 'Legenda', done: false }], linkedNoteIds: [] }, { id: 'bl_mk3', title: 'VIDEO ENTREGA', columnId: 'col_mk2', microblocks: [] }); saveBacklog();`);
  fake(null); ev('renderBacklog()'); await tick();
  ok(/Carregando os quadros/.test(T($('qb-rows'))), 'com conta, antes de ler os quadros: "Carregando os quadros…"');
  fake(QD); ev('renderBacklog()'); await tick();
  const rows = [...d.querySelectorAll('#qb-rows .qbl-row')];
  ok(rows.map((r) => T(r.querySelector('.qbl-name'))).join('|') === 'Pessoal|HOME SWEET HOME|MKT', 'o Pessoal e cada quadro, na ordem');
  ok(/^Compartilhado · 2 pessoas · 0 listas$/.test(T(rows[1].querySelector('.qbl-sub'))) && rows[1].querySelector('.qbl-ico.sh .ph-users-three') && T(rows[2].querySelector('.qbl-sub')) === 'Só seu · 2 listas · 3 tarefas' && /^Suas listas sem quadro · \d+ listas · \d+ tarefas$/.test(T(rows[0].querySelector('.qbl-sub'))), 'cada um diz o que é e quantas listas e tarefas tem (' + T(rows[2].querySelector('.qbl-sub')) + ')');
  rows[2].click(); await tick();
  ok(title() === 'MKT' && cols().join() === 'col_mk1,col_mk2' && J('activeBoardId') === 'qd_mkt', 'tocou no MKT: só as listas dele');

  console.log('\nC) Cada lista e o cartão:');
  const h1 = col('col_mk1').querySelector('.zoom-col-head');
  ok(T(h1.querySelector('.bl-cname')) === 'FEED NOVEMBRO' && T(h1.querySelector('.zoom-col-count')) === '2' && !!h1.querySelector('.bl-cmore .ph-dots-three') && !!col('col_mk1').querySelector('.bl-foot .bl-add'), 'a lista: o nome, quantos cartões e o ⋯ em cima; o "+ Adicionar cartão" no fim');
  col('col_mk2').querySelector('.bl-cmore').click(); await tick();
  ok(shown('column-menu-modal') && T($('column-menu-title')) === 'FEED DEZEMBRO' && J('activeColumnId') === 'col_mk2' && T($('column-menu-pos')) === 'Posição 2 de 2', 'o ⋯ da lista abre o menu DELA (a posição, mudar de quadro, renomear, apagar)');
  ev('closeColumnMenu()'); await tick();
  const c1 = card('bl_mk1'), c2 = card('bl_mk2');
  ok(T(c1.querySelector('.bl-cn')) === 'SEMANA 16 A 20 NOV' && c1.classList.contains('card-painted') && c1.classList.contains('card-dark') && !c1.querySelector('.bl-card-sub'), 'cartão pintado: o nome (sem linha de baixo)');
  ok(T(c2.querySelector('.bl-card-sub')) === '1/3' && c2.querySelector('.bl-card-sub .ph-check-square') && /1 de 3 feitos/.test(c2.querySelector('.bl-sp').getAttribute('aria-label')), 'com checklist: "☑ 1/3" (feitos/total) embaixo do nome; o checklist não aparece no cartão');
  ok([...d.querySelectorAll('[data-bl-card]')].every((c) => c.querySelectorAll('button').length === 1 && c.querySelector('button.bl-hand')) && !d.querySelector('[data-bl-card] [onclick*="openMoveCardModal"], [data-bl-card] [onclick*="requestDeleteBacklog"]'), 'cada cartão só com a mãozinha (o Mover e o Apagar saíram)');
  c2.querySelector('.bl-hand').click(); await tick();
  ok(J('pendingIntent && pendingIntent.fromBacklogId') === 'bl_mk2' && !sheetOpen(), 'a mãozinha agenda (a tarefa vai pra mão e a tela fecha)');
  ev('cancelPendingTask(); openListSheet()'); await tick();
  const css = fs.readFileSync(path.join(REPO, 'style.css'), 'utf8');
  ok(/\.bl-two \.bl-hand, \.bl-ghost-two \.bl-hand \{ display: none; \}/.test(css) && /\.bl-two > \.bl-col \{ width: calc\(\(100% - 20px\) \/ 2\); \}/.test(css) && /\.bl-col \{[^}]*width: calc\(100% - 26px\)/.test(css), 'CSS: 1 lista = a largura menos a beiradinha da próxima; 2 = as duas inteiras, sem a mãozinha');
  ok(/\.bl-cn \{[^}]*font-size: 14px;[^}]*font-weight: 500;/.test(css) && /\.bl-two \.bl-cn, \.bl-ghost-two \.bl-cn \{ font-size: 12\.5px; \}/.test(css), 'CSS: letra menor que antes (14px, sem negrito; 12,5px com 2 listas)');

  console.log('\nD) "+ Adicionar cartão": só o nome, como no PC:');
  const n0 = idsOf('col_mk1').length;
  col('col_mk1').querySelector('.bl-add').click(); await tick();
  const ta = $('bl-add-input');
  ok(!!ta && col('col_mk1').querySelector('.bl-foot').contains(ta) && d.activeElement === ta && !col('col_mk1').querySelector('.bl-add'), 'tocou: o campo do nome aparece no fim da lista, com o cursor nele');
  ok(!!ta.closest('.bl-foot').querySelector('[data-voltar]') && ev('navButton(document.getElementById("list-sheet")).classList.contains("bl-comp-x")'), 'o X do campo é o que o voltar do celular toca primeiro');
  ta.value = '  VIDEO   NATAL   NO ATELIER  '; ta.dispatchEvent(new w.Event('input', { bubbles: true }));
  const ke = key(ta, 'Enter');
  const novo = J(`backlogDb[backlogDb.length - 1]`);
  ok(ke.defaultPrevented && novo.title === 'VIDEO NATAL NO ATELIER' && novo.columnId === 'col_mk1' && idsOf('col_mk1').length === n0 + 1 && idsOf('col_mk1')[n0] === novo.id, 'Enter: o cartão nasce no fim da lista (espaços sobrando tirados)');
  ok(!!card(novo.id) && T(col('col_mk1').querySelector('.zoom-col-count')) === String(n0 + 1) && $('bl-add-input') === ta && ta.value === '' && d.activeElement === ta, 'o cartão aparece e o número sobe, sem redesenhar: o mesmo campo, vazio e com o cursor (o teclado não desce)');
  ok(!('duration' in novo) && novo.tagId === null && JSON.stringify(novo.microblocks) === '[]', 'só o nome (sem duração, tag ou checklist; tocar no cartão edita)');
  ok(JSON.parse(A.L('tb_backlog_db')).some((x) => x.id === novo.id), 'gravado no aparelho');
  ta.value = 'Outro'; key(ta, 'Enter');
  const ids2 = idsOf('col_mk1');
  ok(ids2.length === n0 + 2 && J(`backlogDb.find((x) => x.id === '${ids2[ids2.length - 1]}').title`) === 'Outro' && new Set(ids2).size === ids2.length, 'outro em seguida: id diferente, também no fim');
  ta.value = '   '; key(ta, 'Enter');
  ok(idsOf('col_mk1').length === n0 + 2, 'nome vazio: não cria nada');
  ta.value = 'X'.repeat(2100); key(ta, 'Enter');
  ok(J(`backlogDb[backlogDb.length - 1].title.length`) === 2000 && ta.getAttribute('maxlength') === '2000', 'no máximo 2.000 letras, como a Ficha (V40.56.2: eram 60; 2.000 é o que a nuvem guarda)');
  ta.value = '<img src=x onerror=alert(1)>'; key(ta, 'Enter');
  const inj = J(`backlogDb[backlogDb.length - 1].id`);
  ok(!card(inj).querySelector('img') && T(card(inj).querySelector('.bl-cn')) === '<img src=x onerror=alert(1)>', 'nome com HTML aparece como texto');
  ta.value = 'rascunho'; ta.dispatchEvent(new w.Event('input', { bubbles: true }));
  col('col_mk2').querySelector('.bl-add').click(); await tick();
  ok(!col('col_mk1').querySelector('#bl-add-input') && !!col('col_mk1').querySelector('.bl-add') && col('col_mk2').contains($('bl-add-input')), 'abrir o de outra lista fecha este (um campo aberto por vez)');
  col('col_mk1').querySelector('.bl-add').click(); await tick();
  ok($('bl-add-input').value === 'rascunho', 'o que estava escrito volta (fechou sem querer)');
  key($('bl-add-input'), 'Escape'); await tick();
  ok(!$('bl-add-input') && !!col('col_mk1').querySelector('.bl-add'), 'Esc fecha');
  col('col_mk1').querySelector('.bl-add').click(); await tick();
  ok($('bl-add-input').value === '', 'fechou pelo Esc / X: o rascunho vai embora');
  $('bl-add-input').value = 'guardar'; $('bl-add-input').dispatchEvent(new w.Event('input', { bubbles: true }));
  ev('renderBacklog()'); await tick();
  ok(!!$('bl-add-input') && $('bl-add-input').value === 'guardar', 'redesenho do quadro (a nuvem) com o campo aberto: ele continua, com o texto');
  ev('navBack()'); await tick();
  ok(!$('bl-add-input') && sheetOpen(), 'o voltar do celular fecha só o campo');
  col('col_mk1').querySelector('.bl-add').click(); await tick();
  $('bl-add-input').value = 'na busca'; $('bl-add-input').dispatchEvent(new w.Event('input', { bubbles: true }));
  ev(`blSearchQ = 'semana'`); key($('bl-add-input'), 'Enter');
  const nb = J(`backlogDb[backlogDb.length - 1].id`);
  ev('renderBacklog()'); await tick();
  ok(!!card(nb) && J(`blSearchKeep.has('${nb}')`), 'criado durante a busca: continua na tela mesmo sem bater com ela');
  ev(`blSearchQ = ''; blSearchKeep = new Set(); blAddClose(); renderBacklog()`); await tick();
  ok(!$('bl-add-input'), '(fechado)');

  console.log('\nE) A Ficha: a Lista (no lugar do Mover) e o Agendar:');
  ev(`openBacklogForm('bl_mk3')`); await tick();
  ok(T($('bl-form-list-val')) === 'FEED DEZEMBRO' && !!d.querySelector('#backlog-form-view .fx-foot .fx-sched') && !!d.querySelector('#backlog-form-view .fx-foot .fx-save'), 'a Ficha mostra a Lista da tarefa, e o pé tem Agendar e Salvar');
  ev('blPickList()'); await tick();
  const hdrs = [...d.querySelectorAll('#fx-pick-list .fx-hdr')].map(T);
  ok(hdrs.join('|') === 'Pessoal|Quadro MKT' && d.querySelector('#fx-pick-list [data-fx-k="col_mk2"][aria-checked="true"]'), 'a folha da Lista: as listas separadas por quadro, a dela marcada');
  d.querySelector('#fx-pick-list [data-fx-k="col_mk1"]').click(); await tick();
  ok(T($('bl-form-list-val')) === 'FEED NOVEMBRO' && J(`backlogDb.find((x) => x.id === 'bl_mk3').columnId`) === 'col_mk2', 'escolheu: a linha muda (vale ao Salvar)');
  ev('saveBacklogForm()'); await tick();
  const l1 = idsOf('col_mk1');
  ok(l1[l1.length - 1] === 'bl_mk3' && !idsOf('col_mk2').includes('bl_mk3'), 'Salvar: a tarefa foi pro fim da outra lista');
  ev(`openBacklogForm('bl_mk3')`); await tick();
  $('backlog-input').value = 'VIDEO ENTREGA MED';
  d.querySelector('#backlog-form-view .fx-sched').click(); await tick();
  ok(J(`backlogDb.find((x) => x.id === 'bl_mk3').title`) === 'VIDEO ENTREGA MED' && J('pendingIntent && pendingIntent.fromBacklogId') === 'bl_mk3' && J('pendingIntent.title') === 'VIDEO ENTREGA MED' && !sheetOpen(), 'Agendar: salva o que mudou e põe a tarefa na mão');
  ev('cancelPendingTask(); openListSheet(); openBacklogForm()'); await tick();
  ok(T($('bl-form-list-val')) === J('backlogColumnsDb.find((c) => c.id === activeColumnId).name'), 'tarefa nova pela Ficha: a Lista começa na lista ativa');
  $('backlog-input').value = '';
  d.querySelector('#backlog-form-view .fx-sched').click(); await tick();
  ok(sheetOpen() && !J('pendingIntent') && (w.__toasts || []).slice(-1)[0] === 'A tarefa precisa de um nome.', 'Agendar sem nome: avisa e não agenda');
  $('backlog-input').value = 'Nova e já na mão';
  d.querySelector('#backlog-form-view .fx-sched').click(); await tick();
  const nm = J(`backlogDb.find((x) => x.title === 'Nova e já na mão') || null`);
  ok(!!nm && J('pendingIntent && pendingIntent.fromBacklogId') === nm.id, 'tarefa nova + Agendar: cria e põe na mão');
  ev('cancelPendingTask(); openListSheet()'); await tick();

  console.log('\nF) O ⋯ do quadro (o que ficava no topo):');
  ev("blOpenBoard('qd_mkt')"); await tick();
  $('board-more-btn').click(); await tick();
  const ks = () => [...d.querySelectorAll('#fx-pick-list [data-fx-k]')].map((b) => b.getAttribute('data-fx-k'));
  ok(T($('fx-pick-title')) === 'MKT' && /Quadro só seu · 2 listas/.test(T($('fx-pick-sub'))) && ks().join() === 'busca,z1,z2,nova,quadro,trazer,arq', 'MKT: buscar, 1 | 2 listas, nova lista, compartilhar o quadro, trazer uma lista e arquivados');
  d.querySelector('#fx-pick-list [data-fx-k="busca"]').click(); await sleep(90);
  ok(shown('bl-search-row') && $('fx-pick-modal').classList.contains('hidden'), '"Buscar nas listas" abre a busca');
  ev('closeBacklogSearch()');
  $('board-more-btn').click(); d.querySelector('#fx-pick-list [data-fx-k="nova"]').click(); await tick();
  ok(shown('column-name-modal') && T($('column-name-title')) === 'Nova Lista', '"Nova lista" pede o nome');
  ev('cancelColumnName()');
  $('board-more-btn').click(); d.querySelector('#fx-pick-list [data-fx-k="quadro"]').click(); await tick();
  ok(shown('board-modal'), '"Compartilhar o quadro" abre a janelinha do quadro (pessoas, nome, apagar)');
  ev('closeBoardModal()');
  $('board-more-btn').click(); d.querySelector('#fx-pick-list [data-fx-k="arq"]').click(); await tick();
  ok(!$('config-sheet').classList.contains('translate-y-full') && shown('config-archive-view') && $('config-back-btn').getAttribute('onclick') === 'blArchiveBack()', '"Arquivados" abre por cima do quadro');
  $('config-back-btn').click(); await tick();
  ok($('config-sheet').classList.contains('translate-y-full') && sheetOpen() && title() === 'MKT', 'o ← dos Arquivados volta pro quadro');
  ev("blShowBoards(); blOpenBoard('')"); await tick();
  $('board-more-btn').click(); await tick();
  ok(T($('fx-pick-title')) === 'Pessoal' && !ks().includes('quadro') && !ks().includes('trazer'), 'no Pessoal: sem compartilhar nem trazer (não é um quadro)');
  ev('fxPickClose()');
  ok(A.errors.length === 0, 'nenhum erro de página' + (A.errors.length ? ': ' + A.errors[0].slice(0, 200) : ''));
  try { w.close(); } catch (e) {}

  console.log('\nG) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (a partir da V40.53.1, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(5[3-9]|[6-9]\d)\.\d+$/.test(vNum) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8')) && new RegExp(`version: 'v${vRe}'`).test(fs.readFileSync(path.join(REPO, 'app.js'), 'utf8')), `v${vNum} (da V40.53.0 em diante) no sw.js, nos dois selos e no app.js`);

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); console.log(`\n==== RESULTADO: ${pass} passaram, ${fail + 1} falharam ====`); process.exit(1); });
