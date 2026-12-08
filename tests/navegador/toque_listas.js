// Listas afastadas e arrastar cartão entre listas, em Chrome de verdade com TOQUE de verdade
// (eventos de toque injetados pelo protocolo do navegador: o gesto passa pelo mesmo caminho de um dedo).
// Opcional: precisa do Playwright. Uso: node tests/navegador/toque_listas.js
//   CHROME=/caminho/do/chrome  usa um Chrome já instalado · FOTOS=/pasta  salva imagens das telas
const { abrir } = require('./apoio');
(async () => {
  const { ctx, base, ok, foto, fim } = await abrir();
  const errs = [];
  const m = await ctx.newPage(); m.on('pageerror', (e) => errs.push(String(e)));
  await m.goto(base + 'index.html'); await m.waitForTimeout(900);
  const cdp = await ctx.newCDPSession(m);
  const pts = (arr) => arr.map((p, i) => ({ x: Math.round(p.x), y: Math.round(p.y), id: i + 1 }));
  const touch = (type, ...p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: (type === 'touchEnd' || type === 'touchCancel') ? [] : pts(p) });
  const glide = async (from, to, steps = 8) => { for (let i = 1; i <= steps; i++) { await touch('touchMove', { x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps }); await m.waitForTimeout(25); } };
  const press = async (p) => { await touch('touchStart', p); await m.waitForTimeout(520); };
  const drop = async (type = 'touchEnd') => { await touch(type); await m.waitForTimeout(350); };
  const drag = async (from, to, hold = 0) => { await press(from); await glide(from, to); if (hold) await m.waitForTimeout(hold); await drop(); };
  const rect = (sel) => m.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height }; }, sel);
  const colIdsOf = (c) => m.evaluate((c) => backlogDb.filter((x) => (x.columnId || 'col_geral') === c).map((x) => x.id), c);
  const formOpen = () => m.evaluate(() => !document.getElementById('backlog-form-view').classList.contains('hidden'));
  const W = '#backlog-columns-wrapper';

  await m.evaluate(() => { backlogDb.filter((x) => (x.columnId || 'col_geral') === 'col_geral')[1].color = '#ec4899'; saveBacklog(); openListSheet(); });
  await m.waitForTimeout(700);
  const cols = await m.evaluate(() => backlogColumnsDb.map((c) => c.id));
  const painted = await m.evaluate(() => backlogDb.find((x) => x.color === '#ec4899').id);

  console.log('A) O quadro com 1 lista na tela (V40.53.0: a beiradinha da próxima, como no Trello):');
  // geometria do quadro: listas inteiras na tela e quanto aparece da primeira lista cortada
  const geo = () => m.evaluate(() => {
    const w = document.getElementById('backlog-columns-wrapper'), wr = w.getBoundingClientRect(), cs = [...w.querySelectorAll('.bl-col')];
    const cut = cs.find((c) => c.getBoundingClientRect().right > wr.right + 1), cr = cut && cut.getBoundingClientRect();
    const h4 = w.querySelector('[data-bl-card] .bl-cn'), hand = w.querySelector('[data-bl-card] .bl-hand');
    return { two: w.classList.contains('bl-two'), sl: w.scrollLeft, larg: Math.round(cs[0].getBoundingClientRect().width), wl: Math.round(wr.width), left0: Math.round(cs[0].getBoundingClientRect().left - wr.left),
      inteiras: cs.filter((c) => { const r = c.getBoundingClientRect(); return r.left >= wr.left - 1 && r.right <= wr.right + 1; }).length,
      peek: cr ? Math.round(wr.right - cr.left) : 0, letra: parseFloat(getComputedStyle(h4).fontSize), peso: getComputedStyle(h4).fontWeight, mao: getComputedStyle(hand).display, ativa: activeColumnId };
  });
  const g1 = await geo();
  ok(!g1.two && g1.inteiras === 1 && g1.left0 === 12 && g1.peek >= 14 && g1.peek <= 22, `uma lista inteira (${g1.larg}px, a 12px da borda) e a beiradinha da próxima (${g1.peek}px)`);
  ok(g1.letra === 14 && g1.peso === '500' && g1.mao !== 'none', `o nome do cartão com ${g1.letra}px, sem negrito, e a mãozinha de Agendar`);
  ok(await m.evaluate(() => [...document.querySelectorAll('[data-bl-card]')].every((c) => c.querySelectorAll('button').length === 1) && [...document.querySelectorAll('.bl-col')].every((c) => c.querySelector('.zoom-col-head .bl-cmore') && c.querySelector('.bl-foot .bl-add'))), 'cada cartão só com a mãozinha; cada lista com o nome, o ⋯ e o "+ Adicionar cartão"');
  const a0 = await colIdsOf(cols[0]);
  await drag(await rect(`[data-bl-card="${a0[0]}"] .bl-cn`), await rect(`[data-bl-card="${a0[2]}"] .bl-cn`));
  const a1 = await colIdsOf(cols[0]);
  ok(a1.indexOf(a0[0]) === 2 && a1.length === a0.length, 'segurar e arrastar reordena dentro da lista (1º cartão foi pra 3ª posição)');
  ok(await m.evaluate(() => !document.querySelector('.bl-ghost') && !document.querySelector('.zoom-slot') && document.getElementById('bl-drop-zones').classList.contains('hidden')), 'depois de soltar: sem cartão flutuante, sem espaço, sem Arquivar e Excluir');
  ok(!(await formOpen()), 'soltar o arrasto não abre o cartão');
  const p0 = await rect(`[data-bl-card="${a1[1]}"] .bl-cn`);
  await press(p0);
  // V40.53.1: em cima, no lugar do topo das Listas (← nome ⋯), da altura dele (eram 74 px, embaixo)
  const zs = await m.evaluate(() => { const z = document.getElementById('bl-drop-zones'), r = z.getBoundingClientRect(), t = document.getElementById('list-topbar').getBoundingClientRect(), w = document.getElementById('backlog-columns-wrapper').getBoundingClientRect(), a = document.getElementById('bl-drop-arq').getBoundingClientRect(), x = document.getElementById('bl-drop-exc').getBoundingClientRect(); return { vis: !z.classList.contains('hidden'), ghost: !!document.querySelector('body > .bl-ghost'), noTopo: Math.abs(r.top - t.top) <= 1 && r.bottom <= w.top + 1, h: Math.round(a.height), lado: Math.abs(a.top - x.top) < 1 && a.right < x.left && a.left >= 0 && x.right <= innerWidth, zAcima: Number(getComputedStyle(z).zIndex) > Number(getComputedStyle(document.querySelector('body > .bl-ghost')).zIndex) }; });
  ok(zs.vis && zs.ghost && zs.noTopo && zs.h === 44 && zs.lado && zs.zAcima, `segurando: o cartão sai e aparecem Arquivar e Excluir em cima, lado a lado, no lugar do topo (← nome ⋯), com ${zs.h} px de altura e por cima do cartão`);
  await drop();
  ok(!(await formOpen()) && JSON.stringify(await colIdsOf(cols[0])) === JSON.stringify(a1), 'segurar e soltar sem mover: nada muda');
  await m.evaluate((c) => { document.querySelector(`[data-column-id="${c}"]`).scrollTop = 600; }, cols[0]); await m.waitForTimeout(150);
  await m.evaluate(() => renderBacklog()); await m.waitForTimeout(200);
  const st1 = await m.evaluate((c) => document.querySelector(`[data-column-id="${c}"]`).scrollTop, cols[0]);
  ok(st1 === 600, `redesenhar não joga a lista pro topo (rolagem ${st1}px mantida)`);
  await m.evaluate(() => closeAllSheets()); await m.waitForTimeout(500);
  await m.evaluate(() => openListSheet()); await m.waitForTimeout(600);
  ok(await m.evaluate((c) => document.querySelector(`[data-column-id="${c}"]`).scrollTop, cols[0]) === 0, 'fechar e abrir continua começando do topo');
  await m.tap(`[data-bl-card="${a1[1]}"] .bl-cn`); await m.waitForTimeout(350);
  ok(await formOpen(), 'toque simples continua abrindo o cartão');
  await m.evaluate(() => closeBacklogForm()); await m.waitForTimeout(300);
  // "+ Adicionar cartão": só o nome, o teclado fica
  await m.evaluate((c) => { const el = document.querySelector(`[data-column-id="${c}"]`); el.scrollTop = el.scrollHeight; }, cols[2]);
  await m.evaluate(() => { document.getElementById('backlog-columns-wrapper').scrollLeft = 0; });
  const nG = (await colIdsOf(cols[0])).length;
  await m.tap(`[data-column-id="${cols[0]}"] .bl-add`); await m.waitForTimeout(300);
  await m.keyboard.type('Comprar pão');
  await m.keyboard.press('Enter'); await m.waitForTimeout(200);
  await m.keyboard.type('Ligar pro contador');
  await m.keyboard.press('Enter'); await m.waitForTimeout(250);
  const add = await m.evaluate((c) => { const ids = backlogDb.filter((x) => (x.columnId || 'col_geral') === c).map((x) => x.title); const ta = document.getElementById('bl-add-input'), r = ta.getBoundingClientRect(), col = document.querySelector(`[data-column-id="${c}"]`).getBoundingClientRect(); return { fim: ids.slice(-2).join('|'), n: ids.length, foco: document.activeElement === ta, naTela: r.top >= col.top && r.bottom <= col.bottom + 1 && r.bottom <= innerHeight }; }, cols[0]);
  ok(add.n === nG + 2 && add.fim === 'Comprar pão|Ligar pro contador' && add.foco && add.naTela, 'tocou em "+ Adicionar cartão", escreveu e Enter duas vezes: os dois no fim da lista, e o campo continua aberto, à vista, com o cursor');
  await foto(m, 'z_adicionar.png');
  await m.tap('.bl-comp-x'); await m.waitForTimeout(250);
  ok(await m.evaluate(() => !document.getElementById('bl-add-input')), 'o X fecha o campo');

  console.log('\nB) 2 listas na tela (pelo ⋯ do quadro):');
  await m.tap('#board-more-btn'); await m.waitForTimeout(350);
  const mm = await m.evaluate(() => { const s = document.querySelector('#fx-pick-list .fx-seg'), r = s.getBoundingClientRect(); return { vis: r.width > 60 && r.bottom <= innerHeight, txt: s.textContent }; });
  ok(mm.vis && mm.txt === '12', 'o ⋯ do quadro mostra "Listas na tela: 1 | 2"');
  await foto(m, 'z_menu_quadro.png');
  await m.tap('#fx-pick-list .fx-seg [data-fx-k="z2"]'); await m.waitForTimeout(500);
  const g2 = await geo();
  ok(g2.two && g2.inteiras === 2 && g2.peek <= 4 && g2.left0 === 12, `2 listas inteiras na tela (${g2.larg}px cada), nada cortado`);
  ok(g2.letra === 12.5 && g2.mao === 'none', 'letra menor (12,5px) e sem a mãozinha (o Agendar fica dentro do cartão)');
  // (o Adicionar cartão do A deixou a 1ª lista rolada até o fim: volta pro topo, com o quadro no começo)
  await m.evaluate((c) => { document.getElementById('backlog-columns-wrapper').scrollLeft = 0; document.querySelectorAll('.bl-col').forEach((x) => { x.scrollTop = 0; }); }, cols[0]); await m.waitForTimeout(250);
  await foto(m, 'z_duas.png');
  const c1 = await colIdsOf(cols[1]);
  const from = await rect(`[data-bl-card="${painted}"]`), tgtR = await rect(`[data-bl-card="${c1[1]}"]`);
  await press(from); await glide(from, { x: tgtR.x, y: tgtR.top + 6 });
  const mid = await m.evaluate((a) => { const g = document.querySelector('.bl-ghost'), s = document.querySelector('.zoom-slot'); return { ghost: !!g, gop: g ? getComputedStyle(g).opacity : '', slotCol: s && s.closest('[data-column-id]').dataset.columnId, slotNext: s && s.nextElementSibling && s.nextElementSibling.dataset.blCard, src: document.querySelector(`[data-bl-card="${a}"]`).classList.contains('bl-src'), srcH: Math.round(document.querySelector(`[data-bl-card="${a}"]`).getBoundingClientRect().height), slotH: s ? Math.round(s.getBoundingClientRect().height) : 0 }; }, painted);
  ok(mid.ghost && mid.gop === '1' && mid.src && mid.srcH === 0, 'o cartão acompanha o dedo e sai da lista de origem');
  ok(mid.slotCol === cols[1] && mid.slotNext === c1[1] && mid.slotH > 25, `abre um espaço tracejado (${mid.slotH}px) na outra lista, antes do 2º cartão`);
  await foto(m, 'z_drag.png');
  await drop();
  const c1b = await colIdsOf(cols[1]);
  const aft = await m.evaluate((id) => ({ ghost: !!document.querySelector('.bl-ghost'), slot: !!document.querySelector('.zoom-slot'), toast: document.getElementById('toast-msg').innerText, cor: backlogDb.find((x) => x.id === id).color }), painted);
  ok(c1b.indexOf(painted) === 1 && c1b[2] === c1[1] && !aft.ghost && !aft.slot, `caiu exatamente no espaço: 2ª posição da outra lista (aviso: "${aft.toast}")`);
  ok(aft.cor === '#ec4899' && !(await formOpen()), 'a cor foi junto e soltar não abre o cartão');
  // soltar abaixo do último cartão de uma lista: a lista rola e o cartão entra por último
  const wr = await rect(W);
  const g0 = await colIdsOf(cols[0]);
  const gp = await rect(`[data-bl-card="${g0[0]}"]`);
  await press(gp);
  const lr = await rect(`[data-column-id="${cols[1]}"]`); // V40.53.1: o fim da própria lista (Arquivar e Excluir foram pra cima)
  await glide(gp, { x: tgtR.x, y: lr.bottom - 16 }); await m.waitForTimeout(1300);
  const endInfo = await m.evaluate((c) => { const s = document.querySelector('.zoom-slot'); const box = document.querySelector(`[data-column-id="${c}"] .bl-cards`); return { last: !!s && s.parentNode === box && box.lastElementChild === s }; }, cols[1]);
  await drop();
  const c1d = await colIdsOf(cols[1]);
  ok(endInfo.last && c1d[c1d.length - 1] === g0[0], 'segurar no fim da lista (embaixo) rola a lista e o cartão entra por último');
  // toque cancelado pelo sistema → nada muda
  const snap = JSON.stringify(await m.evaluate(() => backlogDb.map((x) => x.id + ':' + (x.columnId || 'col_geral'))));
  const g1b = await colIdsOf(cols[0]);
  const cp = await rect(`[data-bl-card="${g1b[0]}"]`);
  await press(cp); await glide(cp, { x: tgtR.x, y: tgtR.top + 6 });
  const hadSlot = await m.evaluate(() => !!document.querySelector('.zoom-slot'));
  await drop('touchCancel');
  ok(hadSlot && snap === JSON.stringify(await m.evaluate(() => backlogDb.map((x) => x.id + ':' + (x.columnId || 'col_geral')))) && await m.evaluate(() => !document.querySelector('.bl-ghost') && !document.querySelector('.zoom-slot') && !document.querySelector('.bl-src') && document.getElementById('bl-drop-zones').classList.contains('hidden')), 'toque cancelado pelo sistema (ligação, gesto) não move nada e limpa a tela');
  // lista nova (vazia) e soltar um cartão nela
  await m.evaluate(() => { promptCreateColumn(); document.getElementById('column-name-input').value = 'TESTE ZOOM'; confirmColumnName(); }); await m.waitForTimeout(1100);
  const nc = await m.evaluate(() => backlogColumnsDb[backlogColumnsDb.length - 1].id);
  const created = await m.evaluate((c) => { const w = document.getElementById('backlog-columns-wrapper'), wr = w.getBoundingClientRect(), r = document.querySelector(`[data-column-id="${c}"]`).getBoundingClientRect(); return { ativa: activeColumnId === c, vis: r.left >= wr.left - 1 && r.right <= wr.right + 1, vazia: !document.querySelector(`[data-column-id="${c}"] [data-bl-card]`) }; }, nc);
  ok(created.ativa && created.vis && created.vazia, 'lista nova aparece inteira na tela, já ativa');
  // a vizinha à vista (com 2 na tela, a lista nova fica do lado direito) ganha um cartão, se não tiver
  const prevCol = await m.evaluate((nc) => { const w = document.getElementById('backlog-columns-wrapper'), wr = w.getBoundingClientRect(); return [...w.querySelectorAll('.bl-col')].filter((c) => { const r = c.getBoundingClientRect(); return c.dataset.columnId !== nc && r.left >= wr.left - 1 && r.right <= wr.right + 1; }).map((c) => c.dataset.columnId)[0]; }, nc);
  await m.evaluate((c) => { if (!backlogDb.some((x) => (x.columnId || 'col_geral') === c)) { backlogDb.push({ id: 'bl_vizinha', title: 'Cartão da vizinha', tagId: null, microblocks: [], columnId: c }); saveBacklog(); renderBacklog(); } }, prevCol); await m.waitForTimeout(250);
  const pc = await colIdsOf(prevCol);
  const fp = await rect(`[data-bl-card="${pc[0]}"]`), np = await rect(`[data-column-id="${nc}"]`);
  await press(fp); await glide(fp, { x: np.x, y: np.top + 60 });
  const emptyMid = await m.evaluate((c) => !!document.querySelector(`[data-column-id="${c}"] .zoom-slot`), nc);
  await drop();
  ok(emptyMid && (await colIdsOf(nc)).join() === pc[0], 'dá pra soltar numa lista vazia');
  await m.tap(`[data-column-id="${nc}"] .bl-cmore`); await m.waitForTimeout(300);
  ok(await m.evaluate((c) => !document.getElementById('column-menu-modal').classList.contains('hidden') && document.getElementById('column-menu-title').textContent === 'TESTE ZOOM' && activeColumnId === c, nc), 'o ⋯ da lista abre o menu dela');
  await m.evaluate(() => { openDeleteColumn(); confirmDeleteColumn(); }); await m.waitForTimeout(400);

  console.log('\nC) A beirada (V40.53.0: o quadro não sai andando sozinho; V40.56.3: empurrar o cartão pra beirada faz o quadro correr pro lado, uma lista por vez):');
  await m.evaluate(() => { setBacklogZoom(1); document.getElementById('backlog-columns-wrapper').scrollLeft = 0; }); await m.waitForTimeout(500);
  const e0 = await colIdsOf(cols[0]);
  const ep = await rect(`[data-bl-card="${e0[0]}"] .bl-cn`), wr1 = await rect(W);
  const sl = () => m.evaluate(() => document.getElementById('backlog-columns-wrapper').scrollLeft);
  // espera o quadro passar de `min` e parar (duas leituras iguais seguidas); null se não andou
  const plato = async (min, ms = 1600) => { const t0 = Date.now(); let prev = await sl(); while (Date.now() - t0 < ms) { await m.waitForTimeout(40); const v = await sl(); if (v > min + 2 && Math.abs(v - prev) < 0.5) return v; prev = v; } return null; };
  const step = await m.evaluate(() => blStep());
  await press({ x: ep.left + 20, y: ep.y });
  await glide({ x: ep.left + 20, y: ep.y }, { x: ep.left + 60, y: ep.y + 40 });
  await m.waitForTimeout(700);
  ok((await sl()) === 0 && await m.evaluate(() => document.getElementById('bl-edge').classList.contains('hidden')), 'arrastar o cartão um pouco pro lado, dentro da lista: o quadro não anda');
  await glide({ x: ep.left + 60, y: ep.y + 40 }, { x: wr1.right - 8, y: ep.y + 40 });
  const tE = Date.now(), pc1 = await plato(0), dtE = Date.now() - tE;
  ok(pc1 !== null && Math.abs(pc1 - step) <= 2 && await m.evaluate(() => !document.getElementById('bl-edge').classList.contains('hidden')), `empurrou o cartão pra beirada: a faixa aparece e o quadro anda UMA lista (${Math.round(pc1 || 0)}px, em ${dtE} ms)`);
  const pc2 = await plato(pc1 || 0);
  ok(pc2 !== null && Math.abs(pc2 - 2 * step) <= 2, `continuou lá: o quadro segue andando, uma lista por vez (${Math.round(pc2 || 0)}px)`);
  await glide({ x: wr1.right - 8, y: ep.y + 40 }, { x: wr1.x - 60, y: ep.y + 40 }, 6); await m.waitForTimeout(500);
  const pc3 = await sl(); await m.waitForTimeout(700);
  ok(Math.abs((await sl()) - pc3) <= 2 && await m.evaluate(() => document.getElementById('bl-edge').classList.contains('hidden')), `voltou o cartão pro meio: a faixa some e o quadro para ali (${Math.round(pc3)}px)`);
  const alvoC = cols[Math.round(pc3 / step)];
  await drop();
  ok((await colIdsOf(alvoC)).includes(e0[0]), `soltou: o cartão foi direto pra lista que estava na tela (a ${Math.round(pc3 / step) + 1}ª), que não aparecia quando ele pegou o cartão`);
  await m.evaluate(() => { document.getElementById('backlog-columns-wrapper').scrollLeft = 0; }); await m.waitForTimeout(400);
  const hd = await rect(`[data-column-id="${cols[0]}"] .bl-cname`);
  await press({ x: hd.left + 10, y: hd.y }); await m.waitForTimeout(900);
  ok((await sl()) === 0 && await m.evaluate(() => document.getElementById('bl-edge').classList.contains('hidden') && !!colDrag), 'segurando o nome da lista parado, o quadro não sai andando');
  await drop();

  console.log('\nD) Arquivar e Excluir com o dedo:');
  await m.evaluate(() => { document.getElementById('backlog-columns-wrapper').scrollLeft = 0; }); await m.waitForTimeout(400);
  const d0 = await colIdsOf(cols[0]);
  let dp = await rect(`[data-bl-card="${d0[0]}"] .bl-cn`);
  await press(dp);
  let za = await rect('#bl-drop-arq');
  await glide(dp, { x: za.x, y: za.y });
  ok(await m.evaluate(() => document.getElementById('bl-drop-arq').classList.contains('over') && !document.querySelector('.zoom-slot')), 'em cima de Arquivar: ele acende');
  ok(await m.evaluate(() => { const g = document.querySelector('body > .bl-ghost'); return !!g && g.classList.contains('bl-ghost-zone') && getComputedStyle(g).opacity === '0.5'; }), 'e o cartão fica apagadinho por baixo dele (V40.53.1)');
  await foto(m, 'z_arquivar.png');
  await drop();
  ok(!(await colIdsOf(cols[0])).includes(d0[0]) && await m.evaluate((id) => archiveDb.some((a) => a.item && a.item.id === id), d0[0]), 'soltou: arquivado');
  dp = await rect(`[data-bl-card="${d0[1]}"] .bl-cn`);
  await press(dp);
  za = await rect('#bl-drop-exc');
  await glide(dp, { x: za.x, y: za.y });
  ok(await m.evaluate(() => document.getElementById('bl-drop-exc').classList.contains('over')), 'em cima de Excluir: ele acende');
  await drop();
  ok(await m.evaluate((id) => !backlogDb.some((x) => x.id === id) && !archiveDb.some((a) => a.item && a.item.id === id), d0[1]) && await m.evaluate(() => /exclu/i.test(document.getElementById('undo-bar-msg').textContent)), 'soltou: excluído, com o Desfazer na barrinha');
  await m.evaluate(() => fazUndo()); await m.waitForTimeout(300);
  ok((await colIdsOf(cols[0])).includes(d0[1]), 'Desfazer traz de volta');

  console.log('\nE) Pinça com dois dedos (1 ↔ 2):');
  const c = { x: wr.x, y: wr.y };
  const pinch = async (d0, d1) => { await touch('touchStart', { x: c.x - d0, y: c.y }, { x: c.x + d0, y: c.y }); await m.waitForTimeout(60); for (let i = 1; i <= 6; i++) { const d = d0 + (d1 - d0) * i / 6; await touch('touchMove', { x: c.x - d, y: c.y }, { x: c.x + d, y: c.y }); await m.waitForTimeout(25); } await touch('touchEnd'); await m.waitForTimeout(450); };
  const nivel = () => m.evaluate(() => backlogZoomLevel());
  await touch('touchStart', { x: c.x - 120, y: c.y + 150 }, { x: c.x + 60, y: c.y - 150 }); await m.waitForTimeout(60);
  for (let i = 1; i <= 8; i++) { await touch('touchMove', { x: c.x - 120, y: c.y + 150 }, { x: c.x + 60, y: c.y - 150 + i * 35 }); await m.waitForTimeout(25); }
  await touch('touchEnd'); await m.waitForTimeout(300);
  ok(await nivel() === 1, 'um dedo parado e outro rolando a lista não conta como pinça');
  await pinch(120, 50);
  ok(await nivel() === 2 && (await geo()).inteiras === 2, 'fechar os dedos: 2 listas inteiras');
  await pinch(120, 50);
  ok(await nivel() === 2, 'no 2, fechar os dedos não faz nada');
  await pinch(50, 120);
  ok(await nivel() === 1 && (await geo()).inteiras === 1, 'abrir os dedos: 1 lista (a beiradinha)');
  await pinch(50, 120);
  ok(await nivel() === 1, 'no 1, abrir os dedos não faz nada');
  ok(!(await formOpen()) && await m.evaluate(() => !_dragState), 'a pinça não abre cartão nem começa arrasto');

  console.log('\nF) A escolha fica guardada no aparelho:');
  await m.evaluate(() => setBacklogZoom(2)); await m.waitForTimeout(200);
  await m.reload(); await m.waitForTimeout(900);
  await m.evaluate(() => openListSheet()); await m.waitForTimeout(600);
  ok(await m.evaluate(() => document.getElementById('backlog-columns-wrapper').classList.contains('bl-two')) && (await geo()).inteiras === 2, 'ao abrir o app de novo: 2 listas, como estava');
  ok(await m.evaluate(() => !Object.keys(collectFazData ? (collectFazData().data || collectFazData()) : {}).some((k) => /lista_afastada|lista_zoom/.test(k))), 'a preferência não entra no backup');
  await m.evaluate(() => { localStorage.setItem('tb__lista_afastada', '1'); localStorage.setItem('tb__lista_zoom', '1.5'); });
  await m.reload(); await m.waitForTimeout(900);
  await m.evaluate(() => openListSheet()); await m.waitForTimeout(600);
  ok(await m.evaluate(() => !document.getElementById('backlog-columns-wrapper').classList.contains('bl-two')) && (await geo()).peek >= 14, 'quem estava no 1½ (como na foto dele) abre com 1 lista e a beiradinha');
  await foto(m, 'z_um.png');
  await m.evaluate(() => { backlogColumnsDb.splice(1); activeColumnId = backlogColumnsDb[0].id; renderBacklog(); }); await m.waitForTimeout(300);
  const one = await m.evaluate(() => { const w = document.getElementById('backlog-columns-wrapper'); return { col: Math.round(w.querySelector('.bl-col').getBoundingClientRect().width), area: Math.round(w.getBoundingClientRect().width), n: w.querySelectorAll('.bl-col').length }; });
  ok(one.n === 1 && one.col === one.area - 38, `uma lista só: ela e o espaço da beiradinha (${one.col}px de ${one.area}px)`);
  await m.reload(); await m.waitForTimeout(900);
  console.log('\nG) Aba Assistente (V40.20.0; V40.53.0: entra pelo Menu e no topo fica só o ←):');
  await m.evaluate(() => openHub()); await m.waitForTimeout(450);
  await m.tap('.hub-tile[data-hub="assistant"]'); await m.waitForTimeout(300);
  const topo = () => m.evaluate(() => {
    const vis = (id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden') && e.getBoundingClientRect().width > 0; };
    const t = document.getElementById('list-title'), bar = document.getElementById('list-topbar').getBoundingClientRect(), b = document.getElementById('list-menu-btn').getBoundingClientRect();
    return { titulo: t.textContent, back: vis('list-menu-btn'), x: vis('list-close-btn'), cabe: t.scrollWidth <= t.clientWidth + 1 && bar.left >= -0.5 && bar.right <= innerWidth + 0.5, toque: b.width >= 36 && b.height >= 36, abas: document.querySelectorAll('[id^="btn-list-"]').length };
  });
  for (const largura of [390, 360]) {
    await m.setViewportSize({ width: largura, height: 844 }); await m.waitForTimeout(250);
    const tp = await topo();
    ok(tp.titulo === 'Assistente' && tp.back && !tp.x && tp.cabe && tp.toque && tp.abas === 0, `tela de ${largura} px: no topo só o ← e "Assistente" (a fileira de abas saiu)`);
  }
  await m.setViewportSize({ width: 390, height: 844 }); await m.waitForTimeout(200);
  const as = await m.evaluate(() => {
    const f = document.getElementById('assistant-feed').getBoundingClientRect(), i = document.getElementById('assistant-input').getBoundingClientRect(), c = document.getElementById('assistant-chips');
    return { msgs: document.querySelectorAll('#assistant-feed > div').length, txt: document.getElementById('assistant-feed').textContent.slice(0, 40), inputNaTela: i.bottom <= innerHeight && i.top > f.top, chipsRolam: c.scrollWidth > c.clientWidth, feedH: Math.round(f.height) };
  });
  ok(as.msgs === 1 && /^(Bom dia|Boa tarde|Boa noite)! Hoje é /.test(as.txt) && as.inputNaTela && as.chipsRolam && as.feedH > 250, `abre com o resumo ("${as.txt}…"), sugestões rolando pro lado e o campo de perguntar à vista`);
  await foto(m, 'cel-assistente.png');
  const chip = await m.evaluate(() => { const c = document.getElementById('assistant-chips'), b = [...c.querySelectorAll('button')].find((x) => x.textContent === 'Minhas contas'); c.scrollLeft = b.offsetLeft - 20; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await m.touchscreen.tap(chip.x, chip.y); await m.waitForTimeout(300);
  const depois = await m.evaluate(() => { const f = document.getElementById('assistant-feed'); return { n: f.querySelectorAll(':scope > div').length, fim: f.scrollHeight - f.scrollTop - f.clientHeight < 4 }; });
  ok(depois.n === 3 && depois.fim, 'tocar em "Minhas contas": pergunta e resposta aparecem e a conversa rola até o fim');
  await foto(m, 'cel-assistente-contas.png');

  console.log('\nH) Aba Metas (V40.21.0):');
  await m.tap('#list-menu-btn'); await m.waitForTimeout(350);
  ok(await m.evaluate(() => !document.getElementById('view-hub').classList.contains('hidden') && document.getElementById('list-title').textContent === 'Menu' && !document.getElementById('list-close-btn').classList.contains('hidden')), 'o ← volta pro Menu (e lá fica o X de fechar)');
  await m.tap('.hub-tile[data-hub="goals"]'); await m.waitForTimeout(350);
  ok(await m.evaluate(() => document.getElementById('list-title').textContent === 'Metas'), 'Metas, pelo Menu: o título no topo');
  const mt0 = await m.evaluate(() => {
    const v = document.getElementById('view-goals'), lv = document.getElementById('goals-level').getBoundingClientRect(), nb = [...v.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Nova meta').getBoundingClientRect();
    return { aberta: !v.classList.contains('hidden'), listas: [...document.querySelectorAll('#goals-container .goal-section h3')].map((b) => b.textContent.trim()), nivel: document.getElementById('goals-level-name').textContent, nivelNaTela: lv.top >= 0 && lv.bottom < innerHeight, botao: nb.bottom <= innerHeight && nb.top > lv.bottom };
  });
  ok(mt0.aberta && mt0.listas.join('|') === 'Pessoal|Profissional|Financeiro' && mt0.nivel === 'Iniciante' && mt0.nivelNaTela && mt0.botao, 'abre com o nível em cima, uma tela só com as categorias Pessoal, Profissional e Financeiro e o "Nova meta" embaixo, à vista');
  await m.tap('#goals-list-view > button'); await m.waitForTimeout(300);
  await m.tap('#goal-templates button:has-text("Beber água")'); await m.waitForTimeout(150);
  const form = await m.evaluate(() => { const b = document.querySelector('#goals-form-view .fx-save').getBoundingClientRect(); return { nome: document.getElementById('goal-title-input').value, salvarNaTela: b.bottom <= innerHeight && b.top > 0, sugestoesRolam: document.getElementById('goal-templates').scrollWidth > document.getElementById('goal-templates').clientWidth }; });
  ok(form.nome === 'Beber água' && form.salvarNaTela && form.sugestoesRolam, 'Nova meta: as sugestões rolam pro lado, tocar em "Beber água" preenche, e o Salvar fica à vista');
  await foto(m, 'cel-metas-form.png');
  await m.tap('#goals-form-view .fx-save'); await m.waitForTimeout(300);
  await m.tap('#goals-list-view > button'); await m.waitForTimeout(250);
  await m.tap('#goal-templates button:has-text("Correr")'); await m.waitForTimeout(100);
  await m.tap('#goals-form-view .fx-save'); await m.waitForTimeout(300);
  const plus = () => m.evaluate(() => { const b = document.querySelector('#goals-container .goal-plus').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
  for (let i = 0; i < 8; i++) { const pt = await plus(); await m.touchscreen.tap(pt.x, pt.y); await m.waitForTimeout(90); }
  const mt1 = await m.evaluate(() => {
    const c = document.querySelector('#goals-container [data-goal]'), r = c.getBoundingClientRect(), pb = c.querySelector('.goal-plus').getBoundingClientRect();
    return { status: c.querySelector('.goal-status').textContent, toast: document.getElementById('toast-msg').textContent, pontos: document.getElementById('goals-points').textContent, cabe: r.left >= 0 && r.right <= innerWidth && pb.right <= r.right, n: document.querySelectorAll('#goals-container [data-goal]').length };
  });
  ok(mt1.n === 2 && mt1.status.startsWith('✓ 8 de 8 hoje') && mt1.toast === '⭐ Meta cumprida! +10 pontos' && mt1.pontos === '10 pontos' && mt1.cabe, '8 toques no +1: "✓ 8 de 8 hoje", aviso "⭐ Meta cumprida! +10 pontos" e 10 pontos; o cartão cabe na tela');
  await m.waitForTimeout(200);
  await foto(m, 'cel-metas.png');
  await m.setViewportSize({ width: 360, height: 740 }); await m.waitForTimeout(250);
  const mt2 = await m.evaluate(() => [...document.querySelectorAll('#goals-container [data-goal]')].every((c) => { const r = c.getBoundingClientRect(), pb = c.querySelector('.goal-plus').getBoundingClientRect(), t = c.querySelector('.truncate').getBoundingClientRect(); return r.right <= innerWidth && pb.right <= r.right && t.right <= pb.left; }));
  ok(mt2, 'tela de 360 px: nome, progresso e botões cabem no cartão');
  await m.setViewportSize({ width: 390, height: 844 }); await m.waitForTimeout(150);

  { // V40.24.0 (bloco próprio: os nomes daqui não se misturam com os de cima)
  console.log('\nI) Sublista e vagos ocultos na agenda (V40.24.0):');
  // um dia que nunca é hoje nem passado (com 18/11/2026 o teste quebrava conforme a hora do dia): o 1º livre é às 07:00
  await m.evaluate(() => { closeAllSheets(); activeDateObj = new Date(2030, 6, 12); renderTimeline(); document.getElementById('timeline-scroll').scrollTop = 0; });
  await m.waitForTimeout(300);
  await m.tap('#fab-btn'); await m.waitForTimeout(450);
  await m.fill('#task-input', 'Pendências rápidas');
  await m.tap('.sheet-dur-btn[data-time="60"]');
  await m.tap('#bottom-sheet [data-plus-kind="sub"]'); await m.tap('#commit-intent-btn'); await m.waitForTimeout(450); // V40.51.1: Tipo → Sublista, depois o botão do pé
  await m.tap('#blocks-container .block-item.bg-hatched'); await m.waitForTimeout(350);
  const S1 = await m.evaluate(() => (db.find((b) => b.date === '2030-07-12' && Array.isArray(b.cards)) || {}).id);
  ok(!!S1 && await m.evaluate(() => pendingIntent === null), 'pelo + → "Sublista" → tocar no Tempo Livre: a sublista nasce no dia (com toques de verdade)');
  const subSel = `#blocks-container .block-item[data-block-id="${S1}"]`;
  await m.tap(`${subSel} .block-btn[title="Expandir/Recolher"]`); await m.waitForTimeout(250);
  for (const t of ['Pagar boleto', 'Responder o Anderson', 'Ligar pro cartório']) { await m.tap(`#sub-input-${S1}`); await m.keyboard.type(t); await m.keyboard.press('Enter'); await m.waitForTimeout(160); }
  ok(await m.evaluate((id) => db.find((b) => b.id === id).cards.length, S1) === 3, 'aberta: 3 cartões digitados com Enter (o campo continua focado)');
  await foto(m, 'cel-sublista-aberta.png');
  const barra = async () => m.evaluate((s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [...e.querySelectorAll('.blk-bar > button')].every((b) => { const x = b.getBoundingClientRect(); return x.left >= r.left && x.right <= r.right - 2 && b.scrollWidth <= b.clientWidth + 1; }); }, subSel);
  ok(await barra(), 'aberta: Editar, Duplicar, Arquivar e Apagar cabem inteiros (390 px)');
  await m.setViewportSize({ width: 360, height: 740 }); await m.waitForTimeout(200);
  ok(await barra(), 'e numa tela de 360 px também');
  await m.setViewportSize({ width: 390, height: 844 }); await m.waitForTimeout(150);
  await m.evaluate(() => collapseAllBlocks()); await m.waitForTimeout(200);
  // tarefa da Lista na mão → tocar na sublista
  const t1 = await m.evaluate(() => backlogDb[0].id);
  await m.evaluate((id) => scheduleBacklogItem(id), t1); await m.waitForTimeout(350);
  const tgt = await m.evaluate((s) => { const e = document.querySelector(s); return { alvo: e.classList.contains('sub-target'), txt: e.textContent.includes('Colocar aqui') }; }, subSel);
  // V40.44.0: a sublista começa às 07:00 (colada no começo do dia), então tem um "↓ 07:00" e a dica fala dele também
  const dica = await m.evaluate(() => [document.getElementById('floating-hint').textContent, !!document.querySelector('#blocks-container .tl-push')]);
  ok(tgt.alvo && tgt.txt && dica[0] === (dica[1] ? 'Toque num espaço livre, numa sublista ou num ↓' : 'Toque num espaço livre ou numa sublista'), 'com a tarefa na mão, a sublista mostra "Colocar aqui" e a dica fala dela');
  await foto(m, 'cel-sublista-mao.png');
  await m.tap(`${subSel} .sub-drop`); await m.waitForTimeout(350);
  ok(await m.evaluate(([id, t]) => db.find((b) => b.id === id).cards.length === 4 && !backlogDb.some((x) => x.id === t) && pendingIntent === null, [S1, t1]), 'tocar em "Colocar aqui": a tarefa entra na sublista e sai da Lista');
  // marcar com o dedo
  await m.tap(`${subSel} .sub-card:nth-child(1) .sub-ck`); await m.waitForTimeout(200);
  ok(await m.evaluate((id) => db.find((b) => b.id === id).cards[0].done, S1), 'tocar no círculo do cartão marca');
  const lay = await m.evaluate((s) => {
    const e = document.querySelector(s), r = e.getBoundingClientRect();
    const rows = [...e.querySelectorAll('.sub-card')].map((c) => { const cr = c.getBoundingClientRect(), ck = c.querySelector('.sub-ck').getBoundingClientRect(); return cr.left >= r.left && cr.right <= r.right + 0.5 && cr.bottom <= r.bottom + 0.5 && ck.width >= 22; });
    return { n: rows.length, cabem: rows.every(Boolean), more: (e.querySelector('.sub-more') || {}).textContent || '' };
  }, subSel);
  ok(lay.n === 4 && lay.cabem && lay.more === '', `1h: os ${lay.n} cartões cabem dentro da sublista (círculo de 22 px), sem "+N"`);
  await foto(m, 'cel-sublista.png');
  // abrir o cartão
  await m.tap(`${subSel} .sub-card:nth-child(2) .sub-card-title`); await m.waitForTimeout(350);
  const md = await m.evaluate(() => { const e = document.getElementById('sub-card-modal'), r = e.getBoundingClientRect(); return { aberto: !e.classList.contains('hidden'), cabe: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, nome: document.getElementById('sub-card-title').value }; });
  ok(md.aberto && md.cabe && md.nome === 'Responder o Anderson', 'tocar no nome abre o cartão, inteiro na tela');
  await foto(m, 'cel-sublista-cartao.png');
  await m.tap('#sub-card-modal .fx-back'); await m.waitForTimeout(250); // V40.51.2: o X da Ficha (era o Cancelar)
  // arrastar a sublista com o dedo (meia hora pra baixo = 90 px)
  const st0 = await m.evaluate((id) => db.find((b) => b.id === id).startMin, S1);
  const h = await rect(`${subSel} .drag-handle`);
  await touch('touchStart', { x: h.x, y: h.top + 12 }); await m.waitForTimeout(60);
  await glide({ x: h.x, y: h.top + 12 }, { x: h.x, y: h.top + 12 + 90 }); await drop();
  ok(await m.evaluate((id) => db.find((b) => b.id === id).startMin, S1) === st0 + 30, 'arrastar a sublista pela alça leva os cartões junto (+30 min)');
  // vagos ocultos
  await m.evaluate(() => { db.push({ id: 'f_vb1', date: '2030-07-12', startMin: 780, duration: 60, title: 'Almoço', type: 'focus', theme: 'focus', microblocks: [], completed: false, linkedNoteIds: [] }); saveDb(); renderTimeline(); });
  await m.waitForTimeout(200);
  const altura0 = await m.evaluate(() => parseFloat(document.getElementById('timeline-container').style.height));
  await m.tap('#ag-more-btn'); await m.waitForTimeout(200); // V40.49.0: o "Compactar os vagos" fica no ⋯
  await m.tap('#tl-compact-btn'); await m.waitForTimeout(150);
  await m.evaluate(() => closeAgMore()); await m.waitForTimeout(250);
  const vg = await m.evaluate(() => {
    const g = [...document.querySelectorAll('#blocks-container .tl-gap')];
    return { n: g.length, alt: parseFloat(document.getElementById('timeline-container').style.height), textos: g.map((x) => x.textContent.trim()), cabem: g.every((x) => { const t = x.querySelector('.tl-gap-txt'); return t.scrollWidth <= t.clientWidth + 1; }), botao: document.getElementById('tl-compact-btn').classList.contains('tl-compact-on') };
  });
  ok(vg.botao && vg.n === 3 && vg.alt < altura0 / 3 && vg.cabem, `ocultar vagos: ${vg.n} faixas (${vg.textos.join(' | ')}), a agenda do dia cai de ${altura0} px pra ${vg.alt} px e o texto cabe`);
  await m.evaluate(() => { document.getElementById('timeline-scroll').scrollTop = 0; }); await m.waitForTimeout(150);
  await foto(m, 'cel-vagos.png');
  const gapPick = await m.evaluate(() => document.querySelectorAll('#blocks-container .tl-gap').length);
  const gp = await rect('#blocks-container .tl-gap');
  await m.touchscreen.tap(gp.x, gp.y); await m.waitForTimeout(120); await m.touchscreen.tap(gp.x, gp.y); await m.waitForTimeout(450); // V40.25.1: dois toques
  const sheet = await m.evaluate(() => ({ aberto: !document.getElementById('bottom-sheet').classList.contains('translate-y-full'), botao: document.getElementById('commit-intent-btn').textContent.trim() }));
  ok(gapPick === 3 && sheet.aberto && /^Inserir às \d\d:\d\d$/.test(sheet.botao), 'dois toques numa faixa abrem o + com "' + sheet.botao + '"');
  await m.evaluate(() => closeAllSheets()); await m.waitForTimeout(300);
  await m.setViewportSize({ width: 360, height: 740 }); await m.waitForTimeout(250);
  const n360 = await m.evaluate((s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [...e.querySelectorAll('.sub-card')].every((c) => { const cr = c.getBoundingClientRect(); return cr.right <= r.right + 0.5; }) && [...document.querySelectorAll('.tl-gap-txt')].every((t) => t.scrollWidth <= t.clientWidth + 1); }, subSel);
  ok(n360, 'tela de 360 px: os cartões cabem na sublista e o texto das faixas também');
  await m.setViewportSize({ width: 390, height: 844 }); await m.waitForTimeout(150);
  await m.tap('#ag-more-btn'); await m.waitForTimeout(200);
  await m.tap('#tl-compact-btn'); await m.waitForTimeout(150);
  await m.evaluate(() => closeAgMore()); await m.waitForTimeout(200);
  ok(await m.evaluate(() => !document.querySelector('.tl-gap') && localStorage.getItem('tb__vagos_compactos') === '0'), 'tocar de novo mostra os vagos');
  }

  {
  console.log('\nJ) Desfazer (V40.25.0):');
  await m.setViewportSize({ width: 390, height: 844 });
  await m.evaluate(() => { closeAllSheets(); undoStack = []; redoStack = []; undoBarHide(); activeColumnId = 'col_geral'; openListSheet(); });
  await m.waitForTimeout(600);
  const geo = () => m.evaluate(() => {
    const b = document.getElementById('undo-bar'), r = b.getBoundingClientRect(), fab = document.getElementById('fab-btn').getBoundingClientRect(), lst = document.getElementById('list-btn').getBoundingClientRect();
    const msg = document.getElementById('undo-bar-msg'), hit = document.elementFromPoint(r.left + r.width - 30, r.top + r.height / 2);
    return { vis: !b.classList.contains('hidden') && r.height > 0, meio: Math.abs((r.left + r.right) / 2 - innerWidth / 2), acimaDosBotoes: r.bottom <= Math.min(fab.top, lst.top) - 4, cabe: r.left >= 8 && r.right <= innerWidth - 8,
      cortaTexto: msg.scrollWidth > msg.clientWidth + 1, temReticencias: getComputedStyle(msg).textOverflow === 'ellipsis', naFrente: !!hit && b.contains(hit), alt: r.height, bottom: innerHeight - r.bottom, texto: msg.textContent };
  });
  const g0 = await m.evaluate(() => backlogDb.filter((x) => (x.columnId || 'col_geral') === 'col_geral').map((x) => x.id));
  await m.evaluate((id) => requestDeleteBacklog(id), g0[1]); await m.waitForTimeout(250);
  await m.tap('#backlog-delete-modal [onclick="confirmDeleteBacklog()"]'); await m.waitForTimeout(350);
  let gb = await geo();
  ok(gb.vis && gb.texto === 'Tarefa apagada' && gb.meio < 2 && gb.acimaDosBotoes && gb.cabe && gb.naFrente, `apagou com o dedo: a barrinha aparece no meio, ${Math.round(gb.bottom)} px acima do fundo, acima do + e da Lista, por cima da tela da Lista`);
  await foto(m, 'cel-desfazer.png');
  await m.tap('#undo-bar-undo'); await m.waitForTimeout(300);
  ok(JSON.stringify(await m.evaluate(() => backlogDb.filter((x) => (x.columnId || 'col_geral') === 'col_geral').map((x) => x.id))) === JSON.stringify(g0) && await m.evaluate((id) => !!document.querySelector(`[data-bl-card="${id}"]`), g0[1]), 'tocar em Desfazer: a tarefa volta no mesmo lugar, na tela');
  gb = await geo();
  ok(gb.vis && gb.texto === 'Desfeito: tarefa apagada' && await m.evaluate(() => !document.getElementById('undo-bar-redo').classList.contains('hidden')), 'a barrinha mostra "Desfeito: tarefa apagada" + Refazer');
  // dois botões numa tela estreita
  await m.setViewportSize({ width: 360, height: 740 }); await m.waitForTimeout(150);
  await m.evaluate(() => { const l = backlogDb.filter((x) => (x.columnId || 'col_geral') === 'col_geral'); requestDeleteBacklog(l[2].id); confirmDeleteBacklog(); });
  await m.waitForTimeout(80);
  await m.evaluate(() => { const l = backlogDb.filter((x) => (x.columnId || 'col_geral') === 'col_geral'); requestDeleteBacklog(l[3].id); confirmDeleteBacklog(); });
  await m.waitForTimeout(80);
  await m.tap('#undo-bar-undo'); await m.waitForTimeout(250);
  gb = await geo();
  const dois = await m.evaluate(() => ['undo-bar-redo', 'undo-bar-undo'].every((id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return !e.classList.contains('hidden') && r.width >= 60 && r.height >= 32 && e.scrollWidth <= e.clientWidth + 1; }));
  ok(gb.vis && gb.cabe && dois && (!gb.cortaTexto || gb.temReticencias), `360 px com Refazer e Desfazer: tudo cabe (botões de ${Math.round(gb.alt)} px de altura), o texto encurta com "…"`);
  await foto(m, 'cel-desfazer-360.png');
  await m.setViewportSize({ width: 390, height: 844 }); await m.waitForTimeout(150);
  // janelinha aberta: a barrinha sai
  await m.evaluate(() => { const l = backlogDb.filter((x) => (x.columnId || 'col_geral') === 'col_geral'); requestDeleteBacklog(l[0].id); confirmDeleteBacklog(); });
  await m.waitForTimeout(150);
  ok((await geo()).vis, 'outra ação: a barrinha aparece');
  await m.evaluate(() => { const l = backlogDb.filter((x) => (x.columnId || 'col_geral') === 'col_geral'); requestDeleteBacklog(l[0].id); }); await m.waitForTimeout(250);
  ok(!(await geo()).vis, 'abriu a janelinha de confirmar: a barrinha sai da frente');
  await m.tap('#backlog-delete-modal [onclick="cancelDeleteBacklog()"]'); await m.waitForTimeout(250);
  // tarefa na mão: a barrinha fica acima da faixa
  await m.evaluate(() => { closeAllSheets(); activeDateObj = new Date(2026, 10, 18); renderTimeline(); scheduleBacklogItem(backlogDb[0].id); });
  await m.waitForTimeout(400);
  await m.evaluate(() => { const b = db.find((x) => x.date === '2026-11-17'); toggleBlockCompletion(b.id, { stopPropagation() {} }); });
  await m.waitForTimeout(150);
  const ft = await m.evaluate(() => { const f = document.getElementById('floating-task').getBoundingClientRect(), r = document.getElementById('undo-bar').getBoundingClientRect(); return { vis: !document.getElementById('undo-bar').classList.contains('hidden'), acima: r.bottom <= f.top - 4 }; });
  ok(ft.vis && ft.acima, 'com a tarefa na mão, a barrinha aparece acima da faixa (não cobre os botões de tempo)');
  await foto(m, 'cel-desfazer-mao.png');
  await m.evaluate(() => cancelPendingTask()); await m.waitForTimeout(150);
  await m.tap('#undo-bar-undo'); await m.waitForTimeout(250);
  ok(await m.evaluate(() => !db.find((x) => x.date === '2026-11-17').completed), 'tocar em Desfazer desfaz a conclusão');
  // digitando: a barrinha não cobre o campo
  await m.evaluate(() => { closeAllSheets(); openSearchBar(); }); await m.waitForTimeout(300);
  await m.tap('#search-input'); await m.waitForTimeout(150);
  await m.evaluate(() => { const b = db.find((x) => x.date === '2026-11-17'); toggleBlockCompletion(b.id, { stopPropagation() {} }); });
  await m.waitForTimeout(150);
  ok(!(await geo()).vis, 'com o teclado aberto num campo, a barrinha não aparece por cima');
  await m.evaluate(() => { closeSearchBar(); closeAllSheets(); fazUndo(); undoBarHide(); });
  }

  {
  console.log('\nK) Dois toques no horário vazio (V40.25.1):');
  await m.setViewportSize({ width: 390, height: 844 });
  await m.evaluate(() => { closeAllSheets(); if (pendingIntent) cancelPendingTask(); activeDateObj = new Date(2026, 10, 25); renderTimeline(); localStorage.removeItem('tb__dica_dois_toques'); });
  await m.waitForTimeout(300);
  // rola até as 09:30 ficarem no meio da tela e acha o ponto da tela que é 09:30
  const ponto = (min) => m.evaluate((min) => {
    const sc = document.getElementById('timeline-scroll'), el = document.querySelector('#blocks-container .block-item.bg-hatched');
    sc.scrollTop = Math.max(0, tlY(min) - sc.clientHeight / 2);
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + (tlY(min) - tlY(Number(el.dataset.start || 420))) + 1 };
  }, min);
  await m.evaluate(() => { const el = document.querySelector('#blocks-container .block-item.bg-hatched'); el.dataset.start = String(START_HOUR * 60); });
  let pt = await ponto(570);
  await m.waitForTimeout(150);
  await m.touchscreen.tap(pt.x, pt.y); await m.waitForTimeout(650);
  const um = await m.evaluate(() => ({ aberto: !document.getElementById('bottom-sheet').classList.contains('translate-y-full'), dica: document.getElementById('toast-msg').textContent, visivel: !document.getElementById('toast').classList.contains('opacity-0') }));
  ok(!um.aberto && um.visivel && um.dica === 'Toque 2 vezes no Tempo Livre pra pôr um cartão ali', 'um toque de verdade no Tempo Livre não abre nada e explica: "' + um.dica + '"');
  await m.waitForTimeout(2600);
  pt = await ponto(570);
  await m.touchscreen.tap(pt.x, pt.y); await m.waitForTimeout(120); await m.touchscreen.tap(pt.x, pt.y); await m.waitForTimeout(500);
  const dois = await m.evaluate(() => ({ aberto: !document.getElementById('bottom-sheet').classList.contains('translate-y-full'), botao: document.getElementById('commit-intent-btn').textContent.trim(), zoom: window.visualViewport ? window.visualViewport.scale : 1 }));
  ok(dois.aberto && dois.botao === 'Inserir às 09:30' && dois.zoom === 1, 'dois toques de verdade nas 09:30: abre o + com "' + dois.botao + '" (e a tela não dá zoom)');
  await foto(m, 'cel-dois-toques.png');
  await m.fill('#task-input', 'Dois toques');
  await m.tap('#commit-intent-btn'); await m.waitForTimeout(400);
  ok(await m.evaluate(() => db.some((b) => b.date === '2026-11-25' && b.title === 'Dois toques' && b.startMin === 570)), 'tocou em "Inserir às 09:30": o cartão entra às 09:30');
  // perto de um bloco (o de cima termina 10:00 agora): dois toques nas 10:50 → 10:45
  pt = await ponto(650);
  await m.touchscreen.tap(pt.x, pt.y); await m.waitForTimeout(120); await m.touchscreen.tap(pt.x, pt.y); await m.waitForTimeout(500);
  ok(/^Inserir às 1[01]:\d\d$/.test(await m.evaluate(() => document.getElementById('commit-intent-btn').textContent.trim())), 'no vago de baixo também: "' + await m.evaluate(() => document.getElementById('commit-intent-btn').textContent.trim()) + '"');
  await m.evaluate(() => { closeAllSheets(); db = db.filter((b) => b.date !== '2026-11-25'); saveDb(); renderTimeline(); });
  }

  {
  console.log('\nL) Agenda afastada: pinça de verdade, 2 e 3 dias (V40.26.0):');
  await m.setViewportSize({ width: 390, height: 844 });
  await m.evaluate(() => { closeAllSheets(); if (pendingIntent) cancelPendingTask(); setTlDays(1, '2026-11-15'); document.getElementById('timeline-scroll').scrollTop = 0; });
  await m.waitForTimeout(300);
  const pinca = async (de, para) => { // dois dedos na agenda, de 'de' px até 'para' px de distância
    const cx = 210, y = 520;
    await touch('touchStart', { x: cx - de / 2, y }, { x: cx + de / 2, y }); await m.waitForTimeout(40);
    for (let i = 1; i <= 6; i++) { const dd = de + (para - de) * i / 6; await touch('touchMove', { x: cx - dd / 2, y: y + i }, { x: cx + dd / 2, y: y + i }); await m.waitForTimeout(30); }
    await touch('touchEnd'); await m.waitForTimeout(450);
  };
  await pinca(220, 90);
  const ver = () => m.evaluate(() => {
    const cols = [...document.querySelectorAll('#blocks-container .tl-col')], heads = [...document.querySelectorAll('#tl-dayhead .tl-dh')];
    const r = cols.map((c) => c.getBoundingClientRect());
    return {
      dias: tlDays, n: cols.length, datas: cols.map((c) => c.dataset.date),
      iguais: r.every((x) => Math.abs(x.width - r[0].width) < 1), juntas: r.every((x, i) => !i || Math.abs(x.left - r[i - 1].right) < 1),
      alinhados: heads.length === cols.length && heads.every((h, i) => { const hr = h.getBoundingClientRect(), mid = (hr.left + hr.right) / 2; return mid > r[i].left && mid < r[i].right; }),
      nomesCabem: heads.every((h) => h.scrollWidth <= h.clientWidth + 1),
      textoCabe: [...document.querySelectorAll('.tl-mini .tl-mini-title')].every((t) => t.scrollWidth <= t.clientWidth + 1),
      dentroDaTela: r.every((x) => x.left >= 0 && x.right <= innerWidth),
      reguaLivre: !r.length || r[0].left >= document.getElementById('y-axis').getBoundingClientRect().right - 1,
      topoLivre: document.querySelector('#blocks-container .tl-mini') ? document.querySelector('#blocks-container .tl-mini').getBoundingClientRect().top >= document.querySelector('header').getBoundingClientRect().bottom - 1 : true,
    };
  });
  let v = await ver();
  ok(v.dias === 2 && v.n === 2 && v.datas.join() === '2026-11-15,2026-11-16', 'fechar dois dedos de verdade na agenda: 2 dias (15 e 16)');
  ok(v.iguais && v.juntas && v.alinhados && v.nomesCabem && v.dentroDaTela && v.reguaLivre, 'colunas iguais, lado a lado, com o nome de cada dia em cima da coluna dele e a régua de horas livre');
  ok(v.textoCabe && v.topoLivre, 'o nome dos blocos quebra dentro da coluna e nada fica escondido embaixo do topo');
  await pinca(220, 90);
  v = await ver();
  ok(v.dias === 3 && v.n === 3 && v.iguais && v.alinhados && v.nomesCabem && v.textoCabe, 'de novo: 3 dias, tudo no lugar');
  await foto(m, 'cel-agenda-3dias.png');
  // arrastar um dedo pra esquerda: anda um dia (V40.53.3; na V40.52.0, com 3 na tela, andava 3)
  await touch('touchStart', { x: 320, y: 600 }); await m.waitForTimeout(30);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', { x: 320 - i * 25, y: 600 + i }); await m.waitForTimeout(20); }
  await touch('touchEnd'); await m.waitForTimeout(400);
  ok((await ver()).datas.join() === '2026-11-16,2026-11-17,2026-11-18', 'arrastar um dedo pra esquerda com 3 dias: anda um dia (16, 17 e 18)');
  await touch('touchStart', { x: 80, y: 600 }); await m.waitForTimeout(30);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', { x: 80 + i * 25, y: 600 + i }); await m.waitForTimeout(20); }
  await touch('touchEnd'); await m.waitForTimeout(400);
  ok((await ver()).datas.join() === '2026-11-15,2026-11-16,2026-11-17', 'pra direita: volta um (15, 16 e 17)');
  // 360 px
  await m.setViewportSize({ width: 360, height: 740 }); await m.waitForTimeout(300);
  v = await ver();
  ok(v.n === 3 && v.iguais && v.alinhados && v.nomesCabem && v.textoCabe && v.dentroDaTela, 'numa tela de 360 px os 3 dias também cabem');
  await foto(m, 'cel-agenda-3dias-360.png');
  await m.setViewportSize({ width: 390, height: 844 }); await m.waitForTimeout(300);
  // tocar num bloco: abre o dia dele, com o cartão aberto
  const alvo = await m.evaluate(() => { const e = document.querySelector('#blocks-container .tl-col[data-date="2026-11-17"] .tl-mini'), r = e.getBoundingClientRect(); return { id: e.dataset.miniId, x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 20) }; });
  await m.touchscreen.tap(alvo.x, alvo.y); await m.waitForTimeout(500);
  const ab = await m.evaluate((id) => ({ dias: tlDays, dia: getActiveDateStr(), aberto: !!(db.find((b) => b.id === id) || {}).expanded, naTela: (() => { const e = document.querySelector(`#blocks-container .block-item[data-block-id="${id}"]`); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight; })() }), alvo.id);
  ok(ab.dias === 1 && ab.dia === '2026-11-17' && ab.aberto && ab.naTela, 'tocar num bloco do dia 17: abre o dia 17 com o cartão dele aberto, na tela');
  await foto(m, 'cel-agenda-abriu-dia.png');
  // abrir os dedos volta (pinça ao contrário a partir de 2 dias)
  await m.evaluate(() => { collapseAllBlocks(); setTlDays(2); }); await m.waitForTimeout(300);
  await pinca(90, 240);
  ok((await ver()).dias === 1, 'abrir os dedos em 2 dias: volta pra 1 dia');
  await m.evaluate(() => setTlDays(1)); await m.waitForTimeout(200);
  }

  {
  console.log('\nM) Sublista arrastando no celular, com o dedo de verdade (V40.30.0):');
  await m.setViewportSize({ width: 390, height: 844 });
  const DIA = '2030-07-10';
  await m.evaluate((DIA) => {
    closeAllSheets(); if (pendingIntent) cancelPendingTask(); setTlDays(1); if (tlCompact) toggleTlCompact();
    const b = (id, st, dur, title, extra) => Object.assign({ id, date: DIA, startMin: st, duration: dur, title, type: 'focus', theme: 'focus', tagId: null, microblocks: [], completed: false, linkedNoteIds: [] }, extra || {});
    db = db.filter((x) => x.date !== DIA).concat([
      b('f_m_s1', 480, 45, 'Rápidas', { cards: [
        { id: 'cd_m1', title: 'Pagar boleto', done: false, microblocks: [], duration: 25 },
        { id: 'cd_m2', title: 'Ligar pro cartório', done: false, microblocks: [] },
        { id: 'cd_m3', title: 'Responder o Anderson', done: false, microblocks: [] }] }),
      b('f_m_n', 570, 30, 'Reunião'),
      b('f_m_s2', 600, 30, 'Casa', { cards: [] }),
      b('f_m_x', 630, 30, 'Comprar pão', { microblocks: [{ id: 'mb_m1', title: 'Padaria', done: false }] }),
    ]);
    saveDb(); activeDateObj = new Date(2030, 6, 10); renderTimeline();
    const sc = document.getElementById('timeline-scroll'), cr = document.getElementById('blocks-container').getBoundingClientRect();
    sc.scrollTop += cr.top + tlY(450) - 184; // 07:30 logo abaixo do topo
  }, DIA);
  await m.waitForTimeout(350);
  const yDe = (min) => m.evaluate((min) => document.getElementById('blocks-container').getBoundingClientRect().top + tlY(min) + 2, min);
  const rowPt = (bid, i) => m.evaluate(([bid, i]) => { const r = document.querySelectorAll(`#blocks-container .block-item[data-block-id="${bid}"] .sub-card`)[i].querySelector('.sub-card-title').getBoundingClientRect(); return { x: r.left + Math.min(60, r.width / 2), y: r.top + r.height / 2 }; }, [bid, i]);
  const sel = (id) => `#blocks-container .block-item[data-block-id="${id}"]`;
  const getB = (id) => m.evaluate((id) => db.find((b) => b.id === id) || null, id);
  const scrollTop = () => m.evaluate(() => document.getElementById('timeline-scroll').scrollTop);
  // 1) cartão → horário livre
  let p0 = await rowPt('f_m_s1', 0);
  const sc0 = await scrollTop();
  await press(p0);
  await glide(p0, { x: p0.x, y: await yDe(545) }, 10); await m.waitForTimeout(120);
  const durante = await m.evaluate(() => { const l = document.querySelector('#blocks-container .sub-land'), g = document.querySelector('.sub-ghost'); return { land: l ? l.textContent : null, vis: !!l && l.style.display !== 'none', ghost: !!g, src: !!document.querySelector('.sub-card.sub-src') }; });
  ok(durante.ghost && durante.src && durante.vis && durante.land === '09:05 - 09:30', `segurar o cartão e arrastar: ele sai acompanhando o dedo e o contorno mostra "${durante.land}"`);
  ok(Math.abs((await scrollTop()) - sc0) < 2, 'a agenda não rola junto com o dedo');
  await foto(m, 'cel-sublista-arrastando.png');
  await drop();
  const nb = await m.evaluate((DIA) => db.find((b) => b.date === DIA && b.title === 'Pagar boleto') || null, DIA);
  ok(nb && nb.startMin === 545 && nb.duration === 25 && (await getB('f_m_s1')).cards.length === 2, 'soltou: virou bloco às 09:05 (25 min) e saiu da sublista');
  ok(await m.evaluate(() => !document.querySelector('.sub-ghost') && !document.querySelector('.sub-land') && subDrag === null && document.getElementById('sub-card-modal').classList.contains('hidden')), 'a cópia e o contorno somem, e soltar não abre o cartão');
  await m.waitForTimeout(450);
  // 2) cartão → outra sublista
  p0 = await rowPt('f_m_s1', 0);
  await press(p0);
  const casa = await rect(sel('f_m_s2'));
  await glide(p0, { x: p0.x, y: casa.y }, 10); await m.waitForTimeout(100);
  ok(await m.evaluate(() => document.querySelector('#blocks-container .block-item[data-block-id="f_m_s2"]').classList.contains('sub-over')), 'em cima da sublista Casa ela fica marcada ("Soltar aqui")');
  await foto(m, 'cel-sublista-soltar-aqui.png');
  await drop();
  ok(JSON.stringify((await getB('f_m_s2')).cards.map((c) => c.id)) === '["cd_m2"]' && (await getB('f_m_s1')).cards.length === 1, 'soltou: o cartão mudou pra sublista Casa');
  await m.waitForTimeout(450);
  // 3) bloco pela alça → sublista
  await m.evaluate(() => undoBarHide()); await m.waitForTimeout(250); // a barrinha do Desfazer fica por cima do bloco de baixo
  const hx = await rect(`${sel('f_m_x')} .drag-handle`);
  const de = { x: hx.x, y: hx.top + 12 };
  await touch('touchStart', de); await m.waitForTimeout(60);
  await glide(de, { x: de.x, y: casa.y }, 8); await m.waitForTimeout(100);
  const marca = await m.evaluate(() => ({ sub: document.querySelector('#blocks-container .block-item[data-block-id="f_m_s2"]').classList.contains('sub-over'), bloco: document.querySelector('#blocks-container .block-item[data-block-id="f_m_x"]').classList.contains('into-sub') }));
  ok(marca.sub && marca.bloco, 'bloco arrastado pela alça em cima da sublista: ela fica marcada e o bloco meio transparente');
  await foto(m, 'cel-bloco-pra-sublista.png');
  await drop();
  const casa2 = await getB('f_m_s2');
  ok(!(await getB('f_m_x')) && casa2.cards.length === 2 && casa2.cards[1].title === 'Comprar pão' && casa2.cards[1].duration === 30 && casa2.cards[1].microblocks[0].title === 'Padaria', 'soltou: o bloco virou cartão da Casa (com o tempo e a checklist)');
  await m.waitForTimeout(450);
  // 4) segurar e soltar sem mexer: nada muda; 5) toque simples abre
  p0 = await rowPt('f_m_s1', 0);
  await press(p0); await drop();
  ok((await getB('f_m_s1')).cards.length === 1 && await m.evaluate(() => document.getElementById('sub-card-modal').classList.contains('hidden') && !document.querySelector('.sub-ghost')), 'segurar e soltar sem mexer: nada muda e o cartão não abre');
  await m.waitForTimeout(450);
  await m.touchscreen.tap(p0.x, p0.y); await m.waitForTimeout(350);
  ok(await m.evaluate(() => !document.getElementById('sub-card-modal').classList.contains('hidden')), 'toque simples no nome continua abrindo o cartão');
  await m.evaluate(() => closeSubCard()); await m.waitForTimeout(250);
  // 6) arrastar rápido em cima do cartão = rolar a agenda
  const s1 = await scrollTop();
  await touch('touchStart', p0);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', { x: p0.x, y: p0.y - i * 30 }); await m.waitForTimeout(16); }
  await touch('touchEnd'); await m.waitForTimeout(500);
  ok((await scrollTop()) > s1 + 40 && await m.evaluate(() => subDrag === null && !document.querySelector('.sub-ghost')), `deslizar o dedo rápido em cima de um cartão rola a agenda (${Math.round(s1)} → ${Math.round(await scrollTop())} px), sem arrastar`);
  await m.evaluate(() => { const sc = document.getElementById('timeline-scroll'), cr = document.getElementById('blocks-container').getBoundingClientRect(); sc.scrollTop += cr.top + tlY(450) - 184; });
  await m.waitForTimeout(300);
  // 7) perto do fim da tela a agenda rola sozinha; toque cancelado não muda nada
  p0 = await rowPt('f_m_s1', 0);
  const s2 = await scrollTop();
  await press(p0);
  await glide(p0, { x: p0.x, y: 830 }, 10); await m.waitForTimeout(700);
  const rolou = (await scrollTop()) - s2;
  ok(rolou > 60, `cartão perto do fim da tela: a agenda rola sozinha (${Math.round(rolou)} px)`);
  await drop('touchCancel');
  ok((await getB('f_m_s1')).cards.length === 1 && await m.evaluate(() => subDrag === null && !document.querySelector('.sub-ghost')), 'toque cancelado pelo sistema: nada muda');
  await m.evaluate((DIA) => { db = db.filter((b) => b.date !== DIA); saveDb(); activeDateObj = new Date(); renderTimeline(); }, DIA);
  }

  {
  console.log('\nN) Dias lado a lado: arrastar bloco de um dia pro outro com o dedo (V40.31.0):');
  await m.setViewportSize({ width: 390, height: 844 });
  const DS = ['2030-07-10', '2030-07-11', '2030-07-12', '2030-07-13']; // qua, qui, sex, sáb
  await m.evaluate((DS) => {
    closeAllSheets(); if (pendingIntent) cancelPendingTask(); undoBarHide();
    const b = (id, date, st, dur, title, extra) => Object.assign({ id, date, startMin: st, duration: dur, title, type: 'focus', theme: 'focus', tagId: null, microblocks: [], completed: false, linkedNoteIds: [] }, extra || {});
    db = db.filter((x) => !DS.includes(x.date)).concat([
      b('f_n_a', DS[0], 480, 60, 'Reunião'),
      b('f_n_b', DS[1], 540, 60, 'Almoço'),
      b('f_n_s', DS[2], 480, 60, 'Rápidas', { cards: [] }),
    ]);
    saveDb(); localStorage.setItem('tb__dica_arrastar_dias', '3');
    setTlDays(3, DS[0]);
    const sc = document.getElementById('timeline-scroll'), cr = document.getElementById('blocks-container').getBoundingClientRect();
    sc.scrollTop += cr.top + tlY(450) - 200; // 07:30 logo abaixo do topo
  }, DS);
  await m.waitForTimeout(350);
  const miniSel = (id) => `#blocks-container .tl-mini[data-mini-id="${id}"]`;
  const colMid = (i) => m.evaluate((i) => { const r = document.querySelectorAll('#blocks-container .tl-col')[i].getBoundingClientRect(); return r.left + r.width / 2; }, i);
  const yDe = (min) => m.evaluate((min) => document.getElementById('blocks-container').getBoundingClientRect().top + tlY(min), min);
  const dias = () => m.evaluate(() => tlMultiDays().join());
  const getB = (id) => m.evaluate((id) => db.find((b) => b.id === id) || null, id);
  const scTop = () => m.evaluate(() => document.getElementById('timeline-scroll').scrollTop);
  // 1) quarta 08:00 → quinta 10:00
  let ra = await rect(miniSel('f_n_a'));
  const de = { x: ra.x, y: ra.top + 12 }, s0 = await scTop();
  await press(de);
  const para = { x: await colMid(1), y: (await yDe(600)) + 12 };
  await glide(de, para, 10); await m.waitForTimeout(120);
  const durante = await m.evaluate(() => { const t = document.querySelector('.tl-drag-tip'), el = document.querySelector('.tl-mini.tl-dragging'); return { tip: t ? t.textContent : null, col: el ? el.closest('.tl-col').dataset.date : null, src: !!document.querySelector('#blocks-container .tl-src') }; });
  ok(durante.tip === 'Qui 11 · 10:00' && durante.col === DS[1] && durante.src, `segurar o bloco de verdade e levar pra coluna de quinta: ele vai junto, o balão diz "${durante.tip}" e o lugar de onde saiu fica tracejado`);
  ok(Math.abs((await scTop()) - s0) < 2, 'a agenda não rola junto com o dedo');
  await foto(m, 'cel-dias-arrastando.png');
  await drop();
  let a = await getB('f_n_a');
  ok(a.date === DS[1] && a.startMin === 600 && await m.evaluate(() => !document.querySelector('.tl-drag-tip') && blkDrag === null && tlDays === 3), 'soltou: a Reunião foi pra quinta às 10:00 (e o dia não abriu)');
  await m.waitForTimeout(450);
  // 2) batendo no Almoço: encosta
  ra = await rect(miniSel('f_n_a'));
  await press({ x: ra.x, y: ra.top + 12 });
  await glide({ x: ra.x, y: ra.top + 12 }, { x: ra.x, y: (await yDe(560)) + 12 }, 6); await m.waitForTimeout(100);
  ok(await m.evaluate(() => document.querySelector('.tl-drag-tip').textContent) === 'Qui 11 · 10:00', 'em cima do Almoço (09:00–10:00) ele encosta logo depois: "Qui 11 · 10:00"');
  await drop();
  ok((await getB('f_n_a')).startMin === 600, 'soltou ali: continua às 10:00 (não mudou nada)');
  await m.waitForTimeout(450);
  // 3) parado na borda da direita: os dias andam
  ra = await rect(miniSel('f_n_a'));
  await press({ x: ra.x, y: ra.top + 12 });
  const borda = await m.evaluate(() => document.getElementById('blocks-container').getBoundingClientRect().right - 4);
  await glide({ x: ra.x, y: ra.top + 12 }, { x: borda, y: (await yDe(600)) + 12 }, 10);
  await m.waitForTimeout(900);
  ok((await dias()) === DS.slice(1).join(), 'parado na borda da direita: os dias andam (qui, sex, sáb)');
  await glide({ x: borda, y: (await yDe(600)) + 12 }, { x: await colMid(2), y: (await yDe(600)) + 12 }, 4); await m.waitForTimeout(80);
  ok(await m.evaluate(() => document.querySelector('.tl-drag-tip').textContent) === 'Sáb 13 · 10:00', 'balão: "Sáb 13 · 10:00"');
  await drop();
  a = await getB('f_n_a');
  ok(a.date === DS[3] && a.startMin === 600, 'soltou: foi pro sábado às 10:00');
  await m.waitForTimeout(450);
  // 4) em cima da sublista: entra
  await m.evaluate((d0) => setTlDays(3, d0), DS[1]); await m.waitForTimeout(250);
  ra = await rect(miniSel('f_n_a'));
  const rs = await rect(miniSel('f_n_s'));
  await press({ x: ra.x, y: ra.top + 12 });
  await glide({ x: ra.x, y: ra.top + 12 }, { x: rs.x, y: rs.y }, 10); await m.waitForTimeout(100);
  ok(await m.evaluate(() => document.querySelector('#blocks-container .tl-mini[data-mini-id="f_n_s"]').classList.contains('sub-over') && document.querySelector('.tl-drag-tip').textContent === 'Soltar na sublista'), 'em cima da sublista de sexta: ela acende e o balão diz "Soltar na sublista"');
  await foto(m, 'cel-dias-sublista.png');
  await drop();
  ok(!(await getB('f_n_a')) && (await getB('f_n_s')).cards.length === 1, 'soltou: a Reunião virou cartão da sublista');
  await m.waitForTimeout(450);
  // 5) deslizar rápido pro lado em cima de um bloco: anda um dia (V40.53.3; não arrasta)
  await m.evaluate((d0) => setTlDays(3, d0), DS[0]); await m.waitForTimeout(250);
  const rb = await rect(miniSel('f_n_b'));
  await touch('touchStart', { x: rb.x, y: rb.y }); await m.waitForTimeout(30);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', { x: rb.x - i * 25, y: rb.y + i }); await m.waitForTimeout(20); }
  await touch('touchEnd'); await m.waitForTimeout(400);
  ok((await dias()) === '2030-07-11,2030-07-12,2030-07-13' && (await getB('f_n_b')).date === DS[1] && await m.evaluate(() => blkDrag === null), 'deslizar rápido pro lado em cima de um bloco: anda um dia (V40.53.3), sem arrastar');
  await touch('touchStart', { x: 80, y: rb.y }); await m.waitForTimeout(30);
  for (let i = 1; i <= 6; i++) { await touch('touchMove', { x: 80 + i * 25, y: rb.y + i }); await m.waitForTimeout(20); }
  await touch('touchEnd'); await m.waitForTimeout(400);
  ok((await dias()) === DS.slice(0, 3).join(), 'e pra direita volta um');
  // 6) tocar sem segurar abre o dia
  const rb2 = await rect(miniSel('f_n_b'));
  await m.touchscreen.tap(rb2.x, rb2.y); await m.waitForTimeout(400);
  ok(await m.evaluate((d) => tlDays === 1 && getActiveDateStr() === d, DS[1]), 'tocar (sem segurar) num bloco continua abrindo o dia dele');
  await m.evaluate((DS) => { db = db.filter((b) => !DS.includes(b.date)); saveDb(); setTlDays(1); activeDateObj = new Date(); renderTimeline(); }, DS);
  }

  {
  console.log('\nO) iPhone instalado: o topo das telas fica abaixo da barra de status (V40.32.1):');
  // o Chrome não tem área segura: simula a do iPhone 13 (47 px) pela variável que o style.css usa
  const topo = (sel) => m.evaluate((sel) => {
    const out = [];
    document.querySelectorAll(sel).forEach((b) => {
      const r = b.getBoundingClientRect();
      if (!r.width) return;
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      out.push({ top: Math.round(r.top), livre: !!hit && (hit === b || b.contains(hit)) });
    });
    return out;
  }, sel);
  const telas = [
    ['list-sheet', 'openListSheet()'], ['config-sheet', 'openConfigSheet()'], ['bottom-sheet', 'openSheet()'],
    ['reports-sheet', 'openReportsSheet()'], ['tags-sheet', 'openTagsSheet()'], ['period-select-sheet', 'openPeriodSelectSheet()']
  ];
  const semIphone = {};
  for (const [id, abre] of telas) {
    await m.evaluate((abre) => { closeAllSheets(); eval(abre); }, abre); await m.waitForTimeout(400);
    semIphone[id] = await m.evaluate((id) => getComputedStyle(document.getElementById(id)).paddingTop, id);
  }
  ok(Object.values(semIphone).every((p) => p === '24px'), 'sem área segura (Android, PC): o topo das telas continua 24 px (' + [...new Set(Object.values(semIphone))].join(', ') + ')');
  await m.evaluate(() => { closeAllSheets(); document.documentElement.style.setProperty('--faz-safe-top', '47px'); });
  for (const [id, abre] of telas) {
    await m.evaluate((abre) => { closeAllSheets(); eval(abre); }, abre); await m.waitForTimeout(400);
    const bs = await topo(`#${id} [data-voltar]`);
    ok(bs.length > 0 && bs.every((b) => b.top >= 47 && b.livre), `${id}: botões de fechar/voltar começam abaixo da barra de status (${bs.map((b) => b.top + ' px').join(', ')}) e dá pra tocar`);
    if (id === 'list-sheet') await foto(m, 'cel-iphone-topo-listas.png');
  }
  // Config → Períodos: o formulário com Início e Fim
  await m.evaluate(() => { closeAllSheets(); openConfigSheet(); openConfigPeriods(); }); await m.waitForTimeout(400);
  const per = await m.evaluate(() => {
    const box = document.getElementById('config-period-name').parentElement.getBoundingClientRect();
    const a = document.getElementById('config-period-start').getBoundingClientRect(), b = document.getElementById('config-period-end').getBoundingClientRect();
    return { dentro: a.left >= box.left && b.right <= box.right + 0.5 && a.right <= b.left, a: Math.round(a.width), b: Math.round(b.width), box: Math.round(box.width) };
  });
  ok(per.dentro, `Períodos: Início (${per.a} px) e Fim (${per.b} px) lado a lado, dentro do cartão (${per.box} px)`);
  await foto(m, 'cel-iphone-periodos.png');
  await m.evaluate(() => { closeAllSheets(); document.documentElement.style.removeProperty('--faz-safe-top'); });
  }
  { // V40.33.0 (bloco próprio) — V40.53.0: pelo nome de cada lista, no próprio quadro
  console.log('\nP) Mudar a lista de lugar com o dedo (V40.33.0; V40.53.0: segurando o nome dela no quadro):');
  await m.evaluate(() => { localStorage.clear(); }); await m.reload(); await m.waitForTimeout(900);
  await m.evaluate(() => { openListSheet(); switchListTab('backlog'); setBacklogZoom(2); }); await m.waitForTimeout(700);
  const C = await m.evaluate(() => backlogColumnsDb.map((c) => c.id));
  const ord = () => m.evaluate(() => backlogColumnsDb.map((c) => c.id));
  const dom = () => m.evaluate(() => [...document.getElementById('backlog-columns-wrapper').children].map((c) => c.dataset.columnId).filter(Boolean));
  const volta = () => m.evaluate((C) => { backlogColumnsDb.sort((a, b) => C.indexOf(a.id) - C.indexOf(b.id)); saveBacklogColumns(); undoBarHide(); document.getElementById('backlog-columns-wrapper').scrollLeft = 0; renderBacklog(); }, C);
  const csel = (c) => `#backlog-columns-wrapper > [data-column-id="${c}"]`;
  const pega = async (c) => { const r = await rect(csel(c) + ' .bl-cname'); return { x: r.left + 20, y: r.y }; };
  const sl = () => m.evaluate(() => document.getElementById('backlog-columns-wrapper').scrollLeft);
  const meio = () => m.evaluate(() => {
    const w = document.getElementById('backlog-columns-wrapper'), g = document.querySelector('.bl-col-ghost'), s = document.querySelector('#backlog-columns-wrapper > .zoom-col-slot'), src = document.querySelector('.bl-col-src');
    const gr = g && g.getBoundingClientRect(), sr = s && s.getBoundingClientRect(), wr = w.getBoundingClientRect();
    return { ghost: !!g, gw: g ? g.offsetWidth : 0, gl: gr ? Math.round(gr.left) : 0, gt: gr ? Math.round(gr.top) : 0, gOn: !!gr && gr.right > 0 && gr.left < innerWidth,
      slot: !!s, sw: sr ? Math.round(sr.width) : 0, next: s && s.nextElementSibling ? s.nextElementSibling.dataset.columnId : null,
      srcW: src ? Math.round(src.getBoundingClientRect().width) : -1, gone: !!src && src.classList.contains('bl-col-src-gone'), two: w.classList.contains('bl-two'),
      sl: w.scrollLeft, before: colDrag && colDrag.beforeId, wl: Math.round(wr.left), wr: Math.round(wr.right) };
  });
  const limpo = () => m.evaluate(() => !document.querySelector('.bl-col-ghost, .zoom-col-slot, .bl-col-src') && colDrag === null && !_dragState && document.getElementById('bl-edge').classList.contains('hidden') && !document.getElementById('backlog-columns-wrapper').classList.contains('bl-drag'));
  ok(await m.evaluate(() => [...document.querySelectorAll('.bl-col > .zoom-col-head')].every((h) => getComputedStyle(h).userSelect === 'none')), 'o nome da lista não seleciona texto ao segurar');

  // P1: 2 listas na tela: segurar o nome da 1ª e arrastar até passar o meio da 2ª
  const h0 = await pega(C[0]);
  const col0w = await m.evaluate((s) => Math.round(document.querySelector(s).getBoundingClientRect().width), csel(C[0]));
  await press(h0);
  const p0 = await meio();
  ok(p0.ghost && p0.gw === col0w && !p0.slot && p0.srcW === col0w && !p0.gone && p0.two, `segurou o nome: a cópia da lista (${p0.gw}px) aparece e a de origem fica no lugar, apagada`);
  const c1 = await rect(csel(C[1])), alvo1 = { x: c1.x + 30, y: h0.y + 6 };
  await glide(h0, alvo1);
  const p1 = await meio();
  ok(p1.slot && p1.next === C[2] && p1.gone && p1.srcW === 0 && Math.abs(p1.sw - col0w) <= 1, `arrastou até passar o meio da 2ª: a de origem "sai" e o espaço tracejado (${p1.sw}px) abre depois da 2ª`);
  ok(Math.abs(p1.gl - (p0.gl + (alvo1.x - h0.x))) <= 2 && p1.gt === p0.gt, 'a cópia anda com o dedo só na horizontal');
  await foto(m, 'cel-lista-arrastando.png');
  await drop();
  ok((await ord()).join() === [C[1], C[0], ...C.slice(2)].join() && (await dom()).join() === (await ord()).join(), 'soltou: a 1ª lista virou a 2ª (na tela e gravado)');
  ok(await m.evaluate((c) => activeColumnId === c, C[0]) && await limpo() && await m.evaluate(() => document.getElementById('backlog-form-view').classList.contains('hidden')), 'a lista movida fica ativa; não sobra nada na tela e nenhum cartão abriu');
  await m.waitForTimeout(200);
  ok(await m.evaluate(() => !document.getElementById('undo-bar').classList.contains('hidden') && document.getElementById('undo-bar-msg').textContent === 'Lista mudou de lugar'), 'barrinha: "Lista mudou de lugar"');
  await m.tap('#undo-bar-undo'); await m.waitForTimeout(400);
  ok((await ord()).join() === C.join() && (await dom()).join() === C.join(), 'Desfazer (com o dedo): a ordem volta');

  // P2: parado na beirada, o quadro anda UMA lista por vez (antes corria sozinho e a lista caía lá longe); V40.56.3: mais rápido
  await volta(); await m.waitForTimeout(300);
  const wrR = await rect('#backlog-columns-wrapper'), hh = await pega(C[0]), passo = await m.evaluate(() => blStep());
  const platoP = async (min, ms = 1600) => { const t0 = Date.now(); let prev = await sl(); while (Date.now() - t0 < ms) { await m.waitForTimeout(40); const v = await sl(); if (v > min + 2 && Math.abs(v - prev) < 0.5) return v; prev = v; } return null; };
  await press(hh); await glide(hh, { x: wrR.right - 8, y: hh.y + 4 }, 10); await m.waitForTimeout(120);
  ok((await sl()) === 0 && await m.evaluate(() => !document.getElementById('bl-edge').classList.contains('hidden')) && passo > 100, 'dedo na beirada: a faixa aparece e o quadro espera um instante');
  const e1 = await platoP(0);
  ok(e1 !== null && Math.abs(e1 - passo) <= 2, `parado lá: o quadro anda uma lista (${Math.round(e1 || 0)}px, a lista tem ${passo}px com o vão)`);
  const e2 = await platoP(e1 || 0);
  ok(e2 !== null && Math.abs(e2 - 2 * passo) <= 2, `continua parado: anda mais uma (${Math.round(e2 || 0)}px), uma de cada vez`);
  await glide({ x: wrR.right - 8, y: hh.y + 4 }, { x: wrR.x, y: hh.y + 4 }, 6); await m.waitForTimeout(500);
  const p2 = await meio();
  await drop();
  const o2 = await ord();
  ok(p2.slot && o2.join() === C.filter((c) => c !== C[0]).flatMap((c) => (c === p2.before ? [C[0], c] : [c])).concat(p2.before ? [] : [C[0]]).join() && o2.indexOf(C[0]) >= 2, `soltou: cai exatamente onde o espaço tracejado estava (${o2.indexOf(C[0]) + 1}ª)`);
  ok(await limpo(), 'e a tela fica limpa (sem a faixa da beirada)');

  // P3: rolar o quadro passando o dedo no nome (sem segurar) continua rolando
  await volta(); await m.waitForTimeout(300);
  const hs = await pega(C[1]);
  await touch('touchStart', hs); await m.waitForTimeout(30);
  await glide(hs, { x: hs.x - 150, y: hs.y }, 6); await touch('touchEnd'); await m.waitForTimeout(700);
  const p3 = await m.evaluate(() => ({ sl: document.getElementById('backlog-columns-wrapper').scrollLeft, d: colDrag }));
  ok(p3.sl > 40 && p3.d === null && (await ord()).join() === C.join(), `passar o dedo no nome sem segurar rola o quadro (${Math.round(p3.sl)}px), sem arrastar a lista`);

  // P4: 1 lista na tela: segurando o nome, o quadro mostra 2 só enquanto arrasta; soltar em cima da lista do lado
  await volta(); await m.evaluate(() => setBacklogZoom(1)); await m.waitForTimeout(400);
  await m.evaluate((c) => scrollToColumn(c), C[1]); await m.waitForTimeout(900);
  const prefs = await m.evaluate(() => [localStorage.getItem('tb__lista_afastada'), localStorage.getItem('tb__lista_zoom')].join());
  const tt = await pega(C[1]);
  await press(tt); await m.waitForTimeout(80);
  const q0 = await meio();
  const alin = await m.evaluate((s) => Math.round(document.querySelector(s).getBoundingClientRect().left - document.getElementById('backlog-columns-wrapper').getBoundingClientRect().left), csel(C[1]));
  ok(q0.two && q0.ghost && q0.gOn && q0.srcW > 50 && alin === 12, 'segurou o nome: o quadro mostra 2 listas (só durante o arrasto), com a lista segurada no começo da tela, "levantada"');
  await foto(m, 'cel-lista-normal-arrastando.png');
  const c2r = await rect(csel(C[2]));
  await glide(tt, { x: c2r.x + 30, y: tt.y + 10 });
  const q1 = await meio();
  await drop(); await m.waitForTimeout(300);
  const o4 = await ord(), exp4 = C.filter((c) => c !== C[1]);
  exp4.splice(q1.before ? exp4.indexOf(q1.before) : exp4.length, 0, C[1]);
  ok(q1.slot && o4.join() === exp4.join() && o4.indexOf(C[1]) === 2, 'soltou em cima da lista do lado: a 2ª foi pra 3ª, logo depois dela (e não 2 ou 3 listas pra frente)');
  const q2 = await m.evaluate(() => { const w = document.getElementById('backlog-columns-wrapper'), wr = w.getBoundingClientRect(); const vis = [...w.children].find((c) => { const r = c.getBoundingClientRect(); return c.dataset.columnId && Math.abs(r.left - (wr.left + 12)) < 3; }); return { two: w.classList.contains('bl-two'), vis: vis && vis.dataset.columnId, ativa: activeColumnId, prefs: [localStorage.getItem('tb__lista_afastada'), localStorage.getItem('tb__lista_zoom')].join() }; });
  ok(!q2.two && q2.vis === C[1] && q2.ativa === C[1] && q2.prefs === prefs, 'o quadro volta pra 1 lista mostrando a mesma lista (no lugar novo), e a escolha de 1 lista não mudou');
  await foto(m, 'cel-lista-normal-depois.png');

  // P5: toque cancelado pelo sistema no meio do arrasto: nada muda e o quadro volta pra 1 lista
  await volta(); await m.waitForTimeout(400);
  const tc = await pega(C[0]);
  await press(tc);
  const c1c = await rect(csel(C[1]));
  await glide(tc, { x: c1c.x + 30, y: tc.y });
  const hadSlot = await m.evaluate(() => !!document.querySelector('.zoom-col-slot'));
  await drop('touchCancel');
  ok(hadSlot && (await ord()).join() === C.join() && await limpo() && await m.evaluate(() => !document.getElementById('backlog-columns-wrapper').classList.contains('bl-two')), 'toque cancelado pelo sistema no meio: a ordem não muda, a tela limpa e volta pra 1 lista');

  // P6: pelo ⋯ da lista
  await volta(); await m.waitForTimeout(500);
  await m.tap(csel(C[0]) + ' .bl-cmore'); await m.waitForTimeout(350);
  const mm = await m.evaluate(() => { const md = document.getElementById('column-menu-modal'), r = md.getBoundingClientRect(); const l = document.getElementById('column-menu-left'), rr = document.getElementById('column-menu-right'); return { vis: !md.classList.contains('hidden'), dentro: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, pos: document.getElementById('column-menu-pos').textContent, l: l.disabled, r: rr.disabled, lr: l.getBoundingClientRect().right <= rr.getBoundingClientRect().left }; });
  ok(mm.vis && mm.dentro && mm.pos === `Posição 1 de ${C.length}` && mm.l && !mm.r && mm.lr, `o ⋯ da lista: menu inteiro na tela, "Posição 1 de ${C.length}", Esquerda apagada e Direita do lado`);
  await m.tap('#column-menu-right'); await m.waitForTimeout(250); await m.tap('#column-menu-right'); await m.waitForTimeout(250);
  ok((await ord()).indexOf(C[0]) === 2 && await m.evaluate((n) => document.getElementById('column-menu-pos').textContent === `Posição 3 de ${n}` && !document.getElementById('column-menu-modal').classList.contains('hidden'), C.length), 'dois toques em Direita: a lista vai pra 3ª e o menu continua aberto ("Posição 3 de …")');
  await foto(m, 'cel-lista-menu.png');
  await m.tap('#column-menu-modal [data-voltar]'); await m.waitForTimeout(350);
  ok(await m.evaluate(() => document.getElementById('column-menu-modal').classList.contains('hidden') && !document.getElementById('undo-bar').classList.contains('hidden') && document.getElementById('undo-bar-msg').textContent === 'Lista mudou de lugar'), 'Fechar: a barrinha do Desfazer aparece');
  ok((await dom()).join() === (await ord()).join() && await m.evaluate((c) => { const w = document.getElementById('backlog-columns-wrapper'), el = document.querySelector(`#backlog-columns-wrapper > [data-column-id="${c}"]`), wr = w.getBoundingClientRect(), r = el.getBoundingClientRect(); return activeColumnId === c && Math.abs(r.left - (wr.left + 12)) < 3; }, C[0]), 'a tela já está na lista movida (no lugar novo)');
  await volta(); await m.waitForTimeout(200);
  }

  // ======================================================================================================
  { // V40.56.1 (pedido dele em 06/12): "quando expandir um cartao e mexer na tela pra cima ou pra baixo ou para outro dia
    // faz esse cartao retrair". Até a V40.56.0 fechava quando o cartão saía da tela rolando.
  console.log('\nQ) O cartão aberto na agenda continua aberto rolando com o dedo e indo pra outro dia; dois toques abrem e fecham (V40.56.1):');
  const QD = '2030-08-05', QD2 = '2030-08-06', QA = 'f_q561a';
  await m.evaluate((ds) => {
    closeAllSheets(); setTlDays(1);
    const mk = (id, t, s, d, mbs) => ({ id, title: t, date: ds, startMin: s, duration: d, type: 'focus', theme: 'blue', completed: false, expanded: false, linkedNoteIds: [], microblocks: mbs || [] });
    db = db.filter((b) => b.date !== ds);
    db.push(mk('f_q561b', 'Geo Tonial', 585, 30), mk('f_q561a', 'Sistema Atelie', 615, 30, [{ title: 'Deixar agenda pagina inicial' }, { title: 'Mudar cores' }]), mk('f_q561c', 'Rescisao', 720, 5));
    saveDb(); agGoDate(ds);
    document.getElementById('timeline-scroll').scrollTop = Math.max(0, tlY(585) - 120);
  }, QD);
  await m.waitForTimeout(400);
  const qst = () => m.evaluate((id) => { const b = db.find((x) => x.id === id), sc = document.getElementById('timeline-scroll'); const el = [...sc.querySelectorAll('.block-item')].find((e) => e.dataset.blockId === id); const r = el && el.getBoundingClientRect(), tr = sc.getBoundingClientRect(); return { exp: !!(b && b.expanded), dia: getActiveDateStr(), barra: !!(el && el.querySelector('.blk-bar')), fora: r ? (r.bottom < tr.top || r.top > tr.bottom) : null, top: sc.scrollTop }; }, QA);
  const caret = await m.evaluate((id) => { const el = [...document.querySelectorAll('#timeline-scroll .block-item')].find((e) => e.dataset.blockId === id); const r = el.querySelector('[title="Expandir/Recolher"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, QA);
  await touch('touchStart', caret); await m.waitForTimeout(60); await touch('touchEnd'); await m.waitForTimeout(450);
  const q0 = await qst();
  ok(q0.exp && q0.barra && !q0.fora, 'tocou no ⌄ do cartão "Sistema Atelie": abriu (o checklist e Editar | Duplicar | Arquivar | Apagar)');
  const dedo = async (from, to, steps = 10) => { await touch('touchStart', from); for (let i = 1; i <= steps; i++) { await touch('touchMove', { x: from.x + (to.x - from.x) * i / steps, y: from.y + (to.y - from.y) * i / steps }); await m.waitForTimeout(16); } await touch('touchEnd'); await m.waitForTimeout(500); };
  await dedo({ x: 200, y: 750 }, { x: 200, y: 150 }); await dedo({ x: 200, y: 750 }, { x: 200, y: 150 });
  // (no Chrome sem tela, a rolagem do dedo nem sempre avisa a página a cada passo: a rolagem por conta garante o aviso)
  await m.evaluate(() => { const sc = document.getElementById('timeline-scroll'); sc.scrollTop += 1200; sc.dispatchEvent(new Event('scroll')); }); await m.waitForTimeout(450);
  const q1 = await qst();
  ok(q1.exp && q1.fora === true, `rolou com o dedo pra baixo até o cartão sair da tela: continua aberto (até a V40.56.0 fechava)`);
  await dedo({ x: 200, y: 150 }, { x: 200, y: 750 });
  await m.evaluate((id) => { const b = db.find((x) => x.id === id); document.getElementById('timeline-scroll').scrollTop = Math.max(0, tlY(b.startMin) - 160); }, QA); await m.waitForTimeout(400);
  const q2 = await qst();
  ok(q2.exp && q2.barra && !q2.fora, 'voltou rolando até ele: aberto, do jeito que ficou');
  await foto(m, 'cel-cartao-aberto-depois-de-rolar.png');
  await dedo({ x: 330, y: 600 }, { x: 110, y: 606 }, 6);
  const q3 = await qst();
  ok(q3.dia === QD2 && q3.exp, 'deslizou o dedo pro lado: foi pro dia seguinte e o cartão continua aberto');
  await m.evaluate(() => { const sc = document.getElementById('timeline-scroll'); sc.scrollTop += 600; sc.dispatchEvent(new Event('scroll')); }); await m.waitForTimeout(400);
  await dedo({ x: 110, y: 600 }, { x: 330, y: 606 }, 6);
  await m.evaluate(() => { document.getElementById('timeline-scroll').dispatchEvent(new Event('scroll')); }); await m.waitForTimeout(400);
  const q4 = await qst();
  ok(q4.dia === QD && q4.exp, `rolou no outro dia e deslizou de volta: o cartão continua aberto${q4.fora ? ' (fora da tela, onde ficou a rolagem)' : ''}`);
  await m.evaluate((id) => { const b = db.find((x) => x.id === id); document.getElementById('timeline-scroll').scrollTop = Math.max(0, tlY(b.startMin) - 160); }, QA); await m.waitForTimeout(400);
  const q5 = await qst();
  ok(q5.exp && q5.barra && !q5.fora, 'e lá está ele, aberto');
  await foto(m, 'cel-cartao-aberto-outro-dia-e-volta.png');
  // tocar no Tempo Livre com ele na tela continua fechando
  const livre = await m.evaluate(() => { // um ponto do Tempo Livre que o dedo acerta mesmo (o cartão aberto cobre o começo do vago de baixo)
    const sc = document.getElementById('timeline-scroll'), tr = sc.getBoundingClientRect();
    for (const el of sc.querySelectorAll('#blocks-container .block-item.bg-hatched')) {
      const r = el.getBoundingClientRect();
      for (let y = Math.min(r.bottom, tr.bottom - 200) - 10; y > Math.max(r.top, tr.top + 140); y -= 20) { const x = r.left + r.width / 2, hit = document.elementFromPoint(x, y); if (hit && hit.closest('.block-item') === el) return { x, y }; }
    }
    return null;
  });
  if (livre) { await touch('touchStart', livre); await m.waitForTimeout(60); await touch('touchEnd'); await m.waitForTimeout(450); }
  const q6 = await qst();
  ok(!!livre && !q6.exp && !q6.barra, 'tocou no Tempo Livre com ele na tela: fecha (como antes)');
  // V40.56.1 (20h00, "expandir e retrair cartao com touch duplo"): dois toques de verdade no cartão abrem e fecham
  const qtit = () => m.evaluate((id) => { const el = [...document.querySelectorAll('#timeline-scroll .block-item')].find((e) => e.dataset.blockId === id); const r = el.querySelector('.block-title').getBoundingClientRect(); return { x: r.left + Math.min(40, r.width / 2), y: r.top + r.height / 2 }; }, QA);
  const umToque = async (p, depois = 90) => { await touch('touchStart', p); await m.waitForTimeout(40); await touch('touchEnd'); await m.waitForTimeout(depois); };
  const doisToques = async (p) => { await umToque(p); await umToque(p, 450); };
  await doisToques(await qtit());
  const q7 = await qst(), zoom = await m.evaluate(() => (window.visualViewport ? visualViewport.scale : 1));
  ok(q7.exp && q7.barra && zoom === 1, 'dois toques de verdade no nome do cartão: abre (e a tela não dá zoom)');
  await foto(m, 'cel-cartao-dois-toques-aberto.png');
  await doisToques(await qtit());
  const q8 = await qst();
  ok(!q8.exp && !q8.barra, 'dois toques de novo: fecha');
  await umToque(await qtit(), 600);
  ok(!(await qst()).exp, 'um toque só: continua fechado');
  await m.evaluate((ds) => { db = db.filter((b) => b.date !== ds); saveDb(); undoBarHide(); renderTimeline(); }, QD);
  }

  // ======================================================================================================
  { // V40.56.2 (pedido dele em 07/12): "deixa sem limite de caracteres pra preencher nos cartões"
  console.log('\nR) Nome comprido no cartão: sem parar em 60 letras, e o campo cresce e quebra a linha (V40.56.2):');
  const RD = '2030-08-07';
  const nomeLongo = 'Ligar pro cliente da obra do loteamento e confirmar a medição final, as cópias das matrículas, o memorial descritivo e a data da vistoria com a prefeitura antes de mandar a proposta revisada com os valores novos';
  const rid = await m.evaluate((t) => { closeAllSheets(); setTlDays(1); openListSheet(); const col = blCols()[0].id; const it = { id: 'bl_r562', title: t, tagId: null, microblocks: [], columnId: col }; backlogDb.push(it); saveBacklog(); renderBacklog(); openBacklogForm(it.id); return it.id; }, nomeLongo);
  await m.waitForTimeout(500);
  const medir = (id) => m.evaluate((id) => { const el = document.getElementById(id), lh = parseFloat(getComputedStyle(el).lineHeight) || 30; return { tag: el.tagName, len: el.value.length, h: el.clientHeight, sh: el.scrollHeight, sw: el.scrollWidth, cw: el.clientWidth, linhas: Math.round((el.clientHeight - 20) / lh), val: el.value }; }, id);
  const r1 = await medir('backlog-input');
  ok(r1.tag === 'TEXTAREA' && r1.len === nomeLongo.length && r1.sh <= r1.h + 2 && r1.sw <= r1.cw + 1 && r1.linhas >= 4, `a Ficha abre com o nome de ${nomeLongo.length} letras inteiro à vista, em ${r1.linhas} linhas (sem rolar pro lado)`);
  await foto(m, 'cel-ficha-nome-comprido.png');
  await m.evaluate(() => { const el = document.getElementById('backlog-input'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); });
  await m.keyboard.type(' e avisar o Anderson');
  await m.waitForTimeout(200);
  const r2 = await medir('backlog-input');
  ok(r2.len === nomeLongo.length + 20 && r2.sh <= r2.h + 2 && r2.h >= r1.h, `digitando no fim: o nome continua crescendo (${r2.len} letras; até a V40.56.1 parava em 60) e o campo acompanha`);
  await m.evaluate(() => { if (document.activeElement) document.activeElement.blur(); closeBacklogForm(true); closeAllSheets(); backlogDb = backlogDb.filter((x) => x.id !== 'bl_r562'); saveBacklog(); renderBacklog(); });
  await m.waitForTimeout(400);
  // o + da agenda: digitar um nome comprido e Enter
  await m.evaluate((ds) => { agGoDate(ds); openSheetAt(600, 30, null, true, ds); }, RD);
  await m.waitForTimeout(500);
  await m.evaluate(() => { const el = document.getElementById('task-input'); el.value = ''; el.focus(); });
  const nomeMais = 'Reunião com o pessoal da Qualitê pra fechar o cronograma das plantas, das anuências e do georreferenciamento';
  await m.keyboard.type(nomeMais);
  await m.waitForTimeout(200);
  const r3 = await medir('task-input');
  ok(r3.len === nomeMais.length && r3.sh <= r3.h + 2 && r3.linhas >= 2, `o + da agenda: o nome de ${nomeMais.length} letras quebra em ${r3.linhas} linhas, todo à vista`);
  await foto(m, 'cel-mais-nome-comprido.png');
  await m.keyboard.press('Enter');
  await m.waitForTimeout(500);
  const r4 = await m.evaluate(([ds, t]) => { const b = db.find((x) => x.date === ds && x.title === t); return b ? { id: b.id, nl: /\n/.test(b.title) } : null; }, [RD, nomeMais]);
  ok(!!r4 && !r4.nl, 'Enter no nome: o bloco entra com o nome inteiro, sem quebra de linha');
  // o Editar do bloco abre com o nome todo à vista
  if (r4) { await m.evaluate((id) => openEditModal(id, { stopPropagation() {} }), r4.id); await m.waitForTimeout(450); }
  const r5 = r4 ? await medir('edit-task-title') : null;
  ok(!!r5 && r5.len === nomeMais.length && r5.sh <= r5.h + 2 && r5.linhas >= 2, `o Editar do bloco abre com o nome inteiro à vista (${r5 ? r5.linhas : 0} linhas)`);
  await m.evaluate((ds) => { cancelEdit(); closeAllSheets(); db = db.filter((b) => b.date !== ds); saveDb(); undoBarHide(); renderTimeline(); }, RD);
  }

  // ======================================================================================================
  { // V40.56.3 (pedido dele em 07/12, 17h00, com a foto de 2 listas na tela e o cartão arrastado até a borda): "quando
    // arrasta pra borda lateral quero que corra pro lado pra poder mover direto pras listas que não aparecem"
  console.log('\nS) 2 listas na tela: o cartão empurrado pra borda faz o quadro correr pro lado (V40.56.3):');
  await m.evaluate(() => { closeAllSheets(); openListSheet(); setBacklogZoom(2); document.getElementById('backlog-columns-wrapper').scrollLeft = 0; document.querySelectorAll('.bl-col').forEach((x) => { x.scrollTop = 0; }); });
  await m.waitForTimeout(700);
  const SC = await m.evaluate(() => blCols().map((c) => c.id));
  const sSl = () => m.evaluate(() => document.getElementById('backlog-columns-wrapper').scrollLeft);
  const sPlato = async (min, ms = 1600) => { const t0 = Date.now(); let prev = await sSl(); while (Date.now() - t0 < ms) { await m.waitForTimeout(40); const v = await sSl(); if (v > min + 2 && Math.abs(v - prev) < 0.5) return v; prev = v; } return null; };
  const sPasso = await m.evaluate(() => blStep()), sWr = await rect('#backlog-columns-wrapper');
  const faixa = () => m.evaluate(() => !document.getElementById('bl-edge').classList.contains('hidden'));
  // (1) da lista da esquerda pra da direita, pego pela ponta esquerda e posto em cima dela: o quadro não anda
  const sL = await colIdsOf(SC[0]), sLr = await rect(`[data-bl-card="${sL[0]}"]`), sRr = await rect(`[data-column-id="${SC[1]}"]`);
  const pegaL = { x: sLr.left + 12, y: sLr.y };
  await press(pegaL); await glide(pegaL, { x: sRr.left + 22, y: sLr.y + 60 }); await m.waitForTimeout(800);
  ok((await sSl()) === 0 && !(await faixa()), 'levou o cartão pra lista da direita (pego pela ponta, em cima dela): o quadro não anda');
  await drop();
  ok((await colIdsOf(SC[1])).includes(sL[0]), 'soltou: caiu na lista da direita, como sempre');
  // (2) a foto: o cartão da lista da direita, pego no meio, arrastado até encostar na borda
  await m.evaluate(() => { document.getElementById('backlog-columns-wrapper').scrollLeft = 0; }); await m.waitForTimeout(300);
  const sR = await colIdsOf(SC[1]), sCr = await rect(`[data-bl-card="${sR[1]}"]`), pegaR = { x: sCr.x, y: sCr.y };
  await press(pegaR);
  await glide(pegaR, { x: pegaR.x + (sWr.right - sCr.right) - 2, y: pegaR.y + 50 }); await m.waitForTimeout(800);
  const encostou = await m.evaluate(() => { const g = document.querySelector('.bl-ghost').getBoundingClientRect(); return Math.round(innerWidth - g.right); });
  ok((await sSl()) === 0 && !(await faixa()) && encostou >= 0 && encostou <= 4, `o cartão encostado na borda (${encostou}px dela), como na foto: o quadro ainda não anda (dá pra soltar na lista da direita)`);
  await glide({ x: pegaR.x + (sWr.right - sCr.right) - 2, y: pegaR.y + 50 }, { x: pegaR.x + (sWr.right - sCr.right) + 34, y: pegaR.y + 50 }, 4);
  const sT = Date.now(), s1 = await sPlato(0), sDt = Date.now() - sT;
  ok(s1 !== null && Math.abs(s1 - sPasso) <= 2 && await faixa(), `empurrou mais um pouco (o cartão passando da borda): a faixa aparece e o quadro anda UMA lista (${Math.round(s1 || 0)}px, em ${sDt} ms)`);
  await foto(m, 'cel-quadro-beirada-andando.png');
  const s2 = await sPlato(s1 || 0);
  ok(s2 !== null && Math.abs(s2 - 2 * sPasso) <= 2, `ficou lá: segue andando, uma lista por vez (${Math.round(s2 || 0)}px), mostrando as listas que não apareciam`);
  await glide({ x: pegaR.x + (sWr.right - sCr.right) + 34, y: pegaR.y + 50 }, { x: sWr.x + 40, y: pegaR.y + 50 }, 5); await m.waitForTimeout(450);
  const s3 = await sSl(); await m.waitForTimeout(700);
  ok(Math.abs((await sSl()) - s3) <= 2 && !(await faixa()), `puxou o cartão de volta: o quadro para (${Math.round(s3)}px)`);
  const sAlvo = await m.evaluate(() => _dragState && _dragState.overColEl ? _dragState.overColEl.dataset.columnId : null);
  await drop();
  ok(!!sAlvo && SC.indexOf(sAlvo) >= 3 && (await colIdsOf(sAlvo)).includes(sR[1]), `soltou: o cartão foi direto pra ${SC.indexOf(sAlvo) + 1}ª lista, que não aparecia na tela quando ele pegou o cartão`);
  await m.evaluate(() => { setBacklogZoom(1); document.getElementById('backlog-columns-wrapper').scrollLeft = 0; closeAllSheets(); });
  }
  // ======================================================================================================
  { // V40.56.4 (print dele em 07/12, 19h40: o cartão empurrado pra direita na GJM, a última lista do quadro, com a faixa
    // acesa e o quadro parado; ele achou que o celular não tinha atualizado): a faixa só acende do lado que ainda tem lista
  console.log('\nT) Na última lista, a faixa da direita não acende; a da esquerda leva de volta (V40.56.4):');
  await m.evaluate(() => { closeAllSheets(); openListSheet(); setBacklogZoom(2); });
  await m.waitForTimeout(300);
  // a última lista do quadro de teste começa vazia: duas tarefas de outra lista vão pra ela (a GJM do print tinha cartões)
  await m.evaluate(() => {
    const cs = blCols().map((c) => c.id), ult = cs[cs.length - 1], de = (x) => x.columnId || 'col_geral';
    if (!backlogDb.some((x) => de(x) === ult)) {
      const fonte = cs.slice(0, -1).reverse().find((c) => backlogDb.filter((x) => de(x) === c).length >= 2);
      undoQuiet(() => { backlogDb.filter((x) => de(x) === fonte).slice(0, 2).forEach((x) => { x.columnId = ult; }); saveBacklog(); }); // (sem a barrinha do Desfazer na foto)
      renderBacklog();
    }
    const w = document.getElementById('backlog-columns-wrapper'); w.scrollLeft = w.scrollWidth; document.querySelectorAll('.bl-col').forEach((x) => { x.scrollTop = 0; });
  });
  await m.waitForTimeout(700);
  const TC = await m.evaluate(() => blCols().map((c) => c.id));
  const tSl = () => m.evaluate(() => document.getElementById('backlog-columns-wrapper').scrollLeft);
  const tMax = await m.evaluate(() => { const w = document.getElementById('backlog-columns-wrapper'); return w.scrollWidth - w.clientWidth; });
  const tPasso = await m.evaluate(() => blStep()), tWr = await rect('#backlog-columns-wrapper');
  const faixa = () => m.evaluate(() => !document.getElementById('bl-edge').classList.contains('hidden'));
  const tEsq = () => m.evaluate(() => document.getElementById('bl-edge').classList.contains('left'));
  ok(TC.length >= 4 && tMax > tPasso && Math.abs((await tSl()) - tMax) <= 2, `o quadro na última lista, com 2 na tela (${Math.round(await tSl())}px de ${Math.round(tMax)}; ${TC.length} listas)`);
  // (1) o print: o cartão da última lista, pego no meio, empurrado uns 40% pra fora pela direita
  const tIds = await colIdsOf(TC[TC.length - 1]), tCr = await rect(`[data-bl-card="${tIds[0]}"]`), tPega = { x: tCr.x, y: tCr.y };
  const tFora = { x: tPega.x + (tWr.right - tCr.right) + Math.round(tCr.w * 0.4), y: tPega.y + 30 };
  await press(tPega); await glide(tPega, tFora, 6);
  let tAcendeu = false; { const t0 = Date.now(); while (Date.now() - t0 < 1500) { if (await faixa()) tAcendeu = true; await m.waitForTimeout(40); } }
  const tSaiu = await m.evaluate(() => { const g = document.querySelector('.bl-ghost').getBoundingClientRect(); return Math.round((g.right - innerWidth) / g.width * 100); });
  ok(!tAcendeu && Math.abs((await tSl()) - tMax) <= 2 && tSaiu >= 30, `o cartão ${tSaiu}% pra fora pela direita, na última lista (como no print): a faixa não acende e o quadro fica`);
  await foto(m, 'cel-quadro-fim-sem-faixa.png');
  // (2) dali, a beirada da esquerda: a faixa acende do lado esquerdo e o quadro volta uma lista
  const tNaEsq = { x: tWr.left + 12, y: tFora.y };
  await glide(tFora, tNaEsq, 8);
  const tVolta = async (de, ms = 1600) => { const t0 = Date.now(); let prev = await tSl(); while (Date.now() - t0 < ms) { await m.waitForTimeout(40); const v = await tSl(); if (v < de - 2 && Math.abs(v - prev) < 0.5) return v; prev = v; } return null; };
  const tAcesaEsq = (await faixa()) && (await tEsq());
  const tV1 = await tVolta(tMax);
  ok(tAcesaEsq && tV1 !== null && tV1 >= tMax - tPasso - 2 && Math.abs(tV1 - Math.round(tV1 / tPasso) * tPasso) <= 2, `levou o cartão pra beirada da esquerda: a faixa acende desse lado e o quadro volta UMA lista (${Math.round(tV1 || 0)}px)`);
  // (3) de novo pra direita (agora tem lista desse lado): a faixa acende, o quadro anda até a última e lá ela apaga sem piscar
  await glide(tNaEsq, { x: tWr.x, y: tFora.y }, 4); await m.waitForTimeout(150);
  await glide({ x: tWr.x, y: tFora.y }, tFora, 6);
  let tViu = false, tFimEm = null, tPiscou = false;
  { const t0 = Date.now(); while (Date.now() - t0 < 2200) { const f = await faixa(), v = await tSl(); if (tFimEm === null) { if (f) tViu = true; if (Math.abs(v - tMax) <= 2) tFimEm = Date.now(); } else if (f && Date.now() - tFimEm > 80) tPiscou = true; await m.waitForTimeout(30); } }
  ok(tViu && tFimEm !== null && !tPiscou, 'empurrado pra direita de novo (agora tem lista desse lado): a faixa acende, o quadro anda até a última e lá ela apaga e não volta a piscar');
  // (4) soltou em cima da lista da esquerda: cai nela
  await glide(tFora, { x: tWr.left + 80, y: tFora.y }, 6); await m.waitForTimeout(700);
  ok(!(await faixa()) && Math.abs((await tSl()) - tMax) <= 2, 'no meio da lista da esquerda: sem faixa, o quadro parado');
  await drop();
  ok((await colIdsOf(TC[TC.length - 2])).includes(tIds[0]), 'soltou: o cartão foi pra penúltima lista, a que estava embaixo do dedo');
  await m.evaluate(() => { setBacklogZoom(1); document.getElementById('backlog-columns-wrapper').scrollLeft = 0; closeAllSheets(); });
  }
  await fim(errs.length ? '\nERROS DE PÁGINA: ' + errs.slice(0, 3).join(' | ') : '');
})().catch((e) => { console.error('ERRO', e); process.exit(2); });
