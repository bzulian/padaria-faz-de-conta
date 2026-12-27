// Lê os pull requests abertos com o commit do teste que acabou de rodar, confere o número e responde no commit. Roda sempre a versão do branch principal.
// O sinal fica no commit, e não no pull request. Por isso NOME, o que o branch principal exige, só sai de quem vai ao principal; quem vai a outro branch responde com PARTE.
// Com mais de um aberto no mesmo commit, vale a pior resposta.
import { appendFile, readFile } from 'node:fs/promises';
import { conferir, desde, doCodigo, lerLinha, pior, quemFechou, resumir } from './conferir.js';

const { GH_TOKEN, REPOSITORIO, PRINCIPAL, MOMENTO, COMMIT, ENDERECO, GITHUB_STEP_SUMMARY } = process.env;
const NOME = 'Número do trabalho';
const PARTE = 'Parte da entrega';

async function github(caminho, corpo) {
  const resposta = await fetch(`https://api.github.com/repos/${REPOSITORIO}/${caminho}`, {
    method: corpo ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${GH_TOKEN}`, accept: 'application/vnd.github+json' },
    body: corpo && JSON.stringify(corpo),
  });
  if (!resposta.ok) throw new Error(`${caminho.split('?')[0]}: o GitHub respondeu ${resposta.status}`);
  return resposta.json();
}

// Todas as páginas; com `basta`, para na primeira em que ele diz que o resto não interessa.
async function todos(caminho, basta = () => false) {
  const itens = [];
  for (let pagina = 1; pagina <= 30; pagina += 1) {
    const parte = await github(`${caminho}${caminho.includes('?') ? '&' : '?'}per_page=100&page=${pagina}`);
    itens.push(...parte);
    if (parte.length < 100 || basta(parte)) return itens;
  }
  throw new Error('há coisa demais para conferir');
}

// Quem já fechou cada número no branch principal, desde a véspera do mais antigo: [[número, onde]]. Sem essa leitura, a conferência não aprova.
async function jaEntraram(numeros, este) {
  const de = numeros.map(desde).filter(Boolean).sort()[0];
  if (!de) return [];
  const [juntados, entraram] = await Promise.all([
    todos(`pulls?state=closed&base=${PRINCIPAL}&sort=updated&direction=desc`, (parte) => parte.at(-1).updated_at < de),
    todos(`commits?sha=${PRINCIPAL}&since=${de}`),
  ]);
  return numeros.map((n) => [n, quemFechou(n, { juntados, entraram, este })]).filter(([, onde]) => onde);
}

const responder = (context, state, description) =>
  github(`statuses/${COMMIT}`, { state, description, context, target_url: ENDERECO });

async function conferirUm(pr, chave) {
  const linha = lerLinha(pr.body);
  const [commits, arquivos, fecharam] = await Promise.all([
    todos(`pulls/${pr.number}/commits`),
    todos(`pulls/${pr.number}/files`),
    jaEntraram([linha.numero, ...(linha.leva ?? [])].filter(Boolean), pr.number),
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
    fecharam,
    chave,
    cabeca: COMMIT,
    noPrincipal: pr.base.ref === PRINCIPAL,
  });
  return { pr: pr.number, erros, dito: resumir(erros, linha) };
}

let sinais = [NOME, PARTE];
try {
  const abertos = (await todos('pulls?state=open')).filter((p) => p.head.sha === COMMIT);
  const grupos = [[NOME, abertos.filter((p) => p.base.ref === PRINCIPAL)], [PARTE, abertos.filter((p) => p.base.ref !== PRINCIPAL)]].filter(([, prs]) => prs.length);
  sinais = grupos.map(([nome]) => nome);
  if (!grupos.length) console.log('Nenhum pull request aberto com este commit: nada a conferir.');
  // Primeiro tira o verde antigo de todos; só depois confere.
  for (const nome of sinais) await responder(nome, 'pending', MOMENTO === 'requested' ? 'Conferindo, assim que os testes acabarem' : 'Conferindo');
  if (MOMENTO !== 'requested') {
    const chave = grupos.length && await readFile(new URL('./chave-publica.pem', import.meta.url), 'utf8');
    for (const [nome, prs] of grupos) {
      const vistos = [];
      for (const pr of prs) vistos.push(await conferirUm(pr, chave));
      const { state, description } = pior(vistos);
      await responder(nome, state, description);
      const linhas = vistos.flatMap(({ pr, erros }) => [`### Pull request ${pr}`, ...(erros.length ? erros.map((e) => `- **${e.regra}**${e.avisa ? ' (só avisa)' : ''}: ${e.falta}`) : ['Nada falta.'])]);
      await appendFile(GITHUB_STEP_SUMMARY, `## ${nome}\n\n${linhas.join('\n')}\n`);
      console.log(`${nome}\n${linhas.join('\n')}`);
    }
  }
} catch (erro) {
  for (const nome of sinais) await responder(nome, 'error', `Não consegui conferir: ${erro.message}`.slice(0, 140));
  throw erro;
}
