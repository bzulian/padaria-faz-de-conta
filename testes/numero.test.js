import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { conferir, desde, doCodigo, lerLinha, quemFechou, resumir } from '../.github/numero/conferir.js';

// Uma chave só destes testes; a de verdade não está no repositório.
const par = generateKeyPairSync('ed25519');
const chave = par.publicKey.export({ type: 'spki', format: 'pem' });
const T = 'T-20300101-7';
const R = 'R-20300101-1';
const REPOSITORIO = 'alguem/padaria';

function linha({ numero = T, branch = `${T}-limpar`, ramo, nome, livre, avisa, fechadoAvisa, dizSeFecha, leitura, marcas = [], repositorio = REPOSITORIO } = {}) {
  const extras = [livre && 'mexe na conferência', avisa && 'princípio só avisa', fechadoAvisa && 'fechado só avisa', dizSeFecha && 'diz se fecha', leitura, ...marcas].filter(Boolean);
  const texto = ['trabalho-1', repositorio, numero, branch, ramo ?? '-', nome ?? '-', extras.join(', ') || '-'].join('\n');
  const assinatura = sign(null, Buffer.from(texto), par.privateKey).toString('base64url');
  return `Trabalho: ${[numero, ramo, nome, ...extras, assinatura].filter(Boolean).join(' · ')}`;
}

function regras(mudancas = {}) {
  const pr = {
    repositorio: REPOSITORIO,
    branch: `${T}-limpar`,
    deFora: false,
    titulo: `Botão Limpar (${T})`,
    descricao: `**Antes:** nada\n\n${linha()}\nFecha ${T}`,
    commits: [`Botão Limpar\n\n${T}`],
    arquivos: ['README.md'],
    chave,
    ...mudancas,
  };
  return conferir(pr).map((e) => e.regra);
}

test('o pull request certo passa, no ramo e fora dele', () => {
  assert.deepEqual(regras(), []);
  assert.deepEqual(regras({ branch: 'claude/sorteado', descricao: linha({ branch: 'claude/sorteado' }) }), []);
  const branch = `${R}/${T}-limpar`;
  const descricao = linha({ branch, ramo: R, nome: 'cardapio-novo' });
  assert.deepEqual(regras({ branch, descricao, titulo: `Botão Limpar (${T}, ${R})` }), []);
  assert.deepEqual(regras({ branch, descricao }), []);
});

test('sem número, ou só com o ramo, diz tudo o que falta de uma vez', () => {
  const nada = { branch: 'claude/sorteado', titulo: 'Botão', descricao: '', commits: ['Botão'] };
  assert.deepEqual(regras(nada), ['sem_numero', 'sem_assinatura']);
  assert.deepEqual(regras({ ...nada, titulo: `Botão (${R})` }), ['so_ramo', 'sem_assinatura']);
  assert.deepEqual(regras({ titulo: 'Botão' }), ['titulo_sem_numero']);
});

test('número diferente em dois lugares é recusado, venha de onde vier', () => {
  const outro = 'T-20300101-8';
  assert.deepEqual(regras({ titulo: `Botão (${outro})` }), ['numeros_diferentes']);
  assert.deepEqual(regras({ commits: ['Botão', `Outro ${outro}`] }), ['numeros_diferentes']);
  assert.deepEqual(regras({ branch: `${outro}-limpar`, descricao: linha({ branch: `${outro}-limpar` }) }), ['numeros_diferentes']);
});

test('assinatura de outro branch, outro repositório ou inventada não vale', () => {
  assert.deepEqual(regras({ descricao: linha({ branch: 'claude/outro' }) }), ['assinatura_nao_vale']);
  assert.deepEqual(regras({ descricao: linha({ repositorio: 'alguem/outra' }) }), ['assinatura_nao_vale']);
  assert.deepEqual(regras({ descricao: `Trabalho: ${T} · abc` }), ['assinatura_nao_vale']);
  assert.deepEqual(regras({ descricao: `Trabalho: ${T}` }), ['sem_assinatura']);
  assert.deepEqual(regras({ descricao: `<!-- ${linha()} -->` }), ['sem_assinatura']);
});

