// Este repositório é público. Aqui só entra coisa inventada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const raiz = new URL('../', import.meta.url);
const barrados = [
  ['endereço de e-mail', /[\w.+-]+@[\w-]+\.[a-z]{2,}/i],
  ['link de conversa ou página privada', /claude\.ai\//i],
  ['caminho de computador', /(\/home\/|\/Users\/|\/mnt\/|[A-Z]:\\)\S/],
  ['telefone', /\(?\b\d{2}\)?[ -]?9?\d{4}-\d{4}\b/],
  ['chave ou senha', /BEGIN [A-Z ]*PRIVATE KEY|\b(ghp|gho|github_pat|sk)[-_][A-Za-z0-9_]{16,}/],
];

async function arquivos(pasta) {
  const achados = [];
  for (const entrada of await readdir(pasta, { withFileTypes: true })) {
    if (['.git', 'node_modules'].includes(entrada.name)) continue;
    const url = new URL(entrada.name + (entrada.isDirectory() ? '/' : ''), pasta);
    if (entrada.isDirectory()) achados.push(...(await arquivos(url)));
    else achados.push(url);
  }
  return achados;
}

test('nada de pessoal, privado ou secreto entra no repositório', async () => {
  const problemas = [];
  for (const url of await arquivos(raiz)) {
    if (url.href === import.meta.url) continue;
    const texto = await readFile(url, 'utf8');
    for (const [nome, padrao] of barrados) {
      if (padrao.test(texto)) problemas.push(`${url.href.slice(raiz.href.length)}: ${nome}`);
    }
  }
  assert.deepEqual(problemas, []);
});
