// O número do trabalho num pull request. Só entram as regras; quem lê o GitHub é o `rodar.js`.
import { createPublicKey, verify } from 'node:crypto';

const TRABALHO = /\bT-\d{8}-\d+\b/g;
const RAMO = /\bR-\d{8}-\d+\b/g;
const LINHA = /^\s*Trabalho:\s*(.+?)\s*$/m;
const FECHA = /^\s*Fecha\s+(\S+)/gim;
const DA_CONFERENCIA = 'mexe na conferência';

const achar = (texto, forma) => [...new Set((texto ?? '').match(forma) ?? [])];

// A linha assinada: Trabalho: T-… · R-… · nome-do-ramo · assinatura (o ramo e o nome só quando existem).
export function lerLinha(texto) {
  const partes = (LINHA.exec(semComentarios(texto))?.[1] ?? '').split(' · ');
  const numero = achar(partes[0], TRABALHO)[0];
  if (!numero || partes.length < 2) return { numero };
  const assinatura = partes.at(-1);
  const meio = partes.slice(1, -1);
  const livre = meio.at(-1) === DA_CONFERENCIA;
  if (livre) meio.pop();
  const [ramo, nome] = meio;
  return { numero, ramo, nome, livre, assinatura };
}

const semComentarios = (texto) => (texto ?? '').replace(/<!--[\s\S]*?-->/g, '');

function assinaturaVale(linha, repositorio, branch, chave) {
  const { numero, ramo, nome, livre, assinatura } = linha;
  const texto = ['trabalho-1', repositorio, numero, branch, ramo ?? '-', nome ?? '-', livre ? DA_CONFERENCIA : '-'];
  return verify(null, Buffer.from(texto.join('\n')), createPublicKey(chave), Buffer.from(assinatura, 'base64url'));
}

// Devolve tudo o que falta de uma vez: [{ regra, falta }]. Lista vazia: pode juntar.
export function conferir({ repositorio, branch, deFora, titulo, descricao, commits, arquivos, chave }) {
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

  const mexidos = arquivos.filter((nome) => nome.startsWith('.github/'));
  if (mexidos.length && !linha.livre) erro('mexe_na_conferencia', `muda ${mexidos[0]}, e isso pede uma assinatura própria`);
  return erros;
}

// O GitHub mostra até 140 letras ao lado do pull request.
export function resumir(erros, linha) {
  if (!erros.length) return `${linha.numero} confere`;
  const dito = `Falta (${erros.map((e) => e.regra).join(', ')}): ${erros.map((e) => e.falta).join('; ')}`;
  return dito.length <= 140 ? dito : `${dito.slice(0, 137)}...`;
}