test('o ramo que aparece tem de ser o do trabalho, e pull request não fecha ramo', () => {
  assert.deepEqual(regras({ titulo: `Botão (${T}, ${R})` }), ['ramo_errado']);
  const branch = `${R}/${T}-limpar`;
  assert.deepEqual(regras({ branch, descricao: linha({ branch }) }), ['ramo_errado']);
  // O ramo assinado não se troca à mão.
  const trocado = linha({ ramo: R, nome: 'cardapio-novo' }).replace(R, 'R-20300101-2');
  assert.deepEqual(regras({ descricao: trocado }), ['assinatura_nao_vale']);
  assert.deepEqual(regras({ descricao: `${linha()}\nFecha ${R}` }), ['fecha_ramo']);
  assert.deepEqual(regras({ descricao: `${linha()}\nFecha T-20300101-9` }), ['fecha_outro']);
});

test('mudar .github pede assinatura própria, e o que vem de fora não entra', () => {
  const arquivos = ['.github/workflows/testes.yml'];
  assert.deepEqual(regras({ arquivos }), ['mexe_na_conferencia']);
  assert.deepEqual(regras({ arquivos, descricao: linha({ livre: true }) }), []);
  assert.deepEqual(regras({ arquivos, descricao: linha().replace(' · ', ' · mexe na conferência · ') }), ['assinatura_nao_vale']);
  assert.deepEqual(regras({ deFora: true }), ['de_fora']);
});

test('a resposta cabe em 140 letras', () => {
  assert.equal(resumir([], lerLinha(linha())), `${T} confere`);
  const longo = conferir({ repositorio: 'a/b', branch: 'x', titulo: '', descricao: '', commits: [], arquivos: ['.github/a'], chave });
  assert.ok(resumir(longo, {}).length <= 140);
});

test('número novo escrito no código da página é recusado; o 0, o 1 e os centavos passam', () => {
  const muda = (patch, filename = 'app/pagina.js') => ({ codigo: doCodigo([{ filename, status: 'modified', patch }]) });
  for (const [patch, arquivo] of [['+  if (item.restam < 5) avisar();'], ["+  aviso.textContent = 'Leve 3 e pague 2';"], ['+  const desconto = 0.1;'], ['+<p>Aberto das 6 às 19</p>', 'index.html']]) {
    assert.deepEqual(regras(muda(patch, arquivo)), ['principio_numero_nos_dados'], patch);
  }
  for (const patch of ['+  if (quantos === 1) return 0;', '+  return centavos / 100;', "+  return (centavos / 100).toFixed(2).replace('.', ',');", "+  const c = String(resto).padStart(2, '0');", '-  if (restam < 5) avisar();', '+  // menos de 5', '+  const h2 = linha2;', '+  itens.at(-1);', '+  if (item.restam < regras.poucos) avisar();']) {
    assert.deepEqual(regras(muda(patch)), [], patch);
  }
  assert.deepEqual(regras(muda('+<h2 class="n5" width="40">Pedido</h2>', 'index.html')), []);
  assert.deepEqual(regras(muda('+{ "poucos": 5 }', 'dados/avisos.json')), []);
});

test('com a marca assinada, o princípio só avisa; posta à mão, a assinatura não vale', () => {
  const codigo = [{ arquivo: 'app/pagina.js', texto: 'if (item.restam < 5) avisar();' }];
  const pr = { repositorio: REPOSITORIO, branch: `${T}-limpar`, titulo: `Limpar (${T})`, commits: [], arquivos: ['README.md'], codigo, chave };
  const erros = conferir({ ...pr, descricao: linha({ avisa: true }) });
  assert.deepEqual(erros.map((e) => e.avisa), [true]);
  assert.match(resumir(erros, lerLinha(linha({ avisa: true }))), /confere; aviso: \[teste\] o número mora nos dados: o 5/);
  const aMao = linha().replace(/ · ([^·]+)$/, ' · princípio só avisa · $1');
  assert.deepEqual(conferir({ ...pr, descricao: aMao }).map((e) => e.regra), ['assinatura_nao_vale', 'principio_numero_nos_dados']);
});

