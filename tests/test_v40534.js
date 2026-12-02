// V40.53.4 — tela do PC (kanban.html): atalhos de teclado do zoom (pedido dele em 30/11, 14h50: "um atalho de ctrl + (+)
// e ctrl + (-) pra aproximar e diminuir o zoom"). Nas Listas e na Semana, onde aparece o "− 4 listas +":
// Ctrl + = o + (menos colunas, mais largas), Ctrl − = o − (mais colunas), Ctrl 0 = volta ao normal. No Mac, Cmd.
// Ali a página não aumenta junto (o atalho fica com o app); nas outras abas e no Dia continua o zoom do navegador.
// Com janela aberta ou no meio de um arraste, o atalho não mexe em nada (e a página também não aumenta).
// E (junto, achado pelo test_quadros_pc.js, que falhava de vez em quando): o "Novo quadro" criado no meio de uma releitura
// dos quadros abre (era o shLoad, que voltava na hora sem o quadro novo, e a aba ficava no Pessoal).
// Uso: TZ='America/Sao_Paulo' node test_v40534.js <repo> <backup.json>
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { makeServer, makeCreateClient } = require('./mock_supabase');

const REPO = process.argv[2];
const backup = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const CORE = require(path.resolve(REPO, 'sync.js'));
const UID = '11111111-2222-3333-4444-555555555555';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };
const T = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
async function waitFor(fn, ms = 8000, step = 30) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return true; } catch (e) {} await sleep(step); } return false; }

const server = makeServer();
const lento = { on: false };
server.addUser('pessoa@teste.com', 'senha123', UID);
const J = (k) => JSON.parse(backup.data[k]);
const local = { tarefas: J('tb_backlog_db'), listas: J('tb_backlog_columns'), tags: J('tb_tags_db'), blocos: J('tb_master_db'), rotinas: J('tb_routines_db'), notas: J('tb_notes_db'), financas: J('tb_financial_db') };
const p = CORE.plan({ local, base: null, remote: {}, firstSync: true });
for (const k of CORE.KINDS) for (const r of p.push[k]) server.tables[k].set(UID + '|' + r.id, { ...r, user_id: UID, updated_at: ++server.clock });
server.storedSession = { access_token: 'tok', user: { id: UID, email: 'pessoa@teste.com', user_metadata: { faz_hours: [7, 24] } } };

