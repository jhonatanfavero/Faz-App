// Tela do PC com mouse de verdade. Agenda: arrastar o bloco na régua do Dia, puxar a borda de baixo pra mudar
// a duração, rolagem automática, Esc, e os espaços livres que aparecem ao arrastar na Semana. Listas: os 3
// pontinhos do cartão (Arquivar / Apagar) e o campo de arquivar que aparece no topo durante o arraste. V40.18.0: janela de Tags.
// V40.20.0: zoom das Listas e da Semana como colunas por tela (com arrastar e setas). V40.19.0: setas do teclado e aba Finanças.
// V40.21.0: aba Metas. V40.22.0: Dia com os horários vagos compactados (arrastar e esticar continuam certos) e notas no cartão do bloco.
// V40.24.0: sublista (Semana, Dia, arrastar, janela com os cartões, cartão aberto e tarefa na mão).
// V40.25.0: Desfazer (Ctrl+Z e Ctrl+Y de verdade no teclado, botões ↶ ↷, aviso embaixo à esquerda). V40.25.1: clique duplo no vazio.
// V40.28.0: Semana — puxar a borda de baixo muda a duração; arrastar no próprio dia vale também pra antes de agora;
// Duplicar nos 3 pontinhos; cartão sai da sublista arrastando (vira bloco) e bloco entra nela (vira cartão).
// V40.29.0: Relatórios na barra da Agenda; Semana sempre de segunda a domingo (com zoom, o dia aberto fica à vista).
// V40.33.0: mudar a lista de lugar arrastando pelo título (e pelo menu dos 3 pontinhos).
// V40.34.0: campo "Meta" no cartão (vai pra nuvem, selo no cartão) e o gráfico ao abrir a meta.
// V40.35.0: busca na agenda (cabe na barra de 1024 a 1440 px; teclado e mouse de verdade).
// V40.36.0: Repetir bloco (pelos 3 pontinhos) e os 3 pontinhos na visão Dia (não arrastam o bloco).
// V40.40.0: visão Dia — o cartão sai da sublista arrastando (vira bloco ou muda de sublista) e o bloco entra nela.
// V40.41.0: Períodos em Configurações e no Novo bloco; Salvar backup (o download de verdade).
// V40.42.0: Avisos dos compromissos em Configurações (cabe na janela; não registra o service worker só de abrir).
// V40.43.0: "Colocar às"/"Soltar às" pelos Períodos (Semana com a tarefa na mão, arrastando, e a faixa do Dia compactado).
// V40.44.0: blocos de baixo abrem espaço (esticar empurrando no Dia; "Encaixar às" na Semana e o "↓" no Dia).
// V40.55.0: fundo dos quadros (Configurações → Aparência; a aba Quadros com a cor, o topo branco). V40.56.0: a Agenda também
// (Semana com os dias claros e o nome branco; Dia com a régua clara); as Notas sem.
// O jsdom não mede tela nem rola; aqui é um Chrome de verdade, com a "nuvem" de mentira do apoio.js.
// Opcional: precisa do Playwright. Uso: node tests/navegador/tela_pc.js   (CHROME=… e FOTOS=… como nos outros)
const fs = require('fs');
const { abrirPc } = require('./apoio');
const PXM = 3.2; // pixels por minuto da régua (igual ao kanban.html)
const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
(async () => {
  const { ctx, base, ok, foto, fim, UID } = await abrirPc();
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(base + 'kanban.html'); await p.waitForSelector('section.col'); await p.waitForTimeout(500);
  const blocos = (dia) => p.evaluate(([uid, dia]) => window.__nuvem.alive('blocos', uid).filter((b) => b.date === dia && !b.archived).sort((a, c) => a.start_min - c.start_min).map((b) => ({ id: b.id, st: b.start_min, dur: b.duration })), [UID, dia]);
  const nuvem = (id) => p.evaluate(([uid, id]) => { const b = window.__nuvem.get('blocos', uid, id); return { st: b.start_min, dur: b.duration, date: b.date }; }, [UID, id]);
  const aviso = () => p.evaluate(() => document.getElementById('toast').textContent);
  const cartaoAberto = () => p.evaluate(() => !document.getElementById('modal-task').classList.contains('hidden'));
  const caixa = (id) => p.evaluate((id) => { const el = [...document.querySelectorAll('#ag-timeline [data-block]')].find((e) => e.dataset.block === id); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cls: el.className, texto: el.innerText.replace(/\s+/g, ' ').trim() }; }, id);
  const rolagem = () => p.evaluate(() => document.getElementById('ag-day').scrollTop);
  const rolarPara = async (min) => { await p.evaluate((y) => { document.getElementById('ag-day').scrollTop = y; }, (min - 7 * 60) * PXM - 250); await p.waitForTimeout(120); };
  const solta = async () => { await p.mouse.up(); await p.waitForTimeout(350); };

  await p.locator('#tab-agenda').click(); await p.waitForTimeout(300);
  console.log('A) Lembrete na barra:');
  const dica = () => p.evaluate(() => { const t = document.getElementById('ag-tip'), r = t.getBoundingClientRect(); return { texto: t.textContent, cabe: t.scrollWidth <= Math.round(r.width) + 1, visivel: getComputedStyle(t).display !== 'none' }; });
  let dk = await dica();
  ok(dk.visivel && dk.cabe && /espaço livre/.test(dk.texto), 'Semana: "' + dk.texto + '" aparece inteiro');
  await p.locator('#ag-cols .ag-day-btn[data-day="2026-11-16"]').click(); await p.waitForTimeout(300);
  dk = await dica();
  ok(dk.cabe && /Puxe a borda de baixo/.test(dk.texto), 'Dia: "' + dk.texto + '"');

  console.log('\nB) Visão Dia — arrastar pra um horário livre:');
  let dia = await blocos('2026-11-16');
  const ult = dia[dia.length - 1]; // último bloco da manhã cheia dos dados fictícios
  await rolarPara(ult.st);
  let cx = await caixa(ult.id);
  const cur = await p.evaluate((id) => { const el = [...document.querySelectorAll('#ag-timeline [data-block]')].find((e) => e.dataset.block === id), rz = el.querySelector('.ag-rz'); return { bloco: getComputedStyle(el).cursor, alca: getComputedStyle(rz).cursor, alt: rz.getBoundingClientRect().height, esq: rz.getBoundingClientRect().left - el.getBoundingClientRect().left }; }, ult.id);
  ok(cur.bloco === 'pointer' && cur.alca === 'ns-resize' && cur.alt === 7 && cur.esq >= 30, 'a borda de baixo tem a alça de esticar (7px) e ela não cobre o círculo de concluir');
  await p.mouse.move(cx.x + 300, cx.y + cx.h / 2 - 2); await p.mouse.down();
  await p.mouse.move(cx.x + 300, cx.y + cx.h / 2 + 100, { steps: 5 });
  await p.mouse.move(cx.x + 300, cx.y + cx.h / 2 - 2 + 120 * PXM, { steps: 8 }); await p.waitForTimeout(80);
  let meio = await caixa(ult.id);
  const origem = await p.evaluate(() => { const o = document.querySelector('.ag-origin'); return o ? o.getBoundingClientRect().y : null; });
  const cursorCorpo = await p.evaluate(() => getComputedStyle(document.body).cursor);
  ok(/ag-moving/.test(meio.cls) && Math.abs(meio.y - (cx.y + 120 * PXM)) < 1.5 && meio.texto.includes(hhmm(ult.st + 120)), 'o bloco acompanha o mouse e mostra o horário novo (' + hhmm(ult.st + 120) + ')');
  ok(origem !== null && Math.abs(origem - cx.y) < 1.5 && cursorCorpo === 'grabbing', 'o lugar de origem fica tracejado e o cursor vira "mão fechada"');
  await foto(p, 'pc-dia-arrastando.png');
  await solta();
  let g = await nuvem(ult.id);
  ok(g.st === ult.st + 120 && g.dur === ult.dur && !(await cartaoAberto()), 'soltou: gravou ' + hhmm(g.st) + ' e nenhum cartão abriu | "' + (await aviso()) + '"');

  console.log('\nC) Em cima de outro bloco:');
  dia = await blocos('2026-11-16');
  const meioDaManha = dia[dia.length - 2];
  cx = await caixa(meioDaManha.id);
  await p.mouse.move(cx.x + 300, cx.y + cx.h / 2); await p.mouse.down();
  await p.mouse.move(cx.x + 300, cx.y + cx.h / 2 - 60, { steps: 4 });
  await p.mouse.move(cx.x + 300, cx.y + cx.h / 2 - 30 * PXM, { steps: 6 }); await p.waitForTimeout(80);
  meio = await caixa(meioDaManha.id);
  const borda = await p.evaluate((id) => getComputedStyle([...document.querySelectorAll('#ag-timeline [data-block]')].find((e) => e.dataset.block === id)).borderTopColor, meioDaManha.id);
  ok(/ag-clash/.test(meio.cls) && /horário ocupado/.test(meio.texto) && borda === 'rgb(220, 38, 38)', 'fica vermelho e escreve "horário ocupado"');
  await foto(p, 'pc-dia-conflito.png');
  await solta();
  g = await nuvem(meioDaManha.id);
  let volta = await caixa(meioDaManha.id);
  ok(g.st === meioDaManha.st && /^Conflito!/.test(await aviso()) && Math.abs(volta.y - cx.y) < 1 && !(await cartaoAberto()), 'soltou: nada mudou e o bloco voltou | "' + (await aviso()) + '"');

  console.log('\nD) Duração pela borda de baixo:');
  const travado = dia[dia.length - 3]; // tem outro bloco encostado logo abaixo
  cx = await caixa(travado.id);
  const abaixo = dia[dia.length - 2], abaixo0 = await caixa(abaixo.id); // V40.44.0: o de baixo, antes de puxar
  await p.mouse.move(cx.x + 300, cx.y + cx.h - 3); await p.waitForTimeout(60);
  const alca = await p.evaluate((id) => getComputedStyle([...document.querySelectorAll('#ag-timeline [data-block]')].find((e) => e.dataset.block === id).querySelector('.ag-rz'), '::after').opacity, travado.id);
  ok(Number(alca) > 0.3, 'com o mouse em cima aparece o tracinho da alça');
  await p.mouse.down(); await p.mouse.move(cx.x + 300, cx.y + cx.h - 3 + 20, { steps: 3 }); await p.mouse.move(cx.x + 300, cx.y + cx.h - 3 + 64, { steps: 4 }); await p.waitForTimeout(80);
  meio = await caixa(travado.id);
  // V40.44.0: o bloco encostado no de baixo cresce e os de baixo descem só o necessário (antes ficava travado)
  ok(/ag-sizing/.test(meio.cls) && /ag-pushing/.test(meio.cls) && meio.h > cx.h + 50 && /empurra \d/.test(meio.texto), 'bloco encostado no de baixo cresce e avisa que empurra: "' + meio.texto + '"');
  const depoisCx = await caixa(abaixo.id);
  ok(/ag-pushed/.test(depoisCx.cls) && depoisCx.y > abaixo0.y + 50, 'o de baixo já aparece mais pra baixo, com contorno');
  await foto(p, 'pc-dia-empurrando.png');
  await solta();
  g = await nuvem(travado.id);
  const desceu = await nuvem(abaixo.id);
  ok(g.dur === travado.dur + 20 && desceu.st === abaixo.st + 20 && /desce/.test(await aviso()) && !(await cartaoAberto()), 'soltou: +20 min e o de baixo desceu 20 | "' + (await aviso()) + '"');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(500);
  g = await nuvem(travado.id);
  ok(g.dur === travado.dur && (await nuvem(abaixo.id)).st === abaixo.st, 'Ctrl+Z: volta os dois num passo só');
  cx = await caixa(travado.id);
  await p.mouse.move(cx.x + 300, cx.y + cx.h - 3); await p.mouse.down(); await p.mouse.move(cx.x + 300, cx.y + cx.h - 13, { steps: 3 }); await p.mouse.move(cx.x + 300, cx.y + cx.h - 3 - 10 * PXM, { steps: 4 }); await p.waitForTimeout(60);
  await solta();
  g = await nuvem(travado.id);
  ok(g.dur === travado.dur - 10 && /^Duração ajustada/.test(await aviso()), 'puxar pra cima diminui: ' + travado.dur + 'm → ' + g.dur + 'm | "' + (await aviso()) + '"');
  await rolarPara(ult.st + 120);
  cx = await caixa(ult.id);
  await p.mouse.move(cx.x + 300, cx.y + cx.h - 3); await p.mouse.down(); await p.mouse.move(cx.x + 300, cx.y + cx.h + 27, { steps: 3 }); await p.mouse.move(cx.x + 300, cx.y + cx.h - 3 + 45 * PXM, { steps: 5 }); await p.waitForTimeout(80);
  meio = await caixa(ult.id);
  await foto(p, 'pc-dia-esticando.png');
  await solta();
  g = await nuvem(ult.id);
  ok(g.dur === ult.dur + 45 && Math.abs(meio.h - ((ult.dur + 45) * PXM - 2)) < 1 && !(await cartaoAberto()), 'bloco com espaço embaixo cresce junto com o mouse: ' + ult.dur + 'm → ' + g.dur + 'm');

  console.log('\nE) Rolagem no meio do arraste:');
  cx = await caixa(ult.id);
  const r0 = await rolagem(), tela = await p.evaluate(() => document.getElementById('ag-day').getBoundingClientRect().bottom);
  await p.mouse.move(cx.x + 300, cx.y + 10); await p.mouse.down(); await p.mouse.move(cx.x + 300, cx.y + 40, { steps: 3 }); await p.mouse.move(cx.x + 300, tela - 8, { steps: 6 });
  await p.waitForTimeout(900);
  const r1 = await rolagem();
  await solta();
  g = await nuvem(ult.id);
  ok(r1 > r0 + 200 && g.st > ult.st + 180 && g.st % 5 === 0, 'levar o bloco até a beirada de baixo rola a régua sozinha (' + Math.round(r0) + ' → ' + Math.round(r1) + 'px); ficou às ' + hhmm(g.st));
  cx = await caixa(ult.id);
  const r2 = await rolagem();
  await p.mouse.move(cx.x + 300, cx.y + 6); await p.mouse.down(); await p.mouse.move(cx.x + 300, cx.y - 30, { steps: 4 }); await p.waitForTimeout(400);
  const r3 = await rolagem();
  await p.keyboard.press('Escape'); await p.mouse.up(); await p.waitForTimeout(200);
  ok(Math.abs(r3 - r2) < 1, 'pegar um bloco que já está na beirada e puxar pro meio não dispara a rolagem');
  await rolarPara(g.st);
  cx = await caixa(ult.id);
  await p.mouse.move(cx.x + 300, cx.y + 10); await p.mouse.down(); await p.mouse.move(cx.x + 300, cx.y + 30, { steps: 3 });
  const antes = await caixa(ult.id);
  await p.mouse.wheel(0, -320); await p.waitForTimeout(200);
  const depois = await caixa(ult.id);
  await solta();
  const g2 = await nuvem(ult.id);
  ok(Math.abs(depois.y - antes.y) < 6 && g2.st < g.st - 60, 'girar a roda do mouse no meio do arraste: o bloco continua debaixo do mouse e o horário acompanha (' + hhmm(g.st) + ' → ' + hhmm(g2.st) + ')');

  console.log('\nF) Esc, e os cliques de sempre:');
  await rolarPara(g2.st);
  cx = await caixa(ult.id);
  await p.mouse.move(cx.x + 300, cx.y + 10); await p.mouse.down(); await p.mouse.move(cx.x + 300, cx.y + 150, { steps: 5 });
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  volta = await caixa(ult.id);
  await solta();
  ok((await nuvem(ult.id)).st === g2.st && Math.abs(volta.y - cx.y) < 1 && !(await cartaoAberto()), 'Esc no meio do arraste: o bloco volta, nada grava e soltar o botão não abre cartão');
  cx = await caixa(ult.id);
  await p.mouse.click(cx.x + 300, cx.y + 10); await p.waitForTimeout(250);
  ok(await cartaoAberto(), 'clique simples no bloco continua abrindo o cartão');
  await p.locator('#f-cancel').click(); await p.waitForTimeout(150);
  await p.mouse.click(cx.x + 300, cx.y + cx.h - 3); await p.waitForTimeout(250);
  ok(await cartaoAberto(), 'clique simples na borda de baixo (sem puxar) também só abre o cartão');
  await p.locator('#f-cancel').click(); await p.waitForTimeout(150);
  await p.mouse.click(cx.x + 300, cx.y + cx.h + 200); await p.waitForTimeout(250);
  ok(await p.evaluate(() => !document.getElementById('modal-task').classList.contains('hidden') && document.getElementById('f-save').textContent === 'Criar bloco'), 'clique num horário vazio continua criando bloco novo');
  await p.locator('#f-cancel').click(); await p.waitForTimeout(150);

  console.log('\nG) Semana — ao arrastar, os espaços livres viram lugar de soltar:');
  await p.locator('.ag-view[data-view="week"]').click(); await p.waitForTimeout(300);
  dia = await blocos('2026-11-16');
  const a = dia[3];
  let c = await p.locator(`#ag-cols [data-block="${a.id}"]`).first().boundingBox();
  await p.mouse.move(c.x + 60, c.y + 15); await p.mouse.down(); await p.mouse.move(c.x + 80, c.y + 40, { steps: 4 }); await p.waitForTimeout(250);
  const zonas = await p.evaluate(() => [...document.querySelectorAll('#ag-cols .ag-drop')].map((z) => { const r = z.getBoundingClientRect(); return { dia: z.dataset.dropDay, st: +z.dataset.dropStart, texto: z.textContent.trim(), topo: z.classList.contains('first'), naTela: r.height > 0 && r.top < innerHeight && r.bottom > 0 }; }));
  ok(zonas.length >= 7 && zonas.every((z) => /^Soltar às \d\d:\d\d/.test(z.texto)) && zonas.some((z) => z.dia === '2026-11-16' && z.topo && z.naTela), zonas.length + ' espaços tracejados; no dia cheio, o primeiro livre fica à vista no topo (' + (zonas.find((z) => z.dia === '2026-11-16' && z.topo) || {}).texto + ')');
  await foto(p, 'pc-semana-arrastando.png');
  const alvo = zonas.find((z) => z.dia === '2026-11-18' && !z.topo);
  const zc = await p.evaluate((t) => { const r = [...document.querySelectorAll('#ag-cols .ag-drop')].find((e) => e.dataset.dropDay === t.dia && +e.dataset.dropStart === t.st && !e.classList.contains('first')).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, alvo);
  // (o Playwright só manda o "dragover" no movimento seguinte: por isso os dois passinhos a mais)
  await p.mouse.move(zc.x, zc.y, { steps: 10 }); await p.mouse.move(zc.x + 2, zc.y + 1); await p.mouse.move(zc.x + 3, zc.y + 2); await p.waitForTimeout(150);
  const aceso = await p.evaluate(() => ({ zona: document.querySelectorAll('#ag-cols .ag-drop.over').length, dia: document.querySelectorAll('#ag-cols .ag-over').length }));
  ok(aceso.zona === 1 && aceso.dia === 0, 'em cima de um espaço, só ele acende');
  await foto(p, 'pc-semana-sobre.png');
  await solta();
  g = await nuvem(a.id);
  ok(g.date === alvo.dia && g.st === alvo.st && (await p.evaluate(() => document.querySelectorAll('#ag-cols .ag-drop').length)) === 0, 'soltou no espaço: foi pra ' + g.date + ' às ' + hhmm(g.st) + ' e os tracejados sumiram | "' + (await aviso()) + '"');
  dia = await blocos('2026-11-16');
  const b2 = dia[2];
  c = await p.locator(`#ag-cols [data-block="${b2.id}"]`).first().boundingBox();
  await p.mouse.move(c.x + 60, c.y + 15); await p.mouse.down(); await p.mouse.move(c.x + 70, c.y + 40, { steps: 4 }); await p.waitForTimeout(200);
  const viz = await p.locator(`#ag-cols [data-block="${dia[5].id}"]`).first().boundingBox();
  await p.mouse.move(viz.x + 60, viz.y + 20, { steps: 8 }); await p.waitForTimeout(100); await solta();
  g = await nuvem(b2.id);
  ok(g.st === b2.st && g.date === '2026-11-16' && /solte num espaço tracejado/.test(await aviso()), 'soltar entre os cartões do próprio dia não muda nada e ensina o caminho');
  c = await p.locator(`#ag-cols [data-block="${b2.id}"]`).first().boundingBox();
  const sexta = await p.locator('#ag-cols section').nth(4).boundingBox();
  await p.mouse.move(c.x + 60, c.y + 15); await p.mouse.down(); await p.mouse.move(c.x + 70, c.y + 40, { steps: 4 }); await p.waitForTimeout(200);
  await p.mouse.move(sexta.x + sexta.width / 2, sexta.y + 22, { steps: 10 }); await p.mouse.move(sexta.x + sexta.width / 2 + 2, sexta.y + 23); await p.mouse.move(sexta.x + sexta.width / 2 + 3, sexta.y + 24); await p.waitForTimeout(120);
  const diaAceso = await p.evaluate(() => document.querySelectorAll('#ag-cols section.ag-over').length);
  await solta();
  g = await nuvem(b2.id);
  ok(diaAceso === 1 && g.date === '2026-11-20' && g.st === b2.st, 'soltar no nome de outro dia leva pro mesmo horário, como já era (' + g.date + ' ' + hhmm(g.st) + ')');

  console.log('\nH) Listas — 3 pontinhos e campo de arquivar:');
  await p.locator('#tab-listas').click(); await p.waitForTimeout(300);
  const tarefa = (id) => p.evaluate(([uid, id]) => { const t = window.__nuvem.get('tarefas', uid, id); return { arq: t.archived, apagada: t.deleted, lista: t.column_id }; }, [UID, id]);
  const ids = await p.evaluate(() => [...document.querySelectorAll('section.col')[0].querySelectorAll('.card')].map((c) => c.dataset.id));
  const cartao = (id) => p.locator(`.card[data-id="${id}"]`);
  let cb = await cartao(ids[0]).boundingBox();
  await p.mouse.move(cb.x + 40, cb.y + 12); await p.waitForTimeout(150);
  const bot = await p.evaluate((id) => { const c = document.querySelector(`.card[data-id="${id}"]`), cr = c.getBoundingClientRect(), t = c.querySelector('p').getBoundingClientRect();
    return [...c.querySelectorAll('[data-sched], [data-hand], [data-more]')].map((b) => { const r = b.getBoundingClientRect(); return { op: getComputedStyle(b).opacity, dentro: r.left >= t.right - 0.5 && r.right <= cr.right + 0.5, w: r.width }; }); }, ids[0]);
  ok(bot.length === 3 && bot.every((b) => b.op === '1' && b.dentro && b.w === 24), 'com o mouse em cima aparecem os três botões (agendar, mão, 3 pontinhos), ao lado do nome e dentro do cartão');
  await foto(p, 'pc-listas-cartao.png');
  await cartao(ids[0]).locator('[data-more]').click(); await p.waitForTimeout(150);
  let mn = await p.evaluate(() => { const m = document.querySelector('div.fixed.z-40[role="menu"]'); if (!m) return null; const r = m.getBoundingClientRect(); return { itens: [...m.querySelectorAll('button')].map((b) => b.innerText.trim()), dentro: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth, y: r.top }; });
  ok(!!mn && mn.itens.join('|') === 'Arquivar|Apagar' && mn.dentro && mn.y > cb.y && !(await cartaoAberto()), 'os 3 pontinhos abrem o menu logo abaixo do botão, sem abrir o cartão');
  await foto(p, 'pc-listas-menu.png');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  // cartão lá no fim da tela: o menu abre pra cima
  const ultimo = await p.evaluate(() => { const l = document.querySelectorAll('section.col')[0].querySelector('.col-list'); l.scrollTop = l.scrollHeight; const cs = l.querySelectorAll('.card'); return cs[cs.length - 1].dataset.id; });
  await p.waitForTimeout(150);
  cb = await cartao(ultimo).boundingBox();
  await p.mouse.move(cb.x + 40, cb.y + 12); await cartao(ultimo).locator('[data-more]').click(); await p.waitForTimeout(150);
  mn = await p.evaluate(() => { const m = document.querySelector('div.fixed.z-40[role="menu"]'); if (!m) return null; const r = m.getBoundingClientRect(); return { dentro: r.top >= 0 && r.bottom <= innerHeight, y: r.top, h: r.height }; });
  ok(!!mn && mn.dentro, 'num cartão no fim da tela o menu continua inteiro na tela');
  await p.locator('div.fixed.z-40[role="menu"] [data-act="archive"]').click(); await p.waitForTimeout(350);
  ok((await tarefa(ultimo)).arq === true && (await cartao(ultimo).count()) === 0 && /^Tarefa arquivada$/.test(await aviso()), 'Arquivar pelo menu tira o cartão do quadro | "' + (await aviso()) + '"');
  await p.evaluate(() => { document.querySelectorAll('section.col')[0].querySelector('.col-list').scrollTop = 0; }); await p.waitForTimeout(150);
  // arrastar pro campo de arquivar
  cb = await cartao(ids[1]).boundingBox();
  await p.mouse.move(cb.x + 60, cb.y + 20); await p.mouse.down(); await p.mouse.move(cb.x + 90, cb.y + 60, { steps: 4 }); await p.waitForTimeout(250);
  const campo = await p.evaluate(() => { const z = document.getElementById('drop-archive'), r = z.getBoundingClientRect(), h = document.querySelector('#view-board header').getBoundingClientRect(); return { visivel: getComputedStyle(z).display !== 'none', x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, noTopo: r.bottom <= h.bottom + 1, texto: z.innerText.trim() }; });
  const exc = await p.evaluate(() => { const z = document.getElementById('drop-delete'), r = z.getBoundingClientRect(), a = document.getElementById('drop-archive').getBoundingClientRect(); return { visivel: getComputedStyle(z).display !== 'none', lado: r.left >= a.right && Math.abs(r.top - a.top) < 1, texto: z.innerText.trim() }; });
  ok(campo.visivel && campo.noTopo && campo.w >= 200 && campo.h >= 44 && campo.texto === 'Arquivar' && exc.visivel && exc.lado && exc.texto === 'Excluir', 'ao arrastar um cartão, "' + campo.texto + '" e "' + exc.texto + '" aparecem lado a lado no topo (' + Math.round(campo.w) + '×' + Math.round(campo.h) + 'px), fora da área das listas (V40.53.0)');
  await foto(p, 'pc-listas-arrastando.png');
  await p.mouse.move(campo.x, campo.y, { steps: 12 }); await p.mouse.move(campo.x + 2, campo.y + 1); await p.mouse.move(campo.x + 3, campo.y + 2); await p.waitForTimeout(150);
  const sobre = await p.evaluate(() => ({ aceso: document.getElementById('drop-archive').classList.contains('over'), linha: document.querySelectorAll('.drop-line').length, cor: getComputedStyle(document.getElementById('drop-archive')).backgroundColor }));
  ok(sobre.aceso && sobre.linha === 0 && sobre.cor === 'rgb(16, 185, 129)', 'em cima do campo ele acende na cor do app e a linha da lista some');
  await foto(p, 'pc-listas-sobre-o-campo.png');
  await solta();
  ok((await tarefa(ids[1])).arq === true && (await cartao(ids[1]).count()) === 0 && (await p.evaluate(() => getComputedStyle(document.getElementById('drop-archive')).display)) === 'none', 'soltou: tarefa arquivada, cartão fora do quadro e o campo sumiu | "' + (await aviso()) + '"');
  // arrastar pra outra lista continua igual (e não arquiva)
  cb = await cartao(ids[2]).boundingBox();
  // (solta em cima do nome da outra lista: a linha azul que marca o lugar entra na lista e, se entrar bem debaixo do mouse,
  //  a automação do Playwright se perde e não manda o "drop"; com mouse de verdade isso não acontece)
  const outra = await p.locator('section.col').nth(1).locator('header').boundingBox(), outraId = await p.locator('section.col').nth(1).getAttribute('data-col');
  await p.mouse.move(cb.x + 60, cb.y + 20); await p.mouse.down(); await p.mouse.move(cb.x + 90, cb.y + 60, { steps: 4 }); await p.waitForTimeout(200);
  await p.mouse.move(outra.x + outra.width / 2, outra.y + outra.height / 2, { steps: 10 }); await p.mouse.move(outra.x + outra.width / 2 + 2, outra.y + outra.height / 2 + 1); await p.mouse.move(outra.x + outra.width / 2 + 3, outra.y + outra.height / 2 + 2); await p.waitForTimeout(120);
  await solta();
  const t2 = await tarefa(ids[2]);
  ok(t2.lista === outraId && t2.arq === false, 'arrastar de uma lista pra outra continua funcionando e não arquiva');
  // bloco da Semana no campo
  await p.locator('#tab-agenda').click(); await p.waitForTimeout(300);
  const bl = (await blocos('2026-11-17'))[1];
  c = await p.locator(`#ag-cols [data-block="${bl.id}"]`).first().boundingBox();
  await p.mouse.move(c.x + 60, c.y + 30); await p.waitForTimeout(120);
  const maisBloco = await p.evaluate((id) => { const b = document.querySelector(`#ag-cols [data-block="${id}"] [data-more]`); return b ? getComputedStyle(b).opacity : null; }, bl.id);
  ok(maisBloco === '1', 'os blocos da Semana também mostram os 3 pontinhos com o mouse em cima');
  await p.mouse.down(); await p.mouse.move(c.x + 80, c.y + 60, { steps: 4 }); await p.waitForTimeout(250);
  const campo2 = await p.evaluate(() => { const r = document.getElementById('drop-archive').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, visivel: r.height > 0 }; });
  await p.mouse.move(campo2.x, campo2.y, { steps: 12 }); await p.mouse.move(campo2.x + 2, campo2.y + 1); await p.waitForTimeout(120);
  await solta();
  const arqB = await p.evaluate(([uid, id]) => { const b = window.__nuvem.get('blocos', uid, id); return { arq: b.archived, st: b.start_min, date: b.date }; }, [UID, bl.id]);
  ok(campo2.visivel && arqB.arq === true && arqB.st === bl.st && arqB.date === '2026-11-17' && /^Bloco arquivado$/.test(await aviso()), 'arrastar um bloco da Semana pro campo arquiva o bloco, sem mexer no horário | "' + (await aviso()) + '"');

  console.log('\nI) Zoom das Listas e da Semana (V40.20.0: colunas por tela):');
  await p.locator('#tab-listas').click(); await p.waitForTimeout(250);
  const medeListas = () => p.evaluate(() => {
    const b = document.getElementById('board').getBoundingClientRect(), cols = [...document.querySelectorAll('section.col')];
    const rs = cols.map((c) => c.getBoundingClientRect());
    const pe = [...document.querySelectorAll('section.col footer')].map((f) => f.getBoundingClientRect().bottom);
    const tit = [...document.querySelectorAll('section.col .card p')];
    const lh = tit.length ? parseFloat(getComputedStyle(tit[0]).lineHeight) * (parseFloat(document.getElementById('columns').style.zoom) || 1) : 1;
    const proxima = rs.find((r) => r.right > b.right + 1);
    return { inteiras: rs.filter((r) => r.left >= b.left - 1 && r.right <= b.right + 1).length, w: Math.round(rs[0].width), beirada: proxima ? Math.round(b.right - proxima.left) : 0,
      fundo: Math.round(b.bottom - Math.max(...rs.map((r) => r.bottom))), rodapes: pe.every((y) => y <= b.bottom + 1), z: document.getElementById('zoom-reset').textContent,
      quebrados: tit.filter((t) => t.getBoundingClientRect().height > lh * 1.5).length, linha: Math.round(lh * 10) / 10 };
  });
  const L4 = await medeListas();
  ok(L4.z === '4 listas' && L4.inteiras === 4 && L4.beirada >= 15 && L4.beirada <= 60, `normal em 1440 px: "4 listas" inteiras (${L4.w} px cada) e uma beiradinha da próxima (${L4.beirada} px)`);
  await p.locator('#zoom-in').click(); await p.waitForTimeout(150);
  const L3 = await medeListas();
  ok(L3.z === '3 listas' && L3.inteiras === 3 && L3.w > 420 && L3.linha > L4.linha && L3.quebrados <= L4.quebrados, `+: "3 listas" de ${L3.w} px, letra um pouco maior; nomes quebrados: ${L3.quebrados} (eram ${L4.quebrados})`);
  ok(L3.fundo >= 0 && L3.fundo <= 24 && L3.rodapes, 'a lista mais cheia continua indo até o pé da tela, com o "Adicionar tarefa" à vista (sobra ' + L3.fundo + 'px)');
  await foto(p, 'pc-listas-3-por-tela.png');
  // arrastar com as colunas largas: a conta do lugar de soltar usa o tamanho que aparece na tela
  const idsZ = await p.evaluate(() => [...document.querySelectorAll('section.col')[0].querySelectorAll('.card')].map((c) => c.dataset.id));
  cb = await cartao(idsZ[0]).boundingBox();
  const terceira = await p.locator('section.col').nth(2).locator('header').boundingBox(), terceiraId = await p.locator('section.col').nth(2).getAttribute('data-col');
  await p.mouse.move(cb.x + 40, cb.y + 14); await p.mouse.down(); await p.mouse.move(cb.x + 60, cb.y + 40, { steps: 4 }); await p.waitForTimeout(200);
  await p.mouse.move(terceira.x + terceira.width / 2, terceira.y + terceira.height / 2, { steps: 10 }); await p.mouse.move(terceira.x + terceira.width / 2 + 2, terceira.y + terceira.height / 2 + 1); await p.mouse.move(terceira.x + terceira.width / 2 + 3, terceira.y + terceira.height / 2 + 2); await p.waitForTimeout(120);
  await solta();
  ok((await tarefa(idsZ[0])).lista === terceiraId, 'com 3 por tela, arrastar um cartão pra outra lista continua caindo na lista certa');
  const cz = await cartao(idsZ[1]).boundingBox();
  await p.mouse.move(cz.x + 30, cz.y + 10); await p.waitForTimeout(120);
  await cartao(idsZ[1]).locator('[data-more]').click(); await p.waitForTimeout(150);
  const mz = await p.evaluate((id) => { const b = document.querySelector(`.card[data-id="${id}"] [data-more]`).getBoundingClientRect(), m = [...document.querySelectorAll('[role="menu"]')].find((x) => x.getClientRects().length); if (!m) return null; /* V40.51.0: os ⋯ das janelas (escondidos) também são menus */ const r = m.getBoundingClientRect(); return { dy: r.top - b.bottom, dx: Math.min(Math.abs(r.right - b.right), Math.abs(r.left - b.left)) }; }, idsZ[1]);
  ok(!!mz && mz.dy >= 0 && mz.dy <= 10 && mz.dx <= 12, 'o menu dos 3 pontinhos abre logo abaixo do botão (' + (mz ? Math.round(mz.dy) + 'px' : 'não abriu') + ')');
  await p.keyboard.press('Escape');
  const bb = await p.locator('#board').boundingBox();
  await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await p.keyboard.down('Control'); await p.mouse.wheel(0, 100); await p.keyboard.up('Control'); await p.waitForTimeout(200);
  ok((await medeListas()).z === '4 listas' && (await p.evaluate(() => window.visualViewport.scale)) === 1, 'Ctrl + rodinha mostra mais listas, sem dar zoom na página');
  // V40.53.4: os atalhos Ctrl +, Ctrl − e Ctrl 0, com as teclas de verdade do Chrome
  await p.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
  const pag0 = await p.evaluate(() => [window.devicePixelRatio, window.innerWidth].join('x'));
  const zk = async (k) => { await p.keyboard.press(k); await p.waitForTimeout(150); return (await medeListas()).z; };
  const zMais = [await zk('Control+Equal'), await zk('Control+Shift+Equal'), await zk('Control+0'), await zk('Control+NumpadAdd')];
  ok(zMais.join(', ') === '3 listas, 2 listas, 4 listas, 3 listas', 'V40.53.4: Ctrl + (com e sem Shift, e o do teclado numérico) mostra menos listas e Ctrl 0 volta ao normal (' + zMais.join(', ') + ')');
  const zMenos = [await zk('Control+Minus'), await zk('Control+NumpadSubtract'), await zk('Control+0')];
  const pag1 = await p.evaluate(() => [window.devicePixelRatio, window.innerWidth].join('x'));
  ok(zMenos.join(', ') === '4 listas, 5 listas, 4 listas' && pag1 === pag0, 'Ctrl − (e o do teclado numérico) mostra mais; a página não mudou de tamanho (' + zMenos.join(', ') + ')');
  await p.locator('#zoom-out').click(); await p.locator('#zoom-out').click(); await p.waitForTimeout(150);
  const L6 = await medeListas();
  const nListas = await p.evaluate(() => document.querySelectorAll('section.col').length);
  ok(L6.z === '6 listas' && L6.inteiras === Math.min(6, nListas) && L6.w >= 190 && (await p.evaluate(() => document.getElementById('zoom-out').disabled)), `−: até "6 listas" (${L6.w} px), o máximo que cabe sem ficar estreita demais`);
  await foto(p, 'pc-listas-6-por-tela.png');
  await p.locator('#zoom-reset').click(); await p.locator('#zoom-in').click(); // fica em 3 pra conferir depois de recarregar
  await p.locator('#tab-agenda').click(); await p.waitForTimeout(250);
  const medeSemana = () => p.evaluate(() => {
    const s = [...document.querySelectorAll('#ag-cols section')], wk = document.getElementById('ag-week'), w = wk.getBoundingClientRect();
    return { inteiros: s.filter((x) => { const r = x.getBoundingClientRect(); return r.left >= w.left - 1 && r.right <= w.right + 1; }).length, w: Math.round(s[0].getBoundingClientRect().width), z: document.getElementById('zoom-reset').textContent, rol: Math.round(wk.scrollLeft), max: wk.scrollWidth - wk.clientWidth, rotulo: document.getElementById('ag-label').textContent, zoomed: document.getElementById('ag-cols').classList.contains('zoomed') };
  });
  const S7 = await medeSemana();
  ok(S7.z === '7 dias' && S7.inteiros === 7 && !S7.zoomed, 'Semana: o normal são os 7 dias na tela, do jeito de sempre');
  for (let i = 0; i < 3; i++) await p.locator('#zoom-in').click();
  await p.waitForTimeout(150);
  const S4 = await medeSemana();
  ok(S4.z === '4 dias' && S4.inteiros === 4 && S4.w > 300, `+ 3 vezes: "4 dias" de ${S4.w} px por tela`);
  await foto(p, 'pc-semana-4-dias.png');
  await p.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
  await p.keyboard.press('Control+Minus'); await p.waitForTimeout(250);
  const sk5 = await medeSemana();
  await p.keyboard.press('Control+Equal'); await p.waitForTimeout(250);
  const sk4 = await medeSemana();
  ok(sk5.z === '5 dias' && sk5.inteiros === 5 && sk4.z === '4 dias' && sk4.inteiros === 4 && sk4.rotulo === S4.rotulo, `V40.53.4: na Semana, Ctrl − mostra 5 dias e Ctrl + volta pra 4, do mesmo dia (${sk4.rotulo})`);
  // V40.52.0: a Semana são os 4 dias da janela (sem rolar pro lado); V40.53.2: a seta → anda UM dia (eram os 4)
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500);
  const sr1 = await medeSemana();
  ok(S4.rotulo === '16 a 19 de nov' && sr1.rotulo === '17 a 20 de nov' && sr1.rol <= 2 && sr1.max <= 2 && sr1.inteiros === 4, `→ anda um dia (${S4.rotulo} → ${sr1.rotulo}), sem rolar pro lado`);
  await p.locator('#ag-next').click(); await p.waitForTimeout(300);
  const sr2 = await medeSemana();
  ok(sr2.rotulo === '18 a 21 de nov' && sr2.inteiros === 4, 'o > da tela também anda um dia (' + sr2.rotulo + ')');
  await p.locator('#ag-prev').click(); await p.waitForTimeout(300);
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(400);
  const sl = await medeSemana();
  ok(sl.rotulo === S4.rotulo, '< e ← voltam um dia cada (' + sl.rotulo + ')');
  await p.locator('#ag-today').click(); await p.waitForTimeout(150);
  await p.evaluate(() => { document.getElementById('ag-week').scrollLeft = 0; });
  dia = await blocos('2026-11-17');
  const bz = dia[0];
  c = await p.locator(`#ag-cols [data-block="${bz.id}"]`).first().boundingBox();
  const quinta = await p.locator('#ag-cols section').nth(3).boundingBox();
  await p.mouse.move(c.x + 40, c.y + 12); await p.mouse.down(); await p.mouse.move(c.x + 55, c.y + 35, { steps: 4 }); await p.waitForTimeout(200);
  await p.mouse.move(quinta.x + quinta.width / 2, quinta.y + 18, { steps: 10 }); await p.mouse.move(quinta.x + quinta.width / 2 + 2, quinta.y + 19); await p.mouse.move(quinta.x + quinta.width / 2 + 3, quinta.y + 20); await p.waitForTimeout(120);
  await solta();
  g = await nuvem(bz.id);
  ok(g.date === '2026-11-19' && g.st === bz.st, 'com 4 dias por tela, arrastar um bloco pro nome de outro dia continua funcionando (' + g.date + ' ' + hhmm(g.st) + ')');
  await p.locator('.ag-view[data-view="day"]').click(); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.getElementById('zoom-ctl').classList.contains('hidden')), 'na visão Dia o zoom some');
  await p.locator('.ag-view[data-view="week"]').click();
  await p.reload(); await p.waitForSelector('#ag-cols section'); await p.waitForTimeout(400);
  const semRec = await medeSemana();
  await p.locator('#tab-listas').click(); await p.waitForTimeout(200);
  ok(semRec.z === '4 dias' && (await medeListas()).z === '3 listas', 'recarregou a página: Semana em 4 dias e Listas em 3 listas, cada uma como estava');
  await p.locator('#zoom-reset').click();
  await p.locator('#tab-agenda').click(); await p.locator('#zoom-reset').click();
  await p.setViewportSize({ width: 1100, height: 900 }); await p.waitForTimeout(300);
  const SE = await medeSemana();
  ok(SE.z === '6 dias' && SE.inteiros === 6 && SE.max <= 2, `tela estreita (1100 px): a Semana fica com os ${SE.inteiros} dias que cabem inteiros (V40.52.0: sem rolar pro lado)`);
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(300);
  ok((await medeSemana()).z === '7 dias', 'janela larga de novo: volta aos 7 dias');
  await p.locator('#tab-listas').click(); await p.waitForTimeout(200);

  console.log('\nJ) Janela de Tags com mouse e teclado (V40.18.0):');
  const tagNuvem = (id) => p.evaluate(([uid, id]) => { const t = window.__nuvem.get('tags', uid, id); return { nome: t.name, cor: t.color, apagada: t.deleted }; }, [UID, id]);
  await p.locator('#btn-tags').click(); await p.waitForTimeout(150);
  const tids = await p.evaluate(() => [...document.querySelectorAll('#tg-list [data-tg]')].map((r) => r.dataset.tg));
  const jan = await p.evaluate(() => { const r = document.querySelector('#modal-tags > div').getBoundingClientRect(); return { w: r.width, h: r.height, dentro: r.top >= 0 && r.bottom <= innerHeight }; });
  ok(tids.length === 6 && jan.dentro && jan.w <= 448, 'a janela abre inteira na tela com as 6 tags');
  await foto(p, 'pc-tags.png');
  // digita um nome e clica direto na bolinha de outra tag (sem Enter): grava o nome E abre a paleta
  await p.locator(`[data-tg-name="${tids[0]}"]`).click();
  await p.keyboard.press('Control+A'); await p.keyboard.type('Projetos');
  await p.locator(`[data-tg-pick="${tids[1]}"]`).click(); await p.waitForTimeout(250);
  const pal = await p.evaluate((id) => document.querySelector(`[data-tg="${id}"]`).querySelectorAll('[data-tg-set]').length, tids[1]);
  ok((await tagNuvem(tids[0])).nome === 'Projetos' && pal === 8, 'digitar o nome e clicar direto na cor de outra tag: o nome grava e a paleta abre (o clique não se perde)');
  await foto(p, 'pc-tags-paleta.png');
  await p.locator(`[data-tg="${tids[1]}"] [data-tg-set][data-color="#ec4899"]`).click(); await p.waitForTimeout(250);
  ok((await tagNuvem(tids[1])).cor === '#ec4899', 'escolheu a cor na paleta: grava');
  await p.locator('#tg-new-name').click(); await p.keyboard.type('Reuniões'); await p.keyboard.press('Enter'); await p.waitForTimeout(250);
  const nova = await p.evaluate((uid) => window.__nuvem.alive('tags', uid).find((t) => t.name === 'Reuniões'), UID);
  ok(!!nova && (await p.evaluate(() => document.activeElement.id)) === 'tg-new-name', 'Enter no nome cria a tag e o cursor fica pronto pra próxima');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.getElementById('modal-tags').classList.contains('hidden')), 'Esc fecha');
  // cartão: Gerenciar tags por cima
  await p.locator('section.col .card').first().click(); await p.waitForTimeout(150);
  await p.locator('#f-tag-row').click(); await p.waitForTimeout(120); // V40.51.0 (Ficha): a linha Tag abre a lista, com o "Gerenciar tags" no fim
  await p.locator('#f-tags [data-manage-tags]').click(); await p.waitForTimeout(150);
  const empilhadas = await p.evaluate(() => { const t = document.getElementById('modal-tags'), c = document.getElementById('modal-task'); const r = t.querySelector('#tg-new-name').getBoundingClientRect(); return !t.classList.contains('hidden') && !c.classList.contains('hidden') && document.elementFromPoint(r.x + 5, r.y + 5) === t.querySelector('#tg-new-name'); });
  ok(empilhadas, '"Gerenciar tags" abre a janela por cima do cartão, e ela recebe o clique');
  await foto(p, 'pc-tags-sobre-cartao.png');
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(100);

  console.log('\nK) Setas do teclado e aba Finanças (V40.19.0):');
  await p.locator('#tab-listas').click(); await p.waitForTimeout(200);
  await p.evaluate(() => { document.getElementById('board').scrollLeft = 0; if (document.activeElement) document.activeElement.blur(); });
  const passo = await p.evaluate(() => { const c = document.querySelectorAll('section.col'), b = document.getElementById('board'); return { pitch: c[1].getBoundingClientRect().left - c[0].getBoundingClientRect().left, max: b.scrollWidth - b.clientWidth }; });
  const rolagemListas = () => p.evaluate(() => document.getElementById('board').scrollLeft);
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(600);
  const ls1 = await rolagemListas();
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(600);
  const ls0 = await rolagemListas();
  ok(passo.max > 0 && Math.abs(ls1 - Math.min(passo.pitch, passo.max)) <= 2 && ls0 <= 1, `Listas: → rola exatamente uma lista (${Math.round(ls1)}px) e ← volta`);
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(700);
  ok(Math.abs((await rolagemListas()) - Math.min(2 * passo.pitch, passo.max)) <= 2, 'apertar duas vezes seguidas anda duas listas (ou até o fim)');
  await p.evaluate(() => { document.getElementById('board').scrollLeft = 0; });
  await p.locator('#tab-financas').click(); await p.waitForTimeout(300);
  const fin = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#fn-list [data-fn]')];
    const vals = rows.map((r) => r.children[4].getBoundingClientRect().right), cab = document.querySelector('#fn-list .fn-grid span.text-right').getBoundingClientRect().right;
    return { n: rows.length, transborda: rows.some((r) => r.scrollWidth > r.clientWidth + 1), alinhado: vals.every((x) => Math.abs(x - cab) < 1.5), cartoes: [...document.querySelectorAll('#financas .grid-cols-3 > div')].map((c) => Math.round(c.getBoundingClientRect().width)) };
  });
  ok(fin.n > 10 && !fin.transborda && fin.alinhado && fin.cartoes.length === 3 && fin.cartoes.every((w) => w > 200), `Finanças: ${fin.n} despesas, colunas alinhadas com o cabeçalho, nada saindo da linha, 3 totais lado a lado`);
  await foto(p, 'pc-financas.png');
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150);
  ok((await p.evaluate(() => document.getElementById('fn-label').textContent)) === 'Outubro 2026', 'Finanças: ← vai pro mês anterior');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150);
  await p.locator('#fn-list [data-fn="fin_1700001703000"]').click(); await p.waitForTimeout(150);
  await foto(p, 'pc-financas-editar.png');
  await p.locator('#fn-f-amount').fill('200'); await p.locator('#fn-f-save').click(); await p.waitForTimeout(200);
  const escopo = await p.evaluate(() => { const b = document.querySelector('#fn-scope > div').getBoundingClientRect(); return { aberto: !document.getElementById('fn-scope').classList.contains('hidden'), dentro: b.top >= 0 && b.bottom <= innerHeight, foco: document.activeElement.dataset.scope }; });
  ok(escopo.aberto && escopo.dentro && escopo.foco === 'this', 'valor novo numa recorrente: a pergunta "Em quais meses?" abre por cima, inteira, com "Só neste mês" escolhido');
  await foto(p, 'pc-financas-escopo.png');
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  // V40.46.0: o valor foi mudado, então o 2º Esc pergunta "Descartar?" antes de fechar a despesa
  ok(await p.evaluate(() => document.getElementById('fn-scope').classList.contains('hidden') && !document.getElementById('modal-fin').classList.contains('hidden') && !document.getElementById('dialog').classList.contains('hidden') && document.getElementById('dlg-title').textContent === 'Descartar o que você escreveu?'), 'Esc, Esc: fecha a pergunta dos meses e, com o valor mudado, pergunta "Descartar?"');
  await p.locator('#dlg-ok').click(); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.getElementById('modal-fin').classList.contains('hidden') && document.getElementById('dialog').classList.contains('hidden')), '"Descartar": fecha a despesa, sem gravar');

  console.log('\nL) Aba Assistente (V40.20.0):');
  await p.locator('#tab-assistente').click(); await p.waitForTimeout(300);
  const asg = await p.evaluate(() => {
    const f = document.getElementById('as-feed').getBoundingClientRect(), i = document.getElementById('as-input').getBoundingClientRect(), t = document.querySelector('.tab[data-tab="assistente"]').getBoundingClientRect(), l = document.querySelector('.tab[data-tab="listas"]').getBoundingClientRect();
    return { primeiro: t.right <= l.left, input: i.bottom <= innerHeight - 4 && i.top > f.bottom, msgs: document.querySelectorAll('#as-feed > div').length, txt: document.getElementById('as-feed').textContent.slice(0, 32) };
  });
  ok(asg.primeiro && asg.input && asg.msgs === 1 && /^Bom dia! Hoje é segunda, 16/.test(asg.txt), 'a aba Assistente vem antes das Listas, abre com o resumo e o campo de perguntar fica embaixo, à vista');
  for (const id of ['dia', 'atrasado', 'contas']) { await p.locator(`[data-as-chip="${id}"]`).click(); await p.waitForTimeout(150); }
  const conv = await p.evaluate(() => { const f = document.getElementById('as-feed'); return { n: f.querySelectorAll(':scope > div').length, fim: f.scrollHeight - f.scrollTop - f.clientHeight < 4, rola: f.scrollHeight > f.clientHeight }; });
  ok(conv.n === 7 && conv.rola && conv.fim, 'três perguntas seguidas: a conversa cresce, rola sozinha até a última resposta e a página não se mexe');
  await foto(p, 'pc-assistente.png');
  await p.locator('#as-input').fill('o que vence essa semana?'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  ok((await p.evaluate(() => document.querySelectorAll('#as-feed > div').length)) === 9 && (await p.evaluate(() => document.getElementById('as-input').value)) === '', 'Enter no campo envia a pergunta');
  await p.locator('#as-feed > div:last-child [data-as-kind="despesa"]').first().click(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !document.getElementById('modal-fin').classList.contains('hidden') && !document.getElementById('financas').classList.contains('hidden')), 'clicar numa conta da resposta abre a despesa');
  await p.keyboard.press('Escape');

  console.log('\nM) Aba Metas (V40.21.0):');
  await p.locator('#tab-metas').click(); await p.waitForTimeout(400);
  const mg = await p.evaluate(() => {
    const cols = [...document.querySelectorAll('#mt-sections section.mt-sec')], lv = document.getElementById('mt-level').getBoundingClientRect(), t = document.querySelector('.tab[data-tab="metas"]').getBoundingClientRect(), f = document.querySelector('.tab[data-tab="financas"]').getBoundingClientRect();
    return { nomes: cols.map((c) => c.querySelector('h2').textContent).join(','), larg: cols.map((c) => Math.round(c.getBoundingClientRect().width)), ultima: t.left >= f.right, nivel: lv.top > 0 && lv.width <= 450 };
  });
  ok(mg.nomes === 'Pessoal,Profissional,Financeiro' && mg.larg.every((x) => x > 1000) && mg.ultima && mg.nivel, 'a aba Metas (depois de Finanças) abre com o nível em cima e uma página só, com os títulos Pessoal, Profissional e Financeiro na largura toda');
  await p.locator('#mt-new').click(); await p.waitForTimeout(150);
  const mod = await p.evaluate(() => { const r = document.querySelector('#modal-goal > div').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && document.activeElement === document.getElementById('mt-f-title'); });
  await p.locator('#mt-f-tpl [data-mt-tpl="0"]').click();
  await foto(p, 'pc-metas-nova.png');
  await p.locator('#mt-f-save').click(); await p.waitForTimeout(250);
  ok(mod && (await p.evaluate(() => document.querySelectorAll('#mt-sections [data-goal]').length)) === 1, 'Nova meta: a janela cabe na tela, o cursor já está no nome; a sugestão "Beber água" + Salvar cria o cartão');
  for (const tpl of ['1', '5']) { await p.locator('#mt-new').click(); await p.locator(`#mt-f-tpl [data-mt-tpl="${tpl}"]`).click(); await p.keyboard.press('Enter'); await p.waitForTimeout(250); }
  for (let i = 0; i < 8; i++) { await p.locator('#mt-sections [data-goal] [data-mt-plus]').first().click(); await p.waitForTimeout(60); }
  await p.waitForTimeout(350);
  const mg2 = await p.evaluate(() => {
    const c = document.querySelector('#mt-sections [data-goal]'), id = c.dataset.goal, M = window.FazMetas, row = window.__nuvem.get('metas_dias', '11111111-2222-3333-4444-555555555555', M.dayId(id, M.ymd(new Date())));
    return { status: c.querySelector('.mt-status').textContent, pontos: document.getElementById('mt-points').textContent, nuvem: row && row.amount, toast: document.getElementById('toast').textContent, cols: [...document.querySelectorAll('#mt-sections section.mt-sec')].map((s) => s.querySelectorAll('[data-goal]').length).join(','), grade: (() => { const cs = [...document.querySelectorAll('#mt-sections section.mt-sec')[0].querySelectorAll('[data-goal]')].map((e) => e.getBoundingClientRect()); return cs.length === 2 && Math.abs(cs[0].top - cs[1].top) < 2 && cs[1].left > cs[0].right && cs[0].width >= 270; })() };
  });
  ok(mg2.status === '✓ 8 de 8 hoje' && mg2.pontos === '10 pontos' && mg2.nuvem === 8 && mg2.cols === '2,1,0' && mg2.grade, '8 cliques no +1: "✓ 8 de 8 hoje", 10 pontos e a nuvem com 8 (metas nas categorias certas: ' + mg2.cols + '; cartões lado a lado, em grade)');
  await foto(p, 'pc-metas.png');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !document.getElementById('metas').classList.contains('hidden')), 'as setas não tiram da aba Metas');

  console.log('\nN) Dia com os horários vagos compactados e notas no bloco (V40.22.0):');
  await p.evaluate((uid) => {
    const n = window.__nuvem, notas = n.alive('notas', uid).map((x) => x.id);
    const mk = (id, h, m, title, extra) => n.insert('blocos', uid, Object.assign({ id, date: '2026-11-18', start_min: h * 60 + m, duration: 30, title, type: 'focus', theme: 'focus', tag_id: null, microblocks: [], completed: false, was_delayed: false, linked_note_ids: [], color: null, archived: false }, extra || {}));
    mk('f_n1', 12, 0, 'CAR JULIANA', { completed: true, linked_note_ids: [notas[0]] }); mk('f_n2', 12, 30, 'MEMORIAL MARILENE', { completed: true });
    mk('f_n3', 15, 25, 'PAGAR CONTAS PESSOAIS'); mk('f_n4', 16, 35, 'LORENE'); mk('f_n5', 17, 20, 'COMPRAR PÃO');
  }, UID);
  await p.locator('#tab-agenda').click(); await p.locator('.ag-view[data-view="week"]').click(); await p.waitForTimeout(250);
  await p.locator('#ag-cols .ag-day-btn[data-day="2026-11-18"]').click(); await p.waitForTimeout(300);
  const altura = () => p.evaluate(() => Math.round(document.getElementById('ag-timeline').getBoundingClientRect().height));
  const h1 = await altura();
  await p.locator('#ag-compact').click(); await p.waitForTimeout(300);
  const cg = await p.evaluate(() => [...document.querySelectorAll('#ag-timeline .ag-cgap')].map((g) => { const r = g.getBoundingClientRect(); return { t: g.innerText.replace(/\s+/g, ' ').trim(), h: Math.round(r.height), cabe: g.scrollWidth <= g.clientWidth + 1 }; }));
  const h2 = await altura();
  ok(cg.length === 4 && cg.every((g) => g.h === 26 && g.cabe) && h1 > 3000 && h2 < 700, `"Compactar vagos": 4 faixas (${cg.map((g) => g.t).join(' | ')}) e o dia de ${h1}px vira ${h2}px`);
  await p.evaluate(() => { document.getElementById('ag-day').scrollTop = 0; }); await p.waitForTimeout(100);
  await foto(p, 'pc-dia-compacto.png');
  let bx = await caixa('f_n3');
  await p.mouse.move(bx.x + 300, bx.y + 12); await p.mouse.down();
  await p.mouse.move(bx.x + 300, bx.y + 12 + 32, { steps: 6 }); await p.mouse.move(bx.x + 300, bx.y + 12 + 32.5, { steps: 1 });
  await solta();
  ok((await nuvem('f_n3')).st === 15 * 60 + 35, 'arrastar 10 min pra baixo com os vagos compactados: 15:25 → 15:35 (a régua continua certa)');
  bx = await caixa('f_n4');
  await p.mouse.move(bx.x + 300, bx.y + bx.h - 2); await p.mouse.down();
  await p.mouse.move(bx.x + 300, bx.y + bx.h - 2 + 16, { steps: 5 }); await p.mouse.move(bx.x + 300, bx.y + bx.h - 2 + 16.5, { steps: 1 });
  await solta();
  ok((await nuvem('f_n4')).dur === 35, 'puxar a borda de baixo 5 min: LORENE fica com 35 min');
  await p.locator('#ag-timeline .ag-cgap[data-cgap="780"]').click(); await p.waitForTimeout(250);
  ok(await p.evaluate(() => !document.getElementById('modal-task').classList.contains('hidden') && document.getElementById('f-start').value === '13:00'), 'clicar na faixa 13:00–15:25 abre um bloco novo às 13:00');
  await p.locator('#f-cancel').click(); await p.waitForTimeout(150);
  bx = await caixa('f_n1');
  await p.mouse.click(bx.x + 300, bx.y + 10); await p.waitForTimeout(250);
  await p.locator('#f-note-link').click(); await p.waitForTimeout(150);
  const nt = await p.evaluate(() => { const m = document.querySelector('#modal-task > div').getBoundingClientRect(); return { n: document.querySelectorAll('#f-notes [data-note-open]').length, opts: document.querySelectorAll('#f-note-opts [data-note-pick]').length, cabe: m.bottom <= innerHeight && m.top >= 0, foco: document.activeElement.id }; });
  ok(nt.n === 1 && nt.opts >= 1 && nt.cabe && nt.foco === 'f-note-q', 'no cartão do bloco: a nota vinculada, "Vincular nota" com a busca e o cursor nela; o cartão cabe na tela');
  await foto(p, 'pc-bloco-notas.png');
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  await p.locator('#ag-compact').click(); await p.waitForTimeout(150);

  { // V40.24.0 (bloco próprio: os nomes daqui não se misturam com os de cima)
  console.log('\nO) Sublista (V40.24.0):');
  await p.evaluate((uid) => {
    const n = window.__nuvem, tags = n.alive('tags', uid);
    n.insert('blocos', uid, { id: 'f_sub', date: '2026-11-19', start_min: 14 * 60, duration: 60, title: 'Pendências rápidas', type: 'focus', theme: 'focus', tag_id: null, microblocks: [], completed: false, was_delayed: false, linked_note_ids: [], color: null, archived: false, deleted: false,
      cards: [{ id: 'cd_1', title: 'Pagar boleto da luz', done: true, microblocks: [] }, { id: 'cd_2', title: 'Responder o Anderson sobre o orçamento da obra', done: false, tagId: tags[0].id, microblocks: [{ title: 'a', done: true }, { title: 'b', done: false }] }, { id: 'cd_3', title: 'Ligar pro cartório', done: false, microblocks: [] }] });
  }, UID);
  await p.locator('.ag-view[data-view="week"]').click(); await p.waitForTimeout(300);
  const sw = () => p.evaluate(() => { const el = document.querySelector('#ag-cols [data-block="f_sub"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { sub: el.classList.contains('ag-sub'), n: el.querySelectorAll('.ag-sub-card').length, cabem: [...el.querySelectorAll('.ag-sub-card')].every((c) => { const x = c.getBoundingClientRect(); return x.left >= r.left && x.right <= r.right + 0.5; }), estilo: getComputedStyle(el).borderTopStyle }; });
  let w0 = await sw();
  ok(w0 && w0.sub && w0.n === 3 && w0.cabem && w0.estilo === 'dashed', 'Semana: a sublista aparece tracejada com os 3 cartões cabendo na coluna');
  await p.evaluate(() => { const el = document.querySelector('#ag-cols [data-block="f_sub"]'); el.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(150);
  await foto(p, 'pc-sublista-semana.png');
  await p.locator('#ag-cols [data-block="f_sub"] [data-sub-ck][data-card="cd_3"]').click(); await p.waitForTimeout(350);
  ok(await p.evaluate((uid) => window.__nuvem.get('blocos', uid, 'f_sub').cards[2].done === true, UID) && !(await cartaoAberto()), 'clicar no círculo de um cartão marca, sem abrir nada');
  await p.locator('#ag-cols .ag-day-btn[data-day="2026-11-19"]').click(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.getElementById('ag-day').scrollTop = (14 * 60 - 7 * 60) * 3.2 - 200; }); await p.waitForTimeout(150);
  const d0 = await p.evaluate(() => { const el = [...document.querySelectorAll('#ag-timeline [data-block]')].find((e) => e.dataset.block === 'f_sub'), r = el.getBoundingClientRect(); return { n: el.querySelectorAll('.ag-sub-card').length, dentro: [...el.querySelectorAll('.ag-sub-card')].every((c) => c.getBoundingClientRect().bottom <= r.bottom + 0.5), h: Math.round(r.height) }; });
  ok(d0.n === 3 && d0.dentro, `Dia: os 3 cartões cabem dentro da sublista de 1h (${d0.h}px)`);
  await foto(p, 'pc-sublista-dia.png');
  // arrastar a sublista no Dia (30 min pra baixo)
  let bx = await caixa('f_sub');
  await p.mouse.move(bx.x + 420, bx.y + 8); await p.mouse.down();
  await p.mouse.move(bx.x + 420, bx.y + 8 + 96, { steps: 8 }); await p.mouse.move(bx.x + 420, bx.y + 8 + 96.5, { steps: 1 });
  await solta();
  ok((await nuvem('f_sub')).st === 14 * 60 + 30, 'arrastar a sublista 30 min pra baixo funciona como bloco (14:30)');
  // janela
  bx = await caixa('f_sub');
  await p.mouse.click(bx.x + 420, bx.y + 10); await p.waitForTimeout(300);
  const j0 = await p.evaluate(() => { const m = document.querySelector('#modal-task > div').getBoundingClientRect(); return { cards: document.querySelectorAll('#f-cards .fc-row').length, check: !document.getElementById('f-mbs-wrap').classList.contains('hidden'), cabe: m.top >= 0 && m.bottom <= innerHeight }; });
  ok(j0.cards === 3 && !j0.check && j0.cabe, 'clicar abre a janela com os cartões no lugar da checklist, inteira na tela');
  await p.locator('#f-card-new').click(); await p.keyboard.type('Comprar toner'); await p.keyboard.press('Enter'); await p.waitForTimeout(350);
  await p.locator('#f-card-pull').click(); await p.waitForTimeout(150);
  await p.keyboard.type('tarefa 2'); await p.keyboard.press('Enter'); await p.waitForTimeout(450);
  const j1 = await p.evaluate((uid) => window.__nuvem.get('blocos', uid, 'f_sub').cards.map((c) => c.title), UID);
  ok(j1.length === 5 && j1[3] === 'Comprar toner' && j1[4] === 'Tarefa 2', 'digitar + Enter cria; "Puxar da Lista" + busca + Enter traz a tarefa (' + j1.slice(3).join(', ') + ')');
  await foto(p, 'pc-sublista-janela.png');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  await p.locator('#f-cards [data-fc-open="cd_2"]').click(); await p.waitForTimeout(350);
  const j2 = await p.evaluate(() => ({ voltar: !document.getElementById('f-card-back').classList.contains('hidden'), nome: document.getElementById('f-title').value, grade: !document.getElementById('f-grid').classList.contains('hidden') }));
  ok(j2.voltar && j2.nome.startsWith('Responder o Anderson') && !j2.grade, 'abrir um cartão: o mesmo cartão das Listas, com "← Pendências rápidas" pra voltar');
  await foto(p, 'pc-sublista-cartao.png');
  await p.locator('#f-card-back').click(); await p.waitForTimeout(250);
  ok(await p.evaluate(() => !document.getElementById('f-cards-wrap').classList.contains('hidden')), '"←" volta pra janela da sublista');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  // tarefa na mão
  await p.locator('#tab-listas').click(); await p.waitForTimeout(250);
  const tid = await p.evaluate(() => document.querySelector('#columns [data-hand]').dataset.hand);
  await p.locator('#columns [data-hand]').first().click(); await p.waitForTimeout(400);
  await p.evaluate(() => { document.getElementById('ag-day').scrollTop = (14 * 60 - 7 * 60) * 3.2 - 200; }); await p.waitForTimeout(150);
  const drop = await p.evaluate(() => { const b = document.querySelector('#ag-timeline [data-sub-drop="f_sub"]'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  ok(!!drop, 'com a tarefa na mão, a sublista mostra "Colocar na sublista"');
  await foto(p, 'pc-sublista-mao.png');
  if (drop) { await p.mouse.click(drop.x, drop.y); await p.waitForTimeout(450); }
  ok(await p.evaluate(([uid, tid]) => window.__nuvem.get('tarefas', uid, tid).deleted === true && window.__nuvem.get('blocos', uid, 'f_sub').cards.length === 6, [UID, tid]), 'clicar coloca a tarefa na sublista (e ela sai da Lista)');
  }

  {
  console.log('\nP) Desfazer: Ctrl+Z, Ctrl+Y e os botões ↶ ↷ (V40.25.0):');
  await p.locator('#tab-listas').click(); await p.waitForTimeout(300);
  const topo = () => p.evaluate(() => {
    const h = document.querySelector('header'), hr = h.getBoundingClientRect(), u = document.getElementById('btn-undo').getBoundingClientRect(), r = document.getElementById('btn-redo').getBoundingClientRect(), sair = document.getElementById('btn-logout').getBoundingClientRect();
    return { alt: Math.round(hr.height), cabe: sair.right <= innerWidth && u.width === 36 && r.left >= u.right && u.top >= hr.top && u.bottom <= hr.bottom };
  });
  const t0 = await topo();
  ok(t0.cabe && t0.alt <= 64, `os botões ↶ ↷ cabem no topo (1440 px, topo com ${t0.alt} px)`);
  await p.setViewportSize({ width: 1100, height: 800 }); await p.waitForTimeout(200);
  const t1 = await topo();
  ok(t1.cabe && t1.alt === t0.alt, 'e numa janela de 1100 px também (o topo não quebra em duas linhas)');
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(200);
  const nuvemT = (id) => p.evaluate(([uid, id]) => window.__nuvem.get('tarefas', uid, id).deleted, [UID, id]);
  const tid = await p.evaluate(() => document.querySelectorAll('#columns section.col .card')[1].dataset.id);
  await p.locator(`.card[data-id="${tid}"]`).hover();
  await p.locator(`.card[data-id="${tid}"] [data-more]`).click(); await p.waitForTimeout(150);
  await p.locator('div.fixed.z-40[role="menu"] [data-act="delete"]').click(); await p.waitForTimeout(150);
  await p.locator('#dlg-ok').click(); await p.waitForTimeout(500);
  const av = await p.evaluate(() => {
    const e = document.getElementById('undo-pill'), r = e.getBoundingClientRect(), t = document.getElementById('toast').getBoundingClientRect(), v = document.getElementById('pc-version').getBoundingClientRect();
    const longe = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
    return { vis: !e.classList.contains('hidden') && r.width > 0, txt: document.getElementById('undo-pill-msg').textContent, esq: r.left, baixo: innerHeight - r.bottom, semToast: longe(r, t), semSelo: longe(r, v), titulo: document.getElementById('btn-undo').title };
  });
  ok(av.vis && av.txt === 'Tarefa apagada' && av.esq <= 24 && av.baixo <= 24 && av.semToast && av.semSelo, 'apagou: o aviso com Desfazer aparece embaixo à esquerda, sem cobrir o aviso do meio nem o número da versão');
  ok(av.titulo === 'Desfazer: Tarefa apagada (Ctrl+Z)', 'passando o mouse no ↶: "' + av.titulo + '"');
  await foto(p, 'pc-desfazer.png');
  await p.mouse.click(700, 120); // tira o foco de qualquer campo
  await p.keyboard.press('Control+z'); await p.waitForTimeout(500);
  ok(await nuvemT(tid) === false && await p.evaluate((id) => !!document.querySelector(`.card[data-id="${id}"]`), tid), 'Ctrl+Z de verdade no teclado: a tarefa volta (aqui e na nuvem)');
  ok(await p.evaluate(() => document.getElementById('undo-pill-msg').textContent) === 'Desfeito: tarefa apagada', 'o aviso vira "Desfeito: tarefa apagada" com Refazer');
  await p.keyboard.press('Control+y'); await p.waitForTimeout(500);
  ok(await nuvemT(tid) === true, 'Ctrl+Y refaz');
  await p.keyboard.press('Control+Shift+Z'); await p.waitForTimeout(100);
  await p.locator('#btn-undo').click(); await p.waitForTimeout(500);
  ok(await nuvemT(tid) === false, 'o botão ↶ desfaz');
  // dentro de um campo, o Ctrl+Z é o do texto
  await p.locator('#tab-notas').click(); await p.waitForTimeout(300);
  await p.locator('#nt-list [data-nt]').first().click(); await p.waitForTimeout(300);
  const antes = await p.evaluate(() => document.getElementById('nt-content').value);
  const tit0 = await p.evaluate(() => document.getElementById('btn-undo').title);
  await p.locator('#nt-content').click(); await p.keyboard.press('End'); await p.keyboard.type(' xyz'); await p.waitForTimeout(150);
  const mid = await p.evaluate(() => document.getElementById('nt-content').value), passos0 = await p.evaluate(() => document.getElementById('btn-redo').title);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(250);
  const dep = await p.evaluate(() => document.getElementById('nt-content').value);
  ok(mid === antes + ' xyz' && dep.length < mid.length && mid.startsWith(dep) && dep.startsWith(antes) && await p.evaluate(() => document.getElementById('btn-undo').title) === tit0 && await p.evaluate(() => document.getElementById('btn-redo').title) === passos0,
    'Ctrl+Z escrevendo uma nota desfaz o que foi digitado (o do navegador), sem mexer nos passos do app');
  await p.locator('#tab-listas').click(); await p.waitForTimeout(300);
  }

  {
  console.log('\nQ) Dois cliques num horário vazio (V40.25.1):');
  await p.locator('#tab-agenda').click(); await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.querySelector('.ag-view[data-view="week"]'); if (b) b.click(); document.getElementById('ag-today').click(); }); await p.waitForTimeout(300);
  const aberto = () => p.evaluate(() => !document.getElementById('modal-task').classList.contains('hidden'));
  // domingo 22/11 está livre: a coluna é curta (só o "Adicionar bloco"); o clique duplo no espaço embaixo dela vale pra ela
  const alvo = await p.evaluate(() => {
    const sec = document.querySelector('#ag-cols .ag-list[data-day="2026-11-22"]').parentNode, r = sec.getBoundingClientRect(), w = document.getElementById('ag-week').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: Math.min(r.bottom + 120, w.bottom - 20), fora: r.bottom + 120 < w.bottom - 20 };
  });
  ok(alvo.fora, 'o domingo (livre) é uma coluna curta, com espaço vazio embaixo dela');
  await p.mouse.dblclick(alvo.x, alvo.y); await p.waitForTimeout(600);
  ok(await aberto() && await p.evaluate(() => document.getElementById('f-save').textContent) === 'Criar bloco' && await p.evaluate(() => document.getElementById('f-date').value) === '2026-11-22', 'Semana: clique duplo de verdade no espaço vazio embaixo do domingo abre o "Novo bloco" desse dia (e ele continua aberto)');
  await foto(p, 'pc-dois-cliques-semana.png');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // clique duplo num bloco: abre e não fecha sozinho
  const bl = await p.evaluate(() => { const c = document.querySelector('#ag-cols [data-block] p'), r = c.getBoundingClientRect(); return { x: r.left + 20, y: r.top + r.height / 2 }; });
  await p.mouse.dblclick(bl.x, bl.y); await p.waitForTimeout(600);
  ok(await aberto() && await p.evaluate(() => document.getElementById('f-save').textContent) === 'Salvar', 'clique duplo num bloco: o cartão abre e fica aberto');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  // Dia: clique duplo num horário vazio (antes a janela abria e fechava na hora)
  await p.locator('#ag-cols .ag-day-btn[data-day="2026-11-19"]').click(); await p.waitForTimeout(400);
  const hr = await p.evaluate(() => { const t = document.getElementById('ag-timeline'), r = t.getBoundingClientRect(); document.getElementById('ag-day').scrollTop = (10 * 60 - 7 * 60) * 3.2 - 100; return true; });
  await p.waitForTimeout(150);
  const y10 = await p.evaluate(() => { const t = document.getElementById('ag-timeline'), r = t.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + (10 * 60 - 7 * 60) * 3.2 + 2 }; });
  await p.mouse.dblclick(y10.x, y10.y); await p.waitForTimeout(600);
  const dq = await p.evaluate(() => ({ ab: !document.getElementById('modal-task').classList.contains('hidden'), st: document.getElementById('f-start').value, dia: document.getElementById('f-date').value }));
  ok(hr && dq.ab && dq.st === '10:00' && dq.dia === '2026-11-19', 'Dia: clique duplo nas 10:00 abre o "Novo bloco" às 10:00 e ele fica aberto' + (dq.ab && dq.st === '10:00' ? '' : ' (aberto: ' + dq.ab + ', início ' + dq.st + ', dia ' + dq.dia + ')'));
  await foto(p, 'pc-dois-cliques-dia.png');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.evaluate(() => { const b = document.querySelector('.ag-view[data-view="week"]'); if (b) b.click(); }); await p.waitForTimeout(200);
  }

  {
  console.log('\nR) Semana: duração pela borda de baixo e mover no próprio dia pra antes de agora (V40.28.0):');
  await p.locator('#tab-agenda').click(); await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.querySelector('.ag-view[data-view="week"]'); if (b) b.click(); document.getElementById('ag-today').click(); }); await p.waitForTimeout(300);
  const aberto = () => p.evaluate(() => !document.getElementById('modal-task').classList.contains('hidden'));
  const tipo = (id) => p.evaluate(([uid, id]) => window.__nuvem.get('blocos', uid, id).type, [UID, id]);
  let seg = await blocos('2026-11-16'); // segunda 16/11 é o "hoje" desta tela (10:20)
  const f0 = seg[0], L = seg.filter((b) => b.st + b.dur <= 600).pop(); // o primeiro do dia e o último que já terminou (antes das 10:00)
  // um espaço de 10 min logo depois do primeiro bloco (antes de agora)
  await p.evaluate(([uid, id]) => window.__nuvem.patch('blocos', uid, id, { duration: 5 }), [UID, f0.id]); await p.waitForTimeout(400);
  const box = async () => { await p.evaluate((id) => document.querySelector(`#ag-cols [data-block="${id}"]`).scrollIntoView({ block: 'center' }), L.id); await p.waitForTimeout(150); return p.locator(`#ag-cols [data-block="${L.id}"]`).first().boundingBox(); };
  let c = await box();
  const alca = await p.evaluate((id) => { const el = document.querySelector(`#ag-cols [data-block="${id}"]`), rz = el.querySelector(':scope > .ag-rz'), r = rz.getBoundingClientRect(), e = el.getBoundingClientRect(); return { cur: getComputedStyle(rz).cursor, baixo: Math.round(e.bottom - r.bottom), alt: r.height }; }, L.id);
  ok(alca.cur === 'ns-resize' && alca.baixo <= 2 && alca.alt >= 5, 'cada bloco da Semana tem a alça na borda de baixo (cursor de puxar)');
  const x = c.x + c.width / 2, y = c.y + c.height - 3;
  await p.mouse.move(x, y); await p.waitForTimeout(80);
  await p.mouse.down(); await p.mouse.move(x, y - 12, { steps: 3 }); await p.mouse.move(x, y - 32, { steps: 4 }); await p.waitForTimeout(120);
  const puxando = await p.evaluate((id) => { const el = document.querySelector(`#ag-cols [data-block="${id}"]`); return { txt: el.querySelector('.ag-tm').textContent, zonas: document.querySelectorAll('#ag-cols .ag-drop').length, arrastando: !!document.querySelector('#ag-cols .dragging') }; }, L.id);
  const novo = Math.max(5, L.dur - 10);
  ok(puxando.txt.startsWith(hhmm(L.st) + '–' + hhmm(L.st + novo)) && puxando.zonas === 0 && !puxando.arrastando, 'puxando a borda pra cima com o mouse: o bloco mostra "' + puxando.txt + '" e não vira arraste pra outro dia');
  await foto(p, 'pc-semana-duracao.png');
  await p.mouse.up(); await p.waitForTimeout(400);
  let g = await nuvem(L.id);
  ok(g.dur === novo && g.st === L.st && !(await aberto()) && /^Duração ajustada/.test(await aviso()), 'soltou: ' + L.dur + ' → ' + g.dur + ' min na nuvem, sem abrir o cartão | "' + (await aviso()).split('Desfazer')[0].trim() + '"');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(500);
  g = await nuvem(L.id);
  ok(g.dur === L.dur, 'Ctrl+Z de verdade desfaz (' + g.dur + ' min)');
  await p.keyboard.press('Control+y'); await p.waitForTimeout(500);
  ok((await nuvem(L.id)).dur === novo, 'Ctrl+Y refaz');
  // agora arrastar o mesmo bloco pro espaço de antes de agora, entre os cartões da manhã
  c = await box();
  await p.mouse.move(c.x + 60, c.y + 15); await p.mouse.down(); await p.mouse.move(c.x + 80, c.y + 40, { steps: 4 }); await p.waitForTimeout(250);
  const zona = await p.evaluate((st) => { const z = [...document.querySelectorAll('#ag-cols .ag-list[data-day="2026-11-16"] .ag-drop')].find((e) => +e.dataset.dropStart === st && !e.classList.contains('first')); if (!z) return null; z.scrollIntoView({ block: 'center' }); const r = z.getBoundingClientRect(), ant = z.previousElementSibling, prox = z.nextElementSibling; return { x: r.x + r.width / 2, y: r.y + r.height / 2, texto: z.textContent.trim(), entre: !!(ant && ant.dataset.block && prox && prox.dataset.block) }; }, f0.st + 5);
  ok(!!zona && zona.entre && zona.texto === 'Soltar às ' + hhmm(f0.st + 5), 'arrastando no próprio dia: aparece "' + (zona && zona.texto) + '" entre os cartões da manhã (já passou e mesmo assim vale)');
  await p.waitForTimeout(150);
  const zona2 = await p.evaluate((st) => { const z = [...document.querySelectorAll('#ag-cols .ag-list[data-day="2026-11-16"] .ag-drop')].find((e) => +e.dataset.dropStart === st && !e.classList.contains('first')); const r = z.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, f0.st + 5);
  await p.mouse.move(zona2.x, zona2.y, { steps: 10 }); await p.mouse.move(zona2.x + 2, zona2.y + 1); await p.mouse.move(zona2.x + 3, zona2.y + 2); await p.waitForTimeout(150);
  await foto(p, 'pc-semana-mesmo-dia.png');
  await solta();
  g = await nuvem(L.id);
  ok(g.st === f0.st + 5 && g.date === '2026-11-16' && await tipo(L.id) === 'past', 'soltou: foi pras ' + hhmm(g.st) + ' do mesmo dia, como "passado" | "' + (await aviso()).split('Desfazer')[0].trim() + '"');
  }

  {
  console.log('\nS) Semana: Duplicar e cartões entrando e saindo da sublista (V40.28.0):');
  const vivo = (id) => p.evaluate(([uid, id]) => { const b = window.__nuvem.get('blocos', uid, id); return b && !b.deleted ? b : null; }, [UID, id]);
  const centro = (sel) => p.evaluate((sel) => { const e = document.querySelector(sel); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const arrasta = async (de, para) => { // arrastar de verdade (HTML5): o Playwright só manda o "dragover" no movimento seguinte
    await p.mouse.move(de.x, de.y); await p.mouse.down(); await p.mouse.move(de.x + 10, de.y + 20, { steps: 4 }); await p.waitForTimeout(250);
    const alvo = await para();
    await p.mouse.move(alvo.x, alvo.y, { steps: 10 }); await p.mouse.move(alvo.x + 2, alvo.y + 1); await p.mouse.move(alvo.x + 3, alvo.y + 2); await p.waitForTimeout(150);
    await solta();
  };
  const sub = await p.evaluate((uid) => { const b = window.__nuvem.alive('blocos', uid).find((x) => Array.isArray(x.cards) && x.cards.some((c) => !c.done) && !x.archived && x.date >= '2026-11-16' && x.date <= '2026-11-22'); return b && { id: b.id, date: b.date, title: b.title, cards: b.cards.map((c) => ({ id: c.id, title: c.title, done: !!c.done })) }; }, UID);
  ok(!!sub, 'a semana tem uma sublista com cartão não feito (' + (sub && sub.title) + ', ' + (sub && sub.date) + ')');
  // 1) cartão pra fora: vira bloco
  const sai = sub.cards.find((c) => !c.done);
  await arrasta(await centro(`#ag-cols [data-sub-drag="${sub.id}"][data-card="${sai.id}"] .ag-sub-t`), async () => {
    const z = await p.evaluate((day) => [...document.querySelectorAll(`#ag-cols .ag-list[data-day="${day}"] .ag-drop`)].filter((e) => !e.classList.contains('first')).map((e) => +e.dataset.dropStart)[0], sub.date);
    return centro(`#ag-cols .ag-list[data-day="${sub.date}"] .ag-drop[data-drop-start="${z}"]:not(.first)`);
  });
  let virou = await p.evaluate(([uid, day, t]) => window.__nuvem.alive('blocos', uid).find((b) => b.date === day && b.title === t && !Array.isArray(b.cards)), [UID, sub.date, sai.title]);
  let agora = await vivo(sub.id);
  ok(!!virou && !agora.cards.some((c) => c.id === sai.id), 'arrastou o cartão "' + sai.title + '" pra um espaço tracejado: virou bloco (' + (virou && hhmm(virou.start_min)) + ') e saiu da sublista | "' + (await aviso()).split('Desfazer')[0].trim() + '"');
  await foto(p, 'pc-sublista-saiu.png');
  // 2) bloco pra dentro: vira cartão
  const entra = await p.evaluate((uid) => window.__nuvem.alive('blocos', uid).find((b) => !Array.isArray(b.cards) && b.theme !== 'rest' && !b.archived && b.date >= '2026-11-17' && b.date <= '2026-11-22' && !(b.linked_note_ids || []).length), UID);
  await arrasta(await centro(`#ag-cols [data-block="${entra.id}"] p.ag-tm`), () => centro(`#ag-cols [data-block="${sub.id}"] .ag-sub-title`));
  agora = await vivo(sub.id);
  ok(!(await vivo(entra.id)) && agora.cards.some((c) => c.title === entra.title), 'arrastou o bloco "' + entra.title + '" pra cima da sublista: virou cartão dela | "' + (await aviso()).split('Desfazer')[0].trim() + '"');
  await foto(p, 'pc-sublista-entrou.png');
  // 3) Duplicar pelos 3 pontinhos
  const n0 = await p.evaluate(([uid, day]) => window.__nuvem.alive('blocos', uid).filter((b) => b.date === day).length, [UID, sub.date]);
  const mais = await centro(`#ag-cols [data-block="${sub.id}"] [data-more]`);
  await p.mouse.move(mais.x, mais.y); await p.waitForTimeout(150); await p.mouse.click(mais.x, mais.y); await p.waitForTimeout(250);
  const itens = await p.evaluate(() => [...document.querySelectorAll('div.fixed.z-40[role="menu"] button')].map((b) => b.textContent.trim()));
  ok(itens.join('|') === 'Duplicar|Repetir…|Arquivar|Apagar', 'os 3 pontinhos da sublista: ' + itens.join(', ') + ' (V40.36.0: + Repetir)');
  await foto(p, 'pc-menu-duplicar.png');
  await p.locator('div.fixed.z-40[role="menu"] [data-act="dup"]').click(); await p.waitForTimeout(500);
  const n1 = await p.evaluate(([uid, day]) => window.__nuvem.alive('blocos', uid).filter((b) => b.date === day).length, [UID, sub.date]);
  ok(n1 === n0 + 1 && /^Sublista duplicada/.test(await aviso()), 'Duplicar: "' + (await aviso()).split('Desfazer')[0].trim() + '"');
  }

  {
  console.log('\nT) Relatórios e Semana de segunda a domingo (V40.29.0):');
  await p.locator('#tab-agenda').click(); await p.waitForTimeout(250);
  await p.evaluate(() => { const b = document.querySelector('.ag-view[data-view="week"]'); if (b) b.click(); document.getElementById('ag-today').click(); }); await p.waitForTimeout(300);
  const barra = await p.evaluate(() => { const r = document.getElementById('ag-rep').getBoundingClientRect(), v = document.querySelector('.ag-view[data-view="week"]').getBoundingClientRect(); return { vis: r.width > 0, linha: Math.abs(r.top - v.top) < 6 }; });
  ok(barra.vis && barra.linha, 'botão "Relatórios" na barra da Agenda, na mesma linha de Semana/Dia (1440 px)');
  await p.locator('#ag-rep').click(); await p.waitForTimeout(300);
  const rel = await p.evaluate(() => ({ aberta: !document.getElementById('modal-rep').classList.contains('hidden'), faixa: document.getElementById('rep-range').textContent, tags: document.querySelectorAll('#rep-body .rep-tag').length, pct: (document.querySelector('#rep-body .rep-pct') || {}).textContent }));
  ok(rel.aberta && rel.faixa === 'hoje, Seg 16/11' && rel.tags > 0, 'clicou: abre a "Produtividade" de hoje (' + rel.pct + ', ' + rel.tags + ' tags)');
  await p.locator('#rep-tabs [data-rep="week"]').click(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.getElementById('rep-range').textContent) === 'Ter 10/11 a Seg 16/11', '7 dias: Ter 10/11 a Seg 16/11');
  await foto(p, 'pc-relatorios.png');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.getElementById('modal-rep').classList.contains('hidden')), 'Esc fecha');
  await p.setViewportSize({ width: 1100, height: 800 }); await p.waitForTimeout(300);
  const b1100 = await p.evaluate(() => { const r = document.getElementById('ag-rep').getBoundingClientRect(), bar = document.getElementById('ag-rep').parentNode.getBoundingClientRect(); return { dentro: r.right <= bar.right + 1 && r.width > 0, altura: Math.round(bar.height) }; });
  ok(b1100.dentro, 'em 1100 px o botão cabe (a barra tem ' + b1100.altura + ' px de altura)');
  await foto(p, 'pc-barra-1100.png');
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(300);
  // com menos dias por tela: voltar pra Semana deixa o dia aberto à vista
  await p.evaluate(() => { for (let i = 0; i < 4; i++) document.getElementById('zoom-in').click(); }); await p.waitForTimeout(300);
  const nDias = await p.evaluate(() => document.getElementById('zoom-reset').textContent);
  await p.locator('#ag-cols .ag-day-btn[data-day="2026-11-16"]').click(); await p.waitForTimeout(250);
  for (let i = 0; i < 5; i++) { await p.locator('#ag-next').click(); await p.waitForTimeout(80); }
  await p.locator('.ag-view[data-view="week"]').click(); await p.waitForTimeout(350);
  const vis = await p.evaluate(() => { const l = document.querySelector('#ag-cols .ag-list[data-day="2026-11-21"]').parentNode.getBoundingClientRect(), v = document.getElementById('ag-week').getBoundingClientRect(); return { dentro: l.left >= v.left - 1 && l.right <= v.right + 1, primeiro: document.querySelector('#ag-cols .ag-list').dataset.day, n: document.querySelectorAll('#ag-cols .ag-list').length }; });
  ok(vis.primeiro === '2026-11-21' && vis.dentro && vis.n === 3, 'com ' + nDias + ' por tela: abriu o sábado 21 no Dia e voltou pra Semana: os 3 dias a partir dele (V40.52.0), o sábado à vista');
  await foto(p, 'pc-semana-zoom-sabado.png');
  await p.evaluate(() => document.getElementById('zoom-reset').click()); await p.waitForTimeout(200);
  }

  {
  console.log('\nU) Configurações: cor do app e horário do dia (V40.32.0):');
  await p.locator('#tab-listas').click(); await p.waitForTimeout(250);
  const topoCfg = () => p.evaluate(() => {
    const h = document.querySelector('#view-board header').getBoundingClientRect(), g = document.getElementById('btn-cfg').getBoundingClientRect(), sair = document.getElementById('btn-logout').getBoundingClientRect();
    return { alt: Math.round(h.height), cabe: sair.right <= innerWidth && g.width === 36 && g.top >= h.top && g.bottom <= h.bottom && g.right <= sair.left };
  });
  const larguras = [1440, 1280, 1100, 1024], alturas = [];
  for (const lw of larguras) {
    await p.setViewportSize({ width: lw, height: 820 }); await p.waitForTimeout(200);
    const t = await topoCfg(); alturas.push(t.alt);
    ok(t.cabe && t.alt <= 64, `topo em ${lw} px: a engrenagem cabe antes do "Sair" (uma linha só, ${t.alt} px)`);
    if (lw === 1024) await foto(p, 'pc-topo-1024.png');
  }
  ok(alturas.every((a) => a === alturas[0]), 'o topo tem a mesma altura em todas as larguras (' + alturas.join(', ') + ' px)');
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(200);
  await p.locator('#btn-cfg').click(); await p.waitForTimeout(250);
  // V40.49.0: Configurações por tópicos (todos fechados; cada um diz como está). Abre a Cor.
  const tops = await p.evaluate(() => [...document.querySelectorAll('#cfg-secs .cfg-sec')].map((s) => s.dataset.cfgSec + (s.classList.contains('open') ? '*' : '') + ':' + s.querySelector('.cfg-sec-s').textContent.trim()));
  ok(tops.length === 5 && tops.every((x) => !/\*/.test(x)) && /^cor:Verde$/.test(tops[0]) && /^horario:07:00 às 24:00$/.test(tops[1]), 'Configurações por tópicos, todos fechados, cada um dizendo como está: ' + tops.join(' · '));
  await foto(p, 'pc-configuracoes-topicos.png');
  await p.locator('[data-cfg-open="cor"]').click(); await p.waitForTimeout(150);
  const jan = await p.evaluate(() => {
    const m = document.querySelector('#modal-cfg > div').getBoundingClientRect(), on = document.querySelector('#cfg-colors .on');
    return { vis: m.width > 0, w: Math.round(m.width), h: Math.round(m.height), dentro: m.top >= 0 && m.bottom <= innerHeight, on: on && on.dataset.cfgColor, n: document.querySelectorAll('#cfg-colors [data-cfg-color]').length, h0: document.getElementById('cfg-h0').value, h1: document.getElementById('cfg-h1').value };
  });
  ok(jan.vis && jan.dentro && jan.n === 8 && jan.on === '#10b981' && jan.h0 === '7' && jan.h1 === '24', `janela Configurações (${jan.w}×${jan.h}): 8 cores com o verde marcado, horário 07:00 às 24:00`);
  await foto(p, 'pc-configuracoes.png');
  const corTela = () => p.evaluate(() => ({ focus: getComputedStyle(document.documentElement).getPropertyValue('--focus').trim(), aba: getComputedStyle(document.querySelector('.bg-focus')).backgroundColor }));
  const c0 = await corTela();
  await p.locator('#cfg-colors [data-cfg-color="#8b5cf6"]').click(); await p.waitForTimeout(400);
  const c1 = await corTela(), m1 = await p.evaluate(() => window.__nuvem.users.get('pessoa@teste.com').meta);
  ok(c1.focus === '#8b5cf6' && c0.aba === 'rgb(16, 185, 129)' && c1.aba === 'rgb(139, 92, 246)' && m1.faz_theme === '#8b5cf6' && m1.faz_prefs_at > 0, `clicou no roxo: a tela muda na hora (botões ${c0.aba} → ${c1.aba}) e grava na conta`);
  ok(/Cor do app atualizada/.test(await p.evaluate(() => document.getElementById('toast').textContent)), 'aviso: "' + await p.evaluate(() => document.getElementById('toast').textContent) + '"');
  await foto(p, 'pc-configuracoes-roxo.png');
  await p.locator('[data-cfg-open="horario"]').click(); await p.waitForTimeout(150); // abrir o Horário fecha a Cor
  ok(await p.evaluate(() => document.getElementById('cfg-sec-cor').classList.contains('hidden') && !document.getElementById('cfg-sec-horario').classList.contains('hidden')), 'abrir o Horário fecha a Cor (um tópico por vez)');
  await p.selectOption('#cfg-h0', '9'); await p.waitForTimeout(400);
  const m2 = await p.evaluate(() => window.__nuvem.users.get('pessoa@teste.com').meta);
  ok(JSON.stringify(m2.faz_hours) === '[9,24]', 'Começa 09:00: grava 09:00 às 24:00');
  await p.selectOption('#cfg-h1', '8'); await p.waitForTimeout(300);
  const msg = await p.evaluate(() => { const e = document.getElementById('cfg-h-msg'); return { t: e.textContent, cor: getComputedStyle(e).color }; });
  ok(msg.t === 'O começo precisa ser antes do fim.' && msg.cor === 'rgb(220, 38, 38)', 'Termina antes de começar: aviso em vermelho (' + msg.cor + ')');
  await foto(p, 'pc-configuracoes-aviso.png');
  // volta como estava (verde, 07:00 às 24:00)
  await p.selectOption('#cfg-h1', '24'); await p.waitForTimeout(250);
  await p.selectOption('#cfg-h0', '7'); await p.waitForTimeout(250);
  await p.locator('[data-cfg-open="cor"]').click(); await p.waitForTimeout(150);
  await p.locator('#cfg-colors [data-cfg-color="#10b981"]').click(); await p.waitForTimeout(300);
  const m3 = await p.evaluate(() => window.__nuvem.users.get('pessoa@teste.com').meta);
  ok(m3.faz_theme === '#10b981' && JSON.stringify(m3.faz_hours) === '[7,24]', 'voltou pro verde, 07:00 às 24:00');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.getElementById('modal-cfg').classList.contains('hidden')), 'Esc fecha');
  }

  { // V40.55.0 (bloco próprio)
  console.log('\nV40.55.0) Fundo dos quadros e (V40.56.0) da agenda (Configurações → Aparência):');
  await p.locator('#tab-listas').click(); await p.waitForTimeout(250);
  await p.locator('#btn-cfg').click(); await p.waitForTimeout(250);
  await p.locator('[data-cfg-open="cor"]').click(); await p.waitForTimeout(150);
  const ap = await p.evaluate(() => {
    const m = document.querySelector('#modal-cfg > div').getBoundingClientRect(), t = [...document.querySelectorAll('#cfg-board-bgs .bbg-tile')];
    const r0 = t[0].getBoundingClientRect(), r4 = t[4].getBoundingClientRect(), r5 = t[5].getBoundingClientRect();
    return { titulo: document.querySelector('[data-cfg-sec="cor"] .cfg-sec-t').textContent, dentro: m.top >= 0 && m.bottom <= innerHeight, n: t.length, linhas: Math.abs(r0.top - r4.top) < 1 && r5.top > r0.bottom, w: Math.round(r0.width), h: Math.round(t[0].querySelector('.bbg-prev').getBoundingClientRect().height), nomes: t.every((b) => { const n = b.querySelector('.bbg-name'); return n.scrollWidth <= n.clientWidth + 1; }) };
  });
  ok(ap.titulo === 'Aparência' && ap.dentro && ap.n === 10 && ap.linhas && ap.nomes, `Aparência: o fundo em 2 linhas de 5 quadrinhos (${ap.w}×${ap.h} px), os nomes inteiros, tudo dentro da janela`);
  await foto(p, 'pc-aparencia-fundo.png');
  await p.locator('#cfg-board-bgs [data-cfg-bbg="#0079bf"]').click(); await p.waitForTimeout(400);
  const mf = await p.evaluate(() => window.__nuvem.users.get('pessoa@teste.com').meta);
  ok(mf.faz_board_bg === '#0079bf' && mf.faz_board_at > 0 && /fundo Azul$/.test(await p.evaluate(() => document.getElementById('cfg-s-cor').textContent)), 'clicou no Azul: gravou na conta e o tópico diz "fundo Azul"');
  await foto(p, 'pc-aparencia-fundo-azul.png');
  await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  const fundo = () => p.evaluate(() => {
    const v = document.getElementById('view-board'), hd = v.querySelector('header');
    const on = document.querySelector('#qb-bar .qb-tab-wrap.on'), nova = document.getElementById('btn-new-list'), col = document.querySelector('#columns section.col'), qn = document.querySelector('#qb-bar .qb-new');
    return { bg: getComputedStyle(v).backgroundColor, topo: getComputedStyle(hd).backgroundColor, abaOn: on && getComputedStyle(on).backgroundColor, abaOnTxt: on && getComputedStyle(on.querySelector('.qb-tab')).color, novoQuadro: qn && getComputedStyle(qn).color, novaTxt: nova && getComputedStyle(nova).color, col: col && getComputedStyle(col).backgroundColor };
  });
  let fv = await fundo();
  ok(fv.bg === 'rgb(0, 121, 191)' && fv.topo === 'rgb(255, 255, 255)' && fv.col === 'rgb(250, 250, 250)', `a aba Quadros fica azul (${fv.bg}); o topo continua branco e as listas claras`);
  ok(fv.abaOn === 'rgb(255, 255, 255)' && fv.abaOnTxt === 'rgb(24, 24, 27)' && fv.novoQuadro === 'rgb(255, 255, 255)' && fv.novaTxt === 'rgb(255, 255, 255)', 'a aba do quadro aberto fica branca (letra escura); o "Novo quadro" e o "Nova lista" com letra branca');
  await foto(p, 'pc-quadros-fundo-azul.png');
  // V40.56.0: a Agenda com o mesmo fundo. Semana: os dias claros por cima e o nome da semana branco; Dia: a régua branca
  await p.locator('#tab-agenda').click(); await p.waitForTimeout(300);
  if (await p.evaluate(() => !document.querySelector('.ag-view[data-view="week"]').classList.contains('on'))) { await p.locator('.ag-view[data-view="week"]').click(); await p.waitForTimeout(300); }
  const agenda = () => p.evaluate(() => {
    const v = document.getElementById('view-board'), col = document.querySelector('#ag-cols > section'), hr = document.querySelector('#ag-timeline > span.text-zinc-400') || document.querySelector('#ag-timeline .ag-cline'), ln = document.querySelector('#ag-timeline > .border-t');
    return { bg: getComputedStyle(v).backgroundColor, titulo: getComputedStyle(document.getElementById('ag-cal-btn')).color, col: col && getComputedStyle(col).backgroundColor, hora: hr && getComputedStyle(hr).color, linha: ln && getComputedStyle(ln).borderTopColor, dica: getComputedStyle(document.getElementById('ag-tip')).color };
  });
  let ag = await agenda();
  ok(ag.bg === 'rgb(0, 121, 191)' && ag.titulo === 'rgb(255, 255, 255)' && ag.col === 'rgb(250, 250, 250)', `na Agenda, o mesmo fundo (V40.56.0): Semana azul (${ag.bg}), o nome da semana branco e os dias claros por cima`);
  await foto(p, 'pc-agenda-fundo-azul-semana.png');
  await p.locator('.ag-view[data-view="day"]').click(); await p.waitForTimeout(400);
  ag = await agenda();
  ok(ag.bg === 'rgb(0, 121, 191)' && ag.hora === 'rgba(255, 255, 255, 0.82)' && (ag.linha === null || ag.linha === 'rgba(255, 255, 255, 0.2)') && ag.dica === 'rgba(255, 255, 255, 0.82)', `no Dia, a régua (horas ${ag.hora}, linhas ${ag.linha || 'compactadas'}) e a dica ficam claras`);
  await foto(p, 'pc-agenda-fundo-azul-dia.png');
  await p.locator('.ag-view[data-view="week"]').click(); await p.waitForTimeout(300);
  await p.locator('#tab-notas').click(); await p.waitForTimeout(300);
  fv = await fundo();
  ok(fv.bg === 'rgba(0, 0, 0, 0)', 'nas Notas: sem o fundo (' + fv.bg + ')');
  await p.locator('#tab-listas').click(); await p.waitForTimeout(300);
  ok((await fundo()).bg === 'rgb(0, 121, 191)', 'de volta nos Quadros: azul');
  await p.locator('#btn-cfg').click(); await p.waitForTimeout(250);
  await p.locator('[data-cfg-open="cor"]').click(); await p.waitForTimeout(150);
  await p.locator('#cfg-board-bgs [data-cfg-bbg=""]').click(); await p.waitForTimeout(400);
  await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  const mp = await p.evaluate(() => window.__nuvem.users.get('pessoa@teste.com').meta);
  fv = await fundo();
  ok(mp.faz_board_bg === '' && fv.bg === 'rgba(0, 0, 0, 0)' && fv.abaOn !== 'rgb(255, 255, 255)', 'Padrão: a aba Quadros volta pro cinza de sempre (e a aba aberta, pra cor do app)');
  await p.locator('#tab-agenda').click(); await p.waitForTimeout(300);
  ag = await agenda();
  ok(ag.bg === 'rgba(0, 0, 0, 0)' && ag.titulo !== 'rgb(255, 255, 255)', 'e a Agenda também (o nome da semana volta a ser escuro)');
  await p.locator('#tab-listas').click(); await p.waitForTimeout(300);
  const volta = (process.env.FUNDO || '').toLowerCase(); // FUNDO=#rrggbb (apoio.js): o resto das telas continua com ele
  if (/^#[0-9a-f]{6}$/.test(volta)) {
    await p.locator('#btn-cfg').click(); await p.waitForTimeout(250);
    await p.locator('[data-cfg-open="cor"]').click(); await p.waitForTimeout(150);
    await p.evaluate((c) => { const b = document.querySelector('#cfg-board-bgs [data-cfg-bbg="' + c + '"]'); if (b) b.click(); }, volta); await p.waitForTimeout(400);
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  }
  }

  { // V40.33.0 (bloco próprio)
  console.log('\nV) Mudar a lista de lugar arrastando pelo título (V40.33.0):');
  await p.keyboard.press('Escape'); await p.locator('#tab-listas').click(); await p.waitForTimeout(300);
  if (await p.evaluate(() => document.getElementById('columns').classList.contains('zoomed'))) { await p.locator('#zoom-reset').click(); await p.waitForTimeout(300); }
  await p.evaluate(() => { document.getElementById('board').scrollLeft = 0; }); await p.waitForTimeout(100);
  const nomes = () => p.evaluate(() => [...document.querySelectorAll('#columns > section.col h2')].map((h) => h.textContent).join(','));
  const pos = (n) => p.evaluate(([uid, n]) => window.__nuvem.alive('listas', uid).find((l) => l.name === n).position, [UID, n]);
  const N0 = await nomes();
  ok(N0 === 'ALFA,BETA,GAMA,DELTA,OMEGA', 'listas: ' + N0);
  const cabeca = (n) => p.locator('#columns > section.col', { has: p.locator('h2', { hasText: new RegExp('^' + n + '$') }) }).locator(':scope > header');
  const meioDe = (n) => p.evaluate((n) => { const s = [...document.querySelectorAll('#columns > section.col')].find((c) => c.querySelector('h2').textContent === n), r = s.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 20, l: r.left, r: r.right }; }, n);
  ok(await p.evaluate(() => getComputedStyle(document.querySelector('#columns > section.col > header')).cursor) === 'grab', 'o mouse em cima do título vira a "mãozinha" de arrastar');
  const hb = await cabeca('ALFA').boundingBox(), gm = await meioDe('GAMA');
  const [pg, pd] = [await pos('GAMA'), await pos('DELTA')];
  await p.mouse.move(hb.x + 40, hb.y + 14); await p.mouse.down(); await p.mouse.move(hb.x + 70, hb.y + 30, { steps: 4 }); await p.waitForTimeout(200);
  await p.mouse.move(gm.x + 60, gm.y + 200, { steps: 12 }); await p.mouse.move(gm.x + 62, gm.y + 201); await p.mouse.move(gm.x + 63, gm.y + 202); await p.waitForTimeout(150);
  const meio = await p.evaluate(() => { const l = document.getElementById('col-drop'), src = document.querySelector('section.col.col-dragging'); const lr = l && l.getBoundingClientRect(); const cs = [...document.querySelectorAll('#columns > section.col')].map((c) => c.getBoundingClientRect()); return { linha: !!l, x: lr ? lr.left + lr.width / 2 : 0, h: lr ? lr.height : 0, top: lr ? lr.top : 0, src: src && src.querySelector('h2').textContent, op: src ? getComputedStyle(src).opacity : '', vao: [cs[2].right, cs[3].left], topo: cs[0].top, deitada: document.querySelectorAll('.drop-line').length, arq: getComputedStyle(document.getElementById('drop-archive')).display }; });
  ok(meio.linha && meio.src === 'ALFA' && meio.op === '0.35' && meio.x > meio.vao[0] && meio.x < meio.vao[1] && Math.abs(meio.top - meio.topo) < 2 && meio.h > 150, `arrastando ALFA pelo título: ALFA fica apagada e uma linha em pé (${Math.round(meio.h)}px) marca o vão entre GAMA e DELTA`);
  ok(meio.deitada === 0 && meio.arq === 'none', 'sem a linha deitada dos cartões e sem o campo de arquivar (lista não arquiva)');
  await foto(p, 'pc-lista-arrastando.png');
  await solta();
  ok(await nomes() === 'BETA,GAMA,ALFA,DELTA,OMEGA' && await pos('ALFA') === (pg + pd) / 2, 'soltou: ALFA foi pra entre GAMA e DELTA (na tela e na nuvem, posição no meio das duas)');
  ok(await p.evaluate(() => !document.getElementById('col-drop') && !document.querySelector('.col-dragging') && document.getElementById('modal-task').classList.contains('hidden')), 'sem linha, sem lista apagada, nenhum cartão abriu');
  ok(await p.evaluate(() => document.getElementById('btn-undo').title) === 'Desfazer: Lista mudou de lugar (Ctrl+Z)', 'botão ↶: "Desfazer: Lista mudou de lugar"');
  await foto(p, 'pc-lista-depois.png');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(500);
  ok(await nomes() === N0, 'Ctrl+Z: volta a ordem');
  // pra última posição, passando do meio da última (o quadro rolado até o fim, pra OMEGA aparecer inteira)
  await p.evaluate(() => { const b = document.getElementById('board'); b.scrollLeft = b.scrollWidth; }); await p.waitForTimeout(150);
  const hb2 = await cabeca('DELTA').boundingBox(), om = await meioDe('OMEGA');
  await p.mouse.move(hb2.x + 40, hb2.y + 14); await p.mouse.down(); await p.mouse.move(hb2.x + 70, hb2.y + 30, { steps: 4 }); await p.waitForTimeout(200);
  await p.mouse.move(om.x + 40, om.y + 150, { steps: 14 }); await p.mouse.move(om.x + 42, om.y + 151); await p.mouse.move(om.x + 43, om.y + 152); await p.waitForTimeout(250);
  await solta();
  const nf = await nomes();
  ok(nf === 'ALFA,BETA,GAMA,OMEGA,DELTA', 'passando do meio da última: DELTA vai pro fim (' + nf + ')');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(500);
  // Esc no meio: nada muda
  const hb3 = await cabeca('GAMA').boundingBox();
  await p.mouse.move(hb3.x + 40, hb3.y + 14); await p.mouse.down(); await p.mouse.move(hb3.x + 70, hb3.y + 30, { steps: 4 }); await p.waitForTimeout(150);
  await p.mouse.move(60, hb3.y + 200, { steps: 10 }); await p.waitForTimeout(150);
  await p.keyboard.press('Escape'); await p.mouse.up(); await p.waitForTimeout(300);
  ok(await nomes() === N0 && await p.evaluate(() => !document.getElementById('col-drop') && !document.querySelector('.col-dragging')), 'Esc no meio do arraste: nada muda e a tela fica limpa');
  // clique no título só (sem arrastar) não faz nada; 3 pontinhos continuam abrindo o menu
  await cabeca('DELTA').locator('h2').click(); await p.waitForTimeout(200);
  ok(await nomes() === N0 && await p.evaluate(() => !document.querySelector('body > div.fixed.z-40.w-52') && document.getElementById('modal-task').classList.contains('hidden')), 'clicar no título sem arrastar não muda nada');
  await cabeca('BETA').locator('.col-menu-btn').click(); await p.waitForTimeout(200);
  const mn = await p.evaluate(() => { const m = document.querySelector('body > div.fixed.z-40.w-52'); if (!m) return null; const r = m.getBoundingClientRect(); return { itens: [...m.querySelectorAll('button')].map((b) => b.innerText.trim() + (b.disabled ? '(off)' : '')), dentro: r.right <= innerWidth && r.bottom <= innerHeight }; });
  ok(!!mn && mn.itens.join('|') === 'Renomear lista|Mover pra esquerda|Mover pra direita|Mudar de quadro…|Apagar lista' && mn.dentro, 'menu da lista: Renomear | Mover pra esquerda | Mover pra direita | Mudar de quadro… (V40.48.0; era o Compartilhar da V40.47.0) | Apagar');
  await foto(p, 'pc-lista-menu.png');
  await p.locator('body > div.fixed.z-40.w-52 [data-act="right"]').click(); await p.waitForTimeout(400);
  ok(await nomes() === 'ALFA,GAMA,BETA,DELTA,OMEGA', 'Mover pra direita: BETA passa GAMA');
  await cabeca('ALFA').locator('.col-menu-btn').click(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelector('body > div.fixed.z-40.w-52 [data-act="left"]').disabled), 'na primeira lista, "Mover pra esquerda" fica apagado');
  await p.keyboard.press('Escape'); await p.mouse.click(700, 860); await p.waitForTimeout(150);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(500);
  ok(await nomes() === N0, 'Ctrl+Z: volta');
  // arrastar cartão continua igual (pelo cartão não arrasta a lista)
  const card = await p.locator('#columns > section.col').nth(1).locator('.card').first();
  const cid = await card.getAttribute('data-id'), cbx = await card.boundingBox(), alvo = await p.locator('#columns > section.col').nth(3).locator('.col-list').boundingBox();
  await p.mouse.move(cbx.x + 60, cbx.y + 20); await p.mouse.down(); await p.mouse.move(cbx.x + 90, cbx.y + 60, { steps: 4 }); await p.waitForTimeout(200);
  const durante = await p.evaluate(() => ({ lista: !!document.querySelector('.col-dragging'), linhaLista: !!document.getElementById('col-drop') }));
  await p.mouse.move(alvo.x + 100, alvo.y + 40, { steps: 10 }); await p.mouse.move(alvo.x + 102, alvo.y + 41); await p.mouse.move(alvo.x + 103, alvo.y + 42); await p.waitForTimeout(150);
  await solta();
  const foi = await p.evaluate(([uid, id]) => window.__nuvem.get('tarefas', uid, id).column_id, [UID, cid]);
  ok(!durante.lista && !durante.linhaLista && foi === await p.locator('#columns > section.col').nth(3).getAttribute('data-col') && await nomes() === N0, 'arrastar um cartão continua levando só o cartão pra outra lista (as listas ficam no lugar)');
  }

  console.log('\nW) Meta ligada no cartão e o gráfico da meta (V40.34.0):');
  await p.keyboard.press('Escape'); await p.locator('#tab-listas').click(); await p.waitForTimeout(300);
  const c0 = await p.evaluate(() => { document.getElementById('board').scrollLeft = 0; return document.querySelector('#columns > section.col .card').dataset.id; });
  await p.locator(`.card[data-id="${c0}"]`).click({ position: { x: 30, y: 14 } }); await p.waitForTimeout(250);
  const gsel = await p.evaluate(() => { const w = document.getElementById('f-goal-wrap'), s = document.getElementById('f-goal'), r = document.querySelector('#modal-task > div').getBoundingClientRect();
    return { vis: !w.classList.contains('hidden') && w.getBoundingClientRect().height > 0, opts: [...s.options].map((o) => o.textContent.trim()), cabe: r.top >= 0 && r.bottom <= innerHeight }; });
  ok(gsel.vis && gsel.opts[0] === 'Nenhuma' && gsel.opts.length >= 4 && gsel.cabe, 'cartão da Lista: o campo "Meta" aparece ("Nenhuma" + ' + (gsel.opts.length - 1) + ' metas) e a janela cabe na tela');
  const gid = await p.evaluate(() => { const s = document.getElementById('f-goal'); return [...s.options].find((o) => o.value).value; });
  await p.selectOption('#f-goal', gid); await p.waitForTimeout(100);
  await p.evaluate(() => { const s = document.getElementById('f-goal'); s.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(100);
  await foto(p, 'pc-meta-no-cartao.png');
  await p.locator('#f-save').click(); await p.waitForTimeout(500);
  const gfoi = await p.evaluate(([uid, id]) => ({ nuvem: window.__nuvem.get('tarefas', uid, id).goal_id, selo: !!document.querySelector(`.card[data-id="${id}"] .goal-badge`) }), [UID, c0]);
  ok(gfoi.nuvem === gid && gfoi.selo, 'Salvar: a meta vai pra nuvem (goal_id) e o selo aparece no cartão');
  await p.locator('#tab-metas').click(); await p.waitForTimeout(400);
  await p.locator(`#mt-sections [data-goal="${gid}"] h3, #mt-sections [data-goal="${gid}"] .mt-title`).first().click().catch(async () => { await p.evaluate((id) => document.querySelector(`#mt-sections [data-goal="${id}"]`).click(), gid); });
  await p.waitForTimeout(300);
  const gch = await p.evaluate(() => { const m = document.getElementById('modal-goal'), w = document.getElementById('mt-f-chart-wrap'), r = m.querySelector(':scope > div').getBoundingClientRect(), bars = w.querySelectorAll('[data-goal-bar]');
    return { aberta: !m.classList.contains('hidden'), vis: !w.classList.contains('hidden') && w.getBoundingClientRect().height > 60, barras: bars.length, cabe: r.top >= 0 && r.bottom <= innerHeight, vaza: [...w.querySelectorAll('*')].some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible') || w.scrollWidth > w.clientWidth + 1 }; });
  ok(gch.aberta && gch.vis && (gch.barras === 7 || gch.barras === 8 || gch.barras === 6) && gch.cabe && !gch.vaza, 'abrir a meta: o gráfico aparece em cima (' + gch.barras + ' barras), sem vazar, e a janela cabe na tela');
  await foto(p, 'pc-meta-grafico.png');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);

  {
  console.log('\nX) Busca na agenda (V40.35.0):');
  await p.keyboard.press('Escape'); await p.locator('#tab-agenda').click(); await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.querySelector('.ag-view[data-view="week"]'); if (b) b.click(); document.getElementById('ag-today').click(); }); await p.waitForTimeout(250);
  await p.evaluate((uid) => {
    const s = window.__nuvem;
    s.insert('blocos', uid, { id: 'f_bx1', date: '2026-11-21', start_min: 480, duration: 5, title: 'CONSULTA PROTOCOLOS', type: 'focus', theme: 'focus', microblocks: [], completed: false,
      cards: [{ id: 'cd_1', title: 'ASSUNTA', done: false, microblocks: [] }, { id: 'cd_2', title: 'LUCAS ESPERANÇA', done: false, microblocks: [{ title: 'ligar no cartório', done: false }] }, { id: 'cd_3', title: 'DESM LUCAS', done: true, microblocks: [] }, { id: 'cd_4', title: 'DALTON', done: false, microblocks: [] }] });
    s.insert('blocos', uid, { id: 'f_bx2', date: '2026-11-21', start_min: 490, duration: 30, title: 'GEO ADÃO', type: 'focus', theme: 'focus', microblocks: [{ title: 'Conferir matrícula do Lucas', done: false }, { title: 'Memorial', done: true }], completed: false });
    s.insert('blocos', uid, { id: 'f_bx3', date: '2026-11-10', start_min: 600, duration: 60, title: 'Reunião com Lucas', type: 'past', theme: 'focus', microblocks: [], completed: true });
  }, UID);
  await p.waitForTimeout(500);
  const linha = async () => p.evaluate(() => {
    const bar = document.getElementById('ag-prev').parentNode, br = bar.getBoundingClientRect(), s = document.getElementById('ag-search-wrap').getBoundingClientRect();
    const v = document.querySelector('.ag-view[data-view="week"]').parentNode.getBoundingClientRect(), r = document.getElementById('ag-rep').getBoundingClientRect(), pv = document.getElementById('ag-prev').getBoundingClientRect();
    return { alt: Math.round(br.height), uma: [s, v, r].every((x) => Math.abs(x.top + x.height / 2 - (pv.top + pv.height / 2)) < 3), dentro: v.right <= br.right + 1 && s.width >= 150, larg: Math.round(s.width) };
  });
  const larg = [1440, 1280, 1100, 1024], res = [];
  for (const lw of larg) { await p.setViewportSize({ width: lw, height: 820 }); await p.waitForTimeout(200); res.push(await linha()); if (lw === 1024) await foto(p, 'pc-busca-barra-1024.png'); }
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(250);
  ok(res.every((x) => x.uma && x.dentro && x.alt === res[0].alt), 'o campo de busca cabe na mesma linha da barra de 1024 a 1440 px (' + res.map((x, i) => larg[i] + ': ' + x.larg + ' px').join(', ') + ')');
  await p.locator('#ag-search').click(); await p.keyboard.type('lucas', { delay: 25 }); await p.waitForTimeout(250);
  const pn = await p.evaluate(() => { const b = document.getElementById('ag-sres'), r = b.getBoundingClientRect(); return { vis: !b.classList.contains('hidden'), n: b.querySelectorAll('.ag-sres-row').length, cabe: r.right <= innerWidth && r.bottom <= innerHeight && r.left >= 0, marks: b.querySelectorAll('mark').length, cima: document.elementFromPoint(r.left + 40, r.top + 60).closest('#ag-sres') !== null }; });
  ok(pn.vis && pn.n === 3 && pn.marks === 4 && pn.cabe && pn.cima, 'digitou "lucas": painel com 3 blocos (nome, cartões da sublista e checklist), as 4 vezes marcadas, por cima da agenda e dentro da tela' + (pn.vis && pn.n === 3 && pn.marks === 4 && pn.cabe && pn.cima ? '' : ' ' + JSON.stringify(pn)));
  await foto(p, 'pc-busca.png');
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('modal-task').classList.contains('hidden') && document.getElementById('f-title').value === 'GEO ADÃO'), 'seta pra baixo + Enter (teclado de verdade): abre o 2º (GEO ADÃO)');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.getElementById('modal-task').classList.contains('hidden') && !document.getElementById('ag-sres').classList.contains('hidden')), 'Esc fecha o bloco e a busca continua aberta');
  await p.locator('#ag-sres .ag-sres-row').nth(2).click(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('modal-task').classList.contains('hidden') && document.getElementById('f-title').value === 'Reunião com Lucas' && /10 a 16 de nov/.test(document.getElementById('ag-label').textContent)), 'clique (mouse de verdade) num de outra semana: abre o bloco e a Agenda vai até ele (a Semana a partir do dia dele, 10/11)');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  await p.locator('#ag-sres .ag-sres-day[data-sday="2026-11-21"]').click(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('ag-sres').classList.contains('hidden') && document.querySelector('.ag-view[data-view="day"]').classList.contains('on') && /21 de novembro/.test(document.getElementById('ag-label').textContent)), '"Ver o dia": abre o sábado 21 na visão Dia');
  await foto(p, 'pc-busca-dia.png');
  await p.locator('#ag-search').click(); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.getElementById('ag-search').value === '' && document.getElementById('ag-sres').classList.contains('hidden')), 'Esc no campo limpa a busca');
  await p.evaluate(() => { const b = document.querySelector('.ag-view[data-view="week"]'); if (b) b.click(); }); await p.waitForTimeout(150);
  }

  {
  console.log('\nY) Repetir bloco e os 3 pontinhos na visão Dia (V40.36.0):');
  await p.keyboard.press('Escape'); await p.locator('#tab-agenda').click(); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('.ag-view[data-view="week"]').click(); document.getElementById('ag-today').click(); }); await p.waitForTimeout(250);
  const alvo = await p.evaluate(() => { const c = document.querySelector('#ag-cols .ag-list[data-day="2026-11-17"] [data-block]'); c.scrollIntoView({ block: 'center' }); const b = window.__nuvem.get('blocos', document.body.dataset.uid || '', c.dataset.block); return c.dataset.block; });
  const titulo = await p.evaluate((id) => document.querySelector('#ag-cols [data-block="' + id + '"]').querySelector('.font-semibold, .ag-title, p, span').textContent, alvo);
  await p.locator('#ag-cols [data-block="' + alvo + '"]').hover(); await p.waitForTimeout(150);
  const vis = await p.evaluate((id) => getComputedStyle(document.querySelector('#ag-cols [data-block="' + id + '"] [data-more]')).opacity, alvo);
  await p.locator('#ag-cols [data-block="' + alvo + '"] [data-more]').click(); await p.waitForTimeout(200);
  const itens = await p.evaluate(() => [...document.querySelectorAll('body > div[role="menu"] button')].map((b) => b.textContent.trim()).join('|'));
  ok(vis === '1' && itens === 'Duplicar|Repetir…|Arquivar|Apagar', 'Semana: passando o mouse aparecem os 3 pontinhos; o menu tem "Repetir…" (' + itens + ')');
  await p.locator('body > div[role="menu"] [data-act="rpt"]').click(); await p.waitForTimeout(250);
  const jan = await p.evaluate(() => { const box = document.querySelector('#modal-rpt > div').getBoundingClientRect(); return { aberta: !document.getElementById('modal-rpt').classList.contains('hidden'), cabe: box.top >= 0 && box.bottom <= innerHeight, dias: document.querySelectorAll('#rpt-days li').length, ok: document.getElementById('rpt-ok').textContent }; });
  ok(jan.aberta && jan.cabe && jan.dias === 5 && /^Criar \d+ cópias?$/.test(jan.ok), 'a janela "Repetir bloco" abre inteira na tela, com os 5 dias (' + jan.ok + ')');
  await foto(p, 'pc-repetir.png');
  await p.locator('#rpt-every [data-rpt="week"]').click(); await p.waitForTimeout(100);
  await p.locator('#rpt-n').click({ clickCount: 3 }); await p.keyboard.type('3'); await p.waitForTimeout(150);
  const sem = await p.evaluate(() => [document.querySelectorAll('#rpt-days li').length, document.getElementById('rpt-ok').textContent]);
  ok(sem[0] === 3, 'Toda semana + digitar 3 (teclado de verdade): 3 semanas na lista (' + sem[1] + ')');
  const n0 = await p.evaluate((uid) => [...window.__nuvem.tables.blocos.values()].filter((r) => r.user_id === uid && !r.deleted).length, UID);
  await p.locator('#rpt-ok').click(); await p.waitForTimeout(500);
  const n1 = await p.evaluate((uid) => [...window.__nuvem.tables.blocos.values()].filter((r) => r.user_id === uid && !r.deleted).length, UID);
  const criadas = Number((sem[1].match(/\d+/) || [0])[0]);
  ok(n1 - n0 === criadas && criadas >= 1 && await p.evaluate(() => document.getElementById('modal-rpt').classList.contains('hidden')), 'Criar: ' + (n1 - n0) + ' blocos novos na nuvem e a janela fecha');
  // visão Dia
  await p.evaluate(() => document.querySelector('.ag-day-btn[data-day="2026-11-17"]').click()); await p.waitForTimeout(300);
  const dia = await p.evaluate(() => { const c = document.querySelector('#ag-timeline [data-block]'); c.scrollIntoView({ block: 'center' }); return c.dataset.block; });
  await p.waitForTimeout(150);
  await p.locator('#ag-timeline [data-block="' + dia + '"]').hover(); await p.waitForTimeout(150);
  const dots = await p.evaluate((id) => { const b = document.querySelector('#ag-timeline [data-block="' + id + '"] [data-more]'), r = b.getBoundingClientRect(), c = b.closest('[data-block]').getBoundingClientRect(); return { op: getComputedStyle(b).opacity, dentro: r.right <= c.right + 1 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1, st: (window.__nuvem.get('blocos', Object.keys(window.__nuvem.tables.blocos.keys ? {} : {})[0], id) || {}).start_min }; }, dia);
  const st0 = await p.evaluate(([uid, id]) => window.__nuvem.get('blocos', uid, id).start_min, [UID, dia]);
  const bx = await p.locator('#ag-timeline [data-block="' + dia + '"] [data-more]').boundingBox();
  await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await p.mouse.move(bx.x + bx.width / 2, bx.y + 70, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(300);
  const st1 = await p.evaluate(([uid, id]) => window.__nuvem.get('blocos', uid, id).start_min, [UID, dia]);
  ok(dots.op === '1' && dots.dentro && st1 === st0, 'Dia: passando o mouse aparecem os 3 pontinhos dentro do bloco; segurar e puxar por eles não arrasta o bloco');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  await p.locator('#ag-timeline [data-block="' + dia + '"]').hover(); await p.waitForTimeout(100);
  await p.locator('#ag-timeline [data-block="' + dia + '"] [data-more]').click(); await p.waitForTimeout(200);
  const itensDia = await p.evaluate(() => [...document.querySelectorAll('body > div[role="menu"] button')].map((b) => b.textContent.trim()).join('|'));
  ok(itensDia === 'Duplicar|Repetir…|Arquivar|Apagar', 'Dia: clicar nos 3 pontinhos abre o mesmo menu');
  await foto(p, 'pc-dia-3-pontinhos.png');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  await p.evaluate(() => document.querySelector('.ag-view[data-view="week"]').click()); await p.waitForTimeout(150);
  }

  {
  console.log('\nZ) Visão Dia: o cartão sai da sublista arrastando e o bloco entra nela (V40.40.0):');
  const DZ = '2026-12-09'; // quarta, sem nada nos dados de teste
  await p.evaluate(([uid, dz]) => {
    const n = window.__nuvem, base = { type: 'focus', theme: 'focus', tag_id: null, microblocks: [], completed: false, was_delayed: false, linked_note_ids: [], color: null, archived: false, deleted: false, date: dz };
    n.insert('blocos', uid, Object.assign({}, base, { id: 'f_dz1', start_min: 540, duration: 60, title: 'Pendências', cards: [{ id: 'cd_z1', title: 'Ligar pro cartório', done: false, microblocks: [], duration: 30 }, { id: 'cd_z2', title: 'Pagar boleto', done: false, microblocks: [] }] }));
    n.insert('blocos', uid, Object.assign({}, base, { id: 'f_dzb', start_min: 660, duration: 15, title: 'Bloco solto' }));
    n.insert('blocos', uid, Object.assign({}, base, { id: 'f_dz2', start_min: 690, duration: 60, title: 'Tarde', cards: [{ id: 'cd_z9', title: 'Revisar orçamento', done: false, microblocks: [] }] }));
  }, [UID, DZ]);
  await p.evaluate(() => { document.querySelector('.ag-view[data-view="week"]').click(); document.getElementById('ag-today').click(); for (let i = 0; i < 21; i++) document.getElementById('ag-next').click(); }); // (V40.53.2: um dia por clique) await p.waitForTimeout(300);
  await p.evaluate((dz) => document.querySelector('#ag-cols .ag-day-btn[data-day="' + dz + '"]').click(), DZ); await p.waitForTimeout(300);
  await p.evaluate(() => { document.getElementById('ag-day').scrollTop = (9 * 60 - 7 * 60) * 3.2 - 40; }); await p.waitForTimeout(150);
  await p.evaluate(() => { const x = document.getElementById('undo-pill-x'); if (!document.getElementById('undo-pill').classList.contains('hidden')) x.click(); }); // a foto sem o aviso da seção anterior
  const yOf = (min) => p.evaluate((m) => document.getElementById('ag-timeline').getBoundingClientRect().top + (m - 420) * 3.2 + 2, min);
  const rowBox = (cid) => p.evaluate((cid) => { const r = document.querySelector('#ag-timeline [data-sub-open][data-card="' + cid + '"]').getBoundingClientRect(); return { x: r.x + Math.min(40, r.width / 2), y: r.y + r.height / 2 }; }, cid);
  const cards = (id) => p.evaluate(([uid, id]) => window.__nuvem.get('blocos', uid, id).cards.map((c) => c.id), [UID, id]);
  // cartão → horário livre
  let rb = await rowBox('cd_z1'), y1 = await yOf(630);
  await p.mouse.move(rb.x, rb.y); await p.mouse.down();
  await p.mouse.move(rb.x + 10, rb.y + 20, { steps: 4 }); await p.mouse.move(rb.x + 10, y1, { steps: 8 });
  const meio = await p.evaluate(() => { const l = document.querySelector('#ag-timeline .ag-land'), g = document.querySelector('.ag-sub-ghost'); return { land: l && l.textContent, bad: l && l.classList.contains('bad'), ghost: !!g && getComputedStyle(g).position === 'fixed' }; });
  ok(meio.land === '10:30–11:00' && !meio.bad && meio.ghost, 'mouse de verdade: a cópia anda com o mouse e o tracejado mostra "' + meio.land + '"');
  await foto(p, 'pc-dia-cartao-saindo.png');
  await solta();
  const z1 = await p.evaluate(([uid, dz]) => window.__nuvem.alive('blocos', uid).filter((b) => b.date === dz && b.title === 'Ligar pro cartório').map((b) => [b.start_min, b.duration]), [UID, DZ]);
  ok(z1.length === 1 && z1[0][0] === 630 && z1[0][1] === 30 && !(await cards('f_dz1')).includes('cd_z1') && !(await cartaoAberto()), 'soltou: virou bloco às 10:30 (30 min), saiu da sublista e nada abriu');
  // cartão → outra sublista
  rb = await rowBox('cd_z2'); const y2 = await yOf(720);
  await p.mouse.move(rb.x, rb.y); await p.mouse.down();
  await p.mouse.move(rb.x + 10, rb.y + 20, { steps: 4 }); await p.mouse.move(rb.x + 10, y2, { steps: 8 });
  ok(await p.evaluate(() => document.querySelector('#ag-timeline [data-block="f_dz2"]').classList.contains('ag-sub-over')), 'em cima da outra sublista: ela acende');
  await solta();
  ok((await cards('f_dz2')).includes('cd_z2') && !(await cards('f_dz1')).includes('cd_z2'), 'soltou: o cartão mudou de sublista');
  // bloco → sublista
  const bb = await caixa('f_dzb'), y3 = await yOf(715);
  await p.mouse.move(bb.x + 300, bb.y + 6); await p.mouse.down();
  await p.mouse.move(bb.x + 300, bb.y + 20, { steps: 4 }); await p.mouse.move(bb.x + 300, y3, { steps: 8 });
  const sobre = await p.evaluate(() => ({ over: document.querySelector('#ag-timeline [data-block="f_dz2"]').classList.contains('ag-sub-over'), meio: document.querySelector('#ag-timeline [data-block="f_dzb"]').classList.contains('ag-into-sub') }));
  ok(sobre.over && sobre.meio, 'bloco em cima da sublista: ela acende e ele fica meio transparente');
  await foto(p, 'pc-dia-bloco-entrando.png');
  await solta();
  ok(await p.evaluate((uid) => window.__nuvem.get('blocos', uid, 'f_dzb').deleted === true && window.__nuvem.get('blocos', uid, 'f_dz2').cards.some((c) => c.title === 'Bloco solto'), UID), 'soltou: o bloco virou cartão da sublista');
  await p.evaluate(() => document.querySelector('.ag-view[data-view="week"]').click()); await p.waitForTimeout(150);
  }

  {
  console.log('\nAA) Períodos (V40.41.0): em Configurações e no Novo bloco:');
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(150);
  await p.locator('#btn-cfg').click(); await p.waitForTimeout(250);
  const perRows = () => p.evaluate(() => [...document.querySelectorAll('#cfg-pers > div')].map((d) => [...d.querySelectorAll('span')].map((x) => x.textContent.trim()).join(' ')));
  await p.locator('[data-cfg-open="periodos"]').click(); await p.waitForTimeout(150); // V40.49.0: o tópico Períodos
  ok(JSON.stringify(await perRows()) === JSON.stringify(['Manhã 08:00 às 12:00', 'Meio-dia 12:00 às 13:00', 'Tarde 13:00 às 18:00', 'Noite 18:00 às 22:00']), 'conta sem períodos ainda: os 4 padrão do celular');
  ok(await p.evaluate(() => document.getElementById('cfg-per-box').classList.contains('hidden') && !document.getElementById('cfg-per-new').classList.contains('hidden')), 'V40.49.0: os campos do período novo escondidos até o "Adicionar período"');
  await foto(p, 'pc-periodos-lista.png');
  await p.locator('#cfg-per-new').click(); await p.waitForTimeout(150);
  await p.locator('#cfg-per-name').click(); await p.keyboard.type('Madrugada');
  await p.selectOption('[data-time-for="cfg-per-st"] .time-h', '0'); await p.selectOption('[data-time-for="cfg-per-en"] .time-h', '6');
  await p.selectOption('[data-time-for="cfg-per-en"] .time-m', '30');
  await p.locator('#cfg-per-add').click(); await p.waitForTimeout(400);
  const mp = await p.evaluate(() => window.__nuvem.users.get('pessoa@teste.com').meta);
  ok((mp.faz_periods || []).map((x) => x.name).join(',') === 'Manhã,Meio-dia,Tarde,Noite,Madrugada' && mp.faz_periods[4].end === '06:30', 'mouse e teclado de verdade: "Madrugada" 00:00 às 06:30 vai pra conta, junto com os 4');
  ok(await p.evaluate(() => document.getElementById('cfg-per-box').classList.contains('hidden') && document.getElementById('cfg-s-periodos').textContent === '5 períodos'), 'criou: os campos fecham e o tópico diz "5 períodos"');
  await p.locator('#cfg-per-new').click(); await p.waitForTimeout(150); // a caixa aberta, pra conferir que cabe
  const caixa = await p.evaluate(() => {
    const m = document.querySelector('#modal-cfg > div').getBoundingClientRect(), add = document.getElementById('cfg-per-add').getBoundingClientRect(), sc = document.querySelector('#modal-cfg .overflow-y-auto');
    sc.scrollTop = sc.scrollHeight;
    const add2 = document.getElementById('cfg-per-add').getBoundingClientRect();
    return { dentro: m.top >= 0 && m.bottom <= innerHeight, w: Math.round(m.width), h: Math.round(m.height), botao: add2.right <= m.right - 8 && add2.bottom <= m.bottom && add.width > 60 };
  });
  ok(caixa.dentro && caixa.botao, `a janela (${caixa.w}×${caixa.h}) cabe na tela e rola até o "Adicionar"`);
  await p.waitForTimeout(150);
  await foto(p, 'pc-periodos-config.png');
  // V40.41.0: Salvar backup (o download de verdade do navegador). V40.49.0: no tópico Backup
  await p.locator('#cfg-per-cancel').click();
  await p.locator('[data-cfg-open="backup"]').click(); await p.waitForTimeout(150);
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.locator('#cfg-backup').click()]);
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const bkMsg = await p.evaluate(() => document.getElementById('cfg-backup-msg').textContent);
  ok(/^faz-backup-\d{4}-\d{2}-\d{2}-\d{4}\.json$/.test(dl.suggestedFilename()) && bk.signature === 'faz-timeblock-backup' && JSON.parse(bk.data.tb_backlog_db).length === bk.summary.tarefas && bk.summary.tarefas > 0 && JSON.parse(bk.data.tb_periods_db).length === 5,
    'Salvar backup: o navegador baixa "' + dl.suggestedFilename() + '" (' + bk.summary.tarefas + ' tarefas, ' + bk.summary.blocos + ' blocos, os 5 períodos)');
  ok(bkMsg.startsWith('Salvo: ' + dl.suggestedFilename()), 'aviso na janela: "' + bkMsg + '"');
  await foto(p, 'pc-backup.png');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  await p.locator('#tab-agenda').click(); await p.waitForTimeout(200);
  await p.locator('#ag-new').click(); await p.waitForTimeout(250);
  const ch = await p.evaluate(() => [...document.querySelectorAll('#f-pers [data-per]')].map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent.replace(/\s+/g, ' ').trim(), w: r.width, vis: r.width > 0 && r.height > 0 }; }));
  ok(ch.length === 5 && ch.every((c) => c.vis) && ch[4].t === 'Madrugada 00:00–06:30', 'Novo bloco: os 5 períodos aparecem (' + ch.map((c) => c.t.split(' ')[0]).join(', ') + ')');
  await p.locator('#f-pers [data-per="p3"]').click(); await p.waitForTimeout(150);
  const f = await p.evaluate(() => ({ h: document.querySelector('[data-time-for="f-start"] .time-h').value, m: document.querySelector('[data-time-for="f-start"] .time-m').value, d: document.getElementById('f-dur').selectedOptions[0].text, ph: document.getElementById('f-title').placeholder, on: document.querySelector('#f-pers [data-per="p3"]').getAttribute('aria-pressed') }));
  ok(f.h === '13' && f.m === '0' && f.d === '5h' && f.ph === 'Tarde' && f.on === 'true', 'clicou em "Tarde": Início 13:00, Duração 5h, nome "Tarde" e o botão marcado');
  await foto(p, 'pc-periodos-novo-bloco.png');
  await p.locator('#f-cancel').click(); await p.waitForTimeout(150);
  await p.locator('#tab-listas').click(); await p.waitForTimeout(150);
  }

  {
  console.log('\nAB) Avisos dos compromissos em Configurações (V40.42.0):');
  await p.locator('#btn-cfg').click(); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.getElementById('cfg-s-avisos').textContent === 'Desligados'), 'V40.49.0: o tópico fechado diz "Desligados"');
  await p.locator('[data-cfg-open="avisos"]').click(); await p.waitForTimeout(150);
  const av = () => p.evaluate(() => {
    const m = document.querySelector('#modal-cfg > div').getBoundingClientRect(), sc = document.querySelector('#modal-cfg .overflow-y-auto');
    document.getElementById('cfg-av-min').scrollIntoView({ block: 'center' });
    const ch = [...document.querySelectorAll('#cfg-av-min [data-av-min]')].map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent, on: b.getAttribute('aria-checked') === 'true', dentro: r.left >= m.left && r.right <= m.right, dis: b.disabled }; });
    const bt = document.getElementById('cfg-av-btn'), br = bt.getBoundingClientRect(), te = document.getElementById('cfg-av-teste').getBoundingClientRect();
    return { tit: document.getElementById('cfg-av-tit').textContent, txt: document.getElementById('cfg-av-txt').textContent, btn: bt.classList.contains('hidden') ? '' : bt.textContent, btnDentro: br.right <= m.right - 8, teste: document.getElementById('cfg-av-teste').disabled, testeDentro: te.right <= m.right - 8 && te.width > 80, ch, rola: sc.scrollHeight > sc.clientHeight };
  });
  let a = await av();
  ok(a.tit === 'Desligados neste computador' && a.btn === 'Ligar' && a.teste && a.ch.map((c) => c.t).join(',') === 'Na hora,5 min,10 min,15 min,30 min' && a.ch.find((c) => c.on).t === '10 min', 'Chrome de verdade: "' + a.tit + '", botão "' + a.btn + '", os 5 tempos (10 min marcado) e o teste só depois de ligar');
  ok(a.btnDentro && a.testeDentro && a.ch.every((c) => c.dentro && !c.dis), 'tudo cabe na janela (botões e os 5 tempos clicáveis)');
  const sw = await p.evaluate(() => navigator.serviceWorker.getRegistration('./').then((r) => !!r));
  ok(!sw, 'abrir Configurações não registra o service worker no computador (só ao ligar)');
  await foto(p, 'pc-avisos-desligados.png');
  // a cara de "ligados" (ligar de verdade precisa do serviço de push, que o Chrome do teste não tem)
  await p.evaluate(() => { window.__av = FazAvisos.estado; FazAvisos.estado = () => ({ suporte: 'ok', permissao: 'granted', on: true, minutos: 15 }); document.getElementById('btn-cfg').click(); });
  await p.locator('#cfg-close').click(); await p.waitForTimeout(150);
  await p.locator('#btn-cfg').click(); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.getElementById('cfg-s-avisos').textContent === 'Ligados · 15 min antes'), 'ligados: o tópico fechado diz "Ligados · 15 min antes"');
  await p.locator('[data-cfg-open="avisos"]').click(); await p.waitForTimeout(150);
  a = await av();
  ok(a.tit === 'Ligados neste computador' && /15 min antes de cada compromisso/.test(a.txt) && a.btn === 'Desligar' && !a.teste && a.ch.find((c) => c.on).t === '15 min', 'ligados: "' + a.tit + '", "Avisa 15 min antes…", "Desligar" e o teste liberado');
  await p.evaluate(() => { document.getElementById('cfg-av-msg').textContent = 'Enviado! O aviso chega em alguns segundos.'; });
  await foto(p, 'pc-avisos-ligados.png');
  await p.evaluate(() => { FazAvisos.estado = window.__av; });
  await p.locator('#cfg-close').click(); await p.waitForTimeout(150);
  }

  {
  console.log('\nAC) "Colocar às" e "Soltar às" pelos Períodos (V40.43.0):');
  // a conta tem os 4 padrão + Madrugada (00:00 às 06:30, da parte AA); o dia vai das 07:00 às 24:00
  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(150);
  // V40.52.0: a mão do cartão vai sem duração: clicar num horário abre o "Quanto tempo?"; aqui, 30 min
  const escolhe = async (m) => { await p.waitForSelector('#ag-dur-pop:not(.hidden)', { timeout: 3000 }); await p.locator(`#ag-dur-grid [data-dur="${m}"]`).click(); await p.waitForTimeout(700); };
  const naMao = async () => {
    await p.locator('#tab-listas').click(); await p.waitForTimeout(250);
    const c = p.locator('section.col .card').first();
    await c.hover(); await p.waitForTimeout(150);
    await c.locator('[data-hand]').click(); await p.waitForTimeout(400);
  };
  await naMao();
  await p.locator('.ag-view[data-view="week"]').click(); await p.waitForTimeout(200);
  await p.locator('#ag-today').click(); await p.waitForTimeout(400);
  const livre = await p.evaluate(() => { const l = [...document.querySelectorAll('#ag-cols .ag-list')].find((x) => !x.querySelector('[data-block]')); return l ? l.dataset.day : null; });
  const bts = await p.evaluate((day) => [...document.querySelectorAll(`#ag-cols .ag-list[data-day="${day}"] .ag-gap`)].map((b) => {
    const r = b.getBoundingClientRect(), col = b.closest('section').getBoundingClientRect(), pill = b.querySelector('.ag-per');
    return { t: b.textContent.replace(/\s+/g, ' ').trim(), per: b.dataset.perName || '', bg: getComputedStyle(b).backgroundColor, dentro: r.left >= col.left && r.right <= col.right, linhas: pill ? pill.getClientRects().length : 0 };
  }), livre);
  ok(!!livre && bts.map((b) => b.t).join(' | ') === 'Colocar às 07:00 | Colocar às 08:00 Manhã | Colocar às 12:00 Meio-dia | Colocar às 13:00 Tarde | Colocar às 18:00 Noite | Colocar às 22:00',
    'tarefa na mão, dia livre (' + livre + '): ' + bts.map((b) => b.t).join(' | '));
  ok(new Set(bts.map((b) => b.bg)).size === 5 && bts[0].bg === bts[5].bg, 'cada parte do dia com a sua cor (as duas pontas fora de período, em cinza)');
  ok(bts.every((b) => b.dentro) && bts.filter((b) => b.per && b.per !== 'Livre').every((b) => b.linhas === 1), 'tudo dentro da coluna, e o nome do período nunca quebra no meio ("Meio-dia" inteiro)');
  await foto(p, 'pc-periodos-semana-mao.png');
  await p.locator(`#ag-cols .ag-list[data-day="${livre}"] .ag-gap[data-per-name="Tarde"]`).click(); await escolhe(30);
  const pos = await blocos(livre);
  ok(pos.length === 1 && pos[0].st === 780, 'clique de verdade em "Colocar às 13:00 Tarde": foi pras 13:00');
  // arrastar esse bloco com o mouse: um "Soltar às" por período em cada dia
  const outro = await p.evaluate((d0) => { const l = [...document.querySelectorAll('#ag-cols .ag-list')].find((x) => x.dataset.day !== d0 && !x.querySelector('[data-block]')); return l ? l.dataset.day : null; }, livre);
  const de = await p.evaluate((id) => { const r = document.querySelector(`#ag-cols [data-block="${id}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, pos[0].id);
  await p.mouse.move(de.x, de.y); await p.mouse.down(); await p.mouse.move(de.x + 10, de.y + 20, { steps: 4 }); await p.waitForTimeout(350);
  const zs = await p.evaluate((day) => [...document.querySelectorAll(`#ag-cols .ag-list[data-day="${day}"] .ag-drop`)].map((z) => z.textContent.replace(/\s+/g, ' ').trim()), outro);
  ok(zs.join(' | ') === 'Soltar às 07:00 | Soltar às 08:00 Manhã | Soltar às 12:00 Meio-dia | Soltar às 13:00 Tarde | Soltar às 18:00 Noite | Soltar às 22:00', 'arrastando o bloco, outro dia livre (' + outro + '): ' + zs.join(' | '));
  const alvo = await p.evaluate((day) => { const r = document.querySelector(`#ag-cols .ag-list[data-day="${day}"] .ag-drop[data-per-name="Noite"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, outro);
  // o Playwright só manda o "dragover" no movimento seguinte: mais dois passinhos em cima do alvo
  await p.mouse.move(alvo.x, alvo.y, { steps: 10 }); await p.mouse.move(alvo.x + 2, alvo.y + 1); await p.mouse.move(alvo.x + 3, alvo.y + 2); await p.waitForTimeout(150);
  const acesa = await p.evaluate((day) => { const z = document.querySelector(`#ag-cols .ag-list[data-day="${day}"] .ag-drop[data-per-name="Noite"]`); return !!z && z.classList.contains('over') && getComputedStyle(z).backgroundColor; }, outro);
  await foto(p, 'pc-periodos-arrastar.png');
  await solta();
  const mv = await nuvem(pos[0].id);
  ok(!!acesa && acesa !== 'rgb(255, 255, 255)' && mv.date === outro && mv.st === 1080, 'em cima de "Soltar às 18:00 Noite" ela acende (' + acesa + '); soltou: foi pras 18:00 de ' + outro);
  // visão Dia com os vagos compactados: as partes dentro da faixa
  await naMao();
  await p.locator(`#ag-cols .ag-day-btn[data-day="${livre}"]`).click(); await p.waitForTimeout(300);
  const jaCompacto = await p.evaluate(() => document.getElementById('ag-compact').getAttribute('aria-pressed') === 'true');
  if (!jaCompacto) { await p.locator('#ag-compact').click(); await p.waitForTimeout(300); }
  const fx = await p.evaluate(() => {
    const b = document.querySelector('#ag-timeline .ag-cgap.has-per');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { chips: [...b.querySelectorAll('.ag-pchip')].map((c) => { const q = c.getBoundingClientRect(); return { t: c.textContent.replace(/\s+/g, ' ').trim(), dentro: q.left >= r.left && q.right <= r.right - 1 && q.top >= r.top && q.bottom <= r.bottom }; }) };
  });
  ok(!!fx && fx.chips.map((c) => c.t).join(' | ') === 'Livre07:00 | Manhã08:00 | Meio-dia12:00 | Tarde13:00 | Noite18:00 | Livre22:00' && fx.chips.every((c) => c.dentro),
    'visão Dia compactada, tarefa na mão: as 6 partes cabem dentro da faixa (' + (fx ? fx.chips.map((c) => c.t).join(', ') : '-') + ')');
  await foto(p, 'pc-periodos-dia-faixa.png');
  await p.locator('#ag-timeline .ag-pchip[data-per-name="Manhã"]').click(); await escolhe(30);
  const nd = await blocos(livre);
  ok(nd.length === 1 && nd[0].st === 480, 'clique na parte "Manhã" da faixa: às 08:00');
  if (!jaCompacto) { await p.locator('#ag-compact').click(); await p.waitForTimeout(200); }
  }

  {
  console.log('\nAD) Blocos de baixo abrem espaço (V40.44.0):');
  // um dia só deste teste (03/12): três blocos colados (09:00, 09:30, 10:00) e um longe (12:00)
  const DE = '2026-12-03';
  await p.evaluate(([uid, de]) => [['f_ad1', 540, 30, 'Reunião A'], ['f_ad2', 570, 30, 'Reunião B'], ['f_ad3', 600, 60, 'Almoço cedo'], ['f_ad4', 720, 30, 'Depois']].forEach(([id, st, du, t]) =>
    window.__nuvem.insert('blocos', uid, { id, date: de, start_min: st, duration: du, title: t, type: 'focus', theme: 'focus', microblocks: [], completed: false, was_delayed: false, linked_note_ids: [], archived: false, deleted: false })), [UID, DE]);
  await p.waitForTimeout(400);
  await p.locator('#tab-listas').click(); await p.waitForTimeout(250);
  const ct = p.locator('section.col .card').first();
  await ct.hover(); await p.waitForTimeout(150);
  await ct.locator('[data-hand]').click(); await p.waitForTimeout(400);
  await p.locator('.ag-view[data-view="week"]').click(); await p.waitForTimeout(150);
  await p.locator('#ag-today').click(); await p.waitForTimeout(150);
  await p.evaluate(() => { for (let i = 0; i < 14; i++) document.getElementById('ag-next').click(); }); await p.waitForTimeout(400); // (V40.53.2: um dia por clique)
  const dur = 30; // V40.52.0: escolhido no "Quanto tempo?" (a tarefa vai pra mão sem duração)
  ok(/o tempo você escolhe ao clicar no horário/.test(await p.evaluate(() => document.getElementById('ag-place-meta').textContent)), 'a faixa da mão: "o tempo você escolhe ao clicar no horário"');
  const bt = await p.evaluate((de) => [...document.querySelectorAll(`#ag-cols .ag-list[data-day="${de}"] .ag-push`)].map((b) => {
    const r = b.getBoundingClientRect(), col = b.closest('section').getBoundingClientRect();
    return { st: b.dataset.gapStart, n: b.dataset.push, t: b.textContent.replace(/\s+/g, ' ').trim(), linhas: Math.round(r.height), dentro: r.left >= col.left && r.right <= col.right };
  }), DE);
  ok(bt.map((b) => b.st).join() === '570,600' && bt.every((b) => b.dentro && b.linhas <= 26), 'Semana, tarefa de ' + dur + ' min na mão: "Encaixar às" nas emendas 09:30 e 10:00, numa linha só e dentro da coluna: ' + bt.map((b) => b.t + ' [' + b.n + ']').join(' | '));
  await foto(p, 'pc-encaixar-semana.png');
  await p.locator(`#ag-cols .ag-list[data-day="${DE}"] .ag-push[data-gap-start="570"]`).click();
  await p.waitForSelector('#ag-dur-pop:not(.hidden)', { timeout: 3000 });
  ok(await p.evaluate(() => [...document.querySelectorAll('#ag-dur-grid .ag-dur-opt')].every((b) => b.classList.contains('push'))), 'no "Encaixar às 09:30" (entre blocos colados), todo tempo do popover empurra os de baixo');
  await p.locator('#ag-dur-grid [data-dur="30"]').click(); await p.waitForTimeout(800);
  const dp = await blocos(DE);
  ok(dp.length === 5 && dp[1].st === 570 && dp[1].dur === dur && dp[2].st === 570 + dur && dp[3].st === Math.max(600, 570 + dur + 30) && dp[4].st === 720 && /desce/.test(await aviso()),
    'clique de verdade no "Encaixar às 09:30": a tarefa entra às 09:30 e os de baixo descem só o necessário | "' + (await aviso()) + '"');
  await p.keyboard.press('Control+z'); await p.waitForTimeout(600);
  const dv = await blocos(DE);
  ok(dv.length === 4 && dv.map((b) => b.st).join() === '540,570,600,720', 'Ctrl+Z: volta tudo num passo só');
  // visão Dia com a tarefa na mão: o "↓" na emenda, sem cobrir o horário do bloco
  await p.locator('#tab-listas').click(); await p.waitForTimeout(250);
  const ct2 = p.locator('section.col .card').first();
  await ct2.hover(); await p.waitForTimeout(150);
  await ct2.locator('[data-hand]').click(); await p.waitForTimeout(400);
  await p.locator(`#ag-cols .ag-day-btn[data-day="${DE}"]`).click(); await p.waitForTimeout(400);
  const pil = await p.evaluate(() => [...document.querySelectorAll('#ag-timeline .ag-push-pill')].map((x) => { const r = x.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { st: x.dataset.gapStart, livre: !!hit && x.contains(hit), w: Math.round(r.width) }; }));
  ok(pil.map((x) => x.st).join() === '570,600' && pil.every((x) => x.livre), 'visão Dia: o "↓ Encaixar às" nas duas emendas, por cima de tudo (dá pra clicar): ' + pil.map((x) => x.st + ' (' + x.w + ' px)').join(', '));
  await foto(p, 'pc-encaixar-dia.png');
  await p.locator('#ag-place-cancel').click(); await p.waitForTimeout(200);
  }

  {
  console.log('\nAE) Quadros e listas compartilhadas (V40.47.0):');
  // outra conta (Ana) com o quadro "Casa": a lista "Mercado da casa" dela está nele, e esta conta também
  await p.evaluate((uid) => {
    const s = window.__nuvem, ANA = 'dddddddd-4444-4444-8444-444444444444', Q = '22222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    s.addUser('ana@teste.com', 'x', ANA);
    s.tables.quadros.set(Q, { id: Q, dono: ANA, nome: 'Casa', created_at: 'x', updated_at: 'x' });
    s.tables.quadros_membros.set(Q + '|' + ANA, { quadro: Q, membro: ANA, email: 'ana@teste.com', papel: 'dono' });
    s.tables.quadros_membros.set(Q + '|' + uid, { quadro: Q, membro: uid, email: 'pessoa@teste.com', papel: 'membro' });
    s.insert('listas', ANA, { id: 'col_ana', name: 'Mercado da casa', position: 1024, quadro_id: Q });
    ['Arroz 5kg', 'Detergente', 'Pão de forma', 'Café'].forEach((t, i) => s.insert('tarefas', ANA, { id: 'bl_ana' + i, column_id: 'col_ana', title: t, duration: 15, microblocks: [], position: (i + 1) * 1024 }));
  }, UID);
  await p.locator('#tab-listas').click(); await p.waitForTimeout(200);
  await p.locator('#btn-refresh').click(); await p.waitForTimeout(1200);
  // V40.48.0: a lista da Ana fica na aba do quadro "Casa"
  const abas = await p.evaluate(() => [...document.querySelectorAll('#qb-bar .qb-tab-wrap')].map((w) => (w.classList.contains('on') ? '*' : '') + w.textContent.trim()).join('|'));
  ok(abas === '*Pessoal|Casa', 'V40.48.0: as abas dos quadros em cima das listas: ' + abas);
  await foto(p, 'pc-quadros-abas.png');
  await p.locator('#qb-bar [data-board="22222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]').click(); await p.waitForTimeout(300);
  const sh = await p.evaluate(() => {
    const cols = [...document.querySelectorAll('section.col')], last = cols[cols.length - 1];
    if (!last) return null;
    last.scrollIntoView({ inline: 'end' });
    const r = last.getBoundingClientRect(), h = last.querySelector('header');
    return { id: last.dataset.col, n: last.querySelectorAll('.card').length, head: h.textContent.replace(/\s+/g, ' ').trim(), icon: !!h.querySelector('.ph-users-three'), dashed: getComputedStyle(last).borderStyle, w: Math.round(r.width) };
  });
  ok(!!sh && /^sh_dddddddd_col_ana$/.test(sh.id) && sh.n === 4 && sh.icon && /Mercado da casa/.test(sh.head) && /de ana@teste\.com · Casa/.test(sh.head) && sh.dashed === 'dashed',
    'na aba "Casa", a lista da Ana, tracejada, com o ícone, "de ana@teste.com · Casa" e as 4 tarefas: ' + (sh ? sh.head.slice(0, 80) : '-'));
  await p.waitForTimeout(300);
  await foto(p, 'pc-lista-compartilhada.png');
  // o menu da lista dela
  await p.locator('section.col:last-of-type .col-menu-btn').click(); await p.waitForTimeout(200);
  const mn = await p.evaluate(() => { const m = document.querySelector('body > div.fixed[role="menu"]'); if (!m) return null; const r = m.getBoundingClientRect(); return { t: m.textContent.replace(/\s+/g, ' ').trim(), dentro: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; });
  ok(!!mn && mn.dentro && /Lista de ana@teste\.com · quadro Casa/.test(mn.t) && /Ver o quadro/.test(mn.t) && !/Renomear/.test(mn.t), 'menu da lista dela: de quem é e "Ver o quadro" (sem Renomear/Apagar), dentro da tela');
  await foto(p, 'pc-menu-lista-compartilhada.png');
  await p.locator('body > div.fixed[role="menu"] button').click(); await p.waitForTimeout(500);
  const cq = await p.evaluate(() => {
    const box = document.getElementById('qb-box'), m = document.querySelector('#modal-qb > div'), r = m.getBoundingClientRect();
    const fora = [...box.querySelectorAll('*')].filter((el) => { const q = el.getBoundingClientRect(); return q.width && (q.left < r.left - 1 || q.right > r.right + 1); }).length;
    return { vis: !document.getElementById('modal-qb').classList.contains('hidden'), t: box.textContent.replace(/\s+/g, ' ').trim(), fora, cfg: !document.getElementById('modal-cfg').classList.contains('hidden') };
  });
  ok(cq.vis && !cq.cfg && /Casa/.test(cq.t) && /criado por ana@teste\.com/.test(cq.t) && /Mercado da casa \(de ana@teste\.com\)/.test(cq.t) && /Sair do quadro/.test(cq.t) && cq.fora === 0, 'V40.49.0: "Ver o quadro" abre a janelinha do quadro (não as Configurações): o quadro Casa, as pessoas e as listas, tudo dentro dela');
  await foto(p, 'pc-janelinha-do-quadro.png');
  await p.locator('#qb-close').click(); await p.waitForTimeout(200);
  // o botão de compartilhar ao lado do nome da aba aberta abre a mesma janelinha
  await p.locator('#qb-bar [data-qb-opt]').click(); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !document.getElementById('modal-qb').classList.contains('hidden') && /Casa/.test(document.getElementById('qb-box').textContent)), 'o botão de compartilhar, ao lado do nome do quadro, abre a janelinha');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.getElementById('modal-qb').classList.contains('hidden')), 'Esc fecha');
  // V40.49.0: as abas e a busca na mesma linha
  const linha = await p.evaluate(() => { const a = document.getElementById('qb-bar').getBoundingClientRect(), b = document.querySelector('#ls-bar label').getBoundingClientRect(); return { mesma: Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < 8, dir: b.left > a.left }; });
  ok(linha.mesma && linha.dir, 'as abas dos quadros e a busca na mesma linha (a busca à direita)');
  // compartilhar uma lista sua (o submenu; V40.48.0: "Mudar de quadro…", na aba Pessoal)
  await p.locator('#qb-bar [data-board=""]').click(); await p.waitForTimeout(300);
  await p.locator('section.col:nth-of-type(2) .col-menu-btn').click(); await p.waitForTimeout(200);
  await p.locator('body > div.fixed button[data-act="share"]').click(); await p.waitForTimeout(200);
  const sm = await p.evaluate(() => { const m = document.querySelector('body > div.fixed[role="menu"]'); if (!m) return null; const r = m.getBoundingClientRect(); return { n: m.querySelectorAll('[data-share]').length, t: m.textContent.replace(/\s+/g, ' ').trim(), dentro: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; });
  ok(!!sm && sm.dentro && sm.n === 2 && /Pessoal/.test(sm.t) && /Casa/.test(sm.t) && /Novo quadro/.test(sm.t), 'mudar uma lista sua de quadro: "Pessoal", o quadro Casa e "Novo quadro…", dentro da tela');
  await foto(p, 'pc-compartilhar-lista.png');
  await p.keyboard.press('Escape'); await p.mouse.click(5, 450); await p.waitForTimeout(200);
  }

  { // V40.47.1 (bloco próprio: os nomes daqui não se misturam com os de cima)
  console.log('\nAF) Sublista de 5 e 10 min na visão Dia (V40.47.1):');
  const DF = '2026-12-16'; // quarta, sem nada nos dados de teste
  await p.evaluate(([uid, dz]) => {
    const n = window.__nuvem, base = { type: 'focus', theme: 'focus', tag_id: null, microblocks: [], completed: false, was_delayed: false, linked_note_ids: [], color: null, archived: false, deleted: false, date: dz };
    const cs = (k, done) => Array.from({ length: k }, (_, i) => ({ id: 'cd_af' + k + i + (done ? 'd' : ''), title: 'Cartão ' + (i + 1), done: done || i === 0, microblocks: [] }));
    n.insert('blocos', uid, Object.assign({}, base, { id: 'f_af1', start_min: 600, duration: 5, title: 'CAR CHEVETTE' }));
    n.insert('blocos', uid, Object.assign({}, base, { id: 'f_af2', start_min: 605, duration: 5, title: 'CONSULTA DO DIA', cards: cs(4) }));
    n.insert('blocos', uid, Object.assign({}, base, { id: 'f_af3', start_min: 610, duration: 10, title: 'LIGAÇÕES RÁPIDAS', cards: cs(3) }));
    n.insert('blocos', uid, Object.assign({}, base, { id: 'f_af4', start_min: 620, duration: 5, title: 'FEITA', cards: cs(1, true), completed: true }));
  }, [UID, DF]);
  for (let i = 0; i < 3 && await p.evaluate(() => !!document.querySelector('[role="dialog"]:not(.hidden)')); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); } // o que a seção de cima deixou aberto
  await p.locator('#tab-agenda').click(); await p.waitForTimeout(250);
  await p.evaluate(() => { document.querySelector('.ag-view[data-view="week"]').click(); document.getElementById('ag-today').click(); for (let i = 0; i < 28; i++) document.getElementById('ag-next').click(); }); // (V40.53.2: um dia por clique) await p.waitForTimeout(300);
  await p.evaluate((dz) => document.querySelector('#ag-cols .ag-day-btn[data-day="' + dz + '"]').click(), DF); await p.waitForTimeout(300);
  await p.evaluate(() => { document.getElementById('ag-day').scrollTop = (10 * 60 - 7 * 60) * 3.2 - 120; }); await p.waitForTimeout(150);
  const af = await p.evaluate(() => ['f_af2', 'f_af3', 'f_af4'].map((id) => {
    const el = [...document.querySelectorAll('#ag-timeline [data-block]')].find((e) => e.dataset.block === id);
    if (!el) return id + ': não achou';
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el), top = r.top + parseFloat(cs.borderTopWidth), bot = r.bottom - parseFloat(cs.borderBottomWidth);
    const dentro = (x) => { if (!x) return false; const q = x.getBoundingClientRect(), mid = (q.top + q.bottom) / 2; return mid > top && mid < bot && q.bottom - bot < 3 && top - q.top < 3; };
    return id + ': ' + (dentro(el.querySelector('.ag-sub-time')) && dentro(el.querySelector('.ag-sub-title')) ? 'ok' : 'cortado (' + Math.round(r.height) + ' px)');
  }));
  ok(af.every((s) => /: ok$/.test(s)), 'Dia: a sublista de 5 e a de 10 min mostram o horário, os cartões e o nome numa linha, dentro dela (' + af.join(', ') + ')');
  await foto(p, 'pc-dia-sublista-curta.png');
  }

  { // V40.50.0: o calendário da Agenda, pelo nome da semana (ou do dia), como a data do topo do celular
  console.log('\nAG) Calendário da Agenda pelo nome da semana/dia (V40.50.0):');
  for (let i = 0; i < 3 && await p.evaluate(() => !!document.querySelector('[role="dialog"]:not(.hidden)')); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
  await p.locator('#tab-agenda').click(); await p.waitForTimeout(250);
  await p.evaluate(() => { document.querySelector('.ag-view[data-view="week"]').click(); document.getElementById('ag-today').click(); }); await p.waitForTimeout(300);
  await p.locator('#ag-cal-btn').click(); await p.waitForTimeout(250);
  const c1 = await p.evaluate(() => {
    const pop = document.getElementById('cal-pop'), r = pop.getBoundingClientRect(), b = document.getElementById('ag-cal-btn').getBoundingClientRect();
    return { vis: !pop.classList.contains('hidden'), band: pop.querySelectorAll('.cal-band').length, dots: pop.querySelectorAll('.cal-dot').length, dentro: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, abaixo: r.top >= b.bottom && r.top - b.bottom < 16, t: document.getElementById('cal-title').textContent };
  });
  ok(c1.vis && c1.band === 7 && c1.dots > 0 && c1.dentro && c1.abaixo, 'Semana: clicar no nome abre o calendário logo abaixo, a semana na tela em faixa e a bolinha nos dias com bloco (' + c1.t + ', ' + c1.dots + ' bolinhas)');
  await foto(p, 'pc-agenda-calendario-semana.png');
  await p.locator('#cal-pop [data-cal-nav="1"]').click(); await p.waitForTimeout(150);
  await p.locator('#cal-pop [data-cal-day="2026-12-10"]').click(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('cal-pop').classList.contains('hidden') && document.getElementById('ag-label').textContent === '10 a 16 de dez'), 'escolher o 10/12: a Agenda vai pra ele (V40.52.0: os 7 dias a partir dele, 10 a 16 de dez)');
  await p.evaluate(() => document.querySelector('.ag-view[data-view="day"]').click()); await p.waitForTimeout(300);
  await p.locator('#ag-cal-btn').click(); await p.waitForTimeout(250);
  ok(await p.evaluate(() => { const c = document.querySelector('#cal-pop [aria-current="date"]'); return !!c && c.dataset.calDay === '2026-12-10' && !document.querySelector('#cal-pop .cal-band'); }), 'Dia: o dia aberto cheio no calendário (sem faixa)');
  await foto(p, 'pc-agenda-calendario-dia.png');
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.getElementById('cal-pop').classList.contains('hidden')), 'Esc fecha');
  await p.evaluate(() => { document.querySelector('.ag-view[data-view="week"]').click(); document.getElementById('ag-today').click(); }); await p.waitForTimeout(200);
  }

  ok(errs.length === 0, 'nenhum erro de página' + (errs.length ? ': ' + errs[0].slice(0, 160) : ''));
  await fim();
})().catch((e) => { console.error('ERRO', e); process.exit(2); });