test('número que já fechou no branch principal é recusado, venha do pull request ou do commit', () => {
  const pr = (number, body, merged_at = '2030-01-01T12:00:00Z') => ({ number, body, merged_at });
  const commit = (message) => ({ sha: 'abcdef1234567', commit: { message } });
  assert.equal(quemFechou(T, { juntados: [pr(9, `Nada\nFecha ${T}`)], este: 21 }), 'no pull request 9');
  assert.equal(quemFechou(T, { juntados: [pr(9, 'texto trocado depois')], entraram: [commit(`Limpar (#9)\n\nFecha ${T}`)], este: 21 }), 'no commit abcdef1');
  const naoFecham = [pr(9, `Fecha ${T}0`), pr(10, `Fecha ${T}`, null), pr(11, `Trabalho: ${T}`), pr(12, `<!-- Fecha ${T} -->`), pr(21, `Fecha ${T}`)];
  assert.equal(quemFechou(T, { juntados: naoFecham, entraram: [commit(`Limpar (${T})`)], este: 21 }), undefined);
  assert.equal(quemFechou(undefined, { juntados: [pr(9, 'Fecha T-1')] }), undefined);
  assert.equal(desde(T), '2029-12-31T00:00:00.000Z');
  assert.equal(desde('T-1'), undefined);
});

test('o número já fechado segura; com a marca assinada, só avisa; posta à mão, não vale', () => {
  const fecharam = [[T, 'no pull request 9']];
  assert.deepEqual(regras({ fecharam }), ['trabalho_ja_fechado']);
  const pr = { repositorio: REPOSITORIO, branch: `${T}-limpar`, titulo: `Limpar (${T})`, commits: [], arquivos: ['README.md'], fecharam, chave };
  const marcada = linha({ avisa: true, fechadoAvisa: true });
  const erros = conferir({ ...pr, descricao: marcada });
  assert.deepEqual(erros.map((e) => e.avisa), [true]);
  assert.match(resumir(erros, lerLinha(marcada)), /confere; aviso: .* já fechou, no pull request 9/);
  const aMao = linha().replace(/ · ([^·]+)$/, ' · fechado só avisa · $1');
  assert.deepEqual(conferir({ ...pr, descricao: aMao }).map((e) => e.regra), ['assinatura_nao_vale', 'trabalho_ja_fechado']);
});

test('a linha que pede diz se o trabalho fecha ou continua; tirar a marca derruba a assinatura', () => {
  const marcada = linha({ fechadoAvisa: true, dizSeFecha: true });
  assert.deepEqual(regras({ descricao: marcada }), ['nao_diz_se_fecha']);
  assert.deepEqual(regras({ descricao: `${marcada}\n<!-- Fecha ${T} -->` }), ['nao_diz_se_fecha']);
  assert.deepEqual(regras({ descricao: `${marcada}\nContinua ${T}0` }), ['nao_diz_se_fecha']);
  assert.deepEqual(regras({ descricao: `${marcada}\nFecha ${T}` }), []);
  assert.deepEqual(regras({ descricao: `${marcada}\nContinua ${T}` }), []);
  assert.deepEqual(regras({ descricao: `${marcada}\nFecha ${T}\nContinua ${T}` }), ['fecha_e_continua']);
  assert.deepEqual(regras({ descricao: marcada.replace(' · diz se fecha', '') }), ['assinatura_nao_vale']);
  assert.deepEqual(regras(), []);
});

test('a recusa de dois trabalhos num pull request só manda separar, e cabe no que o GitHub mostra', () => {
  const pr = { repositorio: REPOSITORIO, branch: `${T}-limpar`, titulo: `Limpar (${T})`, commits: [], arquivos: [], chave };
  const dito = (mais) => resumir(conferir({ ...pr, ...mais }), lerLinha(linha()));
  const outro = 'T-20300101-9';
  assert.match(dito({ descricao: `${linha()}\nFecha ${outro}` }), /um pull request por trabalho: abra outro para T-20300101-9, com o branch e a linha dele/);
  assert.match(dito({ descricao: linha(), titulo: `Limpar (${T}, ${outro})` }), /abra outro para T-20300101-9, com o branch e a linha dele/);
  assert.match(dito({ descricao: `${linha()}\nFecha ${R}` }), /tire «Fecha R-\d+-\d+» e abra outro para cada trabalho, com o branch e a linha dele$/);
});

