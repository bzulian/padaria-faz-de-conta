// Lê o pull request do teste que acabou de rodar, confere o número e responde no commit. Roda sempre a versão do branch principal.
import { appendFile, readFile } from 'node:fs/promises';
import { conferir, doCodigo, lerLinha, resumir } from './conferir.js';

const { GH_TOKEN, REPOSITORIO, MOMENTO, COMMIT, BRANCH, ENDERECO, GITHUB_STEP_SUMMARY } = process.env;
const NOME = 'Número do trabalho';

async function github(caminho, corpo) {
  const resposta = await fetch(`https://api.github.com/repos/${REPOSITORIO}/${caminho}`, {
    method: corpo ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${GH_TOKEN}`, accept: 'application/vnd.github+json' },
    body: corpo && JSON.stringify(corpo),
  });
  if (!resposta.ok) throw new Error(`${caminho.split('?')[0]}: o GitHub respondeu ${resposta.status}`);
  return resposta.json();
}

async function todos(caminho) {
  const itens = [];
  for (let pagina = 1; pagina <= 30; pagina += 1) {
    const parte = await github(`${caminho}?per_page=100&page=${pagina}`);
    itens.push(...parte);
    if (parte.length < 100) return itens;
  }
  throw new Error('o pull request é grande demais para conferir');
}

const responder = (state, description) =>
  github(`statuses/${COMMIT}`, { state, description, context: NOME, target_url: ENDERECO });

try {
  const abertos = await github(`pulls?state=open&per_page=100`);
  const pr = abertos.find((p) => p.head.sha === COMMIT && p.head.ref === BRANCH);
  if (!pr) {
    console.log('Nenhum pull request aberto com este commit: nada a conferir.');
  } else if (MOMENTO === 'requested') {
    await responder('pending', 'Conferindo, assim que os testes acabarem');
  } else {
    const [commits, arquivos, chave] = await Promise.all([
      todos(`pulls/${pr.number}/commits`),
      todos(`pulls/${pr.number}/files`),
      readFile(new URL('./chave-publica.pem', import.meta.url), 'utf8'),
    ]);
    const erros = conferir({
      repositorio: REPOSITORIO,
      branch: pr.head.ref,
      deFora: pr.head.repo?.full_name !== REPOSITORIO,
      titulo: pr.title,
      descricao: pr.body,
      commits: commits.map((c) => c.commit.message),
      arquivos: arquivos.flatMap((a) => [a.filename, a.previous_filename ?? a.filename]),
      codigo: doCodigo(arquivos),
      chave,
    });
    await responder(erros.some((e) => !e.avisa) ? 'failure' : 'success', resumir(erros, lerLinha(pr.body)));
    const linhas = erros.length ? erros.map((e) => `- **${e.regra}**${e.avisa ? ' (só avisa)' : ''}: ${e.falta}`) : ['Nada falta.'];
    await appendFile(GITHUB_STEP_SUMMARY, `## ${NOME}\n\n${linhas.join('\n')}\n`);
    console.log(linhas.join('\n'));
  }
} catch (erro) {
  await responder('error', `Não consegui conferir: ${erro.message}`.slice(0, 140));
  throw erro;
}
