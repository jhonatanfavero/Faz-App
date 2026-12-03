// V40.55.0 — FUNDO DOS QUADROS. Pedido dele em 03/12, 08h07: "alterar a cor do fundo ali dos quadros, ali junto onde
// mexe na aparência do aplicativo". Escolha dele: uma cor pra todos (o Pessoal e cada quadro).
// A) as regras (CORE.boardPlan: vai na conta com a hora dele, ganha a mudança mais nova); B) celular: Config → Aparência
// e o quadro com a cor (só dentro de um quadro); C) celular ↔ conta; D) backup do celular; E) PC: Configurações →
// Aparência e a aba Quadros; F) PC ↔ celular; G) a versão.
// Uso: TZ='America/Sao_Paulo' node tests/test_v40550.js <repo> <dados-ficticios.json>
const fs = require('fs'), path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const boot = require('./boot_app');
const { makeServer, makeCreateClient } = require('./mock_supabase');
const REPO = process.argv[2], DADOS = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const CORE = require(path.resolve(REPO, 'sync.js'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };
async function waitFor(fn, ms = 9000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return true; } catch (e) {} await sleep(30); } return false; }
const J = (v) => JSON.stringify(v);
const UID = '11111111-1111-4111-8111-111111111111', EMAIL = 'fundo@teste.com';
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