test('o trabalho crítico só junta o código que outra conversa leu', () => {
  const descricao = (leitura) => `${linha({ leitura })}\nFecha ${T}`;
  assert.deepEqual(regras({ descricao: descricao('crítico, sem leitura') }), ['critico_sem_leitura']);
  assert.deepEqual(regras({ descricao: descricao('lido aaa1111'), cabeca: 'aaa1111bcd' }), []);
  assert.deepEqual(regras({ descricao: descricao('lido aaa1111'), cabeca: 'bbb2222bcd' }), ['mudou_depois_da_leitura']);
  assert.deepEqual(regras({ descricao: descricao('lido aaa1111') }), ['mudou_depois_da_leitura']);
  // Tirar a marca, ou trocar o código lido, estraga a assinatura.
  assert.deepEqual(regras({ descricao: descricao('crítico, sem leitura').replace(' · crítico, sem leitura', '') }), ['assinatura_nao_vale']);
  assert.deepEqual(regras({ descricao: descricao('lido aaa1111').replace('aaa1111', 'bbb2222'), cabeca: 'bbb2222bcd' }), ['assinatura_nao_vale']);
});

test('o trabalho que segue princípios só junta depois de outra conversa conferir', () => {
  const descricao = (leitura) => `${linha({ leitura })}\nFecha ${T}`;
  assert.deepEqual(regras({ descricao: descricao('princípios, sem leitura') }), ['principios_sem_leitura']);
  assert.deepEqual(regras({ descricao: descricao('lido aaa1111'), cabeca: 'aaa1111bcd' }), []);
  // Tirar a marca estraga a assinatura.
  assert.deepEqual(regras({ descricao: descricao('princípios, sem leitura').replace(' · princípios, sem leitura', '') }), ['assinatura_nao_vale']);
});

test('o trabalho que segue uma regra de tamanho só junta o código que a lista contou', () => {
  const descricao = (leitura) => `${linha({ leitura })}\nFecha ${T}`;
  assert.deepEqual(regras({ descricao: descricao('tamanho, sem conta') }), ['tamanho_sem_conta']);
  assert.deepEqual(regras({ descricao: descricao('contado aaa1111'), cabeca: 'aaa1111bcd' }), []);
  // O código que subiu depois da conta não junta com a linha velha.
  assert.deepEqual(regras({ descricao: descricao('contado aaa1111'), cabeca: 'bbb2222bcd' }), ['mudou_depois_da_conta']);
  // Trocar a marca à mão estraga a assinatura.
  assert.deepEqual(regras({ descricao: descricao('tamanho, sem conta').replace('tamanho, sem conta', 'contado aaa1111'), cabeca: 'aaa1111bcd' }), ['assinatura_nao_vale']);
});

test('o que muda a página só junta contado, seja qual for o tamanho do trabalho', () => {
  const contado = `${linha({ leitura: 'contado aaa1111' })}\nFecha ${T}`;
  for (const nome of ['app/pagina.js', 'index.html', 'balcao.html', 'estilo.css', 'dados/pagina.json']) {
    assert.deepEqual(regras({ arquivos: ['README.md', nome] }), ['tamanho_sem_conta'], nome);
    assert.deepEqual(regras({ arquivos: [nome], descricao: contado, cabeca: 'aaa1111bcd' }), [], nome);
  }
  for (const nome of ['README.md', 'testes/pedido.test.js', '.gitignore']) assert.deepEqual(regras({ arquivos: [nome] }), [], nome);
  // Quem pediu a linha só com o README e subiu a página depois.
  assert.deepEqual(regras({ arquivos: ['app/pagina.js'], descricao: contado, cabeca: 'bbb2222bcd' }), ['mudou_depois_da_conta']);
});

