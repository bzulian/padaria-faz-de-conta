// O número do trabalho num pull request. Só entram as regras; quem lê o GitHub é o `rodar.js`.
import { createPublicKey, verify } from 'node:crypto';

const TRABALHO = /\bT-\d{8}-\d+\b/g;
const RAMO = /\bR-\d{8}-\d+\b/g;
const LINHA = /^\s*Trabalho:\s*(.+?)\s*$/m;
const FECHA = /^\s*Fecha\s+(\S+)/gim;
const CONTINUA = /^\s*Continua\s+(\S+)/gim;
const DA_CONFERENCIA = 'mexe na conferência';
const SO_AVISA = 'princípio só avisa';
const FECHADO_AVISA = 'fechado só avisa';
const DIZ_SE_FECHA = 'diz se fecha';
const SEM_LEITURA = 'crítico, sem leitura';
const PRINCIPIOS_SEM_LEITURA = 'princípios, sem leitura';
const SEM_CONTA = 'tamanho, sem conta';
const SEM_RELATORIO = 'entrega, sem relatório';
const ENTREGA_SEM_LEITURA = 'entrega, sem leitura';
const ESPERA_RESPOSTA = 'entrega, espera a resposta';
const PARTE = 'parte da entrega';
const LIDO = /^lido ([0-9a-f]{7,40})$/;
const CONTADO = /^contado ([0-9a-f]{7,40})$/;
const RELATADO = /^relatado ([0-9a-f]{7,40})$/;
const LEVA = /^leva (T-\d{8}-\d+(?:\+T-\d{8}-\d+)*)$/;
const MARCAS = [DA_CONFERENCIA, SO_AVISA, FECHADO_AVISA, DIZ_SE_FECHA, SEM_LEITURA, PRINCIPIOS_SEM_LEITURA, SEM_CONTA, SEM_RELATORIO, ENTREGA_SEM_LEITURA, ESPERA_RESPOSTA, PARTE];
const eMarca = (parte) => MARCAS.includes(parte) || [LIDO, CONTADO, RELATADO, LEVA].some((forma) => forma.test(parte ?? ''));
// O que ninguém vê na página: os testes, a documentação e a própria conferência.
const FORA_DA_PAGINA = /^(?:testes?|docs?|\.github)\/|\.md$|(?:^|\/)\.git/i;
const DO_CODIGO = /^(app\/.*\.js|index\.html)$/;
// O 0 e o 1 são da conta, e o 100 e as casas passam centavos a reais; qualquer outro número o dono pode querer mudar.
const LIVRES = ['0', '1'];
const FORMA = /[*/]\s*100\b|\b(toFixed|padStart|padEnd)\(\d+|\b\w+FractionDigits:\s*\d+/g;

const achar = (texto, forma) => [...new Set((texto ?? '').match(forma) ?? [])];

// A linha assinada: Trabalho: T-… · R-… · nome-do-ramo · assinatura (o ramo e o nome só quando existem).
export function lerLinha(texto) {
  const partes = (LINHA.exec(semComentarios(texto))?.[1] ?? '').split(' · ');
  const numero = achar(partes[0], TRABALHO)[0];
  if (!numero || partes.length < 2) return { numero };
  const assinatura = partes.at(-1);
  const meio = partes.slice(1, -1);
  const marcas = [];
  while (eMarca(meio.at(-1))) marcas.unshift(meio.pop());
  const [ramo, nome] = meio;
  const codigo = (forma) => marcas.map((m) => forma.exec(m)?.[1]).find(Boolean);
  return { numero, ramo, nome, marcas, livre: marcas.includes(DA_CONFERENCIA), soAvisa: marcas.includes(SO_AVISA), fechadoAvisa: marcas.includes(FECHADO_AVISA), dizSeFecha: marcas.includes(DIZ_SE_FECHA), semLeitura: marcas.includes(SEM_LEITURA), principiosSemLeitura: marcas.includes(PRINCIPIOS_SEM_LEITURA), semConta: marcas.includes(SEM_CONTA), lido: codigo(LIDO), contado: codigo(CONTADO), relatado: codigo(RELATADO), leva: codigo(LEVA)?.split('+') ?? [], parte: marcas.includes(PARTE), semRelatorio: marcas.includes(SEM_RELATORIO), entregaSemLeitura: marcas.includes(ENTREGA_SEM_LEITURA), esperaResposta: marcas.includes(ESPERA_RESPOSTA), assinatura };
}

const semComentarios = (texto) => (texto ?? '').replace(/<!--[\s\S]*?-->/g, '');

function assinaturaVale(linha, repositorio, branch, chave) {
  const { numero, ramo, nome, marcas, assinatura } = linha;
  const texto = ['trabalho-1', repositorio, numero, branch, ramo ?? '-', nome ?? '-', marcas.join(', ') || '-'];
  return verify(null, Buffer.from(texto.join('\n')), createPublicKey(chave), Buffer.from(assinatura, 'base64url'));
}

const diz = (forma, texto, numero) => [...semComentarios(texto).matchAll(forma)].some(([, alvo]) => alvo === numero);
const encerra = (texto, numero) => diz(FECHA, texto, numero);

// Quem já entrou no branch principal dizendo «Fecha» com este número. O texto do pull request se edita depois e o do
// commit se edita na hora de juntar: basta um dos dois dizer.
export function quemFechou(numero, { juntados = [], entraram = [], este } = {}) {
  if (!numero) return undefined;
  const pr = juntados.find((p) => p.merged_at && p.number !== este && encerra(p.body, numero));
  if (pr) return `no pull request ${pr.number}`;
  const commit = entraram.find((c) => encerra(c.commit.message, numero));
  return commit && `no commit ${commit.sha.slice(0, 7)}`;
}

// A véspera do dia do número: antes dela nada pode tê-lo fechado.
export function desde(numero) {
  const [, ano, mes, dia] = /^T-(\d{4})(\d{2})(\d{2})-/.exec(numero ?? '') ?? [];
  const quando = new Date(Date.UTC(Number(ano), Number(mes) - 1, Number(dia) - 1));
  return Number.isNaN(quando.getTime()) ? undefined : quando.toISOString();
}

// As linhas novas do código da página: [{ arquivo, texto }]. Comentário fica de fora.
export function doCodigo(arquivos) {
  return arquivos.filter((a) => DO_CODIGO.test(a.filename) && a.status !== 'removed').flatMap((a) =>
    (a.patch ?? '').split('\n')
      .filter((l) => l.startsWith('+') && !/^\+\s*\/\//.test(l))
      .map((l) => ({ arquivo: a.filename, texto: l.slice(1).trim() })));
}

// O primeiro número escrito na linha que devia morar em dados/. No HTML, só o texto que se lê conta.
export function numeroNoCodigo({ arquivo, texto }) {
  const limpo = arquivo.endsWith('.html') ? texto.replace(/<[^>]*>/g, ' ') : texto.replace(/\/\/.*$/, '').replace(FORMA, '');
  return (limpo.match(/(?<![\p{L}\p{N}_$#.])\d+(?:[.,]\d+)?(?![\p{L}\p{N}_])/gu) ?? []).find((n) => !LIVRES.includes(n));
}

// Devolve tudo o que falta de uma vez: [{ regra, falta }]. Lista vazia: pode juntar.
// A recusa diz o que fazer, e não só o que está errado.
const separar = (alvo) => `um pull request por trabalho: abra outro para ${alvo}, com o branch e a linha dele`;

export function conferir({ repositorio, branch, deFora, titulo, descricao, commits, arquivos, codigo = [], fecharam = [], chave, cabeca, noPrincipal = true }) {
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
  // A entrega traz os commits das partes: o número delas está na linha assinada. O dela própria conta sempre, mesmo que a linha diga que o leva.
  const numeros = [...new Set(vistos.flatMap(([, achados]) => achados))].filter((n) => n === linha.numero || !linha.leva?.includes(n));
  const ramos = [...new Set(lugares.flatMap(([, texto]) => achar(texto, RAMO)))];

  if (deFora) erro('de_fora', 'o pull request vem de outro repositório');
  if (numeros.length === 0) {
    erro(ramos.length ? 'so_ramo' : 'sem_numero', ramos.length ? `só há o ramo ${ramos[0]}: falta o número T do trabalho` : 'falta o número do trabalho');
  } else if (numeros.length > 1) {
    const onde = vistos.filter(([, achados]) => achados.length).map(([lugar, achados]) => `${lugar}: ${achados.join(', ')}`);
    const outros = numeros.filter((n) => n !== (linha.numero || numeros[0]));
    erro('numeros_diferentes', `${separar(outros.join(' e '))}. Há mais de um número (${onde.join('; ')})`);
  } else if (!vistos[1][1].includes(numeros[0])) {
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
    if (alvo.startsWith('R-')) erro('fecha_ramo', `um pull request por trabalho: tire «Fecha ${alvo}» e abra outro para cada trabalho, com o branch e a linha dele`);
    else if (linha.numero && alvo !== linha.numero && !linha.leva?.includes(alvo)) erro('fecha_outro', `${separar(alvo)}; aqui, tire «Fecha ${alvo}»`);
  }

  // Quem não diz que terminou deixa o número aberto sem ninguém perceber.
  if (linha.dizSeFecha) {
    const [fecha, continua] = [encerra(descricao, linha.numero), diz(CONTINUA, descricao, linha.numero)];
    if (!fecha && !continua) erro('nao_diz_se_fecha', `falta na descrição «Fecha ${linha.numero}» ou «Continua ${linha.numero}»`);
    if (fecha && continua) erro('fecha_e_continua', `a descrição diz que ${linha.numero} fecha e que continua`);
  }

  // O trabalho crítico, e o que segue princípios, só juntam o código que outra conversa leu.
  if (linha.semLeitura) erro('critico_sem_leitura', `${linha.numero} é crítico, e ninguém leu este código: outra conversa lê, e a linha se pede de novo`);
  else if (linha.principiosSemLeitura) erro('principios_sem_leitura', `outra conversa ainda confere os princípios de ${linha.numero}; depois dela, a linha se pede de novo`);
  else if (linha.lido && !(cabeca ?? '').startsWith(linha.lido)) erro('mudou_depois_da_leitura', `o que se leu foi o ${linha.lido.slice(0, 7)}: o mesmo leitor olha o que mudou`);

  // Todo código entra no principal por uma entrega, com o relatório do mesmo código; as partes entram no branch dela.
  if (linha.parte && noPrincipal) erro('parte_no_principal', `${linha.numero} é parte de uma entrega: o pull request vai para o branch dela, e não para o principal`);
  if (linha.semRelatorio) erro('entrega_sem_relatorio', `falta o relatório desta entrega; depois dele, a linha se pede de novo`);
  else if (linha.entregaSemLeitura) erro('entrega_sem_leitura', 'outra conversa ainda lê esta entrega; depois dela, a linha se pede de novo');
  else if (linha.esperaResposta) erro('entrega_espera_resposta', 'esta entrega é crítica e espera a resposta do dono; depois dela, a linha se pede de novo');
  else if (linha.leva?.length && !linha.relatado) erro('entrega_sem_relatorio', `a linha leva ${linha.leva.join(' e ')} e não diz o relatório: peça-a de novo`);
  else if (linha.relatado && !(cabeca ?? '').startsWith(linha.relatado)) erro('mudou_depois_do_relatorio', `o que se relatou foi o ${linha.relatado.slice(0, 7)}: relate o código novo`);

  // O que muda a página, e o trabalho que segue uma regra de tamanho, só juntam o código que a lista contou, ou a que o dono já respondeu.
  const daPagina = arquivos.find((nome) => !FORA_DA_PAGINA.test(nome));
  if (linha.semConta) erro('tamanho_sem_conta', `falta a conta do tamanho de ${linha.numero}, ou a resposta do dono; depois, a linha se pede de novo`);
  else if (linha.contado && !(cabeca ?? '').startsWith(linha.contado)) erro('mudou_depois_da_conta', `o que se contou foi o ${linha.contado.slice(0, 7)}: a linha se pede de novo`);
  else if (daPagina && !linha.contado && !linha.livre && !linha.parte) erro('tamanho_sem_conta', `muda ${daPagina}, e a linha não diz a conta do tamanho: peça-a de novo`);

  // O próprio número e cada um dos que a entrega leva.
  for (const [n, onde] of fecharam) {
    const falta = n === linha.numero ? `${n} já fechou, ${onde}: pegue número novo` : `${n}, que esta entrega leva, já fechou, ${onde}: tire-o da entrega e peça a linha de novo`;
    erros.push({ regra: 'trabalho_ja_fechado', falta, avisa: Boolean(linha.fechadoAvisa) });
  }

  const solto = codigo.find((l) => numeroNoCodigo(l));
  if (solto) {
    const falta = `[teste] o número mora nos dados: o ${numeroNoCodigo(solto)} de ${solto.arquivo} vai para dados/`;
    erros.push({ regra: 'principio_numero_nos_dados', falta, avisa: Boolean(linha.soAvisa) });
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

// O sinal é um só por commit: com mais de um pull request aberto nele, um que falta segura todos. Sem nenhum, não há verde.
export function pior(vistos) {
  const ruim = vistos.find(({ erros }) => erros.some((e) => !e.avisa));
  const este = ruim ?? vistos[0];
  if (!este) return { state: 'error', description: 'Nenhum pull request conferido' };
  return { state: ruim ? 'failure' : 'success', description: (vistos.length > 1 ? `Pull request ${este.pr}: ${este.dito}` : este.dito).slice(0, 140) };
}
