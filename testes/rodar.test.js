import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// A conferência inteira, com o GitHub imitado: que sinais ela deixa no commit. A chave é só destes testes.
const par = generateKeyPairSync('ed25519');
const REPOSITORIO = 'alguem/padaria';
const C = 'aaa1111bcd';
const T = 'T-20300101-7';
const OUTRO = 'T-20300101-8';
const NOME = 'Número do trabalho';
const PARTE = 'Parte da entrega';

function pedido({ number, base = 'main', numero = T, branch = `${numero}-limpar`, marcas = [], sha = C, repositorio = REPOSITORIO, corpo }) {
  const texto = ['trabalho-1', REPOSITORIO, numero, branch, '-', '-', marcas.join(', ') || '-'].join('\n');
  const assinatura = sign(null, Buffer.from(texto), par.privateKey).toString('base64url');
  return { number, title: `Botão Limpar (${numero})`, body: corpo ?? `Trabalho: ${[numero, ...marcas, assinatura].join(' · ')}\nFecha ${numero}`, head: { sha, ref: branch, repo: { full_name: repositorio } }, base: { ref: base } };
}

let vez = 0;
// Devolve o último estado de cada sinal e tudo o que foi escrito, na ordem.
async function rodar(abertos, { momento = 'completed', juntados = [], arquivo = 'index.html', cai } = {}) {
  const pasta = await mkdtemp(join(tmpdir(), 'numero-'));
  const [antes, buscar, falar] = [{ ...process.env }, globalThis.fetch, console.log];
  const escritos = [];
  try {
    for (const nome of ['rodar.js', 'conferir.js']) await copyFile(new URL(`../.github/numero/${nome}`, import.meta.url), join(pasta, nome));
    await writeFile(join(pasta, 'package.json'), '{"type":"module"}');
    await writeFile(join(pasta, 'chave-publica.pem'), par.publicKey.export({ type: 'spki', format: 'pem' }));
    await writeFile(join(pasta, 'resumo.md'), '');
    Object.assign(process.env, { GH_TOKEN: 'x', REPOSITORIO, PRINCIPAL: 'main', MOMENTO: momento, COMMIT: C, ENDERECO: 'https://exemplo.invalid/1', GITHUB_STEP_SUMMARY: join(pasta, 'resumo.md') });
    console.log = () => {};
    globalThis.fetch = async (endereco, { method, body }) => {
      const url = new URL(endereco);
      const caminho = url.pathname.replace(`/repos/${REPOSITORIO}/`, '');
      if (method === 'POST') { escritos.push({ commit: caminho.split('/')[1], ...JSON.parse(body) }); return { ok: true, json: async () => ({}) }; }
      if (cai && caminho.includes(cai)) return { ok: false, status: 502 };
      const pagina = Number(url.searchParams.get('page'));
      const tudo = caminho === 'pulls' ? (url.searchParams.get('state') === 'open' ? abertos : juntados)
        : caminho.endsWith('/files') ? [{ filename: arquivo, patch: '+<p>Limpar</p>' }]
          : caminho.endsWith('/commits') ? [{ commit: { message: `Botão ${T}` } }] : [];
      return { ok: true, json: async () => tudo.slice((pagina - 1) * 100, pagina * 100) };
    };
    const erro = await import(`${pathToFileURL(join(pasta, 'rodar.js')).href}?vez=${vez += 1}`).then(() => undefined, (e) => e);
    return { sinais: Object.fromEntries(escritos.map((e) => [e.context, e.state])), escritos, erro, resumo: await readFile(join(pasta, 'resumo.md'), 'utf8') };
  } finally {
    globalThis.fetch = buscar;
    console.log = falar;
    for (const k of Object.keys(process.env)) if (!(k in antes)) delete process.env[k];
    Object.assign(process.env, antes);
    await rm(pasta, { recursive: true });
  }
}

const parte = (mais) => pedido({ marcas: ['parte da entrega'], ...mais });
const certo = (mais) => pedido({ marcas: ['contado aaa1111'], ...mais });
const verdes = ({ escritos }) => escritos.filter((e) => e.state === 'success').map((e) => e.context);

