// V40.32.2 — iPhone instalado, simulado no Chrome: a barra de status (relógio, bateria) fica POR CIMA do app e o
// risco de início (a barrinha de baixo) também. O Chrome não tem área segura nem as regras só de iOS: o style.css
// é servido com env(safe-area-inset-*) trocado pelos números do iPhone e com o bloco "@supports
// (-webkit-touch-callout: none)" ligado. Percorre as telas e confere, em cada uma:
//   - nada tocável atrás da barra de status nem em cima do risco de início;
//   - nada tocável coberto por outra coisa (o dedo acertaria outra coisa);
//   - nenhum campo vazando do cartão e nada passando da largura da tela.
// Duas telas de iPhone: 13 (390×844, 47 px em cima) e 13 mini (375×812, 50 px). Fotos com a barra de mentira.
// V40.36.1: e um Android (Samsung, barra de 3 botões): desde o Chrome 135, com viewport-fit=cover, a tela do app vai
// até embaixo, ATRÁS da barra de navegação (opaca), e o env(safe-area-inset-bottom) diz quanto ela ocupa. Sem o bloco
// só de iOS. Foto dele de 22/11: os botões "54 itens" e "+" ficavam pela metade atrás da barra.
// V40.43.0: a agenda com a tarefa na mão (o espaço livre dividido pelos Períodos), com vagos ocultos e com 3 dias.
// V40.44.0: a tarefa na mão num dia cheio (o "↓" de cada emenda).
// V40.55.0: o fundo dos quadros (Config → Aparência, e o quadro azul: Pessoal, 2 listas, um quadro, vazio; a Ficha e a
// lista dos quadros com o fundo de sempre). V40.56.0: a agenda com a mesma cor (um dia, 3 dias, vagos ocultos e o
// "Ocultar concluídos", em que o concluído some sem o contorno).
// Uso: CHROME=/usr/bin/google-chrome FOTOS=<pasta> TZ='America/Sao_Paulo' node tests/navegador/iphone.js
const { abrir, celular } = require('./apoio');

const IPHONES = [
    { nome: 'iPhone 13', w: 390, h: 844, top: 47, bot: 34 },
    { nome: 'iPhone 13 mini', w: 375, h: 812, top: 50, bot: 34 },
    { nome: 'Android (barra de 3 botões)', w: 393, h: 808, top: 0, bot: 49, android: true, foto: 'android-' }
];

