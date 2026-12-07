// V40.56.2 — SEM LIMITE DE LETRAS NOS CARTÕES (o teto, que ninguém vê, é o da nuvem: 2.000).
// Pedido dele em 07/12 (09h46): "deixa sem limite de caracteres pra preencher nos cartões". Até a V40.56.1, o nome da
// tarefa e o "+ Adicionar cartão" do celular paravam em 60 letras, o cartão da sublista e o checklist do PC em 200 e o
// nome no PC em 500. A) os campos do celular; B) salvar nomes compridos em cada caminho; C) o nome que cresce e quebra a
// linha (Enter, quebra colada); D) a nuvem e o PC; E) a versão.
// Uso: TZ='America/Sao_Paulo' node tests/test_v40562.js <repo> <dados-ficticios.json>
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const boot = require('./boot_app');
const { makeServer, makeCreateClient } = require('./mock_supabase');
const REPO = process.argv[2], DADOS = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };
async function waitFor(fn, ms = 4000, step = 30) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return true; } catch (e) {} await sleep(step); } return false; }
// texto comprido de verdade (com palavras), de n letras
const longo = (n, tag) => { let s = (tag || 'Cartão') + ':'; const w = ['revisar', 'contrato', 'do', 'cliente', 'e', 'mandar', 'a', 'proposta', 'com', 'os', 'valores', 'novos']; let i = 0; while (s.length < n) s += ' ' + w[i++ % w.length]; return s.slice(0, n).trim().padEnd(n, 'x'); };

