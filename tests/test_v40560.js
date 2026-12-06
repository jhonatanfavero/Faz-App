// V40.56.0 — O MESMO FUNDO NA AGENDA e o "Ocultar concluídos" sem o contorno.
// Pedidos dele em 03/12: 11h03, "coloca pra mudar o fundo da agenda também quando muda nos quadros"; 11h15, "quando
// ocultar concluídos ele está ficando com o card com o olhinho, quero que ele suma no celular e fique só os horários que não
// tem e os que não estão concluídos". A) celular: a agenda com a cor; B) celular: "Ocultar concluídos"; C) PC: a aba
// Agenda com a cor e o Dia sem o contorno do concluído; D) PC → celular; E) a versão.
// Uso: TZ='America/Sao_Paulo' node tests/test_v40560.js <repo> <dados-ficticios.json>
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const boot = require('./boot_app');
const { makeServer, makeCreateClient } = require('./mock_supabase');
const REPO = process.argv[2], DADOS = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };
async function waitFor(fn, ms = 9000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return true; } catch (e) {} await sleep(30); } return false; }
const J = (v) => JSON.stringify(v);
const UID = '22222222-2222-4222-8222-222222222222', EMAIL = 'agenda@teste.com';

(async () => {
  // ======================================================================================================
  console.log('A) Celular: a agenda com a mesma cor dos quadros:');
  const server = makeServer();
  const A = await boot(REPO, DADOS.data, { server });
  const { w, L, $ } = A, ev = (x) => w.eval(x);
  const toasts = () => ev('window.__toasts || []'), lastToast = () => { const t = toasts(); return t[t.length - 1] || ''; };
  const sc = () => $('timeline-scroll'), agBg = () => sc().style.getPropertyValue('--board-bg').trim();
  const barra = () => w.document.querySelector('meta[name="theme-color"]').getAttribute('content');
  const tile = (c) => [...w.document.querySelectorAll('#board-bg-picker .bbg-tile')].find((b) => b.dataset.bbg === c);
  const openLook = () => ev('closeAllSheets(); openConfigSheet(); openConfigAppearance();');
  ok(!sc().classList.contains('ag-bg') && !agBg(), 'no padrão, a agenda fica como sempre');
  ok(/fundo da agenda e dos quadros/.test($('config-main-menu').textContent), 'no menu da Config, a Aparência diz "Cor do app e fundo da agenda e dos quadros"');
  openLook();
  const look = $('config-appearance-view').textContent;
  ok(/Fundo da agenda e dos quadros/.test(look) && /Uma cor pra agenda e pra todos os quadros/.test(look) && $('board-bg-picker').getAttribute('aria-label') === 'Fundo da agenda e dos quadros', 'Config → Aparência: "Fundo da agenda e dos quadros" ("Uma cor pra agenda e pra todos os quadros…")');
  w.selectBoardBg(tile('#0079bf'));
  ok(sc().classList.contains('ag-bg') && agBg() === '#0079bf' && !sc().classList.contains('ag-bg-light') && L('tb_board_bg') === '#0079bf', 'tocou no Azul: a agenda fica azul na hora (#timeline-scroll.ag-bg)');
  ok(lastToast() === 'Fundo da agenda e dos quadros: Azul', 'aviso: "' + lastToast() + '"');
  ev('closeAllSheets()'); await sleep(0);
  ok(sc().classList.contains('ag-bg') && agBg() === '#0079bf' && barra() === '#f8fafc', 'fechou a Config: a agenda continua azul; a barra do Android fica a de sempre (o topo da agenda é claro)');
  ev("openHub(); hubGo('backlog'); blOpenBoard('');"); await sleep(0);
  ok($('list-sheet').classList.contains('bl-bg') && $('list-sheet').style.getPropertyValue('--board-bg').trim() === '#0079bf' && barra() === '#0079bf', 'e o quadro também (a mesma cor, como na V40.55.0)');
  ev('closeAllSheets()'); await sleep(0);
  ok(w.fazApplyBoardBg('#f5f5dc') === true && sc().classList.contains('ag-bg-light') && agBg() === '#f5f5dc', 'chegou uma cor clara (de fora da paleta): a agenda fica com a letra escura (.ag-bg-light)');
  ok(w.fazApplyBoardBg('url(javascript:x)') === false && agBg() === '#f5f5dc', 'chegou um fundo estragado: a agenda não muda');
  ok(w.fazApplyBoardBg('') === true && !sc().classList.contains('ag-bg') && !agBg(), 'chegou o padrão: a agenda volta ao normal');
  {
    const B2 = await boot(REPO, { ...DADOS.data, tb_board_bg: '#89609e' });
    ok(B2.$('timeline-scroll').classList.contains('ag-bg') && B2.$('timeline-scroll').style.getPropertyValue('--board-bg').trim() === '#89609e', 'abrindo o app com o Roxo guardado: a agenda já abre roxa');
    B2.w.close();
    const B3 = await boot(REPO, { ...DADOS.data, tb_board_bg: 'red;background:url(//x)' });
    ok(!B3.$('timeline-scroll').classList.contains('ag-bg') && !/board-bg/.test(B3.$('timeline-scroll').getAttribute('style') || ''), 'com um fundo estragado guardado: a agenda abre normal (nada vai pro CSS)');
    ok(!B3.errors.length, 'nenhum erro nesses aparelhos' + (B3.errors.length ? ': ' + B3.errors[0].slice(0, 160) : ''));
    B3.w.close();
  }
  const css = fs.readFileSync(path.join(REPO, 'style.css'), 'utf8');
  ok(/#timeline-scroll\.ag-bg \{[^}]*background-color: var\(--board-bg\)/.test(css) && /#timeline-scroll\.ag-bg #y-axis > div \{ color: var\(--bb-ink2\)/.test(css) && /#timeline-scroll\.ag-bg #grid-lines > div \{ border-top-color: var\(--bb-grid\)/.test(css), 'style.css: a cor atrás dos horários; as horas e as linhas claras');
  ok(/#timeline-scroll\.ag-bg \.block-item\.bg-hatched \{[^}]*background-color: var\(--bb-soft\)/.test(css) && /#timeline-scroll\.ag-bg \.tl-hidden \{/.test(css) && /#timeline-scroll\.ag-bg \.tl-col\.tl-col-next \{/.test(css), 'style.css: o Tempo Livre (vidro), o contorno da tag e a linha entre os dias claros');
  w.selectBoardBg ? (openLook(), w.selectBoardBg(tile('#1f845a')), ev('closeAllSheets()')) : null;
  ok(agBg() === '#1f845a' && L('tb_board_bg') === '#1f845a', 'escolheu o Verde (vai pra conta adiante)');

  // ======================================================================================================
  console.log('\nB) Celular: "Ocultar concluídos" sem o contorno do concluído:');
  const T = JSON.parse(ev('JSON.stringify(tagsDb.map((t) => t.id))')), t1 = T[0], t2 = T[1];
  const DS = '2026-12-10', DS2 = '2026-12-11';
  // hA 08:00 Tag1 · hB 09:00 Tag1 concluído · hC 10:00 Tag2 · hD 11:00 sem tag concluído; no dia seguinte: hE 08:00 Tag1 concluído · hF 09:00 Tag2
  ev(`(() => {
    const mk = (id, date, st, dur, tagId, extra) => Object.assign({ id, date, startMin: st, duration: dur, title: 'Oculto ' + id, type: 'focus', theme: 'focus', tagId, microblocks: [], completed: false, linkedNoteIds: [] }, extra || {});
    db.push(mk('hA', '${DS}', 480, 60, ${J(t1)}), mk('hB', '${DS}', 540, 30, ${J(t1)}, { completed: true }), mk('hC', '${DS}', 600, 30, ${J(t2)}),
      mk('hD', '${DS}', 660, 30, null, { completed: true }), mk('hE', '${DS2}', 480, 60, ${J(t1)}, { completed: true }), mk('hF', '${DS2}', 540, 30, ${J(t2)}));
    saveDb(); closeAllSheets(); agTagFilter = ''; agHideDone = false; agFilterSave(); activeDateObj = new Date(2026, 11, 10); renderTimeline();
  })()`);
  await sleep(20);
  const d = w.document;
  const shown = () => [...d.querySelectorAll('#blocks-container .block-item[data-block-id^="h"]')].map((e) => e.dataset.blockId).sort();
  const hidden = () => [...d.querySelectorAll('#blocks-container .tl-hidden')].map((e) => e.dataset.hiddenId).sort();
  const empties = () => [...d.querySelectorAll('#blocks-container .block-item[data-block-id^="e_"]')].map((e) => Number(e.dataset.blockId.slice(2)));
  const prog = () => $('progress-text').textContent;
  ok(J(shown()) === J(['hA', 'hB', 'hC', 'hD']) && !hidden().length, 'desligado: os 4 blocos do dia aparecem (2 concluídos)');
  const free0 = J(empties());
  ev('toggleAgHideDone()'); await sleep(10);
  ok(ev('agHideDone') === true && J(shown()) === J(['hA', 'hC']) && !hidden().length, 'ligado: os concluídos somem de vez, sem o contorno do olhinho; ficam os 2 que não estão concluídos');
  ok(J(empties()) === free0 && !empties().some((e) => (e >= 540 && e < 570) || (e >= 660 && e < 690)), 'os horários livres são os mesmos (o horário do concluído continua ocupado, não vira Tempo Livre): ' + free0);
  ok(prog().endsWith('· 2 escondidos'), 'o topo continua contando: "' + prog() + '"');
  ev(`agTagFilter = ${J(t1)}; agFilterSave(); renderTimeline();`); await sleep(10);
  ok(J(shown()) === J(['hA']) && J(hidden()) === J(['hC']), 'com a Tag 1 também: só o A; o da outra tag (C) fica com o contorno; os concluídos (B, D) somem');
  ev('setTlDays(2)'); await sleep(10);
  const minis = () => [...d.querySelectorAll('#blocks-container .tl-mini[data-mini-id^="h"]')].map((e) => e.dataset.miniId).sort();
  const minisH = () => [...d.querySelectorAll('#blocks-container .tl-col .tl-hidden.mini')].map((e) => e.dataset.hiddenId).sort();
  ok(J(minis()) === J(['hA']) && J(minisH()) === J(['hC', 'hF']), 'com 2 dias: o mesmo (contorno pequeno só no C e no F, das outras tags; o B, o D e o E concluídos somem)');
  ok(prog().endsWith('· 5 escondidos'), 'e o topo soma os dois dias: "' + prog() + '"');
  ev('setTlDays(1)'); ev(`agTagFilter = ''; agFilterSave(); renderTimeline();`); await sleep(10);
  ev(`backlogDb.push({ id: 'bl_ocultos', title: 'Tarefa dos ocultos', duration: 30, microblocks: [], columnId: backlogColumnsDb[0].id, tagId: null }); saveBacklog(); scheduleBacklogItem('bl_ocultos');`);
  await sleep(10);
  ok(ev('!!pendingIntent') && !hidden().length && !empties().some((e) => (e >= 540 && e < 570) || (e >= 660 && e < 690)), 'com a tarefa na mão: o concluído escondido não vira lugar de soltar (o horário dele continua ocupado)');
  ev("cancelPendingTask(); backlogDb = backlogDb.filter((x) => x.id !== 'bl_ocultos'); saveBacklog(); renderTimeline();");
  ev('toggleFilterCompleted()'); await sleep(10);
  const lista = () => [...d.querySelectorAll('#blocks-container .block-item[data-block-id^="h"]')].map((e) => e.dataset.blockId).sort();
  ok(J(lista()) === J(['hB', 'hD']), 'no "Só concluídos" (lista), os concluídos aparecem (o "Ocultar concluídos" não vale ali)');
  ev('toggleFilterCompleted()'); ev('toggleAgHideDone()'); await sleep(10);
  ok(ev('agHideDone') === false && J(shown()) === J(['hA', 'hB', 'hC', 'hD']), 'desligou: os concluídos voltam');
  ev("db = db.filter((b) => !/^h[A-F]$/.test(b.id)); saveDb(); activeDateObj = new Date(2026, 10, 16); renderTimeline();");

  // ======================================================================================================
  console.log('\nC) PC: a Agenda com a cor; o Dia sem o contorno do concluído:');
  server.addUser(EMAIL, 'senha123', UID);
  const meta = () => server.users.get(EMAIL).meta;
  w.openConfigSheet(); w.openConfigSync(); await waitFor(() => server.createClientCalls === 1);
  $('sync-email').value = EMAIL; $('sync-password').value = 'senha123'; await w.fazSyncLogin();
  await waitFor(() => !!L('tb__sync'), 20000);
  await waitFor(() => meta().faz_board_bg === '#1f845a', 9000);
  ok(meta().faz_board_bg === '#1f845a', 'o celular levou o Verde pra conta');
  ev('closeAllSheets()');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', (...a) => { const m = a.map(String).join(' '); if (!m.startsWith('[Faz kanban]')) errors.push(m); });
  const pcHtml = fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8');
  const inline = ['faz-config.js', 'metas.js', 'assistente.js', 'sync.js'].map((f) => '<script>' + fs.readFileSync(path.join(REPO, f), 'utf8') + '</script>').join('');
  const html = pcHtml.replace(/<script src="[^"]*"><\/script>/g, '').replace('<script>window.FAZ_SYNC_CORE_ONLY = true;</script>', '')
    .replace('<head>', '<head><script>window.tailwind = {}; window.FAZ_SYNC_CORE_ONLY = true;</script>' + inline);
  server.storedSession = { access_token: 'tok', user: { id: UID, email: EMAIL, user_metadata: JSON.parse(J(meta())) } };
  const dom = new JSDOM(html, {
    url: 'https://jhonatanfavero.github.io/Faz-App/kanban.html', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(pw) { boot.travarRelogio(pw); pw.supabase = { createClient: makeCreateClient(server) }; pw.CSS = pw.CSS || {}; pw.CSS.escape = pw.CSS.escape || ((s) => String(s).replace(/["\\]/g, '\\$&')); },
  });
  const pw = dom.window, pd = pw.document, Q = (id) => pd.getElementById(id);
  const click = (el) => el.dispatchEvent(new pw.MouseEvent('click', { bubbles: true, cancelable: true }));
  const vb = () => Q('view-board'), pcBg = () => vb().style.getPropertyValue('--board-bg').trim();
  await waitFor(() => pd.querySelectorAll('section.col').length >= 1, 8000);
  await waitFor(() => pcBg() === '#1f845a', 4000);
  ok(vb().classList.contains('bb-on') && pcBg() === '#1f845a', 'o PC abre com o Verde da conta (na aba Quadros)');
  click(Q('tab-agenda')); await sleep(40);
  if (!pd.querySelector('.ag-view[data-view="week"]').classList.contains('on')) { click(pd.querySelector('.ag-view[data-view="week"]')); await sleep(30); }
  ok(vb().classList.contains('bb-on') && pcBg() === '#1f845a' && pd.querySelectorAll('#ag-cols > section').length >= 1, 'na aba Agenda (Semana): o mesmo fundo (até a V40.55.0 ficava sem)');
  click(pd.querySelector('.ag-view[data-view="day"]')); await sleep(40);
  ok(vb().classList.contains('bb-on') && pcBg() === '#1f845a', 'no Dia também');
  click(Q('tab-notas')); await sleep(30);
  ok(!vb().classList.contains('bb-on') && !pcBg(), 'nas Notas: sem o fundo');
  click(Q('tab-agenda')); await sleep(40);
  ok(vb().classList.contains('bb-on'), 'de volta na Agenda: o fundo volta');
  const pcCss = pcHtml.match(/<style>([\s\S]*?)<\/style>/)[1];
  ok(/#view-board\.bb-on #ag-cal-btn, #view-board\.bb-on #ag-cal-btn \.ph-caret-down \{ color: var\(--bb-ink\)/.test(pcCss) && /#view-board\.bb-on #ag-timeline > \.border-t \{ border-color: var\(--bb-grid\)/.test(pcCss) && /#view-board\.bb-on \.ag-cgap \{/.test(pcCss) && /#view-board\.bb-on #ag-timeline > p \{ color: var\(--bb-ink\)/.test(pcCss),
    'o CSS do PC: o nome da semana, a régua do Dia, as faixas dos vagos e o "Nada agendado" claros em cima da cor');
  // o Dia de 16/11 (tem concluídos nos dados fictícios)
  for (let i = 0; i < 6 && !/\b16 de novembro/.test(Q('ag-label').textContent); i++) { click(Q('ag-next')); await sleep(20); }
  const blocos = () => pd.querySelectorAll('#ag-timeline [data-block]').length, contornos = () => pd.querySelectorAll('#ag-timeline .ag-hidden').length;
  const feitos = () => pd.querySelectorAll('#ag-timeline [data-block] .ag-done.on').length;
  // 2 blocos de 16/11 concluídos em outro aparelho (chegam no PC ao vivo)
  const ids16 = JSON.parse(ev("JSON.stringify(db.filter((b) => b.date === '2026-11-16' && b.type !== 'empty').slice(0, 2).map((b) => b.id))"));
  ids16.forEach((id) => server.patch('blocos', UID, id, { completed: true }));
  await waitFor(() => feitos() === 2, 6000);
  const n0 = blocos(), nDone = feitos();
  ok(/\b16 de novembro/.test(Q('ag-label').textContent) && n0 > 2 && nDone >= 1, `o Dia 16/11: ${n0} blocos, ${nDone} concluídos`);
  click(Q('ag-hide-done')); await sleep(30);
  ok(blocos() === n0 - nDone && contornos() === 0, '"Ocultar concluídos": os concluídos somem de vez, sem o contorno (igual ao celular)');
  const tagOpt = [...Q('ag-tag').options].find((o) => o.value && o.value !== '__none__');
  Q('ag-tag').value = tagOpt.value; Q('ag-tag').dispatchEvent(new pw.Event('change', { bubbles: true })); await sleep(30);
  ok(contornos() === (n0 - nDone) - blocos() && contornos() > 0, `com uma tag também: os das outras tags ficam com o contorno (${contornos()}) e os concluídos continuam sumidos`);
  Q('ag-tag').value = ''; Q('ag-tag').dispatchEvent(new pw.Event('change', { bubbles: true }));
  click(Q('ag-hide-done')); await sleep(30);
  ok(blocos() === n0 && contornos() === 0, '"Mostrar concluídos": tudo de volta');
  click(pd.querySelector('.ag-view[data-view="week"]')); await sleep(30);
  // Configurações: o nome e a escolha valendo na Agenda aberta
  click(Q('btn-cfg')); await sleep(40);
  const sec = pd.querySelector('[data-cfg-sec="cor"]');
  ok(J([...sec.querySelectorAll('.cfg-lbl')].map((x) => x.textContent)) === J(['Cor do app', 'Fundo da agenda e dos quadros']) && /Uma cor pra agenda e pra todos os quadros/.test(sec.textContent), 'Configurações → Aparência: "Fundo da agenda e dos quadros"');
  click(pd.querySelector('#cfg-board-bgs [data-cfg-bbg="#b83280"]'));
  await waitFor(() => meta().faz_board_bg === '#b83280'); await sleep(30);
  ok(vb().classList.contains('bb-on') && pcBg() === '#b83280', 'clicou no Rosa: a Agenda (atrás da janela) já fica rosa');
  ok(Q('toast').textContent === 'Fundo da agenda e dos quadros: Rosa. No celular muda na próxima sincronização.', 'aviso: "' + Q('toast').textContent + '"');
  click(Q('cfg-close')); await sleep(20);
  ok(!errors.length, 'nenhum erro na tela do PC' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));

  // ======================================================================================================
  console.log('\nD) PC → celular:');
  const st = L('tb__sync'); w.fazSyncNow(); await waitFor(() => L('tb__sync') !== st, 20000); await waitFor(() => ev('boardBg') === '#b83280');
  ok(ev('boardBg') === '#b83280' && agBg() === '#b83280', 'o Rosa escolhido no PC chegou no celular: a agenda já fica rosa');
  ok(lastToast() === 'Fundo da agenda e dos quadros mudou no outro aparelho 🎨', 'aviso no celular: "' + lastToast() + '"');
  const errs = A.errors.filter((e) => !/Not implemented: (window\.(scrollTo|alert)|navigation)/.test(e));
  ok(!errs.length, 'nenhum erro no celular' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));

  // ======================================================================================================
  console.log('\nE) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (da V40.56.1 em diante, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(56\.\d+|5[7-9]\.\d+|[6-9]\d\.\d+)$/.test(vNum) && /\/\/ V10\.70 - v40\.56\.0 /.test(sw) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')) && new RegExp(`v${vRe}<\\/div>`).test(pcHtml) && new RegExp(`version: 'v${vRe}'`).test(fs.readFileSync(path.join(REPO, 'app.js'), 'utf8')), `v${vNum} (da V40.56.0 em diante) no sw.js, nos dois selos e no app.js`);
  ok(/V10\.70 - v40\.56\.0 \(Pedido dele em 03\/12, 11h03/.test(sw), 'o comentário da V40.56.0 no sw.js');

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  try { w.close(); pw.close(); } catch (e) {}
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
