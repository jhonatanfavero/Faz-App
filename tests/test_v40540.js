// V40.54.0 — celular: sincronização mais rápida (pedido dele em 02/12, 09h51: "tem como deixar mais rápido a
// sincronização?"). A) as partes da rodada vão todas juntas (antes, uma esperava a outra: no iPhone da Tania a leitura
// levou 7 s ao abrir o app); B) a 1ª rodada começa logo ao abrir; C) com o app aberto, o celular ouve a nuvem: o que o
// PC muda chega em ~1 s (antes, até 60 s); D) o que o próprio celular mandou volta e NÃO dispara outra rodada; E) lista
// compartilhada de outra pessoa também chega na hora (e o que o celular manda pra ela também não volta como rodada);
// F) a conexão caiu e voltou: uma rodada pega o que mudou no meio; G) sair da conta para de ouvir; H) a versão.
// "Internet" de mentira: cada pedido leva 60 ms.
// Uso: TZ='America/Sao_Paulo' node tests/test_v40540.js <repo> <dados-ficticios.json>
const fs = require('fs'), path = require('path');
const REPO = process.argv[2], DADOS = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const boot = require('./boot_app');
const { makeServer, makeCreateClient } = require('./mock_supabase');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ✅', m); } else { fail++; console.log('  ❌ FALHOU:', m); } };
async function waitFor(fn, ms = 8000, step = 20) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (fn()) return Date.now() - t0; } catch (e) {} await sleep(step); } return -1; }

const UID = '11111111-2222-4333-8444-555555555555', DONO = 'aaaaaaaa-1111-4111-8111-111111111111';
const AUTH = 'sb-zlwocojndrjnuvoowzzu-auth-token', LAT = 60;
const PESSOAL = ['listas', 'tags', 'tarefas', 'blocos', 'rotinas', 'notas', 'financas', 'metas_listas', 'metas', 'metas_dias'];

