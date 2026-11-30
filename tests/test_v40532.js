// V40.53.2 — tela do PC (kanban.html): as setas da Agenda andam UM dia (pedido dele em 30/11, 14h10, com a foto da
// Semana em "5 dias" de 28/11 a 2/12: "quando tiver selecionado 4 5 6 7 independente da quantidade de dias e mover para
// o lado eu quero que avance um dia, por exemplo pra tres dias se tiver exibindo 3 4 5 e apertar > que apareça 4 5 6...
// e não passe a semana"). Na V40.52.0 andavam os N dias da tela. Vale no < e no >, nas setas ← → do teclado, com
// qualquer número de dias na tela, e no Dia (que já andava um).
// Uso: TZ='America/Sao_Paulo' node test_v40532.js <repo> <backup.json>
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
      w.supabase = { createClient: makeCreateClient(server) };
      w.CSS = w.CSS || {}; w.CSS.escape = w.CSS.escape || ((s) => String(s).replace(/["\\]/g, '\\$&'));
      w.HTMLElement.prototype.scrollIntoView = function () {};
      w.HTMLElement.prototype.scrollTo = function () {};
    },
  });
  const cw = dom.window, cd = cw.document, Q = (id) => cd.getElementById(id);
  const click = (el) => el.dispatchEvent(new cw.MouseEvent('click', { bubbles: true, cancelable: true, clientX: 400, clientY: 300 }));
  const key = (k) => cd.body.dispatchEvent(new cw.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const days = () => [...cd.querySelectorAll('#ag-cols .ag-list')].map((l) => l.dataset.day.slice(5)).join(' ');
  const label = () => T(Q('ag-label'));
  await waitFor(() => cd.querySelectorAll('#columns .card').length > 0);
  // a tela de 1440 px (o jsdom não mede)
  Object.defineProperty(Q('board'), 'clientWidth', { get: () => 1440, configurable: true });
  Object.defineProperty(Q('ag-week'), 'clientWidth', { get: () => 1440, configurable: true });
  click(Q('tab-agenda')); await sleep(30);
  click(cd.querySelector('.ag-view[data-view="week"]')); click(Q('ag-today')); await sleep(30);

  console.log('A) 7 dias na tela:');
  ok(days() === '11-16 11-17 11-18 11-19 11-20 11-21 11-22' && label() === '16 a 22 de nov', 'Hoje (segunda 16): 7 dias a partir de hoje');
  click(Q('ag-next')); await sleep(20);
  ok(days() === '11-17 11-18 11-19 11-20 11-21 11-22 11-23' && label() === '17 a 23 de nov', 'o > anda um dia (17 a 23), não a semana');
  click(Q('ag-prev')); await sleep(20);
  ok(days().startsWith('11-16') && label() === '16 a 22 de nov', 'o < volta um dia (16 a 22)');
  key('ArrowRight'); await sleep(20);
  ok(days().startsWith('11-17 ') && label() === '17 a 23 de nov', 'a seta → do teclado também anda um dia');
  key('ArrowLeft'); await sleep(20);
  ok(days().startsWith('11-16 ') && label() === '16 a 22 de nov', 'e a ← volta um');

  console.log('\nB) Com menos dias na tela (o zoom: 5, 4, 3):');
  const zoomTo = async (n) => { for (let i = 0; i < 8 && cd.querySelectorAll('#ag-cols .ag-list').length > n; i++) { click(Q('zoom-in')); await sleep(10); } };
  await zoomTo(5);
  ok(days() === '11-16 11-17 11-18 11-19 11-20' && T(Q('zoom-reset')) === '5 dias', '5 dias: 16 a 20');
  for (let i = 0; i < 12; i++) click(Q('ag-next'));
  await sleep(20);
  ok(days() === '11-28 11-29 11-30 12-01 12-02' && label() === '28 de nov a 2 de dez', '12 vezes o >: 28/11 a 2/12 (a tela da foto dele)');
  click(Q('ag-next')); await sleep(20);
  ok(days() === '11-29 11-30 12-01 12-02 12-03' && label() === '29 de nov a 3 de dez', 'mais um >: 29/11 a 3/12 (um dia, não a semana)');
  click(Q('ag-prev')); await sleep(20);
  ok(days().startsWith('11-28 ') && label() === '28 de nov a 2 de dez', 'o <: volta pra 28/11 a 2/12');
  await zoomTo(4);
  click(Q('ag-next')); await sleep(20);
  ok(days() === '11-29 11-30 12-01 12-02', '4 dias: o > anda um (29/11 a 2/12)');
  await zoomTo(3);
  ok(days() === '11-29 11-30 12-01', '3 dias: 29, 30 e 1');
  click(Q('ag-next')); await sleep(20);
  ok(days() === '11-30 12-01 12-02' && label() === '30 de nov a 2 de dez', 'o exemplo dele: com 3 dias, o > tira o primeiro e põe o seguinte (30, 1 e 2)');
  key('ArrowLeft'); await sleep(20);
  ok(days() === '11-29 11-30 12-01', 'e a ← volta um (29, 30 e 1)');
  click(Q('zoom-reset')); await sleep(20);
  ok(cd.querySelectorAll('#ag-cols .ag-list').length === 7 && days().startsWith('11-29 '), 'voltar ao normal: 7 dias, a partir do mesmo dia');

  console.log('\nC) O Dia e o Hoje continuam iguais:');
  click(cd.querySelector('#ag-cols .ag-day-btn[data-day="2026-11-30"]')); await sleep(30);
  ok(label() === 'Segunda, 30 de novembro', 'clicou no dia: abre o Dia');
  click(Q('ag-next')); await sleep(20);
  ok(label() === 'Terça, 1 de dezembro', 'no Dia o > anda um dia (como antes)');
  click(cd.querySelector('.ag-view[data-view="week"]')); await sleep(20);
  ok(days().startsWith('12-01 ') && cd.querySelectorAll('#ag-cols .ag-list').length === 7, 'voltou pra Semana: a partir desse dia');
  click(Q('ag-today')); await sleep(20);
  ok(days().startsWith('11-16 ') && label() === '16 a 22 de nov', '"Hoje" põe hoje primeiro');

  console.log('\nD) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (da V40.53.3 em diante, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(53\.([2-9]|\d\d)|5[4-9]\.\d+|[6-9]\d\.\d+)$/.test(vNum) && /\/\/ V10\.65 - v40\.53\.2 /.test(sw) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')) && new RegExp(`v${vRe}<\\/div>`).test(page) && new RegExp(`version: 'v${vRe}'`).test(fs.readFileSync(path.join(REPO, 'app.js'), 'utf8')), `v${vNum} (da V40.53.2 em diante) no sw.js, nos dois selos e no app.js`);
  ok(/V40\.53\.2 \(pedido dele em 30\/11/.test(page), 'o comentário da V40.53.2 no kanban.html');
  ok(!errors.length, 'nenhum erro na tela do PC' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  try { cw.close(); } catch (e) {}
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); console.log(`\n==== RESULTADO: ${pass} passaram, ${fail + 1} falharam ====`); process.exit(1); });