(async () => {
    const T = await abrir();
    const { ok, foto, fim, base, browser } = T;
    const errs = [];

    async function abrirIphone(ip) {
        const ctx = await celular(browser, { viewport: { width: ip.w, height: ip.h } });
        // V40.38.0: relógio parado na segunda 16/11/2026 às 10:20 (como a tela do PC): a Agenda abre no mesmo lugar em
        // qualquer dia e hora em que o teste roda (com o relógio de verdade, os blocos rolavam pra trás da barra de status).
        await ctx.addInitScript(() => {
            const RD = Date, base = new RD(2026, 10, 16, 10, 20, 0).getTime(), t0 = RD.now(), agora = () => base + (RD.now() - t0);
            window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(agora()); } static now() { return agora(); } };
        });
        await ctx.route('**/style.css', async (route) => {
            const r = await route.fetch();
            let css = await r.text();
            css = css.replace(/env\(\s*safe-area-inset-top[^)]*\)/g, ip.top + 'px')
                .replace(/env\(\s*safe-area-inset-bottom[^)]*\)/g, ip.bot + 'px')
                .replace(/env\(\s*safe-area-inset-(left|right)[^)]*\)/g, '0px');
            if (!ip.android) css = css.replace(/@supports\s*\(-webkit-touch-callout:\s*none\)/g, '@supports (display: block)') // só no iPhone
                .replace(/\(display-mode:\s*standalone\)/g, '(min-width: 0px)'); // V40.50.1: e como app instalado (a folga da faixa embaçada do iOS 26+)
            await route.fulfill({ response: r, body: css, headers: Object.assign({}, r.headers(), { 'content-type': 'text/css; charset=utf-8' }) });
        });
        const m = await ctx.newPage();
        m.on('pageerror', (e) => errs.push(String(e)));
        await m.goto(base + 'index.html');
        await m.waitForTimeout(900);
        // V40.34.0: metas de exemplo (as linhas "Meta" só aparecem com meta criada), 2 blocos ligados e concluídos
        // (selo na agenda e barras no gráfico) e uma sublista com um cartão ligado (janelinha do cartão)
        await m.evaluate(() => {
            [4, 1, 0].forEach((i) => { openGoalForm(); applyGoalTemplate(i); saveGoalForm(); });
            const ler = goalsDb.find((g) => g.title === 'Ler'), agua = goalsDb.find((g) => g.title === 'Beber água'), correr = goalsDb.find((g) => g.title === 'Correr');
            db.filter((x) => x.date === '2026-11-16' && !Array.isArray(x.cards)).sort((a, b) => a.startMin - b.startMin).slice(1, 3).forEach((b) => { b.goalId = ler.id; b.completed = true; });
            const col0 = backlogColumnsDb[0] && backlogColumnsDb[0].id, t0 = backlogDb.find((t) => (t.columnId || 'col_geral') === col0) || backlogDb[0];
            if (t0) { t0.goalId = ler.id; saveBacklog(); }
            if (routinesDb[0]) { routinesDb[0].goalId = correr.id; saveRoutinesDb(); }
            db.push({ id: 'f_ip_sub', type: 'focus', title: 'Pendências', startMin: 22 * 60, duration: 60, date: '2026-11-16', microblocks: [], completed: false, theme: 'focus', tagId: null, linkedNoteIds: [], expanded: false,
                cards: [{ id: 'cd_ip1', title: 'Copo de água', done: false, microblocks: [], goalId: agua.id }, { id: 'cd_ip2', title: 'Ligar pro banco', done: true, microblocks: [] }] });
            saveDb(); closeAllSheets(); renderTimeline(); renderBacklog(); renderRoutinesList();
        });
        await m.waitForTimeout(400);
        // o aviso "Meta criada!" e a barrinha do Desfazer do preparo não entram nas fotos
        await m.evaluate(() => { if (typeof undoBarHide === 'function') undoBarHide(); const t = document.getElementById('toast'); if (t) t.classList.add('opacity-0'); });
        await m.waitForTimeout(300);
        // a barra de status e o risco de início de mentira (só pra foto; o dedo passa por eles)
        await m.evaluate((ip) => {
            const top = document.createElement('div');
            top.id = '__ios_status';
            top.style.cssText = `position:fixed;left:0;right:0;top:0;height:${ip.top}px;z-index:2147483647;pointer-events:none;background:rgba(0,0,0,.06);font:600 15px -apple-system,Inter,sans-serif;display:flex;align-items:flex-end;justify-content:space-between;padding:0 28px 12px;box-sizing:border-box;color:#111`;
            top.innerHTML = '<span>11:34</span><span>▮▮▮ ◔ ▭</span>';
            const bot = document.createElement('div');
            bot.id = '__ios_home';
            bot.style.cssText = `position:fixed;left:50%;bottom:8px;width:134px;height:5px;margin-left:-67px;border-radius:3px;background:#111;z-index:2147483647;pointer-events:none`;
            if (ip.android) { // V40.36.1: a barra de navegação do Android é opaca e cobre o pé da tela
                bot.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${ip.bot}px;z-index:2147483647;pointer-events:none;background:#ef4444;color:#fff;font:600 22px sans-serif;display:flex;align-items:center;justify-content:space-around`;
                bot.innerHTML = '<span>|||</span><span>○</span><span>‹</span>';
                top.style.display = 'none';
            }
            document.body.append(top, bot);
        }, ip);
        return { ctx, m };
    }

    // Confere a tela aberta. raiz: o que está por cima (tela, janelinha) ou nada (a agenda).
    // fim: rola as listas até o fim antes (pra conferir o que fica por último em cima do risco de início).
    async function conferir(m, ip, raiz, opts) {
        return m.evaluate(({ ip, raiz, opts }) => {
            const W = innerWidth, H = innerHeight, out = [];
            const root = raiz ? document.querySelector(raiz) : document.body;
            if (!root) return [{ tipo: 'sem tela', quem: raiz }];
            if (opts && opts.fim) root.querySelectorAll('*').forEach((el) => { if (el.scrollHeight > el.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)) el.scrollTop = el.scrollHeight; });
            const name = (el) => {
                const t = (el.getAttribute('aria-label') || el.getAttribute('title') || el.placeholder || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
                return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (t ? ' "' + t + '"' : '');
            };
            const inter = (a, b) => ({ l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) });
            const sel = 'button, a[href], input:not([type=hidden]), select, textarea, [onclick], [role="button"]';
            root.querySelectorAll(sel).forEach((el) => {
                if (el.closest('#__ios_status, #__ios_home')) return;
                if (raiz === null && el.closest('[id$="-sheet"], [id$="-modal"], #overlay')) return; // na agenda: só ela
                const cs = getComputedStyle(el);
                if (cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none') return;
                let op = 1;
                for (let p = el; p; p = p.parentElement) { const o = Number(getComputedStyle(p).opacity); op *= o; if (op < 0.05) return; }
                const r0 = el.getBoundingClientRect();
                if (r0.width < 2 || r0.height < 2) return;
                let v = { l: r0.left, t: r0.top, r: r0.right, b: r0.bottom }, clip = { l: 0, t: 0, r: W, b: H }, scrollX = false;
                for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
                    const ps = getComputedStyle(p);
                    if (/(auto|scroll|hidden|clip)/.test(ps.overflowX + ' ' + ps.overflowY)) {
                        const pr = p.getBoundingClientRect();
                        clip = inter(clip, { l: pr.left, t: pr.top, r: pr.right, b: pr.bottom });
                        if (/(auto|scroll)/.test(ps.overflowX) && p.scrollWidth > p.clientWidth + 1) scrollX = true;
                    }
                }
                v = inter(v, clip);
                if (v.r - v.l < 2 || v.b - v.t < 2) return; // fora da área visível agora (rolado pra longe)
                const quem = name(el), rect = [Math.round(r0.left), Math.round(r0.top), Math.round(r0.width), Math.round(r0.height)];
                // V40.49.0: rolando, a agenda passa por baixo do topo encolhido (e ele cobre a barra de status): é de propósito
                const soTopo = !!(document.querySelector('header.ag-slim') && el.closest('#timeline-scroll'));
                if (v.t < ip.top - 0.5 && !soTopo) out.push({ tipo: 'atrás da barra de status', quem, rect });
                // V40.50.1: no iPhone instalado (iOS 26+), o sistema embaça uns 38–40 px abaixo da barra de status (foto dele de
                // 26/11, 18h28: a linha da data embaçada). Nada de tocar ou ler pode começar nessa faixa.
                else if (!ip.android && v.t < ip.top + 38 && !soTopo) out.push({ tipo: 'na faixa que o iOS 26 embaça (até ' + (ip.top + 38) + ' px)', quem, rect });
                if (v.b > H - ip.bot + 0.5) {
                    // numa lista que ainda rola pra cima, dá pra tirar de cima do risco: só conta quando não rola mais
                    let rola = false;
                    for (let p = el.parentElement; p; p = p.parentElement) {
                        const ps = getComputedStyle(p);
                        if (/(auto|scroll)/.test(ps.overflowY) && p.scrollHeight > p.clientHeight + 2 && p.scrollTop < p.scrollHeight - p.clientHeight - 2) { rola = true; break; }
                    }
                    if (!rola) out.push({ tipo: ip.android ? 'atrás da barra de navegação' : 'em cima do risco de início', quem, rect });
                }
                if (!scrollX && (r0.right > W + 1 || r0.left < -1)) out.push({ tipo: 'passa da largura da tela', quem, rect });
                if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.parentElement) {
                    const pr = el.parentElement.getBoundingClientRect();
                    if (r0.right > pr.right + 1 || r0.left < pr.left - 1) out.push({ tipo: 'campo vaza do cartão', quem, rect });
                }
                const cx = (v.l + v.r) / 2, cy = (v.t + v.b) / 2;
                const hit = document.elementFromPoint(cx, cy);
                // o bloco aberto da agenda fica por cima dos de baixo de propósito (é assim desde sempre)
                const hb = hit && hit.closest('.block-item'), eb = el.closest('.block-item');
                const porCimaDeProposito = hb && eb && hb !== eb && Number(getComputedStyle(hb).zIndex) > Number(getComputedStyle(eb).zIndex) ||
                    // os botões redondos (+ e Lista) flutuam sobre a agenda, que rola: o bloco sai de baixo deles. V40.43.0: a
                    // faixa da tarefa na mão também (a agenda tem folga embaixo pra rolar o que ficou atrás dela)
                    !!(hit && hit.closest('#fab-btn, #list-btn, #floating-task') && el.closest('#timeline-scroll')) ||
                    // com a tarefa na mão, a faixa dela fica por cima do + e da Lista (é assim desde sempre: o X dela desiste)
                    !!(hit && hit.closest('#floating-task') && el.closest('#fab-btn, #list-btn')) ||
                    // V40.49.0: rolando, a agenda passa por baixo do topo encolhido
                    !!(soTopo && hit && hit.closest('header'));
                // V40.34.0: numa lista que ainda rola pra baixo, o que está embaixo do rodapé fixo (ex.: "Salvar meta", fora da
                // lista) sai de baixo dele rolando: só conta quando a lista não rola mais (as telas com fim: true)
                let sc = null;
                for (let p = el.parentElement; p; p = p.parentElement) { const ps = getComputedStyle(p); if (/(auto|scroll)/.test(ps.overflowY) && p.scrollHeight > p.clientHeight + 2) { sc = p; break; } }
                const debaixoDoRodape = !!(hit && sc && !sc.contains(hit) && sc.scrollTop < sc.scrollHeight - sc.clientHeight - 2 && hit.getBoundingClientRect().top >= sc.getBoundingClientRect().top + sc.clientHeight / 2);
                // V40.53.0: cada lista do quadro rola por baixo do próprio nome (grudado em cima) e do "Adicionar cartão"
                // (grudado embaixo), como no Trello: o cartão sai de baixo deles rolando a lista pro lado que falta
                let grudado = null;
                if (hit && sc && sc.contains(hit) && !hit.contains(el)) for (let p = hit; p && p !== sc; p = p.parentElement) if (getComputedStyle(p).position === 'sticky') { grudado = p; break; }
                const debaixoDoGrudado = !!grudado && (grudado.getBoundingClientRect().top >= sc.getBoundingClientRect().top + sc.clientHeight / 2
                    ? sc.scrollTop < sc.scrollHeight - sc.clientHeight - 2 : sc.scrollTop > 2);
                if (hit && !porCimaDeProposito && !debaixoDoRodape && !debaixoDoGrudado && !(hit === el || el.contains(hit) || hit.contains(el) || hit.closest('label') === el.closest('label') && el.closest('label')))
                    out.push({ tipo: 'coberto por ' + name(hit), quem, rect });
            });
            if (raiz === null) { // o nome do dia no topo da agenda não pode ficar cortado
                const hd = document.getElementById('header-date');
                if (hd && hd.clientWidth && hd.scrollWidth > hd.clientWidth + 1) out.push({ tipo: 'nome do dia cortado', quem: '"' + hd.textContent.trim() + '"', rect: [hd.clientWidth, hd.scrollWidth] });
                // V40.47.1: nada do bloco recolhido passa da altura dele (a sublista de 5 min cortava o nome ao meio: foto dele de 26/11)
                if (!document.querySelector('.filter-list-mode')) document.querySelectorAll('#blocks-container .block-item').forEach((bk) => {
                    const id = bk.dataset.blockId, b = typeof db !== 'undefined' && db.find((x) => x.id === id);
                    if (!b || b.expanded || b.type === 'empty') return;
                    const r = bk.getBoundingClientRect(), cs = getComputedStyle(bk), top = r.top + parseFloat(cs.borderTopWidth), bot = r.bottom - parseFloat(cs.borderBottomWidth);
                    bk.querySelectorAll('.block-title, .sub-title, .sub-count, .micro-time, .sub-drop-mini, .block-btn, .time-label').forEach((x) => {
                        const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || x.closest('.hidden')) return;
                        const q = x.getBoundingClientRect(); if (q.width < 1 || q.height < 1) return;
                        if (q.top < top - 1 || q.bottom > bot + 1) out.push({ tipo: 'cortado no bloco', quem: (x.className.match(/block-title|sub-title|sub-count|micro-time|sub-drop-mini|block-btn|time-label/) || ['?'])[0] + ' de "' + (b.title || '').slice(0, 24) + '" (' + b.duration + ' min)', rect: [Math.round(q.top - top), Math.round(q.bottom - top), Math.round(bot - top)] });
                    });
                });
            }
            return out;
        }, { ip, raiz, opts: opts || null });
    }

    // telas: [nome, como abrir, raiz (o que está por cima), opções]
    const ID = (s) => JSON.stringify(s);
    // V40.47.0: os quadros "de mentira" (o celular do teste não entra na conta) e uma lista compartilhada só na memória
    const QD = { id: '11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa', nome: 'Casa', dono: 'aaaaaaaa-1111-4111-8111-111111111111', souDono: true,
        membros: [{ membro: 'aaaaaaaa-1111-4111-8111-111111111111', email: 'voce@email.com', papel: 'dono', eu: true }, { membro: 'bbbbbbbb-2222-4222-8222-222222222222', email: 'ana.esposa@email.com', papel: 'membro', eu: false }, { membro: 'cccccccc-3333-4333-8333-333333333333', email: 'socio.da.empresa.com.um.email.comprido@email.com', papel: 'membro', eu: false }],
        listas: [{ dono: 'aaaaaaaa-1111-4111-8111-111111111111', lista: 'col_1', nome: 'Mercado', minha: true, de: 'voce@email.com' }, { dono: 'bbbbbbbb-2222-4222-8222-222222222222', lista: 'col_2', nome: 'Farmácia e casa', minha: false, de: 'ana.esposa@email.com' }] };
    const QD2 = { id: '22222222-bbbb-4bbb-8bbb-bbbbbbbbbbbb', nome: 'Empresa', dono: 'cccccccc-3333-4333-8333-333333333333', souDono: false, membros: QD.membros.slice(0, 1).concat(QD.membros.slice(2)).map((m) => Object.assign({}, m, { papel: m.eu ? 'membro' : 'dono' })), listas: [] };
    const QD_FAKE = "window.__qdReal = window.__qdReal || window.fazQuadros; window.fazQuadros = Object.assign({}, window.__qdReal, { estado: () => ({ configurado: true, logado: true, off: false, uid: 'u', email: 'voce@email.com', quadros: " + JSON.stringify([QD, QD2]) + ", carregado: true }), atualizar: () => Promise.resolve({ ok: true }) });";
    const QD_COL = "backlogColumnsDb.push({ id: 'sh_aaaaaaaa_col_x', name: 'Farmácia e casa', isDefault: false, createdAt: 1, shared: { dono: 'aaaaaaaa-1111-4111-8111-111111111111', lista: 'col_x', quadro: '" + QD.id + "', quadroNome: 'Casa', de: 'ana.esposa@email.com', gen: 'g' } }); ['Remédio de pressão', 'Fralda G', 'Lâmpada da sala'].forEach((t, i) => backlogDb.push({ id: 'sh_aaaaaaaa_t' + i, title: t, duration: 15, tagId: null, microblocks: [], columnId: 'sh_aaaaaaaa_col_x' }));";
    const QD_UNDO = "backlogColumnsDb = backlogColumnsDb.filter((c) => c.id !== 'sh_aaaaaaaa_col_x'); backlogDb = backlogDb.filter((t) => t.columnId !== 'sh_aaaaaaaa_col_x'); activeColumnId = 'col_geral'; if (window.__qdReal) window.fazQuadros = window.__qdReal;"
    // V40.50.0: o calendário abre logo abaixo da data (não cobre o que foi tocado)
    const CAL_ABAIXO = "(() => { const a = document.getElementById('header-date').getBoundingClientRect(), b = document.getElementById('ag-cal-modal').getBoundingClientRect(); return b.top >= a.bottom && b.top - a.bottom < 24 ? '' : 'o calendário não abre logo abaixo da data (' + Math.round(b.top) + ' x ' + Math.round(a.bottom) + ')'; })()";
    // V40.53.1: Arquivar e Excluir (sem toque: pointer-events none, a conferência geral não olha) no lugar do topo das Listas,
    // abaixo da barra de status e, no iPhone, da faixa que o iOS 26 embaça (38 px), inteiros na largura da tela
    const ZONAS_EM_CIMA = "(() => { const z = document.getElementById('bl-drop-zones').getBoundingClientRect(), t = document.getElementById('list-topbar').getBoundingClientRect(), s = document.getElementById('__ios_status'); const sb = s && getComputedStyle(s).display !== 'none' ? s.getBoundingClientRect().bottom : 0; if (sb && z.top < sb + 38 - 0.5) return 'Arquivar e Excluir na faixa que o iOS 26 embaça'; if (Math.abs(z.top - t.top) > 1.5 || z.height < 40 || z.height > 48) return 'Arquivar e Excluir fora do topo das Listas'; if (z.left < 0 || z.right > innerWidth + 0.5) return 'Arquivar e Excluir cortados'; return ''; })()";
    // V40.55.0: o fundo dos quadros. Dentro de um quadro: a tela da cor, o nome do quadro e o ← com a letra branca, as listas
    // claras por cima. Na Ficha e na lista dos quadros, o fundo de sempre.
    const FUNDO = (cor) => "(() => { const sh = getComputedStyle(document.getElementById('list-sheet')), t = getComputedStyle(document.getElementById('list-title')), b = getComputedStyle(document.getElementById('list-menu-btn')), c = document.querySelector('#backlog-columns-wrapper .bl-col'); if (sh.backgroundColor !== '" + cor + "') return 'o fundo do quadro não ficou " + cor + " (' + sh.backgroundColor + ')'; if (t.color !== 'rgb(255, 255, 255)' || b.color !== 'rgb(255, 255, 255)') return 'o nome do quadro e o ← não ficaram com a letra branca (' + t.color + ', ' + b.color + ')'; if (c && getComputedStyle(c).backgroundColor !== 'rgb(241, 241, 244)') return 'as listas não ficaram claras por cima da cor'; return ''; })()";
    const BRANCO = (cor) => "(() => { const sh = getComputedStyle(document.getElementById('list-sheet')), t = getComputedStyle(document.getElementById('list-title')); return sh.backgroundColor === '" + cor + "' && t.color !== 'rgb(255, 255, 255)' ? '' : 'aqui o fundo devia ser o de sempre (' + sh.backgroundColor + ', letra ' + t.color + ')'; })()";
    const VAZIO_COR = "(() => { const e = document.querySelector('#backlog-columns-wrapper .qb-empty'), sh = getComputedStyle(document.getElementById('list-sheet')); if (!e) return 'sem o aviso do quadro vazio'; if (sh.backgroundColor !== 'rgb(0, 121, 191)') return 'o quadro vazio não ficou azul (' + sh.backgroundColor + ')'; return getComputedStyle(e).backgroundColor === 'rgb(255, 255, 255)' ? '' : 'o aviso do quadro vazio não ficou num cartão branco'; })()";
    // V40.56.0: o mesmo fundo na agenda: a área dos horários com a cor e o topo claro por cima; a régua e o Tempo Livre claros
    const AG_COR = (extra) => "(() => { const sc = getComputedStyle(document.getElementById('timeline-scroll')), hd = getComputedStyle(document.querySelector('header.compact-header-padding')), ax = document.querySelector('#y-axis > div'), tl = document.querySelector('#blocks-container .block-item.bg-hatched .text-zinc-500, #blocks-container .block-item.bg-hatched .tl-gap-txt'); if (sc.backgroundColor !== 'rgb(0, 121, 191)') return 'a agenda não ficou azul (' + sc.backgroundColor + ')'; if (hd.backgroundColor !== 'rgba(248, 250, 252, 0.9)') return 'o topo não ficou claro (' + hd.backgroundColor + ')'; if (ax && getComputedStyle(ax).color !== 'rgba(255, 255, 255, 0.8)') return 'as horas não ficaram claras (' + getComputedStyle(ax).color + ')'; if (tl && getComputedStyle(tl).color !== 'rgb(255, 255, 255)') return 'o Tempo Livre não ficou com a letra branca (' + getComputedStyle(tl).color + ')'; " + (extra || '') + " return ''; })()";
    const TELAS = [
        ['Agenda', "closeAllSheets(); activeDateObj = new Date(2026, 10, 16); renderTimeline(); document.getElementById('timeline-scroll').scrollTop = 0;", null], // V40.38.0: do começo do dia (os blocos rolados ficam por baixo do cabeçalho, de propósito)
        ['Agenda (cabeçalho recolhido)', 'toggleHeader();', null, { depois: 'toggleHeader();' }],
        // V40.49.0: Semana em tira: o ⋯ aberto e o topo encolhido (rolando a agenda)
        ['Agenda: o ⋯ aberto', 'closeAllSheets(); openAgMore();', '#ag-more-modal', { depois: 'closeAgMore();' }],
        ['Agenda: rolando (topo encolhido)', "closeAllSheets(); agSlimSet(true); document.getElementById('timeline-scroll').scrollTop = 400;", null, { depois: "agSlimSet(false); document.getElementById('timeline-scroll').scrollTop = 0;" }],
        // V40.50.0: tocar na data abre o calendário (aberto também com o topo encolhido e com 3 dias na tela)
        ['Agenda: o calendário', "closeAllSheets(); activeDateObj = new Date(2026, 10, 16); runRealTimeEngine(); renderTimeline(); document.getElementById('header-date').click();", '#ag-cal-modal', { confere: CAL_ABAIXO, depois: 'closeAgCal();' }],
        ['Agenda: o calendário (topo encolhido)', "closeAllSheets(); agSlimSet(true); document.getElementById('timeline-scroll').scrollTop = 400; document.getElementById('header-date').click();", '#ag-cal-modal', { confere: CAL_ABAIXO, depois: "closeAgCal(); agSlimSet(false); document.getElementById('timeline-scroll').scrollTop = 0;" }],
        ['Agenda: o calendário com 3 dias', "closeAllSheets(); setTlDays(3); document.getElementById('toast').classList.add('opacity-0'); openAgCal();", '#ag-cal-modal', { confere: CAL_ABAIXO, depois: 'closeAgCal(); setTlDays(1); renderTimeline();' }],
        ['Agenda com busca', 'openSearchBar();', null, { depois: 'closeSearchBar();' }],
        ['Bloco aberto', `(() => { const b = db.find((x) => x.date === '2026-11-16' && !Array.isArray(x.cards)); toggleExpandBlock(b.id, { stopPropagation() {} }); setTimeout(() => { const el = document.querySelector('[data-block-id="' + b.id + '"]'); if (el) el.scrollIntoView({ block: 'center' }); }, 50); })();`, null, { depois: 'db.forEach((b) => { b.expanded = false; }); renderTimeline();' }],
        ['+ (novo bloco)', 'openSheet();', '#bottom-sheet', { fim: true }],
        // V40.51.1: o + na Ficha: o Descanso (sem Meta e sem Período) e a folha da Tag por cima dele
        ['+: Descanso', "plusKindSet('rest');", '#bottom-sheet', { fim: true, depois: "plusKindSet('task');" }],
        ['+: folha da tag', 'plusPickTag();', '#fx-pick-modal', { depois: 'fxPickClose();' }],
        ['Lista: Assistente', "openListSheet(); switchListTab('assistant');", '#list-sheet'],
        ['Lista: Listas', "switchListTab('backlog');", '#list-sheet'],
        ['Lista: Listas (fim)', '', '#list-sheet', { fim: true }],
        // V40.53.0: o quadro no jeito do Trello: o ⋯ do quadro, 2 listas na tela, o Adicionar cartão aberto e a lista dos quadros
        // V40.53.1: segurando um cartão, Arquivar e Excluir em cima, no lugar do topo das Listas (fora da barra de status e da faixa embaçada)
        ['Lista: segurando um cartão (Arquivar | Excluir)', 'blZonesShow(true);', '#list-sheet', { confere: ZONAS_EM_CIMA, depois: 'blZonesShow(false);' }],
        ['Lista: o ⋯ do quadro', 'openBoardMenu();', '#fx-pick-modal', { depois: 'fxPickClose();' }],
        ['Lista: 2 listas na tela', 'setBacklogZoom(2);', '#list-sheet', { fim: true, depois: 'setBacklogZoom(1);' }],
        ['Lista: Adicionar cartão', 'blAddOpen(activeColumnId);', '#list-sheet', { fim: true, depois: 'blAddClose();' }],
        ['Lista: Quadros', 'blShowBoards();', '#list-sheet'],
        ['Lista: nova tarefa', 'openBacklogForm();', '#list-sheet', { fim: true }],
        ['Lista: busca', "closeAllSheets(); openListSheet(); switchListTab('backlog'); openBacklogSearch(); document.getElementById('bl-search-input').value = 'tarefa 1'; backlogSearchApply();", '#list-sheet', { espera: 500, depois: 'closeBacklogSearch(); closeAllSheets();' }], // V40.39.0: o campo, os números no lugar das bolinhas
        ['Lista: Rotinas', "closeAllSheets(); openListSheet(); switchListTab('routines');", '#list-sheet', { fim: true }],
        ['Lista: nova rotina', 'openRoutineForm();', '#list-sheet', { fim: true }],
        ['Lista: Notas', "closeAllSheets(); openListSheet(); switchListTab('notes');", '#list-sheet', { fim: true }],
        ['Lista: nova nota', 'openNoteForm();', '#list-sheet', { fim: true }],
        ['Lista: Finanças', "closeAllSheets(); openListSheet(); switchListTab('financial');", '#list-sheet', { fim: true }],
        ['Lista: nova despesa', 'openFinancialForm();', '#list-sheet', { fim: true }],
        ['Lista: Metas', "closeAllSheets(); openListSheet(); switchListTab('goals');", '#list-sheet', { fim: true }],
        ['Lista: nova meta', 'openGoalForm(null);', '#list-sheet', { fim: true }],
        ['Lista: meta com gráfico', "openGoalForm(goalsDb.find((g) => g.title === 'Ler').id);", '#list-sheet'], // V40.34.0: o gráfico fica no topo
        // V40.51.0: a Ficha (os formulários das Listas sem o "Menu" e as abas), a folha de baixo e o ⋯
        ['Ficha: tarefa editando', "closeAllSheets(); openListSheet(); switchListTab('backlog'); openBacklogForm(backlogDb[0].id); currentBlMicroblocks = [{ title: 'Primeiro item', done: true }, { title: 'Segundo item, com um nome bem comprido pra ver se cabe', done: false }]; renderBlFormMicroblocks();", '#list-sheet', { fim: true }],
        ['Ficha: folha da tag', 'blPickTag();', '#fx-pick-modal', { depois: 'fxPickClose();' }],
        ['Ficha: folha da cor', 'blPickColor();', '#fx-pick-modal', { depois: 'fxPickClose();' }],
        ['Ficha: o ⋯ da tarefa', 'blFormMore();', '#fx-pick-modal', { depois: 'fxPickClose(); closeBacklogForm(true); closeAllSheets();' }],
        ['Ficha: rotina editando', "closeAllSheets(); openListSheet(); switchListTab('routines'); openRoutineForm(routinesDb[0].id);", '#list-sheet', { fim: true, depois: 'closeRoutineForm(true);' }],
        ['Ficha: despesa parcelada', "closeAllSheets(); openListSheet(); switchListTab('financial'); openFinancialForm(); selectFinancialType('installment');", '#list-sheet', { fim: true, depois: 'closeFinancialForm(true);' }],
        ['Ficha: editar nota', "closeAllSheets(); openListSheet(); switchListTab('notes'); openEditNote(notesDb[0].id);", '#list-sheet', { depois: 'cancelNoteForm();' }],
        ['Ficha: categoria da meta', "closeAllSheets(); openListSheet(); switchListTab('goals'); openGoalForm(goalsDb[0].id); goalPickList();", '#fx-pick-modal', { depois: 'fxPickClose(); closeGoalForm(); closeAllSheets();' }],
        ['Agenda: selos das metas', `closeAllSheets(); activeDateObj = new Date(2026, 10, 16); renderTimeline(); setTimeout(() => { const el = document.querySelector('.block-item .goal-badge'); if (el) el.closest('.block-item').scrollIntoView({ block: 'center' }); }, 50);`, null], // V40.34.0
        // V40.45.0: o filtro da agenda ligado (o botão TAGs com a tag e o olho; os escondidos viram contorno)
        ['Agenda: filtro por tag', "closeAllSheets(); activeDateObj = new Date(2026, 10, 16); agTagFilter = tagsDb[0].id; agHideDone = true; renderTimeline(); document.getElementById('timeline-scroll').scrollTop = 0;", null, { depois: "agTagFilter = ''; agHideDone = false; agFilterSave(); renderTimeline();" }],
        ['Config', 'closeAllSheets(); openConfigSheet();', '#config-sheet', { fim: true }],
        ['Config: Horário', 'openConfigHours();', '#config-sheet', { fim: true }],
        ['Config: Aparência', 'openConfigSheet(); openConfigAppearance();', '#config-sheet', { fim: true }],
        ['Config: Períodos', 'openConfigSheet(); openConfigPeriods();', '#config-sheet', { fim: true }],
        ['Config: Backup', 'openConfigSheet(); openConfigBackup();', '#config-sheet', { fim: true }],
        ['Config: Arquivados', 'openConfigSheet(); openConfigArchive();', '#config-sheet', { fim: true }],
        ['Config: Sincronizar', 'openConfigSheet(); openConfigSync();', '#config-sheet', { fim: true }],
        ['Config: Avisos', 'openConfigSheet(); openConfigAvisos();', '#config-sheet', { fim: true, espera: 700 }], // V40.42.0: sem conta ("Entre na sua conta primeiro")
        // V40.42.0: a cara de "ligados" (só a tela: ligar de verdade precisa do serviço de push, que o Chrome do teste não tem)
        ['Config: Avisos (ligados)', "window.__av = { e: FazAvisos.estado, r: FazAvisos.revalidar, p: FazAvisos.preparar, c: window.fazSyncConta }; FazAvisos.estado = () => ({ suporte: 'ok', permissao: 'granted', on: true, minutos: 10 }); FazAvisos.revalidar = () => Promise.resolve({ ok: true, on: true }); FazAvisos.preparar = () => Promise.resolve(true); window.fazSyncConta = () => Promise.resolve({ sb: {}, uid: 'u', token: 't' }); openConfigSheet(); openConfigAvisos(); setTimeout(() => { document.getElementById('avisos-msg').textContent = 'Enviado! O aviso chega em alguns segundos.'; }, 200);", '#config-sheet', { fim: true, espera: 700, depois: 'FazAvisos.estado = __av.e; FazAvisos.revalidar = __av.r; FazAvisos.preparar = __av.p; window.fazSyncConta = __av.c; openConfigSheet();' }],
        ['Tags', 'closeAllSheets(); openTagsSheet();', '#tags-sheet', { fim: true }],
        ['Relatórios', 'closeAllSheets(); openReportsSheet();', '#reports-sheet', { fim: true }],
        ['Períodos (agendar)', 'closeAllSheets(); openPeriodSelectSheet();', '#period-select-sheet', { fim: true }],
        ['Duplicar', `closeAllSheets(); duplicateTask(db.find((x) => x.date === '2026-11-16').id, { stopPropagation() {} });`, '#clone-sheet', { fim: true }],
        ['Vincular nota', `closeAllSheets(); openLinkNoteSheet(db.find((x) => x.date === '2026-11-16').id, { stopPropagation() {} });`, '#link-note-sheet', { fim: true }],
        ['Janelinha: menu da lista', "closeAllSheets(); openListSheet(); switchListTab('backlog'); scrollToColumn(backlogColumnsDb[1].id); openColumnMenuFromHeader();", '#column-menu-modal', { depois: 'closeColumnMenu(); closeAllSheets();' }], // V40.33.0: setas Esquerda/Direita
        ['Janelinha: editar bloco', `closeAllSheets(); openEditModal(db.find((x) => x.date === '2026-11-16').id);`, '#edit-task-modal', { depois: 'cancelEdit();' }],
        ['Janelinha: cartão da sublista', "closeAllSheets(); openSublistCard('f_ip_sub', 'cd_ip1', { stopPropagation() {} });", '#sub-card-modal', { depois: 'closeSubCard();' }], // V40.34.0: + linha Meta
        // V40.51.2: as duas na Ficha (sobem de baixo); a folha da tag por cima do Editar e o ⋯ do cartão
        ['Janelinha: editar bloco (folha da tag)', `closeAllSheets(); openEditModal(db.find((x) => x.date === '2026-11-16').id); editPickTag();`, '#fx-pick-modal', { depois: 'fxPickClose(); cancelEdit();' }],
        ['Janelinha: o ⋯ do cartão da sublista', "closeAllSheets(); openSublistCard('f_ip_sub', 'cd_ip1', { stopPropagation() {} }); subCardMore();", '#fx-pick-modal', { depois: 'fxPickClose(); closeSubCard();' }],
        ['Janelinha: apagar bloco', `closeAllSheets(); openDeleteModal(db.find((x) => x.date === '2026-11-16').id);`, '#delete-task-modal', { depois: 'cancelDelete();' }],
        ['Janelinha: horário', `closeAllSheets(); openTimePicker(db.find((x) => x.date === '2026-11-16').id, { stopPropagation() {} });`, '#time-picker-modal', { depois: 'cancelTimePicker();' }],
        ['Janelinha: repetir', `closeAllSheets(); duplicateTask(db.find((x) => x.date === '2026-11-16').id, { stopPropagation() {} }); promptCloneQtd('daily');`, '#clone-qtd-modal', { depois: 'cancelCloneQtd();' }], // V40.36.1: −/+ e o resumo
        // V40.46.0: a pergunta "Descartar?" (por cima do formulário da tarefa nova com texto)
        ['Janelinha: descartar?', "closeAllSheets(); openListSheet(); switchListTab('backlog'); openBacklogForm(); setTimeout(() => { document.getElementById('backlog-input').value = 'Comprar pão'; document.querySelector('#backlog-form-view [data-voltar]').click(); }, 80);", '#discard-modal', { espera: 500, depois: 'fgDiscard(); closeAllSheets();' }],
        ['Janelinha: filtrar por tag', "closeAllSheets(); openAgFilter();", '#ag-filter-modal', { depois: 'closeAgFilter();' }], // V40.45.0 (V40.49.0: o funil, só a tag)
        // V40.47.0: Quadros (sem conta; e com conta, com a tela "de mentira" do sync: o celular do teste não loga)
        // V40.49.0: a janelinha do quadro (o ⋯ ao lado do nome, nas abas; era a Config → Quadros): o seu (com o e-mail) e o de outra pessoa
        ['Janelinha: o quadro', QD_FAKE + "closeAllSheets(); openListSheet(); blSetBoard('" + QD.id + "'); blBoardOptions('" + QD.id + "');", '#board-modal', { depois: "closeBoardModal(); blSetBoard(''); if (window.__qdReal) window.fazQuadros = window.__qdReal; closeAllSheets();" }],
        ['Janelinha: o quadro de outra pessoa', QD_FAKE + "closeAllSheets(); openListSheet(); blSetBoard('" + QD2.id + "'); blBoardOptions('" + QD2.id + "');", '#board-modal', { depois: "closeBoardModal(); blSetBoard(''); if (window.__qdReal) window.fazQuadros = window.__qdReal; closeAllSheets();" }],
        ['Janelinha: mudar de quadro', QD_FAKE + "closeAllSheets(); openListSheet(); switchListTab('backlog'); scrollToColumn(backlogColumnsDb[1].id); activeColumnId = backlogColumnsDb[1].id; openShareColumn();", '#share-list-modal', { depois: 'closeShareList(); closeAllSheets();' }],
        ['Lista: compartilhada comigo', QD_COL + "closeAllSheets(); openListSheet(); switchListTab('backlog'); activeColumnId = 'sh_aaaaaaaa_col_x'; renderBacklog(); scrollToColumn('sh_aaaaaaaa_col_x');", '#list-sheet', { espera: 600 }],
        ['Janelinha: menu da lista compartilhada', 'openColumnMenuFromHeader();', '#column-menu-modal', { depois: QD_UNDO + 'closeColumnMenu(); closeAllSheets();' }],
        // V40.48.0: o menu grande (botão dos itens) e os quadros com abas (com os quadros de mentira: Casa com gente, Empresa vazio)
        ['Menu grande', 'closeAllSheets(); openHub();', '#list-sheet'],
        ['Relatórios pelo menu', "closeAllSheets(); openHub(); hubOpen('reports');", '#reports-sheet', { fim: true }], // V40.49.0: com o "Menu" no topo
        ['Tags pelo menu', "closeAllSheets(); openHub(); hubOpen('tags');", '#tags-sheet', { fim: true }],
        ['Quadros: aba de um quadro', QD_FAKE + QD_COL + "closeAllSheets(); openListSheet(); blSetBoard('" + QD.id + "');", '#list-sheet', { espera: 600, depois: QD_UNDO + "blSetBoard(''); closeAllSheets();" }],
        ['Quadros: quadro vazio', QD_FAKE + "closeAllSheets(); openListSheet(); blSetBoard('" + QD2.id + "');", '#list-sheet', { depois: "blSetBoard(''); if (window.__qdReal) window.fazQuadros = window.__qdReal; closeAllSheets();" }],
        ['Janelinha: trazer uma lista', QD_FAKE + "closeAllSheets(); openListSheet(); blSetBoard('" + QD2.id + "'); blBringList();", '#share-list-modal', { depois: "closeShareList(); blSetBoard(''); if (window.__qdReal) window.fazQuadros = window.__qdReal; closeAllSheets();" }],
        // V40.55.0: o fundo dos quadros (Config → Aparência): a mesma cor no Pessoal, num quadro e no quadro vazio; a Ficha e a
        // lista dos quadros continuam com o fundo de sempre
        ['Config: Aparência, fundo Azul', "window.__bbAntes = boardBg; closeAllSheets(); openConfigSheet(); openConfigAppearance(); fazBoardBgSave('#0079bf'); document.getElementById('config-appearance-view').scrollTop = 9999;", '#config-sheet', { confere: "(() => { const on = document.querySelector('#board-bg-picker .bbg-tile.on'), t = [...document.querySelectorAll('#board-bg-picker .bbg-tile')]; if (!on || on.dataset.bbg !== '#0079bf') return 'o Azul não ficou marcado'; if (t.some((b) => { const n = b.querySelector('.bbg-name'); return n.scrollWidth > n.clientWidth + 1; })) return 'nome cortado'; const r0 = t[0].getBoundingClientRect(), r4 = t[4].getBoundingClientRect(), r5 = t[5].getBoundingClientRect(); return Math.abs(r0.top - r4.top) < 1 && r5.top > r0.bottom ? '' : 'não ficou em 2 linhas de 5'; })()" }],
        ['Quadros: fundo azul (Pessoal)', "closeAllSheets(); openListSheet(); blSetBoard('');", '#list-sheet', { confere: FUNDO('rgb(0, 121, 191)') }],
        ['Quadros: fundo azul, 2 listas', 'setBacklogZoom(2);', '#list-sheet', { confere: FUNDO('rgb(0, 121, 191)'), depois: 'setBacklogZoom(1);' }],
        ['Quadros: fundo azul, um quadro', QD_FAKE + QD_COL + "closeAllSheets(); openListSheet(); blSetBoard('" + QD.id + "');", '#list-sheet', { espera: 600, confere: FUNDO('rgb(0, 121, 191)'), depois: QD_UNDO + "blSetBoard(''); closeAllSheets();" }],
        ['Quadros: fundo azul, quadro vazio', QD_FAKE + "closeAllSheets(); openListSheet(); blSetBoard('" + QD2.id + "');", '#list-sheet', { confere: VAZIO_COR, depois: "blSetBoard(''); if (window.__qdReal) window.fazQuadros = window.__qdReal; closeAllSheets();" }],
        ['Quadros: fundo azul, a Ficha', "closeAllSheets(); openListSheet(); blSetBoard(''); openBacklogForm();", '#list-sheet', { confere: BRANCO('rgb(248, 250, 252)') }],
        ['Quadros: fundo azul, a lista dos quadros', 'closeBacklogForm(true); blShowBoards();', '#list-sheet', { confere: BRANCO('rgb(255, 255, 255)'), depois: "fazBoardBgSave(window.__bbAntes || ''); closeAllSheets();" }],
        // V40.56.0: a mesma cor na agenda (um dia, 3 dias, vagos ocultos) e o "Ocultar concluídos" sem o contorno do concluído
        ['Agenda: fundo azul', "window.__bbAg = boardBg; closeAllSheets(); fazBoardBgSave('#0079bf'); activeDateObj = new Date(2026, 10, 16); renderTimeline(); document.getElementById('timeline-scroll').scrollTop = 0;", null, { confere: AG_COR() }], // do começo do dia, como a 'Agenda' (rolado, os blocos passam por baixo do topo, de propósito)
        ['Agenda: fundo azul, 3 dias', "setTlDays(3); document.getElementById('timeline-scroll').scrollTop = 0; document.getElementById('toast').classList.add('opacity-0');", null, { confere: AG_COR("const c = document.querySelector('#blocks-container .tl-col.tl-col-next'); if (!c || getComputedStyle(c).borderLeftColor !== 'rgba(255, 255, 255, 0.18)') return 'a linha entre os dias não ficou clara';"), depois: 'setTlDays(1); renderTimeline();' }],
        ['Agenda: fundo azul, vagos ocultos', "tlCompact = true; renderTimeline(); document.getElementById('timeline-scroll').scrollTop = 0;", null, { confere: AG_COR("if (!document.querySelector('#blocks-container .tl-gap')) return 'sem a faixa do vago oculto';"), depois: 'tlCompact = false; renderTimeline();' }],
        ['Agenda: fundo azul, ocultar concluídos', "agTagFilter = tagsDb[0].id; agHideDone = true; renderTimeline(); document.getElementById('timeline-scroll').scrollTop = 0;", null, { confere: AG_COR("const dn = (id) => !!(db.find((b) => b.id === id) || {}).completed; if (!db.some((b) => b.date === '2026-11-16' && b.completed)) return 'o dia não tem concluído'; if ([...document.querySelectorAll('#blocks-container .tl-hidden')].some((e) => dn(e.dataset.hiddenId))) return 'o concluído ficou com o contorno'; if ([...document.querySelectorAll('#blocks-container .block-item[data-block-id]')].some((e) => dn(e.dataset.blockId))) return 'o concluído apareceu'; const h = document.querySelector('#blocks-container .tl-hidden'); if (!h) return 'sem o contorno da tag'; if (getComputedStyle(h).borderTopColor !== 'rgba(255, 255, 255, 0.55)') return 'o contorno da tag não ficou claro';"), depois: "agTagFilter = ''; agHideDone = false; agFilterSave(); fazBoardBgSave(window.__bbAg || ''); renderTimeline();" }],
        ['Janelinha: categoria das metas', "closeAllSheets(); openListSheet(); switchListTab('goals'); openGoalListMenu('gl_pessoal');", '#goal-list-menu-modal', { depois: "hideModal('goal-list-menu-modal'); closeAllSheets();" }], // V40.37.0: Pôr na agenda
        ['Tarefa na mão', `closeAllSheets(); scheduleBacklogItem(backlogDb[0].id);`, '#floating-task', { depois: 'cancelPendingTask();' }],
        // V40.43.0: com a tarefa na mão, o espaço livre dividido pelos Períodos (as partes são tocáveis: nada por cima delas)
        ['Agenda: tarefa na mão, partes por período', "closeAllSheets(); activeDateObj = new Date(2026, 10, 18); renderTimeline(); runRealTimeEngine(); scheduleBacklogItem(backlogDb[0].id); document.getElementById('timeline-scroll').scrollTop = 0;", null, { depois: 'cancelPendingTask();' }],
        ['Agenda: tarefa na mão, vagos ocultos', "closeAllSheets(); db.push({ id: 'f_ip_reu', type: 'focus', title: 'Reunião', startMin: 600, duration: 60, date: '2026-11-19', microblocks: [], completed: false, theme: 'focus', tagId: null, linkedNoteIds: [], expanded: false }); tlCompact = true; activeDateObj = new Date(2026, 10, 19); renderTimeline(); runRealTimeEngine(); scheduleBacklogItem(backlogDb[0].id); document.getElementById('timeline-scroll').scrollTop = 0;", null, { depois: "cancelPendingTask(); db = db.filter((b) => b.id !== 'f_ip_reu'); tlCompact = false; renderTimeline();" }],
        // V40.44.0: dia cheio (17/11, blocos colados): o "↓" de cada emenda encaixa descendo os de baixo
        ['Agenda: tarefa na mão, encaixar entre blocos', "closeAllSheets(); activeDateObj = new Date(2026, 10, 17); renderTimeline(); runRealTimeEngine(); scheduleBacklogItem(backlogDb[0].id); changeFloatDuration(30); document.getElementById('timeline-scroll').scrollTop = 0;", null, { depois: 'cancelPendingTask();' }],
        // V40.47.1: sublistas de 5, 10, 15 e 20 min (e blocos de 5 e 15 min) numa tarde sem nada: tudo cabe no bloco
        ['Agenda: sublistas curtas', "closeAllSheets(); (() => { const cs = (n) => Array.from({ length: n }, (_, i) => ({ id: 'cd_ipc' + n + i, title: 'Cartão ' + (i + 1), done: i === 0, microblocks: [] })), add = (o) => db.push(Object.assign({ type: 'focus', date: '2026-11-16', microblocks: [], completed: false, theme: 'focus', tagId: null, linkedNoteIds: [], expanded: false }, o)); add({ id: 'f_ipc1', title: 'CAR CHEVETTE', startMin: 840, duration: 5 }); add({ id: 'f_ipc2', title: 'CONSULTA DO DIA', startMin: 845, duration: 5, cards: cs(4) }); add({ id: 'f_ipc3', title: 'LIGAÇÕES RÁPIDAS', startMin: 850, duration: 10, cards: cs(3) }); add({ id: 'f_ipc4', title: 'PAPELADA DO CARTÓRIO', startMin: 860, duration: 15, cards: cs(2) }); add({ id: 'f_ipc5', title: 'MERCADO', startMin: 875, duration: 20, cards: cs(5) }); add({ id: 'f_ipc6', title: 'GEO FOGAÇA', startMin: 895, duration: 15 }); add({ id: 'f_ipc7', title: 'COR ESCURA', startMin: 910, duration: 5, cards: cs(1), color: '#1e3a8a' }); activeDateObj = new Date(2026, 10, 16); renderTimeline(); runRealTimeEngine(); const el = document.querySelector('[data-block-id=\"f_ipc1\"]'); if (el) el.scrollIntoView({ block: 'center' }); })();", null, { depois: "db = db.filter((b) => !/^f_ipc/.test(b.id)); renderTimeline();" }],
        ['Agenda: tarefa na mão, 3 dias',"closeAllSheets(); activeDateObj = new Date(2026, 10, 16); setTlDays(3); scheduleBacklogItem(backlogDb[0].id); document.getElementById('timeline-scroll').scrollTop = 0; document.getElementById('toast').classList.add('opacity-0');", null, { espera: 600, depois: 'cancelPendingTask(); setTlDays(1); renderTimeline();' }],
        ['Barrinha do Desfazer', `closeAllSheets(); (() => { const b = db.find((x) => x.date === '2026-11-16'); toggleBlockCompletion(b.id, { stopPropagation() {} }); })();`, '#undo-bar', { espera: 400, depois: '(() => { const b = db.find((x) => x.date === "2026-11-16"); toggleBlockCompletion(b.id, { stopPropagation() {} }); undoBarHide && undoBarHide(); })();' }]
    ];

    for (const ip of IPHONES) {
        console.log(`\n${ip.nome} (${ip.w}×${ip.h}, ` + (ip.android ? `barra de navegação ${ip.bot} px):` : `barra de status ${ip.top} px, risco de início ${ip.bot} px):`));
        const { ctx, m } = await abrirIphone(ip);
        for (const [nome, abre, raiz, opts] of TELAS) {
            try { if (abre) await m.evaluate(abre); } catch (e) { ok(false, `${nome}: não abriu (${String(e.message || e).slice(0, 120)})`); continue; }
            await m.waitForTimeout((opts && opts.espera) || 450);
            const probs = await conferir(m, ip, raiz, opts);
            if (opts && opts.confere) { const msg = await m.evaluate(opts.confere); if (msg) probs.push({ tipo: msg, quem: '', rect: '' }); } // V40.50.0: conferência própria da tela
            const lista = probs.map((p) => `${p.tipo}: ${p.quem} [${p.rect}]`);
            ok(!probs.length, `${nome}` + (probs.length ? ':\n        - ' + lista.slice(0, 8).join('\n        - ') + (lista.length > 8 ? `\n        (+${lista.length - 8})` : '') : ''));
            if (ip.w === 390 || ip.android) await foto(m, (ip.foto || 'iphone-') + nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.png');
            if (opts && opts.depois) { try { await m.evaluate(opts.depois); } catch (e) {} await m.waitForTimeout(150); }
        }
        await ctx.close();
    }
    ok(errs.length === 0, 'nenhum erro de página' + (errs.length ? ': ' + errs[0].slice(0, 160) : ''));
    await fim();
})().catch((e) => { console.error('ERRO', e); process.exit(2); });