(async () => {
  const server = makeServer();
  server.addUser('celular@teste.com', 'senha123', UID);
  server.addUser('dono@teste.com', 'senha123', DONO);
  // Os pedidos do celular: quando saiu, quando voltou, quantos ao mesmo tempo
  const reqs = []; let inflight = 0, maxInflight = 0, clientAt = 0;
  const wrapClient = (c) => {
    if (!clientAt) clientAt = Date.now();
    const from = c.from;
    c.from = (t) => {
      const q = from(t), then = q.then.bind(q);
      q.then = (res, rej) => {
        const r = { t, sel: String(q.cols || ''), op: q.op || 'select', start: Date.now(), end: 0 };
        reqs.push(r); inflight++; maxInflight = Math.max(maxInflight, inflight);
        const done = () => { inflight--; r.end = Date.now(); };
        return new Promise((k) => setTimeout(k, LAT)).then(() => then((v) => { done(); return res ? res(v) : v; }, (e) => { done(); if (rej) return rej(e); throw e; }));
      };
      return q;
    };
    return c;
  };
  const rodadas = () => reqs.filter((r) => r.t === 'listas' && r.op === 'select' && r.sel.startsWith('id,name,is_default')).length;
  const asSess = (uid, email) => ({ access_token: 'tok', user: { id: uid, email, user_metadata: {} } });
  server.storedSession = asSess(UID, 'celular@teste.com');
  const P = await boot(REPO, { ...DADOS.data, [AUTH]: '{"access_token":"tok"}' }, { server, wrapClient });
  const E = (x) => P.w.eval(x);
  const local = () => JSON.parse(P.L('tb_backlog_db') || '[]');
  ok(await waitFor(() => P.L('tb__sync'), 15000) >= 0, 'o celular entrou e fez a 1ª rodada');
  await sleep(300);

  console.log('A) As partes da rodada vão todas juntas:');
  const r1 = reqs.filter((r) => r.op === 'select' && PESSOAL.includes(r.t)).slice(0, PESSOAL.length);
  const spread = Math.max(...r1.map((r) => r.start)) - Math.min(...r1.map((r) => r.start));
  ok(r1.length === PESSOAL.length && new Set(r1.map((r) => r.t)).size === PESSOAL.length, `as 10 partes da sua conta foram pedidas (${r1.map((r) => r.t).join(', ')})`);
  ok(spread < LAT, `todas saíram antes de a 1ª voltar (${spread} ms entre a 1ª e a última; cada uma leva ${LAT} ms)`);
  ok(maxInflight >= PESSOAL.length, `até ${maxInflight} pedidos ao mesmo tempo (antes: 1 por vez)`);
  const leitura = Math.max(...r1.map((r) => r.end)) - Math.min(...r1.map((r) => r.start));
  ok(leitura < 4 * LAT, `a leitura da sua parte levou ${leitura} ms (uma por vez seriam pelo menos ${PESSOAL.length * LAT} ms)`);

  console.log('\nB) Ao abrir, a 1ª rodada começa logo:');
  const ate1 = reqs[0].start - clientAt;
  ok(ate1 >= 0 && ate1 < 900, `o 1º pedido saiu ${ate1} ms depois de o app ligar a nuvem (antes: 1,5 s de espera)`);

  console.log('\nC) Com o app aberto, o que o PC muda chega na hora:');
  ok(await waitFor(() => server.channels.some((c) => c.name === 'faz-cel-' + UID), 3000) >= 0, 'o celular está ouvindo a nuvem (canal desta conta)');
  const alvo = server.alive('tarefas', UID).find((t) => !t.archived);
  let n0 = rodadas();
  server.patch('tarefas', UID, alvo.id, { title: 'Mudou no PC' });
  let ms = await waitFor(() => (local().find((t) => t.id === alvo.id) || {}).title === 'Mudou no PC', 5000);
  ok(ms >= 0 && ms < 2000, `o nome que o PC mudou apareceu no celular em ${ms} ms (antes: até 60 s)`);
  await sleep(600);
  ok(rodadas() === n0 + 1, 'numa rodada só');
  n0 = rodadas();
  server.insert('tarefas', UID, { id: 'bl_do_pc_1', column_id: 'col_geral', title: 'Nova no PC', position: 999999 });
  ms = await waitFor(() => local().some((t) => t.id === 'bl_do_pc_1'), 5000);
  ok(ms >= 0 && ms < 2000, `a tarefa que o PC criou apareceu em ${ms} ms`);
  const bloco = server.alive('blocos', UID)[0];
  if (bloco) {
    server.patch('blocos', UID, bloco.id, { title: 'Bloco mudou no PC' });
    ms = await waitFor(() => (JSON.parse(P.L('tb_master_db') || '[]').find((b) => b.id === bloco.id) || {}).title === 'Bloco mudou no PC', 5000);
    ok(ms >= 0 && ms < 2000, `um bloco da agenda mudado no PC também (${ms} ms)`);
  } else ok(false, 'os dados fictícios deveriam ter blocos');
  await sleep(800);

  console.log('\nD) O que o próprio celular manda não dispara outra rodada:');
  n0 = rodadas();
  const meu = local().find((t) => t.id !== 'bl_do_pc_1');
  E(`(function(){ const t = backlogDb.find(x => x.id === ${JSON.stringify(meu.id)}); t.title = 'Mudei no celular'; saveBacklog(); })()`);
  ok(await waitFor(() => (server.get('tarefas', UID, meu.id) || {}).title === 'Mudei no celular', 6000) >= 0, 'a mudança do celular subiu');
  await sleep(1500);
  ok(rodadas() === n0 + 1, `uma rodada (a que subiu); a volta pelo "ao vivo" não puxou outra (${rodadas() - n0})`);

  console.log('\nE) Lista compartilhada de outra pessoa:');
  const keep = server.storedSession;
  server.storedSession = asSess(DONO, 'dono@teste.com');
  const cD = makeCreateClient(server)();
  server.storedSession = keep;
  const Q = (await cD.rpc('faz_quadro_criar', { p_nome: 'Casa' })).data;
  await cD.rpc('faz_quadro_adicionar', { p_quadro: Q, p_email: 'celular@teste.com' });
  await cD.from('listas').upsert({ user_id: DONO, id: 'col_casa', name: 'Mercado', is_default: false, position: 1024, created_ms: Date.now(), quadro_id: Q, deleted: false });
  await cD.from('tarefas').upsert({ user_id: DONO, id: 'bl_leite', column_id: 'col_casa', title: 'Leite', duration: 30, microblocks: [], position: 1024, deleted: false });
  await P.w.fazQuadros.atualizar();
  const LEITE = 'sh_aaaaaaaa_bl_leite';
  ok(await waitFor(() => local().some((t) => t.id === LEITE), 5000) >= 0, 'a lista "Mercado" do dono chegou no celular (com o Leite)');
  ok(await waitFor(() => server.channels.some((c) => c.name === 'faz-cel-sh-' + DONO), 3000) >= 0, 'e o celular passou a ouvir as listas dele');
  await sleep(500);
  n0 = rodadas();
  await cD.from('tarefas').update({ title: 'Leite integral' }).eq('user_id', DONO).eq('id', 'bl_leite');
  ms = await waitFor(() => (local().find((t) => t.id === LEITE) || {}).title === 'Leite integral', 5000);
  ok(ms >= 0 && ms < 2000, `o dono mudou o nome no PC dele: chegou no celular em ${ms} ms`);
  await sleep(800);
  n0 = rodadas();
  E(`(function(){ const t = backlogDb.find(x => x.id === ${JSON.stringify(LEITE)}); t.title = 'Leite desnatado'; saveBacklog(); })()`);
  ok(await waitFor(() => (server.get('tarefas', DONO, 'bl_leite') || {}).title === 'Leite desnatado', 6000) >= 0, 'o celular mudou a tarefa da lista dele: subiu na conta do dono');
  await sleep(1500);
  ok(rodadas() === n0 + 1, `e a volta não puxou outra rodada (${rodadas() - n0})`);

  console.log('\nF) A conexão caiu e voltou:');
  const ch = server.channels.find((c) => c.name === 'faz-cel-' + UID);
  const fora = server.alive('tarefas', UID).find((t) => !t.archived && t.id !== meu.id && t.id !== alvo.id);
  const row = server.get('tarefas', UID, fora.id);
  row.title = 'Mudou enquanto estava sem conexão'; row.updated_at = server.stamp(); // sem aviso "ao vivo" (estava fora)
  await sleep(1500);
  ok((local().find((t) => t.id === fora.id) || {}).title !== 'Mudou enquanto estava sem conexão', 'sem aviso, não chegou (ainda)');
  ch.cb('SUBSCRIBED');
  ms = await waitFor(() => (local().find((t) => t.id === fora.id) || {}).title === 'Mudou enquanto estava sem conexão', 5000);
  ok(ms >= 0 && ms < 2000, `voltou a ouvir: uma rodada pegou o que mudou no meio (${ms} ms)`);

  console.log('\nG) Sair da conta:');
  await P.w.fazSyncLogout(true);
  ok(!server.channels.some((c) => /^faz-cel-/.test(c.name)), 'para de ouvir (nenhum canal do celular ficou aberto)');
  n0 = rodadas();
  server.patch('tarefas', UID, alvo.id, { title: 'Depois de sair' });
  await sleep(1500);
  ok(rodadas() === n0, 'e o que muda na nuvem não dispara mais nada');

  console.log('\nH) Versão:');
  const sw = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  // (da V40.55.0 em diante, o número é o do sw.js: a suíte da versão nova confere qual é)
  const vNum = ((sw.match(/const CACHE_NAME = 'timeblock-v(\d+-\d+-\d+)';/) || [])[1] || '').replace(/-/g, '.'), vRe = vNum.replace(/\./g, '\\.');
  ok(/^40\.(5[4-9]\.\d+|[6-9]\d\.\d+)$/.test(vNum) && /\/\/ V10\.68 - v40\.54\.0 /.test(sw) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'index.html'), 'utf8')) && new RegExp(`v${vRe}<\\/div>`).test(fs.readFileSync(path.join(REPO, 'kanban.html'), 'utf8')) && new RegExp(`version: 'v${vRe}'`).test(fs.readFileSync(path.join(REPO, 'app.js'), 'utf8')), `v${vNum} (da V40.54.0 em diante) no sw.js, nos dois selos e no app.js`);
  const errs = P.errors.filter((e) => !/Not implemented: window\.(scrollTo|alert)/.test(e));
  ok(!errs.length, 'nenhum erro no app' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));

  console.log(`\n==== RESULTADO: ${pass} passaram, ${fail} falharam ====`);
  try { P.w.close(); } catch (e) {}
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('ERRO', e); console.log(`\n==== RESULTADO: ${pass} passaram, ${fail + 1} falharam ====`); process.exit(1); });
