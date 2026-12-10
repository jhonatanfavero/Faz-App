// V40.56.5 — O CARTÃO NOVO DA AGENDA COMEÇA COM 5 MIN (eram 30).
// Pedido dele em 10/12 (11h52): "hoje por padrao está 30 min selecionado quando cria o cartão na agenda, deixa ele com
// 5 min por padrao". No celular, o + abre com 5 min sempre que o nome está vazio (cartão novo), mesmo que o último tenha
// sido outra duração; com um nome de rascunho, fica a duração dele (como antes). No PC, o Novo bloco também abre com 5.
// A) as regras no código; B) o celular (o +, os dois toques, o rascunho, a volta do Período inteiro, depois da mão);
// C) o PC (Novo bloco e o clique na régua do Dia); D) a versão.
// Uso: TZ='America/Sao_Paulo' node tests/test_v40565.js <repo> <dados-ficticios.json>
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const boot = require('./boot_app');
const { makeServer, makeCreateClient } = require('./mock_supabase');
const REPO = process.argv[2], DADOS = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const CORE = require(path.resolve(REPO, 'sync.js'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 4000, step = 30) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return true; } catch (e) {} await sleep(step); } return false; }
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };

(async () => {
  const app = fs.readFileSync(path.join(REPO, 'app.js'), 'utf8'), idx = fs.readFileSync(path.join(REPO, 'index.html'), 'utf8'), pc = fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8');
  console.log('A) As regras no código:');
  ok(/const DUR_NOVO = 5;/.test(app) && /let selectedDur = DUR_NOVO;/.test(app), 'celular: a duração do cartão novo é uma só (DUR_NOVO = 5) e o app já abre com ela');
  const os = app.slice(app.indexOf('window.openSheet = (keep) => {'), app.indexOf('renderTagSelector();', app.indexOf('window.openSheet = (keep) => {')));
  ok(/if \(keep !== true\) \{[\s\S]*if \(!input\.value\.trim\(\)\) selectedDur = DUR_NOVO;[\s\S]*\}/.test(os) && /!durs\.includes\(selectedDur\)\) selectedDur = DUR_NOVO;/.test(os) && !/selectedDur = 30/.test(os), 'o + aberto de novo sem nome volta pros 5 min; com o ← do Período inteiro (keep), fica o escolhido');
  ok(/class="sheet-dur-btn on" data-time="5" aria-pressed="true">5m</.test(idx) && /class="sheet-dur-btn" data-time="30" aria-pressed="false">30m</.test(idx), 'a página do celular já vem com o 5m marcado (e não o 30m)');
  ok(/function openNewBlock\(day, st\) \{\s*day = [^\n]*\n\s*var dur = 5;/.test(pc) && /if \(!Number\.isFinite\(dur\) \|\| dur <= 0\) dur = 5;/.test(pc), 'PC: o Novo bloco abre com 5 min (e é o que vale se a duração vier estragada)');

  // ======================================================================================================
  console.log('\nB) O celular:');
  const B = await boot(REPO, DADOS.data), { w, $ } = B, d = w.document, ev = (x) => w.eval(x);
  const J = (x) => JSON.parse(ev('JSON.stringify(' + x + ')'));
  const sheetOpen = () => !$('bottom-sheet').classList.contains('translate-y-full');
  const durOn = () => [...d.querySelectorAll('#bottom-sheet .sheet-dur-btn.on')].map((b) => b.dataset.time).join(',');
  const pressed = () => [...d.querySelectorAll('#bottom-sheet .sheet-dur-btn[aria-pressed="true"]')].map((b) => b.dataset.time).join(',');
  const chip = (m) => d.querySelector(`#bottom-sheet .sheet-dur-btn[data-time="${m}"]`).click();
  const free = () => [...d.querySelectorAll('#blocks-container .block-item.bg-hatched')];
  const tap = (el, y) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, clientX: 60, clientY: y || 0 }));
  const dbl = (el, y) => { tap(el, y); tap(el, y); };
  const reset = () => ev('closeAllSheets(); if (pendingIntent) cancelPendingTask(); tlTapPrev = null; clearTimeout(tlTapHintT);');
  const day = (ds) => J(`db.filter((b) => b.date === '${ds}').map((b) => [b.title, b.startMin, b.duration]).sort((a, c) => a[1] - c[1])`);
  const name = (t) => { $('task-input').value = t; };
  ok(ev('selectedDur') === 5, 'o app abre com 5 min escolhido');
  ev('openSheet()');
  ok(sheetOpen() && durOn() === '5' && pressed() === '5', `o + (o botão redondo): 5m marcado (${durOn()})`);
  reset();
  // os dois toques num vago, num dia livre (quarta 18/11), sem tocar na duração: o cartão fica com 5 min
  ev('activeDateObj = new Date(2026, 10, 18); renderTimeline();');
  dbl(free()[0], 450); // 07:00 + 150 min = 09:30
  ok(sheetOpen() && durOn() === '5' && $('commit-intent-btn').textContent.trim() === 'Inserir às 09:30', 'dois toques num vago: o + abre "Inserir às 09:30" com 5m marcado');
  name('Cinco minutos'); w.commitPlus(); await sleep(10);
  ok(JSON.stringify(day('2026-11-18')) === JSON.stringify([['Cinco minutos', 570, 5]]) && !ev('pendingIntent'), 'sem mexer na duração: o cartão entra das 09:30 às 09:35 (5 min)');
  reset();
  // escolheu 30 num cartão: o próximo cartão novo volta pros 5
  dbl(free()[1], 300); // depois do de 5 min: 09:35 + 100 min = 11:15
  chip(30); name('Meia hora'); w.commitPlus(); await sleep(10);
  ok(day('2026-11-18').some((b) => b[0] === 'Meia hora' && b[2] === 30) && ev('selectedDur') === 30, 'escolhendo 30m, o cartão fica com 30 min');
  reset();
  ev('openSheet()');
  ok(durOn() === '5' && $('task-input').value === '', 'o + aberto de novo (cartão novo, nome vazio): volta pros 5 min');
  reset();
  dbl(free()[0], 450);
  ok(durOn() === '5', 'e pelos dois toques também');
  reset();
  // o rascunho: com nome escrito, a duração escolhida fica
  ev('openSheet()'); chip(15); name('Rascunho de 15'); ev('closeAllSheets()');
  ev('openSheet()');
  ok($('task-input').value === 'Rascunho de 15' && durOn() === '15', 'fechou o + com um nome escrito (rascunho): ao abrir de novo, o nome e os 15 min ficam');
  name(''); ev('closeAllSheets()'); ev('openSheet()');
  ok(durOn() === '5', 'apagou o nome e abriu de novo: 5 min');
  // o ← do Período inteiro (ou da Config) volta pro + com o que estava escolhido, mesmo sem nome
  chip(45); ev('openSheet(true)');
  ok(durOn() === '45', 'voltando do Período inteiro pelo ← (sem nome): fica o 45m escolhido');
  reset();
  // depois de pôr uma tarefa da Lista ("Quanto tempo?" 45) ou de uma rotina/cópia na mão (60), o + volta pros 5
  ev('selectedDur = 45'); ev('openSheet()');
  ok(durOn() === '5', 'depois de pôr uma tarefa da Lista com 45 min: o + de um cartão novo abre com 5');
  reset();
  ev('selectedDur = 60'); ev('openSheet()');
  ok(durOn() === '5', 'depois de uma rotina ou cópia de 1h na mão: também 5');
  // trocar o Tipo não mexe na duração; Descanso e Sublista também começam com 5
  ev("plusKindSet('rest')"); const r1 = durOn(); ev("plusKindSet('sub')"); const r2 = durOn(); ev("plusKindSet('task')");
  ok(r1 === '5' && r2 === '5', 'Descanso e Sublista também começam com 5 min');
  reset();
  const errsCel = B.errors.filter((e) => !/Not implemented: (window\.(scrollTo|alert)|navigation)/.test(e));
  ok(!errsCel.length, 'nenhum erro no celular' + (errsCel.length ? ': ' + errsCel.slice(0, 2).join(' | ') : ''));
  try { w.close(); } catch (e) {}

  // ======================================================================================================
  console.log('\nC) O PC:');
  const UID = '11111111-2222-3333-4444-555555555555', server = makeServer();
  server.addUser('pessoa@teste.com', 'senha123', UID);
  const Jd = (k) => JSON.parse(DADOS.data[k]);
  const local = { tarefas: Jd('tb_backlog_db'), listas: Jd('tb_backlog_columns'), tags: Jd('tb_tags_db'), blocos: Jd('tb_master_db'), rotinas: Jd('tb_routines_db'), notas: Jd('tb_notes_db'), financas: Jd('tb_financial_db') };
  const p = CORE.plan({ local, base: null, remote: {}, firstSync: true });
  for (const k of CORE.KINDS) for (const r of p.push[k]) server.tables[k].set(UID + '|' + r.id, { ...r, user_id: UID, updated_at: ++server.clock });
  server.storedSession = { access_token: 'tok', user: { id: UID, email: 'pessoa@teste.com', user_metadata: { faz_hours: [7, 24] } } };
  const errors = [], vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', (...a) => { const m = a.map(String).join(' '); if (!m.startsWith('[Faz kanban]')) errors.push(m); });
  let html = pc;
  const inline = ['faz-config.js', 'metas.js', 'assistente.js'].map((f) => '<script>' + fs.readFileSync(path.join(REPO, f), 'utf8') + '</script>').join('');
  html = html.replace(/<script src="[^"]*"><\/script>/g, '').replace('<head>', '<head><script>window.tailwind = {};</script>' + inline);
  const dom = new JSDOM(html, {
    url: 'https://jhonatanfavero.github.io/Faz-App/kanban.html', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(pw) {
      const RD = pw.Date, FIX = new RD(2026, 10, 16, 7, 20, 0).getTime(); // segunda 16/11/2026, 07:20
      pw.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(FIX); } static now() { return FIX; } };
      pw.supabase = { createClient: makeCreateClient(server) };
      pw.CSS = pw.CSS || {}; pw.CSS.escape = pw.CSS.escape || ((s) => String(s).replace(/["\\]/g, '\\$&'));
    },
  });
  const pw = dom.window, pd = pw.document, P = (id) => pd.getElementById(id);
  const click = (el) => el.dispatchEvent(new pw.MouseEvent('click', { bubbles: true }));
  const visible = (id) => !P(id).classList.contains('hidden');
  await waitFor(() => pd.querySelectorAll('section.col').length >= 1);
  click(P('tab-agenda'));
  await sleep(50);
  click(P('ag-new'));
  const opt = () => { const s = P('f-dur'); return s.options[s.selectedIndex] ? s.options[s.selectedIndex].textContent : ''; };
  ok(visible('modal-task') && P('f-dur').value === '5' && /5/.test(opt()), `Novo bloco: a Duração já vem em 5 min ("${opt()}")`);
  P('f-title').value = 'Bloco de cinco'; click(P('f-save'));
  await waitFor(() => server.alive('blocos', UID).some((b) => b.title === 'Bloco de cinco'));
  const nb = server.alive('blocos', UID).find((b) => b.title === 'Bloco de cinco');
  ok(!!nb && nb.duration === 5, 'salvou sem mexer na duração: 5 min na nuvem (e no celular)');
  await sleep(50);
  click(P('ag-new'));
  P('f-dur').value = '30'; P('f-dur').dispatchEvent(new pw.Event('change', { bubbles: true }));
  P('f-title').value = 'Bloco de trinta'; click(P('f-save'));
  await waitFor(() => server.alive('blocos', UID).some((b) => b.title === 'Bloco de trinta'));
  ok(server.alive('blocos', UID).find((b) => b.title === 'Bloco de trinta').duration === 30, 'escolhendo 30 min, fica com 30');
  await sleep(50);
  click(P('ag-new'));
  ok(visible('modal-task') && P('f-dur').value === '5', 'o Novo bloco seguinte volta pros 5 min');
  click(P('f-cancel')); await sleep(30);
  // a sublista nova também nasce com 5 min; no Dia ela fica numa linha só, sem o botão "Colocar na sublista", mas com a
  // tarefa na mão clicar nela põe a tarefa dentro (V40.24.0)
  click(pd.querySelector('.ag-view[data-view="day"]')); await sleep(50);
  click(P('ag-new'));
  P('f-sub').checked = true; P('f-sub').dispatchEvent(new pw.Event('change', { bubbles: true }));
  P('f-title').value = 'Sublista curta'; click(P('f-save'));
  await waitFor(() => server.alive('blocos', UID).some((b) => b.title === 'Sublista curta' && Array.isArray(b.cards)));
  const sc = server.alive('blocos', UID).find((b) => b.title === 'Sublista curta' && Array.isArray(b.cards));
  ok(!!sc && sc.duration === 5 && sc.cards.length === 0, 'a sublista nova (Novo bloco → Sublista) também nasce com 5 min');
  click(P('tab-listas'));
  const hand = pd.querySelector('#columns [data-hand]'), hid = hand.dataset.hand;
  click(hand);
  await waitFor(() => visible('agenda') && visible('ag-place'));
  const scEl = () => pd.querySelector('#ag-timeline [data-block="' + sc.id + '"]');
  await waitFor(() => !!scEl());
  ok(!!scEl() && scEl().classList.contains('ag-sub-tiny') && !scEl().querySelector('[data-sub-drop]'), 'no Dia, a sublista de 5 min fica numa linha só (sem o botão)');
  click(scEl());
  await waitFor(() => (server.get('blocos', UID, sc.id).cards || []).length === 1 && server.get('tarefas', UID, hid).deleted === true);
  ok((server.get('blocos', UID, sc.id).cards || []).length === 1 && server.get('tarefas', UID, hid).deleted === true, 'com a tarefa na mão, clicar nela põe a tarefa dentro (e tira da Lista)');
  const errsPc = errors.filter((e) => !/Not implemented: (window\.(scrollTo|alert)|navigation)/.test(e));
  ok(!errsPc.length, 'nenhum erro no PC' + (errsPc.length ? ': ' + errsPc.slice(0, 2).join(' | ') : ''));
  try { pw.close(); } catch (e) {}

  // ======================================================================================================
  console.log('\nD) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  ok(/const CACHE_NAME = 'timeblock-v40-56-5';/.test(sw) && /\/\/ V10\.75 - v40\.56\.5 /.test(sw) && /v40\.56\.5<\/div>/.test(idx) && /v40\.56\.5<\/div>/.test(pc) && /version: 'v40\.56\.5'/.test(app), 'v40.56.5 (V10.75) no sw.js, nos dois selos e no app.js');
  ok(/V10\.75 - v40\.56\.5 \(Pedido dele em 10\/12, 11h52/.test(sw), 'o comentário da V40.56.5 no sw.js');

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
