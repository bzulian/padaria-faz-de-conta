import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { conferir, daTela, lerLinha, resumir } from '../.github/numero/conferir.js';

// Uma chave só destes testes; a de verdade não está no repositório.
const par = generateKeyPairSync('ed25519');
const chave = par.publicKey.export({ type: 'spki', format: 'pem' });
const T = 'T-20300101-7';
const R = 'R-20300101-1';
const REPOSITORIO = 'alguem/padaria';

function linha({ numero = T, branch = `${T}-limpar`, ramo, nome, livre, avisa, repositorio = REPOSITORIO } = {}) {
  const extras = [livre && 'mexe na conferência', avisa && 'princípio só avisa'].filter(Boolean);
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
    arquivos: ['app/pagina.js'],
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

test('a frase nova da tela não leva ponto de exclamação', () => {
  const muda = (patch, filename = 'app/pagina.js') => ({ tela: daTela([{ filename, status: 'modified', patch }]) });
  const grito = muda("+  aviso.textContent = 'Pedido feito!';");
  assert.deepEqual(regras(grito), ['principio_tela_sem_grito']);
  assert.deepEqual(regras(muda('+<p>Bom dia!</p>', 'index.html')), ['principio_tela_sem_grito']);
  for (const patch of ["+  aviso.textContent = 'Pedido feito.';", "-  aviso.textContent = 'Pedido feito!';", '+  if (a !== b && !c) return a!=b;', '+  // Cuidado!']) {
    assert.deepEqual(regras(muda(patch)), [], patch);
  }
  assert.deepEqual(regras(muda('+Leia antes!', 'README.md')), []);
});

test('com a marca assinada, o princípio só avisa; posta à mão, a assinatura não vale', () => {
  const tela = [{ arquivo: 'app/pagina.js', texto: "'Pedido feito!'" }];
  const pr = { repositorio: REPOSITORIO, branch: `${T}-limpar`, titulo: `Limpar (${T})`, commits: [], arquivos: ['app/pagina.js'], tela, chave };
  const erros = conferir({ ...pr, descricao: linha({ avisa: true }) });
  assert.deepEqual(erros.map((e) => e.avisa), [true]);
  assert.match(resumir(erros, lerLinha(linha({ avisa: true }))), /confere; aviso: \[teste\] tela sem grito/);
  const aMao = linha().replace(/ · ([^·]+)$/, ' · princípio só avisa · $1');
  assert.deepEqual(conferir({ ...pr, descricao: aMao }).map((e) => e.regra), ['assinatura_nao_vale', 'principio_tela_sem_grito']);
});
