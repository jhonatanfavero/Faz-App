// V40.53.1 — Arquivar e Excluir em cima (pedido dele em 30/11, 10h44: "deixa um pouco menor o arquivar e excluir faz
// aparecer na parte superior do app"). No celular, segurando um cartão dos Quadros, os dois aparecem no lugar do topo
// das Listas (o ←, o nome e o ⋯), da altura dele (eram 74 px, embaixo); o cartão arrastado fica apagadinho em cima
// deles; acima deles (a barra de status) também vale; a lista rola pelo fim dela. A geometria de verdade (o toque, o
// iPhone, a área segura) fica no Chrome: tests/navegador/toque_listas.js e iphone.js.
// Uso: TZ='America/Sao_Paulo' node test_v40531.js <repo> <backup.json>
const fs = require('fs'), path = require('path'), boot = require('./boot_app');
const REPO = process.argv[2], backup = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };

// Geometria falsa (a do test_v4091.js, só com 2 listas na tela): o topo das Listas de y=8 a 52; o quadro 340×600 em
// (0,60); listas de 150 px a partir de x=12, com vão de 8; o nome em cima (40 px) e os cartões de 44 px a cada 50 px
// desde y=100; Arquivar | Excluir no lugar do topo.
function fakeGeometry(w) {
  const Z = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
  const W = () => w.document.getElementById('backlog-columns-wrapper');
  const colX = (col) => { const cs = [...W().children].filter((c) => c.dataset.columnId); return 12 + cs.indexOf(col) * 158; };
  w.Element.prototype.getBoundingClientRect = function () {
    if (this.id === 'list-sheet') return box(0, 0, 340, 660);
    if (this.id === 'list-topbar') return box(0, 8, 340, 44);
    if (this.id === 'backlog-columns-wrapper') return box(0, 60, 340, 600);
    if (this.id === 'bl-drop-zones') return this.classList.contains('hidden') ? Z : box(12, 8, 316, 44);
    if (this.id === 'bl-drop-arq') return box(12, 8, 154, 44);
    if (this.id === 'bl-drop-exc') return box(174, 8, 154, 44);
    const col = this.closest ? this.closest('#backlog-columns-wrapper > [data-column-id]') : null;
    if (!col) return Z;
    const left = colX(col) - (W().scrollLeft || 0);
    if (this === col) return box(left, 60, 150, 600);
    if (this.closest('.zoom-col-head')) return box(left, 60, 150, 40);
    const cards = col.querySelector('.bl-cards');
    if (!cards || !cards.contains(this)) return box(left, 620, 150, 40); // o pé (Adicionar cartão)
    const child = [...cards.children].find((ch) => ch === this || ch.contains(this));
    let y = 100;
    for (const ch of cards.children) { if (ch === child) break; if (ch.classList.contains('bl-src-gone')) continue; y += 50; }
    return box(left + 6, y, 138, child && child.classList.contains('bl-src-gone') ? 0 : 44);
  };
  Object.defineProperty(w.HTMLElement.prototype, 'offsetLeft', { configurable: true, get() { return this.parentElement && this.parentElement.id === 'backlog-columns-wrapper' && this.dataset.columnId ? colX(this) : 0; } });
  Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return this.parentElement && this.parentElement.id === 'backlog-columns-wrapper' && this.dataset.columnId ? 150 : 0; } });
  const wr = W();
  let sl = 0;
  Object.defineProperty(wr, 'scrollLeft', { configurable: true, get: () => sl, set: (v) => { sl = Math.max(0, Math.min(wr.scrollWidth - 340, Number(v) || 0)); } });
  Object.defineProperty(wr, 'clientWidth', { configurable: true, get: () => 340 });
  Object.defineProperty(wr, 'scrollWidth', { configurable: true, get: () => { const n = [...wr.children].filter((c) => c.dataset.columnId).length; return Math.max(340, 12 + n * 158 + 4); } });
  wr.scrollTo = function (o) { this.scrollLeft = o && o.left != null ? o.left : this.scrollLeft; };
}