test('a entrega só junta com o relatório do mesmo código', () => {
  const descricao = (leitura) => `${linha({ leitura })}\nFecha ${T}`;
  assert.deepEqual(regras({ descricao: descricao('entrega, sem relatório') }), ['entrega_sem_relatorio']);
  assert.deepEqual(regras({ descricao: descricao('entrega, sem leitura') }), ['entrega_sem_leitura']);
  assert.deepEqual(regras({ descricao: descricao('entrega, espera a resposta') }), ['entrega_espera_resposta']);
  assert.deepEqual(regras({ descricao: descricao('relatado aaa1111'), cabeca: 'aaa1111bcd' }), []);
  assert.deepEqual(regras({ descricao: descricao('relatado aaa1111'), cabeca: 'bbb2222bcd' }), ['mudou_depois_do_relatorio']);
  // Trocar a marca à mão estraga a assinatura.
  assert.deepEqual(regras({ descricao: descricao('entrega, sem relatório').replace('entrega, sem relatório', 'relatado aaa1111'), cabeca: 'aaa1111bcd' }), ['assinatura_nao_vale']);
});

test('a parte entra no branch da entrega, e só a entrega vai ao principal', () => {
  const outro = 'T-20300101-8';
  const parte = `${linha({ leitura: 'parte da entrega' })}\nFecha ${T}`;
  assert.deepEqual(regras({ descricao: parte }), ['parte_no_principal']);
  assert.deepEqual(regras({ descricao: parte, noPrincipal: false, arquivos: ['index.html'] }), []);
  // A entrega traz os commits das partes que a linha assinada diz, e só delas.
  const leva = `${linha({ marcas: [`leva ${outro}`, 'relatado aaa1111'] })}\nFecha ${T}`;
  const pr = { descricao: leva, cabeca: 'aaa1111bcd' };
  assert.deepEqual(regras({ ...pr, commits: [`Botão ${T}`, `Outro ${outro}`] }), []);
  assert.deepEqual(regras({ ...pr, commits: [`Botão ${T}`, 'Outro T-20300101-9'] }), ['numeros_diferentes']);
  assert.deepEqual(regras({ commits: [`Botão ${T}`, `Outro ${outro}`] }), ['numeros_diferentes']);
  // Cada número que ela leva também não pode ter fechado antes.
  assert.deepEqual(regras({ ...pr, fecharam: [[outro, 'no pull request 9']] }), ['trabalho_ja_fechado']);
});

test('a linha que leva outros trabalhos não abre outra porta', () => {
  const [outro, alheio] = ['T-20300101-8', 'T-20300101-9'];
  const pr = (marcas, mais = {}) => regras({ descricao: `${linha({ marcas })}\nFecha ${T}`, cabeca: 'aaa1111bcd', commits: [`Botão ${T}`, `Outro ${outro}`], ...mais });
  const relatado = 'relatado aaa1111';
  assert.deepEqual(pr([`leva ${outro}`, relatado]), []);
  // O próprio número na lista do que leva não o tira da conta: o alheio continua sobrando, no commit ou no título.
  for (const leva of [`leva ${T}`, `leva ${T}+${outro}`, `leva ${outro}+${T}`]) {
    assert.deepEqual(pr([leva, relatado], { commits: [`Botão ${T}`, `Outro ${alheio}`] }), ['numeros_diferentes'], leva);
    assert.deepEqual(pr([leva, relatado], { commits: [`Outro ${alheio}`] }), ['numeros_diferentes'], leva);
    assert.deepEqual(pr([leva, relatado], { commits: [], titulo: `Botão (${alheio})` }), ['numeros_diferentes'], leva);
  }
  // Quem leva outros só passa com o relatório do mesmo código, mesmo com a conta feita ou com a marca que mexe na conferência.
  for (const mais of [[], ['contado aaa1111'], ['lido aaa1111'], ['contado aaa1111', 'lido aaa1111'], ['mexe na conferência'], ['diz se fecha']]) {
    assert.deepEqual(pr([...mais, `leva ${outro}`]), ['entrega_sem_relatorio'], mais.join());
  }
  assert.deepEqual(pr([`leva ${outro}`, 'relatado bbb2222']), ['mudou_depois_do_relatorio']);
  assert.deepEqual(pr([`leva ${outro}`, 'entrega, sem leitura']), ['entrega_sem_leitura']);
  // O título traz o número da própria entrega, e não só o de uma parte.
  assert.deepEqual(pr([`leva ${outro}`, relatado], { titulo: `Botão (${outro})` }), ['titulo_sem_numero']);
  assert.deepEqual(pr([`leva ${outro}`, relatado], { titulo: `Botão (${T}, ${outro})` }), []);
});