(async () => {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', (...a) => { const m = a.map(String).join(' '); if (!m.startsWith('[Faz kanban]')) errors.push(m); });
  let html = fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8');
  const page = html;
  const inline = ['faz-config.js', 'metas.js', 'assistente.js', 'sync.js'].map((f) => '<script>' + (f === 'sync.js' ? 'window.FAZ_SYNC_CORE_ONLY = true;' : '') + fs.readFileSync(path.join(REPO, f), 'utf8') + '</script>').join('');
  html = html.replace(/<script src="[^"]*"><\/script>/g, '').replace('<head>', '<head><script>window.tailwind = {};</script>' + inline);
  const dom = new JSDOM(html, {
    url: 'https://jhonatanfavero.github.io/Faz-App/kanban.html', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      const RD = w.Date, FIX = new RD(2026, 10, 16, 10, 20, 0).getTime(); // segunda 16/11/2026, 10:20
      w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(FIX); } static now() { return FIX; } };
      // (E: a leitura dos quadros pode ficar lenta, pra o "Novo quadro" cair no meio de outra leitura)
      w.supabase = { createClient: (...x) => { const c = makeCreateClient(server)(...x), from = c.from; c.from = (t) => { const q = from(t); if (t !== 'quadros_membros' || !lento.on) return q; const th = q.then.bind(q); q.then = (res, rej) => new Promise((r) => setTimeout(r, 400)).then(() => th(res, rej)); return q; }; return c; } };
      w.CSS = w.CSS || {}; w.CSS.escape = w.CSS.escape || ((s) => String(s).replace(/["\\]/g, '\\$&'));
      w.HTMLElement.prototype.scrollIntoView = function () {};
      w.HTMLElement.prototype.scrollTo = function () {};
    },
  });
  const cw = dom.window, cd = cw.document, Q = (id) => cd.getElementById(id);
  const click = (el) => el.dispatchEvent(new cw.MouseEvent('click', { bubbles: true, cancelable: true, clientX: 400, clientY: 300 }));
  // aperta uma tecla (com Ctrl, a não ser que diga outra coisa); devolve se a página ficou sem o zoom dela (preventDefault)
  const kb = (key, o = {}, el = cd.body) => { const e = new cw.KeyboardEvent('keydown', Object.assign({ key, ctrlKey: true, bubbles: true, cancelable: true }, o)); el.dispatchEvent(e); return e.defaultPrevented; };
  const lbl = () => T(Q('zoom-reset'));
  const nDias = () => cd.querySelectorAll('#ag-cols .ag-list').length;
  const days = () => [...cd.querySelectorAll('#ag-cols .ag-list')].map((l) => l.dataset.day.slice(5)).join(' ');
  const saved = (k) => cw.localStorage.getItem(k);
  await waitFor(() => cd.querySelectorAll('#columns .card').length > 0);
  // a tela de 1440 px (o jsdom não mede): cabem 4 listas normais (até 6) e os 7 dias
  Object.defineProperty(Q('board'), 'clientWidth', { get: () => 1440, configurable: true });
  Object.defineProperty(Q('ag-week'), 'clientWidth', { get: () => 1440, configurable: true });
  click(Q('tab-agenda')); await sleep(20); click(Q('tab-listas')); await sleep(30); // passa pela Agenda pra ela medir também

  console.log('A) Nas Listas:');
  ok(lbl() === '4 listas', 'começa no normal: 4 listas');
  let pd = kb('=', { code: 'Equal' });
  ok(lbl() === '3 listas' && pd, 'Ctrl + (a tecla do "=", sem Shift): 3 listas, mais largas — e a página não aumenta junto');
  ok(saved('faz_pc_listas_por_tela') === '3', 'fica lembrado neste computador (como o + da tela)');
  pd = kb('+', { code: 'Equal', shiftKey: true });
  ok(lbl() === '2 listas' && pd && Q('zoom-in').disabled, 'Ctrl + com o Shift ("+"): 2 listas (o mínimo; o + da tela desliga)');
  pd = kb('+', { code: 'Equal', shiftKey: true });
  ok(lbl() === '2 listas' && pd, 'no mínimo, Ctrl + não faz nada — e a página continua sem aumentar');
  pd = kb('0', { code: 'Digit0' });
  ok(lbl() === '4 listas' && pd && saved('faz_pc_listas_por_tela') === null, 'Ctrl 0: volta ao normal (4) e esquece o que estava lembrado');
  pd = kb('-', { code: 'Minus' });
  ok(lbl() === '5 listas' && pd, 'Ctrl −: 5 listas, mais estreitas');
  pd = kb('_', { code: 'Minus', shiftKey: true });
  ok(lbl() === '6 listas' && pd && Q('zoom-out').disabled, 'Ctrl − com o Shift: 6 (o máximo que cabe em 1440 px; o − da tela desliga)');
  pd = kb('-', { code: 'Minus' });
  ok(lbl() === '6 listas' && pd, 'no máximo, Ctrl − não faz nada — e a página não diminui');
  pd = kb('+', { code: 'NumpadAdd' });
  ok(lbl() === '5 listas' && pd, 'o + do teclado numérico também (5)');
  pd = kb('-', { code: 'NumpadSubtract' });
  ok(lbl() === '6 listas' && pd, 'e o − do teclado numérico (6)');
  pd = kb('0', { code: 'Numpad0' });
  ok(lbl() === '4 listas' && pd, 'e o 0 do teclado numérico (volta pra 4)');
  pd = kb('=', { code: 'Equal', ctrlKey: false, metaKey: true });
  ok(lbl() === '3 listas' && pd, 'no Mac, Cmd + (3)');
  pd = kb('0', { code: 'Digit0', ctrlKey: false, metaKey: true });
  ok(lbl() === '4 listas' && pd, 'e Cmd 0 (4)');
  ok(/Atalho: Ctrl \+$/.test(Q('zoom-in').title) && /Atalho: Ctrl −$/.test(Q('zoom-out').title) && /Atalho: Ctrl 0$/.test(Q('zoom-reset').title), 'o atalho aparece ao parar o mouse em cima do +, do − e do número');

  console.log('\nB) Quando não é com ele:');
  pd = kb('+', { code: 'Equal', shiftKey: true, ctrlKey: false });
  ok(lbl() === '4 listas' && !pd, 'o + sozinho (sem Ctrl) não mexe no zoom');
  pd = kb('=', { code: 'Equal', altKey: true });
  ok(lbl() === '4 listas' && !pd, 'Ctrl + Alt (o AltGr do Windows) não é o atalho');
  pd = kb(')', { code: 'Digit0', shiftKey: true });
  ok(lbl() === '4 listas' && !pd, 'Ctrl + Shift + 0 não é o "voltar ao normal"');
  pd = kb('z', { code: 'KeyZ', ctrlKey: false });
  ok(lbl() === '4 listas' && !pd, 'outras teclas, nada');
  Q('ls-search').focus();
  pd = kb('-', { code: 'Minus' }, Q('ls-search'));
  ok(lbl() === '5 listas' && pd && cd.activeElement === Q('ls-search'), 'com o cursor na busca das Listas também vale (e o cursor fica lá)');
  kb('0', { code: 'Digit0' }, Q('ls-search')); Q('ls-search').blur();
  click(cd.querySelector('#columns .card')); await sleep(40);
  ok(!Q('modal-task').classList.contains('hidden'), 'abriu um cartão');
  pd = kb('-', { code: 'Minus' });
  ok(lbl() === '4 listas' && pd, 'com o cartão aberto, Ctrl − não mexe nas listas por baixo (e a página não diminui)');
  cd.body.dispatchEvent(new cw.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await sleep(40);
  ok(Q('modal-task').classList.contains('hidden'), 'Esc fechou o cartão');
  pd = kb('-', { code: 'Minus' });
  ok(lbl() === '5 listas' && pd, 'fechou: Ctrl − volta a valer (5)');
  kb('0', { code: 'Digit0' });
  const dt = { setData() {}, effectAllowed: '', dropEffect: '' };
  const dragEv = (type, el) => { const e = new cw.Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(e, 'dataTransfer', { value: dt }); Object.defineProperty(e, 'clientY', { value: 10 }); el.dispatchEvent(e); return e; };
  const card = cd.querySelector('#columns .card');
  dragEv('dragstart', card); await sleep(30);
  pd = kb('=', { code: 'Equal' });
  ok(lbl() === '4 listas' && pd, 'no meio de um arraste de cartão, Ctrl + não mexe (nem a página)');
  dragEv('dragend', card); await sleep(30);
  pd = kb('=', { code: 'Equal' });
  ok(lbl() === '3 listas' && pd, 'soltou: Ctrl + volta a valer (3)');
  kb('0', { code: 'Digit0' });

  console.log('\nC) Na Semana:');
  click(Q('tab-agenda')); await sleep(30);
  click(cd.querySelector('.ag-view[data-view="week"]')); click(Q('ag-today')); await sleep(30);
  ok(nDias() === 7 && lbl() === '7 dias' && days().startsWith('11-16 '), 'normal: os 7 dias, a partir de hoje (16)');
  pd = kb('=', { code: 'Equal' });
  ok(nDias() === 6 && lbl() === '6 dias' && pd && days() === '11-16 11-17 11-18 11-19 11-20 11-21', 'Ctrl +: 6 dias, mais largos, a partir do mesmo dia');
  kb('+', { code: 'Equal', shiftKey: true }); kb('+', { code: 'NumpadAdd' });
  ok(nDias() === 4 && lbl() === '4 dias' && saved('faz_pc_dias_por_tela') === '4', 'mais duas vezes: 4 dias (e fica lembrado)');
  pd = kb('-', { code: 'Minus' });
  ok(nDias() === 5 && lbl() === '5 dias' && pd, 'Ctrl −: 5 dias');
  pd = kb('0', { code: 'Digit0' });
  ok(nDias() === 7 && lbl() === '7 dias' && pd && days().startsWith('11-16 ') && saved('faz_pc_dias_por_tela') === null, 'Ctrl 0: volta aos 7, do mesmo dia');
  pd = kb('-', { code: 'Minus' });
  ok(nDias() === 7 && pd, 'nos 7 (o máximo), Ctrl − não faz nada — e a página não diminui');

  console.log('\nD) Onde não tem o zoom das colunas, fica o do navegador:');
  click(cd.querySelector('.ag-view[data-view="day"]')); await sleep(30);
  ok(Q('zoom-ctl').classList.contains('hidden'), 'no Dia não tem o "− N dias +"');
  pd = kb('=', { code: 'Equal' });
  ok(!pd, 'no Dia, Ctrl + fica com o navegador (aumenta a página, como sempre)');
  click(cd.querySelector('.ag-view[data-view="week"]')); await sleep(30);
  ok(nDias() === 7, 'voltou pra Semana: continua com 7 dias (o Ctrl + do Dia não mexeu nela)');
  click(Q('tab-notas')); await sleep(30);
  pd = kb('-', { code: 'Minus' });
  ok(!pd, 'nas Notas, Ctrl − fica com o navegador');
  click(Q('tab-financas')); await sleep(30);
  ok(!kb('0', { code: 'Digit0' }), 'nas Finanças, Ctrl 0 também (volta a página ao normal)');
  click(Q('tab-listas')); await sleep(30);
  ok(lbl() === '4 listas', 'de volta nas Listas: 4 listas (nada mudou por fora)');

  console.log('\nE) Quadro novo abre mesmo com os quadros sendo relidos (o teste dos quadros achou, V40.53.4):');
  lento.on = true;
  click(Q('btn-refresh')); await sleep(150); // relê tudo; a leitura dos quadros fica no meio (lenta)
  click(cd.querySelector('#qb-bar [data-qb-new]'));
  await waitFor(() => !Q('dialog').classList.contains('hidden'));
  Q('dlg-input').value = 'Casa';
  click(Q('dlg-ok'));
  await waitFor(() => [...server.tables.quadros.values()].some((q) => q.nome === 'Casa'));
  await waitFor(() => /Casa/.test(T(cd.querySelector('#qb-bar .qb-tab-wrap.on'))), 6000);
  await sleep(700); // (e a releitura que estava no meio termina)
  const on = cd.querySelector('#qb-bar .qb-tab-wrap.on');
  ok(/Casa/.test(T(on)) && !!on.querySelector('[data-qb-opt]'), 'criou o quadro "Casa" no meio de uma releitura: ele abre (com o botão de compartilhar), não fica no Pessoal');
  ok(cw.localStorage.getItem('faz_pc_quadro') === on.dataset.boardWrap && /Casa/.test(T(Q('toast'))), 'e fica lembrado como o quadro aberto ("Quadro "Casa" criado")');
  lento.on = false;
  click(cd.querySelector('#qb-bar [data-board=""]')); await sleep(40);

  console.log('\nF) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (da V40.54.0 em diante, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(53\.([4-9]|\d\d)|5[4-9]\.\d+|[6-9]\d\.\d+)$/.test(vNum) && /\/\/ V10\.67 - v40\.53\.4 /.test(sw) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')) && new RegExp(`v${vRe}<\\/div>`).test(page) && new RegExp(`version: 'v${vRe}'`).test(fs.readFileSync(path.join(REPO, 'app.js'), 'utf8')), `v${vNum} (da V40.53.4 em diante) no sw.js, nos dois selos e no app.js`);
  ok(/V40\.53\.4 \(pedido dele em 30\/11, 14h50/.test(page), 'o comentário da V40.53.4 no kanban.html');
  ok(!errors.length, 'nenhum erro na tela do PC' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  try { cw.close(); } catch (e) {}
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); console.log(`\n==== RESULTADO: ${pass} passaram, ${fail + 1} falharam ====`); process.exit(1); });