(async () => {
  const A = await boot(REPO, backup.data), { w, $ } = A;
  const doc = w.document, W = () => $('backlog-columns-wrapper');
  const css = fs.readFileSync(path.join(REPO, 'style.css'), 'utf8');
  const cols = w.eval('backlogColumnsDb.map(c => c.id)');
  const idsOf = (c) => w.eval(`backlogDb.filter(x => getItemColumn(x) === '${c}').map(x => x.id)`);
  const card = (id) => doc.querySelector(`[data-bl-card="${id}"]`);
  const fire = (target, type, pts) => { const e = new w.Event(type, { bubbles: true, cancelable: true }); e.touches = pts.map(([clientX, clientY]) => ({ clientX, clientY })); target.dispatchEvent(e); return e; };
  const X = (ci) => 12 + ci * 158 + 75 - W().scrollLeft, Y = (k) => 100 + k * 50;
  const Zs = () => $('bl-drop-zones'), over = (id) => $(id).classList.contains('over'), ghost = () => doc.querySelector('body > .bl-ghost');
  fakeGeometry(w);
  w.openListSheet(); await sleep(120);
  w.setBacklogZoom(2); await sleep(60);
  if (cols.length < 2 || idsOf(cols[0]).length < 3) { console.log('backup de teste precisa de 2 listas, com 3+ cartões na primeira'); process.exit(2); }

  console.log('A) O CSS: em cima, menores e por cima do cartão arrastado:');
  const rule = (sel) => { const i = css.indexOf(sel + ' {'); return i < 0 ? '' : css.slice(i, css.indexOf('}', i)); };
  const zr = rule('#bl-drop-zones:not(.hidden)'), dz = rule('.bl-dz'), gh = rule('.bl-ghost'), ghz = rule('.bl-ghost.bl-ghost-zone');
  ok(/position: fixed/.test(zr) && /top: calc\(max\(env\(safe-area-inset-top\), 12px\) \+ var\(--faz-top-clear, 0px\)\)/.test(zr) && !/bottom/.test(zr), 'presos em cima (sem o topo das Listas na tela, logo abaixo da área segura e da faixa que o iOS embaça), não embaixo');
  const zi = Number((zr.match(/z-index: (\d+)/) || [])[1]), gi = Number((gh.match(/z-index: (\d+)/) || [])[1]);
  ok(zi > gi, `por cima do cartão arrastado (z ${zi}, o cartão ${gi}), pra ver qual acendeu`);
  ok(/height: 44px/.test(dz) && !/flex-direction: column/.test(dz) && /font-size: 13px/.test(dz) && /font-size: 18px/.test(rule('.bl-dz i')), 'menores: 44 px de altura (eram 74), com o ícone do lado do nome');
  ok(/opacity: \.5/.test(ghz) && /scale\(\.9\)/.test(ghz), 'o cartão em cima deles fica apagadinho (e um pouco menor)');

  console.log('\nB) Segurando um cartão:');
  const a0 = idsOf(cols[0]);
  const src = card(a0[0]).querySelector('.bl-cn');
  fire(src, 'touchstart', [[X(0), Y(0) + 20]]); await sleep(460);
  ok(!!ghost() && !Zs().classList.contains('hidden'), 'aparecem Arquivar e Excluir');
  ok(Zs().style.top === '8px' && !Zs().style.bottom && Zs().style.left === '12px' && Zs().style.width === '316px', 'no lugar do topo das Listas (← nome ⋯), da altura dele, com 12 px de cada lado');
  fire(src, 'touchmove', [[60, 30]]);
  ok(over('bl-drop-arq') && !over('bl-drop-exc') && ghost().classList.contains('bl-ghost-zone') && !doc.querySelector('.zoom-slot'), 'em cima de Arquivar: ele acende, o cartão fica apagadinho e nenhuma lista recebe');
  fire(src, 'touchmove', [[60, 2]]);
  ok(over('bl-drop-arq'), 'acima deles (na barra de status) também vale');
  fire(src, 'touchmove', [[290, 20]]);
  ok(over('bl-drop-exc') && !over('bl-drop-arq'), 'do lado direito: Excluir');
  fire(src, 'touchmove', [[X(1), 62]]);
  ok(!over('bl-drop-exc') && !over('bl-drop-arq') && !ghost().classList.contains('bl-ghost-zone') && !!doc.querySelector('.zoom-slot'), 'logo abaixo deles (no nome da lista) já é a lista: apaga o destaque, o cartão volta ao normal e o espaço abre');
  fire(src, 'touchmove', [[X(1), 640]]);
  ok(w.eval('_dragState && _dragState.edgeY') === 1, 'no fim da lista (embaixo, onde eles ficavam), a lista rola pra baixo');
  fire(src, 'touchmove', [[X(1), Y(1) + 5]]);
  ok(w.eval('_dragState && _dragState.edgeY') === 0, 'no meio dela, não rola');
  fire(src, 'touchcancel', []); await sleep(40);
  ok(Zs().classList.contains('hidden') && !ghost() && idsOf(cols[0]).join() === a0.join(), 'toque cancelado: os campos somem e nada muda');

  console.log('\nC) Soltar em cima deles:');
  const nArq = w.eval('archiveDb.length');
  let s = card(a0[1]).querySelector('.bl-cn');
  fire(s, 'touchstart', [[X(0), Y(1) + 20]]); await sleep(460);
  fire(s, 'touchmove', [[60, 30]]);
  fire(s, 'touchend', []); await sleep(40);
  ok(!idsOf(cols[0]).includes(a0[1]) && w.eval('archiveDb.length') === nArq + 1 && Zs().classList.contains('hidden') && !ghost(), 'soltou em Arquivar: foi pros Arquivados e os campos somem');
  s = card(a0[2]).querySelector('.bl-cn');
  fire(s, 'touchstart', [[X(0), Y(1) + 20]]); await sleep(460);
  fire(s, 'touchmove', [[290, 30]]);
  fire(s, 'touchend', []); await sleep(60);
  ok(!w.eval(`backlogDb.some(x => x.id === '${a0[2]}')`) && w.eval('(undoStack[undoStack.length - 1] || {}).label') === 'Tarefa excluída', 'soltou em Excluir: apagada, com o Desfazer ("Tarefa excluída")');
  w.fazUndo(); await sleep(40);
  ok(idsOf(cols[0]).includes(a0[2]), 'Desfazer traz de volta');

  console.log('\nD) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (da V40.53.2 em diante, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(53\.[1-9]|5[4-9]\.\d+|[6-9]\d\.\d+)$/.test(vNum) && /\/\/ V10\.64 - v40\.53\.1 /.test(sw) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8')) && new RegExp(`version: 'v${vRe}'`).test(fs.readFileSync(path.join(REPO, 'app.js'), 'utf8')), `v${vNum} (da V40.53.1 em diante) no sw.js, nos dois selos e no app.js`);
  ok(A.errors.length === 0, 'nenhum erro de página' + (A.errors.length ? ': ' + A.errors[0].slice(0, 200) : ''));

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  try { w.close(); } catch (e) {}
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); console.log(`\n==== RESULTADO: ${pass} passaram, ${fail + 1} falharam ====`); process.exit(1); });