(async () => {
  // ======================================================================================================
  console.log('A) As regras (quem ganha):');
  {
    const P = CORE.boardPlan, L = (bg, at) => ({ bg, at });
    let p = P(L('', 0), {}, 1000);
    ok(!p.apply && !p.push && !p.at, 'ninguém escolheu (a conta sem o fundo, o aparelho no padrão): nada a fazer, nada gravado');
    p = P(L('#0079bf', 500), {}, 1000);
    ok(!p.apply && J(p.push) === J({ faz_board_bg: '#0079bf', faz_board_at: 500 }) && p.at === 500, 'escolheu aqui e a conta ainda não tem: vai pra conta com a hora da mudança');
    p = P(L('', 0), { faz_board_bg: '#0079bf', faz_board_at: 900 }, 1000);
    ok(J(p.apply) === J({ bg: '#0079bf' }) && !p.push && p.at === 900, 'aparelho que nunca mudou e a conta com fundo (escolhido no PC): vem o da conta');
    p = P(L('#1f845a', 500), { faz_board_bg: '#c9372c', faz_board_at: 900 }, 1000);
    ok(J(p.apply) === J({ bg: '#c9372c' }) && !p.push && p.at === 900, 'mudou depois na conta: vem pra cá');
    p = P(L('#1f845a', 900), { faz_board_bg: '#c9372c', faz_board_at: 500 }, 1000);
    ok(!p.apply && J(p.push) === J({ faz_board_bg: '#1f845a', faz_board_at: 900 }) && p.at === 900, 'mudou aqui por último: vai pra conta');
    p = P(L('#1f845a', 500), { faz_board_bg: '', faz_board_at: 900 }, 1000);
    ok(J(p.apply) === J({ bg: '' }) && !p.push && p.at === 900, 'voltaram pro padrão no outro aparelho (mais novo): o padrão vem pra cá');
    p = P(L('', 900), { faz_board_bg: '#c9372c', faz_board_at: 500 }, 1000);
    ok(!p.apply && J(p.push) === J({ faz_board_bg: '', faz_board_at: 900 }), 'voltou pro padrão aqui por último: o padrão vai pra conta');
    p = P(L('#0079bf', 500), { faz_board_bg: '#0079BF', faz_board_at: 500 }, 1000);
    ok(!p.apply && !p.push && !p.at, 'iguais (maiúscula ou minúscula tanto faz) e a mesma hora: nada');
    p = P(L('#0079bf', 0), { faz_board_bg: '#0079bf', faz_board_at: 700 }, 1000);
    ok(!p.apply && !p.push && p.at === 700, 'iguais, só a hora diferente: guarda a da conta');
    p = P(L('#0079bf', 500), { faz_board_bg: '#0079bf' }, 1000);
    ok(!p.apply && J(p.push) === J({ faz_board_bg: '#0079bf', faz_board_at: 500 }) && p.at === 500, 'iguais e a conta sem a hora: carimba');
    p = P(L('#0079bf', 500), { faz_board_bg: 'url(x)', faz_board_at: 900 }, 1000);
    ok(!p.apply && J(p.push) === J({ faz_board_bg: '#0079bf', faz_board_at: 1000 }) && p.at === 1000, 'a conta com o fundo estragado: nada estragado entra; o daqui conserta a conta, mais novo que o de lá');
    p = P(L('azul', 500), { faz_board_bg: '#c9372c', faz_board_at: 900 }, 1000);
    ok(!p.apply && !p.push && !p.at, 'aparelho com o fundo estragado: não mexe em nada');
    p = P(L('#1f845a', 500), { faz_board_bg: '#c9372c', faz_board_at: 500 }, 100);
    ok(!p.apply && J(p.push) === J({ faz_board_bg: '#1f845a', faz_board_at: 501 }), 'a mesma hora com cores diferentes e o relógio daqui atrasado: vale o daqui, com uma hora mais nova que a de lá');
    ok(CORE.prefBoard('') === '' && CORE.prefBoard('#ABCDEF') === '#abcdef' && CORE.prefBoard('#abc') === null && CORE.prefBoard('red') === null && CORE.prefBoard(undefined) === null && CORE.prefBoard(null) === null && CORE.prefBoard('#0079bf;x') === null, 'o fundo é "" (padrão) ou #rrggbb; o resto não vale');
    const pp = CORE.prefsPlan({ theme: '#10b981', hours: [7, 24], at: 900 }, { faz_theme: '#ef4444', faz_hours: [7, 24], faz_prefs_at: 500, faz_board_bg: '#c9372c', faz_board_at: 950 }, 1000);
    ok(pp.push && !('faz_board_bg' in pp.push) && !('faz_board_at' in pp.push) && !pp.apply, 'mandar a cor do app não leva o fundo junto (cada um tem a sua hora)');
  }

  // ======================================================================================================
  console.log('\nB) Celular: Config → Aparência e o quadro com a cor:');
  const server = makeServer();
  const A = await boot(REPO, DADOS.data, { server });
  const { w, L, $ } = A, ev = (x) => w.eval(x);
  const toasts = () => ev('window.__toasts || []'), lastToast = () => { const t = toasts(); return t[t.length - 1] || ''; };
  const sheet = () => $('list-sheet');
  const bgOf = () => sheet().style.getPropertyValue('--board-bg').trim();
  const tiles = () => [...w.document.querySelectorAll('#board-bg-picker .bbg-tile')];
  const tileOn = () => tiles().filter((b) => b.classList.contains('on')).map((b) => b.dataset.bbg);
  const tile = (c) => tiles().find((b) => b.dataset.bbg === c);
  const barra = () => w.document.querySelector('meta[name="theme-color"]').getAttribute('content'); // a barra de status do Android
  const openBoard = () => ev("closeAllSheets(); openHub(); hubGo('backlog'); blOpenBoard('');");
  const openLook = () => ev('closeAllSheets(); openConfigSheet(); openConfigAppearance();');
  const pal = JSON.parse(ev('JSON.stringify(BOARD_BGS)'));
  const pcHtml = fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8');
  const pcPal = Function('return ' + (pcHtml.match(/var BOARD_BGS = (\[[\s\S]*?\]\]);/) || [])[1])();
  ok(pal.length === 10 && pal[0][0] === '' && pal[0][1] === 'Padrão' && J(pal) === J(pcPal), 'a mesma paleta no celular e no PC: ' + pal.map((x) => x[1]).join(', '));
  ok(pal.slice(1).every(([c]) => /^#[0-9a-f]{6}$/.test(c) && contrast(c, '#ffffff') >= 4.5), 'todas com a letra branca legível por cima (contraste de ' + Math.min(...pal.slice(1).map(([c]) => contrast(c, '#ffffff'))).toFixed(2) + ':1 ou mais)');
  ok(new Set(pal.map((x) => x[0])).size === 10 && new Set(pal.map((x) => x[1])).size === 10, 'nenhuma cor nem nome repetido');
  ok(pal.slice(1).every(([c]) => ev(`fazBgIsLight('${c}')`) === false) && ev("fazBgIsLight('#f5f5dc')") === true && ev("fazBgIsLight('#ffffff')") === true, 'cor clara (de fora da paleta) é reconhecida: a letra fica escura');
  ok(/fundo da agenda e dos quadros/.test($('config-main-menu').textContent), 'no menu da Config, a Aparência diz "Cor do app e fundo da agenda e dos quadros" (V40.56.0)');
  openLook();
  ok(/Fundo da agenda e dos quadros/.test($('config-appearance-view').textContent) && tiles().length === 10 && J(tiles().map((b) => b.querySelector('.bbg-name').textContent)) === J(pal.map((x) => x[1])), 'Config → Aparência: "Fundo da agenda e dos quadros" (V40.56.0), com as 10 opções e o nome de cada uma');
  ok(tiles().every((b) => b.getAttribute('role') === 'radio' && b.querySelectorAll('.bbg-prev i').length === 2) && tiles().slice(1).every((b) => b.querySelector('.bbg-prev').getAttribute('style') === 'background:' + b.dataset.bbg), 'cada uma é um quadrinho da cor, com 2 listas dentro');
  ok(J(tileOn()) === '[""]' && tiles()[0].getAttribute('aria-checked') === 'true' && L('tb_board_bg') === null, 'começa no Padrão (marcado)');
  openBoard();
  ok(!sheet().classList.contains('bl-bg') && !bgOf() && $('list-title').textContent === 'Pessoal', 'no padrão, o quadro Pessoal fica branco como sempre');
  openLook();
  const at0 = Number(L('tb__board_at')) || 0;
  w.selectBoardBg(tile('#0079bf'));
  ok(L('tb_board_bg') === '#0079bf' && Number(L('tb__board_at')) > at0 && J(tileOn()) === '["#0079bf"]' && tile('#0079bf').getAttribute('aria-checked') === 'true', 'tocou no Azul: guardou (tb_board_bg), com a hora da mudança, e marcou');
  ok(lastToast() === 'Fundo da agenda e dos quadros: Azul', 'aviso: "' + lastToast() + '"');
  const atB = L('tb__board_at');
  w.selectBoardBg(tile('#0079bf'));
  ok(L('tb__board_at') === atB, 'tocar no mesmo não conta como mudança');
  ok(ev("isFazDataKey('tb_board_bg')") === true && ev("isFazDataKey('tb__board_at')") === false, 'o fundo vai no backup; a hora dele não (é deste aparelho)');
  ok(barra() === '#f8fafc', 'com o quadro fechado, a barra de status do Android é a de sempre (' + barra() + ')');
  openBoard(); await sleep(0);
  ok(sheet().classList.contains('bl-bg') && bgOf() === '#0079bf' && !sheet().classList.contains('bl-bg-light'), 'abriu o Pessoal: a tela fica azul (letra branca)');
  ok(barra() === '#0079bf', 'e a barra de status do Android acompanha (' + barra() + ')');
  ev('blShowBoards()'); await sleep(0);
  ok(!sheet().classList.contains('bl-bg') && !bgOf() && $('list-title').textContent === 'Quadros' && barra() === '#f8fafc', 'na lista dos quadros: o branco de sempre (a barra também)');
  ev("blOpenBoard('')"); await sleep(0);
  ok(sheet().classList.contains('bl-bg') && bgOf() === '#0079bf' && barra() === '#0079bf', 'abriu o quadro de novo: azul');
  ev('showHub()');
  ok(!sheet().classList.contains('bl-bg') && $('list-title').textContent === 'Menu', 'no Menu: branco');
  ev("hubGo('routines')");
  ok(!sheet().classList.contains('bl-bg') && $('list-title').textContent === 'Rotinas', 'nas Rotinas: branco');
  openBoard();
  ev('openBacklogForm(null)'); await sleep(30);
  ok(sheet().classList.contains('fx-open') && !$('backlog-form-view').classList.contains('hidden') && barra() === '#f8fafc', 'abriu a Ficha de uma tarefa: a tela ganha .fx-open (o CSS volta pro branco por baixo dela; a barra também)');
  const css = fs.readFileSync(path.join(REPO, 'style.css'), 'utf8');
  ok(/#list-sheet\.bl-bg:not\(\.fx-open\) \{[^}]*background-color: var\(--board-bg\)/.test(css) && /#list-sheet\.bl-bg:not\(\.fx-open\) \.lt-title \{ color: var\(--bb-ink\)/.test(css), 'style.css: a cor só vale sem a Ficha aberta; o nome do quadro fica com a letra da cor (branca)');
  ev('closeBacklogForm(true)'); await sleep(30);
  ok(!sheet().classList.contains('fx-open') && sheet().classList.contains('bl-bg') && barra() === '#0079bf', 'fechou a Ficha: o quadro continua azul');
  ev('closeAllSheets()'); await sleep(0);
  ok(barra() === '#f8fafc', 'fechou a tela das Listas: a barra volta pra de sempre');
  openBoard(); await sleep(0);
  // o que vem da conta (fazApplyBoardBg)
  ok(w.fazApplyBoardBg('#f5f5dc') === true && sheet().classList.contains('bl-bg-light') && bgOf() === '#f5f5dc' && L('tb_board_bg') === '#f5f5dc', 'chegou uma cor clara (de fora da paleta): aplica com a letra escura (.bl-bg-light)');
  ok(w.fazApplyBoardBg('url(javascript:x)') === false && bgOf() === '#f5f5dc' && w.fazApplyBoardBg('#f5f5dc') === false, 'chegou um fundo estragado (ou o mesmo): não mexe');
  ok(w.fazApplyBoardBg('') === true && !sheet().classList.contains('bl-bg') && L('tb_board_bg') === null, 'chegou o padrão: o quadro volta pro branco');
  openLook();
  w.selectBoardBg(tile('#1f845a'));
  ok(L('tb_board_bg') === '#1f845a' && lastToast() === 'Fundo da agenda e dos quadros: Verde', 'escolheu o Verde');
  {
    const B2 = await boot(REPO, { ...DADOS.data, tb_board_bg: 'red;background:url(//x)' });
    B2.w.eval("closeAllSheets(); openHub(); hubGo('backlog'); blOpenBoard('');");
    ok(B2.w.eval('boardBg') === '' && !B2.$('list-sheet').classList.contains('bl-bg') && !B2.$('list-sheet').getAttribute('style'), 'aparelho com um fundo estragado guardado: abre no padrão (nada vai pro CSS)');
    ok(!B2.errors.length, 'nenhum erro nesse aparelho' + (B2.errors.length ? ': ' + B2.errors[0].slice(0, 160) : ''));
    B2.w.close();
  }

  // ======================================================================================================
  console.log('\nC) Celular ↔ conta:');
  server.addUser(EMAIL, 'senha123', UID);
  const meta = () => server.users.get(EMAIL).meta;
  const boardAt = () => Number(L('tb__board_at')) || 0;
  ev('closeAllSheets()');
  w.openConfigSheet(); w.openConfigSync(); await waitFor(() => server.createClientCalls === 1);
  $('sync-email').value = EMAIL; $('sync-password').value = 'senha123'; await w.fazSyncLogin();
  await waitFor(() => !!L('tb__sync'), 20000);
  await waitFor(() => meta().faz_board_at, 9000);
  ok(meta().faz_board_bg === '#1f845a' && meta().faz_board_at === boardAt() && boardAt() > 0, 'a 1ª sincronização leva o fundo (Verde) pra conta, com a hora da mudança');
  const syncDone = async () => { const st = L('tb__sync'); w.fazSyncNow(); await waitFor(() => L('tb__sync') !== st, 20000); await sleep(80); };
  let n0 = server.log.length;
  await syncDone();
  ok(!server.log.slice(n0).some((x) => x.op === 'updateUser'), 'sincronizar de novo: não regrava nada');
  // aparelho novo: pega o da conta (não estraga a conta com o padrão)
  {
    const B3 = await boot(REPO, {}, { server });
    B3.w.openConfigSheet(); B3.w.openConfigSync(); await waitFor(() => server.createClientCalls === 2);
    B3.$('sync-email').value = EMAIL; B3.$('sync-password').value = 'senha123'; await B3.w.fazSyncLogin();
    await waitFor(() => !!B3.L('tb__sync'), 20000);
    await waitFor(() => B3.w.eval('boardBg') === '#1f845a', 9000);
    ok(B3.w.eval('boardBg') === '#1f845a' && B3.L('tb_board_bg') === '#1f845a' && meta().faz_board_bg === '#1f845a', 'aparelho novo: pega o Verde da conta (e não manda o padrão dele pra lá)');
    ok(!B3.errors.length, 'nenhum erro no aparelho novo' + (B3.errors.length ? ': ' + B3.errors[0].slice(0, 160) : ''));
    B3.w.close();
  }
  // mudou no PC (mais novo) → chega no celular, com o quadro aberto
  openBoard();
  const at1 = meta().faz_board_at;
  Object.assign(meta(), { faz_board_bg: '#c9372c', faz_board_at: at1 + 5000 });
  n0 = server.log.length;
  await syncDone(); await waitFor(() => ev('boardBg') === '#c9372c');
  ok(ev('boardBg') === '#c9372c' && L('tb_board_bg') === '#c9372c' && boardAt() === at1 + 5000, 'mudou no PC pra Vermelho: chegou no celular, com a hora de lá');
  ok(sheet().classList.contains('bl-bg') && bgOf() === '#c9372c' && barra() === '#c9372c', 'o quadro aberto já fica vermelho (a barra do Android também)');
  ok(lastToast() === 'Fundo da agenda e dos quadros mudou no outro aparelho 🎨', 'aviso: "' + lastToast() + '"');
  ok(!server.log.slice(n0).some((x) => x.op === 'updateUser'), 'e não manda nada de volta pra conta');
  // mudança mais velha na conta não ganha
  Object.assign(meta(), { faz_board_bg: '#89609e', faz_board_at: 5 });
  await syncDone(); await waitFor(() => meta().faz_board_bg === '#c9372c');
  ok(ev('boardBg') === '#c9372c' && meta().faz_board_bg === '#c9372c' && meta().faz_board_at === boardAt(), 'um fundo mais velho na conta não ganha: o celular fica no Vermelho e conserta a conta');
  // a cor do app vai sozinha
  openLook();
  n0 = server.log.length;
  w.selectThemeColor(w.document.querySelector('.theme-color-btn[data-color="#8b5cf6"]'));
  await waitFor(() => meta().faz_theme === '#8b5cf6', 12000);
  const ups = server.log.slice(n0).filter((x) => x.op === 'updateUser');
  ok(ups.length >= 1 && ups.every((x) => !('faz_board_bg' in x.data) && !('faz_board_at' in x.data)), 'trocar a cor do app grava só a cor (o fundo, que não mudou, fica como está)');
  // as duas mudaram no outro aparelho
  Object.assign(meta(), { faz_theme: '#ef4444', faz_prefs_at: meta().faz_prefs_at + 9000, faz_board_bg: '#b83280', faz_board_at: meta().faz_board_at + 9000 });
  await syncDone(); await waitFor(() => ev('boardBg') === '#b83280');
  ok(ev('boardBg') === '#b83280' && ev('themeColor') === '#ef4444', 'a cor do app e o fundo mudaram juntos no PC: os dois chegaram (Rosa, vermelho)');
  ok(lastToast() === 'Fundo e outras configurações mudaram no outro aparelho', 'aviso: "' + lastToast() + '"');
  openLook();
  ok(J(tileOn()) === '["#b83280"]', 'Config → Aparência marca o Rosa');

  // ======================================================================================================
  console.log('\nD) Backup do celular:');
  const data = JSON.parse(ev('JSON.stringify(collectFazData())'));
  ok(data.tb_board_bg === '#b83280' && !('tb__board_at' in data), 'o backup leva o fundo (tb_board_bg), sem a hora dele');
  w.location.reload = () => {};
  const reload = () => ev("boardBg = fazBoardBgClean(localStorage.getItem('tb_board_bg'))"); // o app recarrega depois de restaurar
  const pack = (bg) => ({ signature: 'faz-timeblock-backup', exportedAt: new Date().toISOString(), data: Object.assign({}, data, bg === null ? {} : { tb_board_bg: bg }) });
  let atR = boardAt();
  ev(`applyFazImport(${J(pack('#b83280'))})`); reload();
  ok(L('tb_board_bg') === '#b83280' && boardAt() === atR, 'restaurou um backup com o mesmo fundo: não conta como mudança');
  ev(`applyFazImport(${J(pack('#5f6b7a'))})`); reload();
  ok(L('tb_board_bg') === '#5f6b7a' && boardAt() > atR, 'restaurou um backup com outro fundo (Cinza): vira a mudança mais nova');
  await syncDone(); await waitFor(() => meta().faz_board_bg === '#5f6b7a');
  ok(meta().faz_board_bg === '#5f6b7a' && meta().faz_board_at === boardAt(), 'e vai pra conta (o PC fica igual)');
  atR = boardAt();
  ev('undoFazImport()'); reload();
  ok(L('tb_board_bg') === '#b83280' && boardAt() > atR, 'desfez a restauração: volta o Rosa, também como a mudança mais nova');
  const noBg = pack(null); delete noBg.data.tb_board_bg;
  atR = boardAt();
  ev(`applyFazImport(${J(noBg)})`); reload();
  ok(L('tb_board_bg') === null && ev('boardBg') === '' && boardAt() > atR, 'backup sem o fundo (de antes desta versão): fica no padrão');
  ev('undoFazImport()'); reload();
  await syncDone(); await waitFor(() => meta().faz_board_bg === '#b83280');
  ok(ev('boardBg') === '#b83280' && meta().faz_board_bg === '#b83280', 'desfez de novo: Rosa aqui e na conta');

  // ======================================================================================================
  console.log('\nE) PC: Configurações → Aparência e a aba Quadros:');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(String(e && (e.stack || e.message) || e)));
  vc.on('error', (...a) => { const m = a.map(String).join(' '); if (!m.startsWith('[Faz kanban]')) errors.push(m); });
  const inline = ['faz-config.js', 'metas.js', 'assistente.js', 'sync.js'].map((f) => '<script>' + fs.readFileSync(path.join(REPO, f), 'utf8') + '</script>').join('');
  const html = pcHtml.replace(/<script src="[^"]*"><\/script>/g, '').replace('<script>window.FAZ_SYNC_CORE_ONLY = true;</script>', '')
    .replace('<head>', '<head><script>window.tailwind = {}; window.FAZ_SYNC_CORE_ONLY = true;</script>' + inline);
  // a sessão guardada no PC é de dias atrás: o fundo velho (Azul)
  server.storedSession = { access_token: 'tok', user: { id: UID, email: EMAIL, user_metadata: Object.assign(JSON.parse(J(meta())), { faz_board_bg: '#0079bf', faz_board_at: 1 }) } };
  const blobs = [], clicks = [];
  const dom = new JSDOM(html, {
    url: 'https://jhonatanfavero.github.io/Faz-App/kanban.html', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(pw) {
      boot.travarRelogio(pw);
      pw.supabase = { createClient: makeCreateClient(server) };
      pw.CSS = pw.CSS || {}; pw.CSS.escape = pw.CSS.escape || ((s) => String(s).replace(/["\\]/g, '\\$&'));
      pw.URL.createObjectURL = (b) => { blobs.push(b); return 'blob:faz/' + blobs.length; };
      pw.URL.revokeObjectURL = () => {};
      pw.HTMLAnchorElement.prototype.click = function () { clicks.push({ href: this.href, download: this.download }); };
    },
  });
  const pw = dom.window, pd = pw.document, Q = (id) => pd.getElementById(id);
  const click = (el) => el.dispatchEvent(new pw.MouseEvent('click', { bubbles: true, cancelable: true }));
  const vb = () => Q('view-board'), pcBg = () => vb().style.getPropertyValue('--board-bg').trim();
  const pTiles = () => [...pd.querySelectorAll('#cfg-board-bgs [data-cfg-bbg]')];
  const pTile = (c) => pTiles().find((b) => b.dataset.cfgBbg === c);
  const pOn = () => pTiles().filter((b) => b.classList.contains('on')).map((b) => b.dataset.cfgBbg);
  const pcToast = () => Q('toast').textContent;
  const sumCor = () => Q('cfg-s-cor').textContent;
  await waitFor(() => pd.querySelectorAll('section.col').length >= 1, 8000);
  await waitFor(() => pcBg() === '#b83280', 4000);
  ok(vb().classList.contains('bb-on') && pcBg() === '#b83280' && !vb().classList.contains('bb-light'), 'abriu com o fundo da conta (Rosa), não com o da sessão velha guardada no PC (Azul)');
  click(Q('tab-agenda')); await sleep(30);
  ok(vb().classList.contains('bb-on') && pcBg() === '#b83280', 'na Agenda: o mesmo fundo (V40.56.0; até a V40.55.0 ficava sem)');
  click(Q('tab-notas')); await sleep(30);
  ok(!vb().classList.contains('bb-on'), 'nas Notas: sem o fundo');
  click(Q('tab-listas')); await sleep(30);
  ok(vb().classList.contains('bb-on') && pcBg() === '#b83280', 'de volta na aba Quadros: o fundo volta');
  const pcCss = pcHtml.match(/<style>([\s\S]*?)<\/style>/)[1];
  ok(/#view-board\.bb-on \{[^}]*background: var\(--board-bg\)/.test(pcCss) && /#view-board\.bb-on \.qb-tab-wrap\.on \{ background: #fff;/.test(pcCss) && /#view-board\.bb-on #btn-new-list \{[^}]*color: var\(--bb-ink\)/.test(pcCss), 'o CSS: a cor atrás das listas, a aba do quadro aberto branca e o "Nova lista" claro');
  click(Q('btn-cfg')); await sleep(40);
  const sec = pd.querySelector('[data-cfg-sec="cor"]');
  ok(sec.querySelector('.cfg-sec-t').textContent === 'Aparência' && J([...sec.querySelectorAll('.cfg-lbl')].map((x) => x.textContent)) === J(['Cor do app', 'Fundo da agenda e dos quadros']), 'o tópico "Aparência" (era "Cor do app"): a cor do app e o fundo dos quadros');
  ok(pTiles().length === 10 && J(pTiles().map((b) => b.querySelector('.bbg-name').textContent)) === J(pal.map((x) => x[1])) && pTiles().every((b) => b.querySelectorAll('.bbg-prev i').length === 2), 'as 10 opções do celular, na mesma ordem, cada uma um quadrinho com o nome');
  ok(J(pOn()) === '["#b83280"]' && pTile('#b83280').getAttribute('aria-checked') === 'true', 'o atual (Rosa) está marcado');
  ok(/fundo Rosa$/.test(sumCor()) && Q('cfg-s-cor').querySelectorAll('.cfg-dot').length === 2, 'o tópico fechado diz a cor e o fundo: "' + sumCor() + '"');
  const atPc0 = meta().faz_board_at, theme0 = meta().faz_theme;
  click(pTile('#2b3440'));
  ok(vb().classList.contains('bb-on') && pcBg() === '#2b3440' && J(pOn()) === '["#2b3440"]', 'clicou no Grafite: a tela muda na hora');
  await waitFor(() => meta().faz_board_bg === '#2b3440'); await sleep(30);
  ok(meta().faz_board_bg === '#2b3440' && meta().faz_board_at > atPc0 && meta().faz_theme === theme0, 'gravou na conta, mais novo que o último (a cor do app continua a mesma)');
  ok(pcToast() === 'Fundo da agenda e dos quadros: Grafite. No celular muda na próxima sincronização.', 'aviso: "' + pcToast() + '"');
  click(pTile(''));
  await waitFor(() => meta().faz_board_bg === ''); await sleep(30);
  ok(!vb().classList.contains('bb-on') && !pcBg() && meta().faz_board_bg === '' && J(pOn()) === '[""]', 'Padrão: a aba Quadros volta pro cinza de sempre (na conta: "")');
  ok(!/fundo/.test(sumCor()) && /Vermelho/.test(sumCor()), 'no padrão, o tópico fechado diz só a cor: "' + sumCor() + '"');
  // sem internet: volta como estava
  server.failAuth = 1;
  click(pTile('#1f845a'));
  await waitFor(() => !vb().classList.contains('bb-on') && /não foi salva|Não foi possível salvar/.test(pcToast()), 3000);
  ok(!vb().classList.contains('bb-on') && J(pOn()) === '[""]' && meta().faz_board_bg === '', 'sem internet: volta pro Padrão e a conta não muda');
  ok(/não foi salva|Não foi possível salvar/.test(pcToast()), 'aviso: "' + pcToast() + '"');
  // cor clara vinda da conta
  Object.assign(meta(), { faz_board_bg: '#F5F5DC', faz_board_at: meta().faz_board_at + 1000 });
  click(Q('cfg-close')); await sleep(20); click(Q('btn-cfg'));
  await waitFor(() => pcBg() === '#f5f5dc', 3000);
  ok(vb().classList.contains('bb-on') && vb().classList.contains('bb-light') && pcBg() === '#f5f5dc' && !pOn().length, 'chegou uma cor clara de fora da paleta: aplica com a letra escura (.bb-light), sem marcar nenhuma');
  ok(/fundo cor própria$/.test(sumCor()), 'e o tópico diz "' + sumCor() + '"');
  // estragado na conta: fica como está
  Object.assign(meta(), { faz_board_bg: 'url(//x)', faz_board_at: meta().faz_board_at + 1000 });
  click(Q('cfg-close')); await sleep(20); click(Q('btn-cfg')); await sleep(200);
  ok(pcBg() === '#f5f5dc', 'um fundo estragado na conta não entra');
  click(pTile('#89609e'));
  await waitFor(() => meta().faz_board_bg === '#89609e'); await sleep(30);
  const atRoxo = meta().faz_board_at;
  // a sessão velha (de antes da última mudança feita aqui) não volta a tela pra trás
  server.emitters.forEach((e) => e('TOKEN_REFRESHED', { access_token: 'tok', user: { id: UID, email: EMAIL, user_metadata: { faz_board_bg: '#0079bf', faz_board_at: atRoxo - 10 } } }));
  await sleep(60);
  ok(pcBg() === '#89609e' && J(pOn()) === '["#89609e"]', 'dado mais velho que a última mudança feita aqui não volta a tela pra trás (fica Roxo)');
  // o backup do PC leva o fundo
  click(Q('cfg-backup'));
  await waitFor(() => blobs.length === 1, 6000); await sleep(40);
  const file = await new Promise((res, rej) => { const fr = new pw.FileReader(); fr.onload = () => res(JSON.parse(fr.result)); fr.onerror = rej; fr.readAsText(blobs[0]); });
  ok(file.data.tb_board_bg === '#89609e', 'o backup salvo no PC leva o fundo (tb_board_bg: ' + file.data.tb_board_bg + ')');
  click(Q('cfg-close')); await sleep(20);

  // ======================================================================================================
  console.log('\nF) PC ↔ celular:');
  openBoard();
  await syncDone(); await waitFor(() => ev('boardBg') === '#89609e');
  ok(ev('boardBg') === '#89609e' && bgOf() === '#89609e', 'o Roxo escolhido no PC chegou no celular (o quadro aberto já fica roxo)');
  ok(lastToast() === 'Fundo da agenda e dos quadros mudou no outro aparelho 🎨', 'aviso no celular: "' + lastToast() + '"');
  openLook();
  w.selectBoardBg(tile('#b9580f'));
  await waitFor(() => meta().faz_board_bg === '#b9580f', 12000);
  ok(meta().faz_board_bg === '#b9580f' && meta().faz_board_at === boardAt(), 'o celular escolheu Laranja (foi pra conta sem precisar tocar em Sincronizar)');
  click(Q('btn-cfg'));
  await waitFor(() => pcBg() === '#b9580f', 3000);
  ok(pcBg() === '#b9580f' && J(pOn()) === '["#b9580f"]' && /fundo Laranja$/.test(sumCor()), 'abriu Configurações no PC: já está Laranja (marcado e no resumo)');
  click(Q('cfg-close')); await sleep(20);
  ok(!errors.length, 'nenhum erro na tela do PC' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
  const errs = A.errors.filter((e) => !/Not implemented: (window\.(scrollTo|alert)|navigation)/.test(e));
  ok(!errs.length, 'nenhum erro no celular' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));

  // ======================================================================================================
  console.log('\nG) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (da V40.56.0 em diante, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(5[5-9]\.\d+|[6-9]\d\.\d+)$/.test(vNum) && /\/\/ V10\.69 - v40\.55\.0 /.test(sw) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')) && new RegExp(`v${vRe}<\\/div>`).test(pcHtml) && new RegExp(`version: 'v${vRe}'`).test(fs.readFileSync(path.join(REPO, 'app.js'), 'utf8')), `v${vNum} (da V40.55.0 em diante) no sw.js, nos dois selos e no app.js`);
  ok(/V10\.69 - v40\.55\.0 \(Pedido dele em 03\/12, 08h07/.test(sw), 'o comentário da V40.55.0 no sw.js');

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  try { w.close(); pw.close(); } catch (e) {}
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