(async () => {
  const server = makeServer();
  const UID = '56256256-2562-4562-8562-562562562562', EMAIL = 'cartoes@teste.com';
  const B = await boot(REPO, DADOS.data, { server }), { w, $ } = B, d = w.document, ev = (x) => w.eval(x);
  const J = (x) => JSON.parse(ev('JSON.stringify(' + x + ')'));
  const nat = Object.getOwnPropertyDescriptor(w.HTMLTextAreaElement.prototype, 'value');
  const key = (el, k, type = 'keypress') => el.dispatchEvent(new w.KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));

  // ======================================================================================================
  console.log('A) Os campos dos cartões no celular:');
  const nomes = { 'task-input': 'o + da agenda', 'backlog-input': 'a tarefa das Listas', 'edit-task-title': 'o Editar do bloco', 'sub-card-title': 'o cartão da sublista' };
  for (const [id, onde] of Object.entries(nomes)) {
    const el = $(id);
    ok(el && el.tagName === 'TEXTAREA' && el.classList.contains('fx-name') && el.getAttribute('rows') === '1' && el.maxLength === 2000, `${onde}: o nome é um campo que cresce e quebra a linha (textarea), até 2.000 letras`);
  }
  ok($('sub-card-mb-new').maxLength === 2000, 'o item novo do checklist do cartão da sublista: até 2.000 (era 200)');
  ok($('note-title-input').maxLength === 500, 'o título da nota no celular: 500, como no PC e na nuvem (era sem teto e passar disso travava a nuvem)');
  ok(ev('CARD_TXT_MAX') === 2000, 'o teto do texto de um cartão é 2.000, o da nuvem (tarefas.title e blocos.title)');
  const css = fs.readFileSync(path.join(REPO, 'style.css'), 'utf8');
  ok(/textarea\.fx-name \{ resize: none; overflow: hidden; overflow-wrap: anywhere; white-space: pre-wrap; \}/.test(css), 'o CSS: o nome não ganha a alça de esticar nem barra, e quebra palavra comprida');
  const appSrc = fs.readFileSync(path.join(REPO, 'app.js'), 'utf8'), idxSrc = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8');
  ok(!/maxlength="(60|200)"[^>]*(Nome da tarefa|Nome do cartão|Adicionar cartão|Adicionar item)|(Nome da tarefa|Nome do cartão|Adicionar cartão|Adicionar item)[^>]*maxlength="(60|200)"/.test(idxSrc + appSrc), 'nenhum campo de cartão do celular para em 60 ou 200');

  // ======================================================================================================
  console.log('\nB) Nomes compridos em cada caminho:');
  // 1) a Ficha da tarefa
  const t300 = longo(300, 'Tarefa');
  w.openBacklogForm(); await sleep(0);
  $('backlog-input').value = t300;
  const idT = w.saveBacklogForm(true); await sleep(0);
  const itT = J(`backlogDb.find((x) => x.id === ${JSON.stringify(idT)})`);
  ok(itT && itT.title === t300, `a Ficha da tarefa: salvou o nome de ${t300.length} letras inteiro (até a V40.56.1 parava em 60)`);
  // 2) o "+ Adicionar cartão" de uma lista
  const col = J('blCols()[0].id'), t150 = longo(150, 'Rápido');
  ev(`blAddOpen(${JSON.stringify(col)})`); await sleep(0);
  const ta = $('bl-add-input');
  ok(ta && ta.maxLength === 2000, 'o "+ Adicionar cartão" da lista: até 2.000 (era 60)');
  nat.set.call(ta, t150); ta.dispatchEvent(new w.Event('input', { bubbles: true }));
  ev('blAddCommit()'); await sleep(0);
  ok(J(`backlogDb.some((x) => x.title === ${JSON.stringify(t150)})`), `o "+ Adicionar cartão": o cartão de ${t150.length} letras entrou inteiro`);
  ev('blAddCol = null; closeAllSheets();'); await sleep(0);
  // 3) o + da agenda (Enter no nome)
  ev("agGoDate('2026-11-18'); tlTapPrev = null;"); await sleep(0);
  const livre = d.querySelector('#blocks-container .block-item.bg-hatched');
  const tapL = () => livre.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, clientX: 60, clientY: 450 }));
  tapL(); tapL(); await sleep(0);
  const t500 = longo(500, 'Bloco');
  $('task-input').value = t500;
  key($('task-input'), 'Enter'); await sleep(0);
  const blk = J(`db.find((b) => b.title === ${JSON.stringify(t500)})`);
  ok(!!blk && blk.date === '2026-11-18' && !/\n/.test(blk.title), `o + da agenda, com Enter: o bloco de ${t500.length} letras entrou inteiro, sem quebra de linha`);
  // 4) o Editar do bloco
  const t1000 = longo(1000, 'Editado');
  w.openEditModal(blk.id, { stopPropagation() {} }); await sleep(0);
  ok($('edit-task-title').value === t500, 'o Editar abre com o nome inteiro');
  $('edit-task-title').value = t1000; w.saveEditTask(); await sleep(0);
  ok(J(`db.find((b) => b.id === ${JSON.stringify(blk.id)}).title`) === t1000, `o Editar do bloco: salvou o nome de ${t1000.length} letras`);
  // 5) a sublista: o "+ Adicionar cartão" dela, o nome do cartão e o item do checklist
  ev(`db.push({ id: 'f_t562_s', title: 'Sublista longa', date: '2026-11-18', startMin: 900, duration: 60, type: 'focus', theme: 'blue', completed: false, expanded: true, linkedNoteIds: [], microblocks: [], cards: [] }); saveDb(); renderTimeline();`); await sleep(0);
  const sIn = $('sub-input-f_t562_s'), t250 = longo(250, 'Sub');
  ok(sIn && sIn.maxLength === 2000, 'o "+ Adicionar cartão" da sublista: até 2.000 (era 200)');
  sIn.value = t250; key(sIn, 'Enter'); await sleep(0);
  const cardS = J("db.find((b) => b.id === 'f_t562_s').cards[0]");
  ok(cardS && cardS.title === t250, `o cartão de ${t250.length} letras entrou inteiro na sublista (até a V40.56.1 parava em 200)`);
  w.openSublistCard('f_t562_s', cardS.id, { stopPropagation() {} }); await sleep(0);
  const t400 = longo(400, 'Cartão'), t300b = longo(300, 'Item');
  $('sub-card-title').value = t400;
  $('sub-card-mb-new').value = t300b; w.addSubCardMb(); await sleep(0);
  w.saveSubCard(); await sleep(0);
  const cardS2 = J("db.find((b) => b.id === 'f_t562_s').cards[0]");
  ok(cardS2.title === t400 && cardS2.microblocks.length === 1 && cardS2.microblocks[0].title === t300b, `o cartão da sublista: o nome (${t400.length}) e o item do checklist (${t300b.length}) inteiros`);
  // 6) o teto (colar mais de 2.000)
  const t2500 = longo(2500, 'Enorme');
  w.openBacklogForm(); await sleep(0);
  $('backlog-input').value = t2500;
  const idE = w.saveBacklogForm(true); await sleep(0);
  ok(J(`backlogDb.find((x) => x.id === ${JSON.stringify(idE)}).title.length`) === 2000, 'mais de 2.000 letras (por colar): fica com 2.000, o que a nuvem guarda');

  // ======================================================================================================
  console.log('\nC) O nome que cresce e quebra a linha:');
  const tIn = $('task-input');
  tIn.value = 'linha um\nlinha dois';
  ok(tIn.value === 'linha um linha dois', 'nome com quebra de linha (aberto de algum lugar): vira um espaço');
  nat.set.call(tIn, 'colado\ncom quebra'); tIn.dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(tIn.value === 'colado com quebra', 'colar um texto com quebra de linha: vira um espaço (o nome é uma linha só, que quebra na tela)');
  tIn.value = '';
  const eT = $('edit-task-title');
  w.openEditModal(blk.id, { stopPropagation() {} }); await sleep(0);
  eT.focus();
  const kp = new w.KeyboardEvent('keypress', { key: 'Enter', bubbles: true, cancelable: true }); eT.dispatchEvent(kp);
  ok(kp.defaultPrevented && d.activeElement !== eT && !/\n/.test(eT.value), 'Enter no nome do Editar: não quebra a linha, só baixa o teclado (como o "pronto" de antes)');
  if (typeof w.InputEvent === 'function') {
    eT.focus();
    const bi = new w.InputEvent('beforeinput', { inputType: 'insertLineBreak', bubbles: true, cancelable: true }); eT.dispatchEvent(bi);
    ok(bi.defaultPrevented && d.activeElement !== eT, 'o teclado do celular que manda o Enter como "quebra de linha": também não quebra e baixa o teclado');
  }
  ev('cancelEdit(); closeAllSheets();'); await sleep(0);
  ok($('edit-task-modal').classList.contains('hidden'), 'o Editar fechou');
  w.openBacklogForm(); await sleep(0);
  const bIn = $('backlog-input');
  bIn.value = 'Comprar material';
  const n0 = J('currentBlMicroblocks.length');
  const kb = new w.KeyboardEvent('keypress', { key: 'Enter', bubbles: true, cancelable: true }); bIn.dispatchEvent(kb);
  await sleep(80);
  ok(kb.defaultPrevented && J('currentBlMicroblocks.length') === n0 + 1 && d.activeElement && d.activeElement.classList.contains('bl-mb-input') && bIn.value === 'Comprar material', 'Enter no nome da tarefa: pula pro checklist, como antes (V40.3.8), sem quebrar a linha');
  if (d.activeElement && d.activeElement.blur) d.activeElement.blur();
  ev('closeBacklogForm(true); closeAllSheets();'); await sleep(0);
  ok($('backlog-form-view').classList.contains('hidden'), 'a Ficha fechou sem salvar');

  // ======================================================================================================
  console.log('\nD) A nuvem e o PC:');
  server.addUser(EMAIL, 'senha123', UID);
  w.openConfigSheet(); w.openConfigSync(); await waitFor(() => server.createClientCalls === 1);
  $('sync-email').value = EMAIL; $('sync-password').value = 'senha123'; await w.fazSyncLogin();
  await waitFor(() => [...server.tables.tarefas.values()].some((r) => r.title === t300) && [...server.tables.blocos.values()].some((r) => r.title === t1000), 20000);
  ok([...server.tables.tarefas.values()].some((r) => r.title === t300), `a tarefa de ${t300.length} letras chegou inteira na nuvem`);
  ok([...server.tables.blocos.values()].some((r) => r.title === t1000), `o bloco de ${t1000.length} letras chegou inteiro na nuvem`);
  const subRow = [...server.tables.blocos.values()].find((r) => r.id === 'f_t562_s');
  ok(subRow && subRow.cards[0].title === t400 && subRow.cards[0].microblocks[0].title === t300b, 'o cartão da sublista (nome e item) chegou inteiro');
  ok([...server.tables.tarefas.values()].concat([...server.tables.blocos.values()]).every((r) => String(r.title || '').length <= 2000), 'nada passou de 2.000 (a regra da nuvem: tarefas.title e blocos.title até 2.000)');
  ev('closeAllSheets()');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', (...a) => { const m = a.map(String).join(' '); if (!m.startsWith('[Faz kanban]')) errors.push(m); });
  const pcHtml = fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8');
  const inline = ['faz-config.js', 'metas.js', 'assistente.js', 'sync.js'].map((f) => '<script>' + fs.readFileSync(path.join(REPO, f), 'utf8') + '</script>').join('');
  const html = pcHtml.replace(/<script src="[^"]*"><\/script>/g, '').replace('<script>window.FAZ_SYNC_CORE_ONLY = true;</script>', '')
    .replace('<head>', '<head><script>window.tailwind = {}; window.FAZ_SYNC_CORE_ONLY = true;</script>' + inline);
  server.storedSession = { access_token: 'tok', user: { id: UID, email: EMAIL, user_metadata: JSON.parse(JSON.stringify(server.users.get(EMAIL).meta)) } };
  const dom = new JSDOM(html, {
    url: 'https://jhonatanfavero.github.io/Faz-App/kanban.html', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(pw) { boot.travarRelogio(pw); pw.supabase = { createClient: makeCreateClient(server) }; pw.CSS = pw.CSS || {}; pw.CSS.escape = pw.CSS.escape || ((s) => String(s).replace(/["\\]/g, '\\$&')); },
  });
  const pw = dom.window, pd = pw.document, Q = (id) => pd.getElementById(id);
  const click = (el) => el.dispatchEvent(new pw.MouseEvent('click', { bubbles: true, cancelable: true }));
  await waitFor(() => pd.querySelectorAll('section.col').length >= 1, 8000);
  ok(Q('f-title').maxLength === 2000 && Q('f-mb-new').maxLength === 2000 && Q('f-card-new').maxLength === 2000, 'PC: o nome do cartão, o item novo do checklist e o cartão novo da sublista até 2.000 (eram 500 e 200)');
  ok(/title: title\.slice\(0, 2000\), microblocks: normMbs\(ed\.mbs\)/.test(pcHtml) && /title: v\.slice\(0, 2000\), done: false/.test(pcHtml), 'PC: salvar o cartão da sublista e o "Novo cartão" não cortam mais em 200');
  await waitFor(() => !!pd.querySelector(`.card[data-id="${idT}"]`), 6000);
  const cardEl = pd.querySelector(`.card[data-id="${idT}"]`);
  ok(!!cardEl && cardEl.textContent.includes(t300), 'PC: o cartão da tarefa comprida mostra o nome inteiro na lista');
  click(cardEl); await sleep(40);
  ok(Q('f-title').value === t300, 'PC: abre o cartão com o nome inteiro');
  const t260 = longo(260, 'ItemPC');
  Q('f-mb-new').value = t260; Q('f-mb-new').dispatchEvent(new pw.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await sleep(20);
  const mbIn = [...pd.querySelectorAll('#f-mbs [data-mb-title]')].pop();
  ok(!!mbIn && mbIn.maxLength === 2000 && mbIn.value === t260, `PC: o item de ${t260.length} letras entrou inteiro no checklist, e cada item vai até 2.000 (eram 200)`);
  const t1500 = longo(1500, 'PC');
  Q('f-title').value = t1500; Q('f-title').dispatchEvent(new pw.Event('input', { bubbles: true }));
  click(Q('f-save'));
  await waitFor(() => [...server.tables.tarefas.values()].some((r) => r.id === idT && r.title === t1500), 6000);
  const rowT = [...server.tables.tarefas.values()].find((r) => r.id === idT);
  ok(rowT && rowT.title === t1500 && (rowT.microblocks || []).some((m) => m.title === t260), `PC: salvou o nome de ${t1500.length} letras (até a V40.56.1 parava em 500) e o item comprido`);
  const addBtn = pd.querySelector('section.col .add-btn');
  if (addBtn) { click(addBtn); await sleep(20); const comp = pd.querySelector('section.col .composer-input'); ok(!!comp && comp.maxLength === 2000, 'PC: o "Adicionar" da lista até 2.000 (era 500)'); }
  await waitFor(() => J(`backlogDb.some((x) => x.id === ${JSON.stringify(idT)} && x.title === ${JSON.stringify(t1500)})`), 12000);
  ok(J(`backlogDb.some((x) => x.id === ${JSON.stringify(idT)} && x.title === ${JSON.stringify(t1500)})`), 'e o celular recebe o nome comprido mudado no PC');
  ok(!errors.length, 'nenhum erro no PC' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
  try { dom.window.close(); } catch (e) {}

  // ======================================================================================================
  console.log('\nE) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (da V40.56.3 em diante, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(56\.([2-9]|\d\d+)|5[7-9]\.\d+|[6-9]\d\.\d+)$/.test(vNum) && /\/\/ V10\.72 - v40\.56\.2 /.test(sw) && new RegExp(`v${vRe}<\\/div>`).test(idxSrc) && new RegExp(`v${vRe}<\\/div>`).test(pcHtml) && new RegExp(`version: 'v${vRe}'`).test(appSrc), `v${vNum} (da V40.56.2 em diante) no sw.js, nos dois selos e no app.js`);
  ok(/V10\.72 - v40\.56\.2 \(Pedido dele em 07\/12, 09h46/.test(sw), 'o comentário da V40.56.2 no sw.js');
  const errs = B.errors.filter((e) => !/Not implemented: (window\.(scrollTo|alert)|navigation)/.test(e));
  ok(!errs.length, 'nenhum erro no celular' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  try { w.close(); } catch (e) {}
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
