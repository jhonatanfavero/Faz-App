#!/usr/bin/env node
// Roda todas as suítes de teste do Faz (é o que o "npm test" chama).
// Cada suíte roda num processo separado, sempre no fuso de São Paulo (Regra de Ouro: datas são locais).
//   node tests/run.js            resumo de cada suíte
//   node tests/run.js --tudo     mostra todas as verificações, uma por linha
const { spawnSync } = require('child_process'), path = require('path');
const ROOT = path.join(__dirname, '..'), DADOS = path.join(__dirname, 'dados-ficticios.json');
const SUITES = [
    ['Motor de sincronização (regras de mesclagem)', 'sim_sync.js', [path.join(ROOT, 'sync.js'), DADOS]],
    ['App do celular + sincronização', 'test_app.js', [ROOT, DADOS]],
    ['Agenda na nuvem, blocos de 5 min, segurança, iOS', 'test_v408.js', [ROOT, DADOS]],
    ['Cor do cartão e Arquivados', 'test_v409.js', [ROOT, DADOS]],
    ['Arrastar cartão entre listas (1 ou 2 na tela), Arquivar/Excluir e a beirada', 'test_v4091.js', [ROOT, DADOS]],
    ['Atualização de quem já sincronizava numa versão antiga', 'test_atualizacao.js', [ROOT, DADOS]],
    ['Rotinas, notas e finanças na nuvem (celular)', 'test_v4017.js', [ROOT, DADOS]],
    ['Tela do PC (kanban.html)', 'test_kanban.js', [ROOT, DADOS]],
    ['Tela do PC: Rotinas e Notas', 'test_kanban_v4017.js', [ROOT, DADOS]],
    ['Tela do PC: Tags e zoom', 'test_kanban_v4018.js', [ROOT, DADOS]],
    ['Tela do PC: Finanças e setas do teclado', 'test_kanban_v4019.js', [ROOT, DADOS]],
    ['Finanças do celular: editar sem estragar os valores por mês', 'test_v4019.js', [ROOT, DADOS]],
    ['Assistente: o cérebro e a aba do celular', 'test_assistente.js', [ROOT, DADOS]],
    ['Tela do PC: aba Assistente', 'test_kanban_v4020.js', [ROOT, DADOS]],
    ['Metas: as regras, a aba do celular, a nuvem e o Assistente', 'test_metas.js', [ROOT, DADOS]],
    ['Tela do PC: aba Metas', 'test_kanban_v4021.js', [ROOT, DADOS]],
    ['Tela do PC: notas no bloco e Dia com os vagos compactados', 'test_kanban_v4022.js', [ROOT, DADOS]],
    ['Sublista e vagos ocultos no celular (e na nuvem)', 'test_sublista.js', [ROOT, DADOS]],
    ['Tela do PC: sublista', 'test_kanban_v4024.js', [ROOT, DADOS]],
    ['Desfazer e refazer no celular (e na nuvem)', 'test_desfazer.js', [ROOT, DADOS]],
    ['Tela do PC: Desfazer (Ctrl+Z) e Refazer; dois cliques no horário vazio', 'test_kanban_v4025.js', [ROOT, DADOS]],
    ['Dois toques no horário vazio (celular)', 'test_dois_toques.js', [ROOT, DADOS]],
    ['Agenda afastada no celular: 2 ou 3 dias lado a lado', 'test_agenda_dias.js', [ROOT, DADOS]],
    ['Botão voltar do celular', 'test_voltar.js', [ROOT, DADOS]],
    ['Tela do PC: duração, mesmo dia, Duplicar e sublista na Semana', 'test_kanban_v4028.js', [ROOT, DADOS]],
    ['Tela do PC: Relatórios (as mesmas contas do celular) e Semana de segunda a domingo', 'test_kanban_v4029.js', [ROOT, DADOS]],
    ['Sublista arrastando no celular: cartão sai, muda de sublista e bloco entra', 'test_sublista_arrastar.js', [ROOT, DADOS]],
    ['Recorrente sem fim, até encerrar (celular, nuvem e PC)', 'test_recorrente.js', [ROOT, DADOS]],
    ['Dias lado a lado: arrastar bloco de um dia pro outro (celular)', 'test_arrastar_dias.js', [ROOT, DADOS]],
    ['Configurações no PC: cor do app e horário do dia, nos 2 sentidos', 'test_preferencias.js', [ROOT, DADOS]],
    ['Ordem das listas: arrastar e menu, no celular e no PC (Desfazer e nuvem)', 'test_ordem_listas.js', [ROOT, DADOS]],
    ['Metas etapa 2: bloco, tarefa, rotina e cartão ligados a uma meta; gráfico (celular, nuvem e PC)', 'test_metas_etapa2.js', [ROOT, DADOS]],
    ['Busca na agenda: PC (nome, checklist, sublista e tag; abrir, teclado, nuvem) e as mesmas regras no celular', 'test_busca_agenda.js', [ROOT, DADOS]],
    ['PC: Repetir bloco (todo dia, semana ou mês) e os 3 pontinhos na visão Dia', 'test_repetir_pc.js', [ROOT, DADOS]],
    ['Celular: Repetir igual ao PC, cartão curto sem fatia, Metas, nome pela meta, vagos com 2 dias (V40.36.1)', 'test_v40361.js', [ROOT, DADOS]],
    ['Sublista de metas: "Pôr na agenda" da categoria (celular e PC)', 'test_sublista_metas.js', [ROOT, DADOS]],
    ['Voltar pra lista de onde veio (ou pra primeira): celular, nuvem e PC', 'test_volta_lista.js', [ROOT, DADOS]],
    ['Busca nas Listas: filtra as próprias listas (celular e PC)', 'test_busca_listas.js', [ROOT, DADOS]],
    ['PC, visão Dia: cartão sai da sublista arrastando, muda de sublista e bloco entra', 'test_dia_sublista_pc.js', [ROOT, DADOS]],
    ['Períodos nos 2 sentidos (celular, conta e PC): Configurações e Novo bloco', 'test_periodos.js', [ROOT, DADOS]],
    ['PC: Salvar backup (o mesmo arquivo do celular, que abre igual num celular novo)', 'test_backup_pc.js', [ROOT, DADOS]],
    ['Avisos dos compromissos: a função da nuvem (cifra, assinatura, hora de cada aparelho, uma vez só)', 'test_avisos_servidor.js', [ROOT]],
    ['Avisos dos compromissos: ligar no celular e no PC, o service worker e as regras do banco', 'test_avisos.js', [ROOT, DADOS]],
    ['"Soltar aqui" pelos Períodos: o espaço livre dividido por Manhã, Tarde... (celular e PC)', 'test_soltar_periodos.js', [ROOT, DADOS]],
    ['Blocos de baixo abrem espaço: encaixar e esticar descendo os de baixo (celular e PC)', 'test_empurrar.js', [ROOT, DADOS]],
    ['Filtro da agenda no celular: tag e "Ocultar concluídos" pelo botão TAGs', 'test_filtro_celular.js', [ROOT, DADOS]],
    ['"Descartar?" ao fechar um formulário com texto não salvo (celular e PC)', 'test_descartar.js', [ROOT, DADOS]],
    ['Quadros e listas compartilhadas: as regras, a nuvem e dois celulares (dono e quem está no quadro)', 'test_quadros.js', [ROOT, DADOS]],
    ['Quadros e listas compartilhadas na tela do PC (quem está no quadro e o dono, ao vivo)', 'test_quadros_pc.js', [ROOT, DADOS]],
    ['V40.47.1: sublista curta numa linha (celular e PC), o + sem teclado e o Config só a engrenagem', 'test_v40471.js', [ROOT, DADOS]],
    ['Menu grande e quadros com abas (celular e PC)', 'test_quadros_abas.js', [ROOT, DADOS]],
    ['V40.49.0: Semana em tira, o ⋯ e o topo que encolhe; a janelinha do quadro; Configurações do PC por tópicos', 'test_v40490.js', [ROOT, DADOS]],
    ['V40.50.0: o calendário da agenda (a data do topo no celular, o nome da semana/dia no PC)', 'test_v40500.js', [ROOT, DADOS]],
    ['V40.50.1: o topo do iPhone instalado fora da faixa que o iOS 26 embaça', 'test_v40501.js', [ROOT]],
    ['V40.51.0: a Ficha (tarefa, rotina, nota, despesa e meta no celular; o cartão e as janelas no PC)', 'test_v40510.js', [ROOT, DADOS]],
    ['V40.51.1: o + da agenda na Ficha (Tipo, Duração, Tag, Meta, Período inteiro)', 'test_v40511.js', [ROOT, DADOS]],
    ['V40.51.2: o Editar da agenda e o Cartão da sublista na Ficha (sobem de baixo; a folha por cima)', 'test_v40512.js', [ROOT, DADOS]],
    ['V40.52.0: tarefas sem duração ("Quanto tempo?"), notas nos cartões, Semana em janela e arrastar o checklist (celular e PC)', 'test_v40520.js', [ROOT, DADOS]],
    ['V40.53.0: Quadros no celular no jeito do Trello (topo só com o ←, lista dos quadros, Adicionar cartão no fim, a Ficha com Lista e Agendar)', 'test_v40530.js', [ROOT, DADOS]],
    ['V40.53.1: Arquivar e Excluir em cima (no lugar do topo das Listas) e menores', 'test_v40531.js', [ROOT, DADOS]],
    ['V40.53.2: PC, as setas da Agenda andam um dia (com qualquer número de dias na tela)', 'test_v40532.js', [ROOT, DADOS]],
    ['V40.53.3: celular, deslizar a agenda anda um dia (com 1, 2 ou 3 dias na tela)', 'test_v40533.js', [ROOT, DADOS]],
    ['V40.53.4: PC, atalhos do zoom (Ctrl +, Ctrl − e Ctrl 0) nas Listas e na Semana; quadro novo abre no meio de uma releitura', 'test_v40534.js', [ROOT, DADOS]],
    ['V40.54.0: celular, sincronização mais rápida (tudo junto, começa logo, ouve a nuvem com o app aberto)', 'test_v40540.js', [ROOT, DADOS]],
    ['V40.55.0: fundo dos quadros (uma cor pra todos), em Aparência no celular e no PC, pela conta', 'test_v40550.js', [ROOT, DADOS]],
    ['V40.56.0: o mesmo fundo na agenda (celular e PC) e o "Ocultar concluídos" sem o contorno do concluído', 'test_v40560.js', [ROOT, DADOS]],
    ['V40.56.1: o cartão aberto na agenda do celular não fecha ao rolar nem ao ir pra outro dia, e abre e fecha com dois toques', 'test_v40561.js', [ROOT, DADOS]],
    ['V40.56.2: sem limite de letras nos cartões (até 2.000, o da nuvem) e o nome que quebra a linha no celular', 'test_v40562.js', [ROOT, DADOS]],
    ['V40.56.3: o cartão empurrado pra beirada faz o quadro correr pro lado, uma lista por vez', 'test_v40563.js', [ROOT, DADOS]],
    ['V40.56.4: a faixa da beirada só acende do lado em que o quadro ainda anda', 'test_v40564.js', [ROOT, DADOS]],
    ['V40.56.5: o cartão novo da agenda começa com 5 min (celular e PC)', 'test_v40565.js', [ROOT, DADOS]],
    ['Texto digitado nunca vira HTML', 'test_injecao.js', [ROOT]],
];
// A versão tem que ser a mesma no selo do celular, no selo do PC, no cache do service worker, no backup e no package.json.
const fs = require('fs'), ler = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), acha = (txt, re) => (txt.match(re) || [])[1] || '?';
const versoes = {
    'index.html (selo)': acha(ler('index.html'), /select-none">v(\d+\.\d+\.\d+)<\/div>/),
    'kanban.html (selo)': acha(ler('kanban.html'), /id="pc-version"[^>]*>v(\d+\.\d+\.\d+)</),
    'sw.js (CACHE_NAME)': acha(ler('sw.js'), /CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)'/).replace(/-/g, '.'),
    'app.js (backup)': acha(ler('app.js'), /version: 'v(\d+\.\d+\.\d+)'/),
    'package.json': JSON.parse(ler('package.json')).version,
};
const distintas = [...new Set(Object.values(versoes))];
let versaoErrada = distintas.length !== 1 || distintas[0] === '?';
console.log((versaoErrada ? '❌ Versão diferente entre os arquivos: ' + JSON.stringify(versoes) : '✅ Versão ' + distintas[0] + ' igual nos 5 lugares') + '\n');
const tudo = process.argv.includes('--tudo');
let passou = 0, falhou = 0, quebradas = 0;
for (const [nome, arquivo, args] of SUITES) {
    const t0 = Date.now();
    const r = spawnSync(process.execPath, [path.join(__dirname, arquivo), ...args], { encoding: 'utf8', env: { ...process.env, TZ: 'America/Sao_Paulo' }, timeout: 300000 });
    const out = (r.stdout || '') + (r.stderr || '');
    const m = out.match(/RESULTADO: (\d+) passaram, (\d+) falharam/);
    const ok = !!m && m[2] === '0' && r.status === 0;
    if (m) { passou += +m[1]; falhou += +m[2]; }
    if (!ok && !(m && +m[2] > 0)) quebradas++;
    console.log(`${ok ? '✅' : '❌'} ${nome}: ${m ? m[1] + ' passaram, ' + m[2] + ' falharam' : 'não terminou'} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    if (tudo || !ok) console.log(out.split('\n').filter((l) => tudo || /FALHOU|ERRO|Error|^\s+at /.test(l)).slice(0, tudo ? 400 : 25).map((l) => '    ' + l).join('\n'));
}
console.log(`\n${falhou || quebradas ? '❌' : '✅'} TOTAL: ${passou} verificações passaram, ${falhou} falharam` + (quebradas ? `, ${quebradas} suíte(s) não terminaram` : ''));
process.exit(falhou || quebradas || versaoErrada ? 1 : 0);