test('quem vai ao principal responde com o sinal exigido; a parte, com outro nome', async () => {
  assert.deepEqual((await rodar([certo({ number: 1 })])).sinais, { [NOME]: 'success' });
  const sozinha = await rodar([parte({ number: 2, base: 'entrega' })]);
  assert.deepEqual(sozinha.sinais, { [PARTE]: 'success' });
  // Nem o trabalho comum, com a conta feita, ganha o sinal exigido se vai a outro branch.
  assert.deepEqual((await rodar([certo({ number: 2, base: 'entrega' })])).sinais, { [PARTE]: 'success' });
  assert.ok(sozinha.escritos.every((e) => e.commit === C));
});

test('a mesma parte aberta também ao principal não ganha o verde dele, em nenhuma ordem', async () => {
  const [engano, bom] = [parte({ number: 1 }), parte({ number: 2, base: 'entrega' })];
  for (const abertos of [[bom, engano], [engano, bom]]) {
    const r = await rodar(abertos);
    assert.deepEqual(r.sinais, { [NOME]: 'failure', [PARTE]: 'success' });
    assert.deepEqual(verdes(r), [PARTE]);
    assert.match(r.escritos.findLast((e) => e.context === NOME).description, /parte_no_principal/);
  }
});

test('com dois ao principal no mesmo commit, vale a pior resposta, mesmo de outro branch ou depois dos cem primeiros', async () => {
  const [bom, ruim] = [certo({ number: 1 }), pedido({ number: 2, branch: `${T}-outro` })];
  for (const abertos of [[bom, ruim], [ruim, bom]]) {
    const r = await rodar(abertos);
    assert.deepEqual([r.sinais, verdes(r)], [{ [NOME]: 'failure' }, []]);
    assert.match(r.escritos.at(-1).description, /^Pull request 2: Falta \(tamanho_sem_conta\)/);
  }
  const longe = Array.from({ length: 120 }, (_, n) => certo({ number: 100 + n, sha: 'fff' }));
  assert.deepEqual((await rodar([bom, ...longe, ruim])).sinais, { [NOME]: 'failure' });
  assert.deepEqual((await rodar([bom, ...longe])).sinais, { [NOME]: 'success' });
  assert.deepEqual((await rodar([bom, certo({ number: 3, repositorio: 'outro/padaria' })])).sinais, { [NOME]: 'failure' });
});

test('ao começar os testes, o verde antigo sai; sem pull request, não se escreve nada', async () => {
  assert.deepEqual((await rodar([parte({ number: 1 }), parte({ number: 2, base: 'entrega' })], { momento: 'requested' })).sinais, { [NOME]: 'pending', [PARTE]: 'pending' });
  assert.deepEqual((await rodar([certo({ number: 1, sha: 'fff' })])).escritos, []);
});

test('cada número que a entrega leva é conferido: um que já fechou segura', async () => {
  const entrega = pedido({ number: 5, marcas: [`leva ${OUTRO}`, 'relatado aaa1111', 'contado aaa1111'] });
  const juntado = (number, body) => ({ number, body, merged_at: '2030-01-02T00:00:00Z', updated_at: '2030-01-02T00:00:00Z' });
  assert.deepEqual((await rodar([entrega])).sinais, { [NOME]: 'success' });
  assert.deepEqual((await rodar([entrega], { juntados: [juntado(3, 'Fecha T-20300101-9')] })).sinais, { [NOME]: 'success' });
  for (const n of [OUTRO, T]) {
    const r = await rodar([entrega], { juntados: [juntado(3, `Fecha ${n}`)] });
    assert.deepEqual(r.sinais, { [NOME]: 'failure' });
    assert.ok(r.resumo.includes(`${n}`) && r.resumo.includes('no pull request 3'));
  }
});

test('se o GitHub não responde, não há verde', async () => {
  for (const cai of ['pulls', '/files', '/commits']) {
    const r = await rodar([certo({ number: 1 }), parte({ number: 2, base: 'entrega' })], { cai });
    assert.ok(r.erro);
    assert.deepEqual([r.sinais[NOME], r.sinais[PARTE]], ['error', 'error']);
  }
});
