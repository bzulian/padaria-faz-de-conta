// O número do trabalho num pull request. Só entram as regras; quem lê o GitHub é o `rodar.js`.
import { createPublicKey, verify } from 'node:crypto';

const TRABALHO = /\bT-\d{8}-\d+\b/g;
const RAMO = /\bR-\d{8}-\d+\b/g;
const LINHA = /^\s*Trabalho:\s*(.+?)\s*$/m;
const FECHA = /^\s*Fecha\s+(\S+)/gim;
const DA_CONFERENCIA = 'mexe na conferência';
const SO_AVISA = 'princípio só avisa';
const MARCAS = [DA_CONFERENCIA, SO_AVISA];
const DA_TELA = /^(app\/|index\.html$|dados\/.*\.json$)/;
const GRITO = /[\p{L}\p{N}]!(?!=)/u;

const achar = (texto, forma) => [...new Set((texto ?? '').match(forma) ?? [])];

// A linha assinada: Trabalho: T-… · R-… · nome-do-ramo · assinatura (o ramo e o nome só quando existem).
export function lerLinha(texto) {
  const partes = (LINHA.exec(semComentarios(texto))?.[1] ?? '').split(' · ');
  const numero = achar(partes[0], TRABALHO)[0];
  if (!numero || partes.length < 2) return { numero };
  const assinatura = partes.at(-1);
  const meio = partes.slice(1, -1);
  const marcas = [];
  while (MARCAS.includes(meio.at(-1))) marcas.unshift(meio.pop());
  const [ramo, nome] = meio;
  return { numero, ramo, nome, marcas, livre: marcas.includes(DA_CONFERENCIA), soAvisa: marcas.includes(SO_AVISA), assinatura };
}

const semComentarios = (texto) => (texto ?? '').replace(/<!--[\s\S]*?-->/g, '');

function assinaturaVale(linha, repositorio, branch, chave) {
  const { numero, ramo, nome, marcas, assinatura } = linha;
  const texto = ['trabalho-1', repositorio, numero, branch, ramo ?? '-', nome ?? '-', marcas.join(', ') || '-'];
  return verify(null, Buffer.from(texto.join('\n')), createPublicKey(chave), Buffer.from(assinatura, 'base64url'));
}

// As linhas novas que o freguês pode ler: [{ arquivo, texto }]. Comentário de código fica de fora.
export function daTela(arquivos) {
  return arquivos.filter((a) => DA_TELA.test(a.filename) && a.status !== 'removed').flatMap((a) =>
    (a.patch ?? '').split('\n')
      .filter((l) => l.startsWith('+') && !/^\+\s*\/\//.test(l))
      .map((l) => ({ arquivo: a.filename, texto: l.slice(1).trim() })));
}

// Devolve tudo o que falta de uma vez: [{ regra, falta }]. Lista vazia: pode juntar.
export function conferir({ repositorio, branch, deFora, titulo, descricao, commits, arquivos, tela = [], chave }) {
  const erros = [];
  const erro = (regra, falta) => erros.push({ regra, falta });
  const lugares = [
    ['o branch', branch],
    ['o título', titulo],
    ['os commits', commits.join('\n')],
  ];
  const linha = lerLinha(descricao);
  const vistos = lugares.map(([onde, texto]) => [onde, achar(texto, TRABALHO)]);
  if (linha.numero) vistos.push(['a linha Trabalho', [linha.numero]]);
  const numeros = [...new Set(vistos.flatMap(([, achados]) => achados))];
  const ramos = [...new Set(lugares.flatMap(([, texto]) => achar(texto, RAMO)))];

  if (deFora) erro('de_fora', 'o pull request vem de outro repositório');
  if (numeros.length === 0) {
    erro(ramos.length ? 'so_ramo' : 'sem_numero', ramos.length ? `só há o ramo ${ramos[0]}: falta o número T do trabalho` : 'falta o número do trabalho');
  } else if (numeros.length > 1) {
    const onde = vistos.filter(([, achados]) => achados.length).map(([lugar, achados]) => `${lugar}: ${achados.join(', ')}`);
    erro('numeros_diferentes', `há mais de um número (${onde.join('; ')})`);
  } else if (!vistos[1][1].length) {
    erro('titulo_sem_numero', `falta ${numeros[0]} no título`);
  }

  if (!linha.assinatura) {
    erro('sem_assinatura', 'falta na descrição a linha «Trabalho:» assinada');
  } else if (!assinaturaVale(linha, repositorio, branch, chave)) {
    erro('assinatura_nao_vale', `a assinatura não vale para ${linha.numero} no branch ${branch}`);
  } else {
    const outro = ramos.find((ramo) => ramo !== linha.ramo);
    if (outro) erro('ramo_errado', `${outro} não é o ramo de ${linha.numero}${linha.ramo ? `, que é ${linha.ramo}` : ''}`);
  }

  for (const [, alvo] of semComentarios(descricao).matchAll(FECHA)) {
    if (alvo.startsWith('R-')) erro('fecha_ramo', `pull request não fecha ramo: tire a linha «Fecha ${alvo}»`);
    else if (linha.numero && alvo !== linha.numero) erro('fecha_outro', `«Fecha ${alvo}» não é o trabalho deste pull request`);
  }

  const grito = tela.find((l) => GRITO.test(l.texto));
  if (grito) {
    const falta = `[teste] tela sem grito: tire o ponto de exclamação de ${grito.arquivo}`;
    erros.push({ regra: 'principio_tela_sem_grito', falta, avisa: Boolean(linha.soAvisa) });
  }

  const mexidos = arquivos.filter((nome) => nome.startsWith('.github/'));
  if (mexidos.length && !linha.livre) erro('mexe_na_conferencia', `muda ${mexidos[0]}, e isso pede uma assinatura própria`);
  return erros;
}

// O GitHub mostra até 140 letras ao lado do pull request.
export function resumir(erros, linha) {
  const faltas = erros.filter((e) => !e.avisa);
  const dito = faltas.length
    ? `Falta (${faltas.map((e) => e.regra).join(', ')}): ${faltas.map((e) => e.falta).join('; ')}`
    : [`${linha.numero} confere`, ...erros.map((e) => `aviso: ${e.falta}`)].join('; ');
  return dito.length <= 140 ? dito : `${dito.slice(0, 137)}...`;
}
