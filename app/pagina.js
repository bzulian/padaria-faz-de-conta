// Liga o cardápio e o pedido à página. As contas moram nos outros arquivos.
import { acabou, acabouNoFim, detalhar, doTipo, ehBaratinho, formatarPreco, porPreco, tipos } from './cardapio.js';
import { gravarEscolha, lerEscolha } from './lembrar.js';
import {
  adicionar, contar, contarAte, dizerData, dizerHora, dizerHorario, dizerPedidos, estaAberta, ganhaCafe,
  horasDeRetirada, jaPassou, momentoDe, montarFolha, proximaVirada, somar, tirar,
} from './pedido.js';

const cardapio = await (await fetch('dados/cardapio.json')).json();
const retirada = await (await fetch('dados/retirada.json')).json();
const ajustes = await (await fetch('dados/pagina.json')).json();
const lista = document.querySelector('#lista');
const total = document.querySelector('#total');
const recado = document.querySelector('#recado');
const caixa = document.querySelector('.pedido');
const folha = document.querySelector('#folha');
const imprimir = document.querySelector('#imprimir');
const nome = document.querySelector('#nome');
let pedido = {};
document.querySelector('#horario').textContent = `${dizerHorario(retirada)} ·`;
document.querySelector('#convite').textContent = `Volte amanhã, a partir das ${dizerHora(retirada.das)}`;
let proximoAlto;

// O dia e o «aberto agora» vêm do relógio do aparelho, e mudam sozinhos na hora certa.
function desenharAlto() {
  const agora = new Date();
  document.querySelector('#data').textContent = `${dizerData(agora)} ·`;
  document.querySelector('#aberta').textContent = estaAberta(retirada, agora) ? 'aberto agora' : 'fechado';
  clearTimeout(proximoAlto);
  proximoAlto = setTimeout(desenharAlto, proximaVirada(retirada, agora) - agora + 1);
}
document.addEventListener('visibilitychange', desenharAlto);
desenharAlto();

// A hora fica no próprio campo, fora do pedido, que só guarda item e quantidade.
const hora = document.createElement('select');
hora.id = 'hora';
hora.ariaLabel = 'Hora de retirar';
const semHora = new Option('', '');
const horas = horasDeRetirada(retirada).map((opcao) => new Option(`Às ${opcao} · ${dizerPedidos(retirada, opcao)}`, opcao));
hora.append(semHora, ...horas);
nome.after(hora);
let proximaTroca;

// Apaga as horas que já passaram, e volta a olhar quando a próxima chegar.
function desenharHoras() {
  const agora = new Date();
  for (const opcao of horas) opcao.disabled = jaPassou(opcao.value, agora);
  if (hora.selectedOptions[0].disabled) hora.value = '';
  const proxima = horas.find((opcao) => !opcao.disabled);
  semHora.text = proxima ? 'Hora de retirar' : 'Hoje já não dá para retirar';
  // Depois da última hora não há o que escolher, e a folha sai sem ela.
  hora.required = Boolean(proxima);
  clearTimeout(proximaTroca);
  if (proxima) proximaTroca = setTimeout(desenharHoras, momentoDe(proxima.value, agora) - agora + 1);
}

// O celular dorme e o relógio da página para: ao voltar, ou ao tocar no campo, confere de novo.
document.addEventListener('visibilitychange', desenharHoras);
hora.addEventListener('focus', desenharHoras);
desenharHoras();

// O que muda em cada item da lista quando o pedido muda: uma função por item que está na tela.
let linhas = [];

function desenharPedido() {
  linhas.forEach((desenharQuantos) => desenharQuantos());
  desenharRecado();
  contarTotal();
  imprimir.hidden = contar(pedido) === 0;
}

// Uma linha só, junto do total: como pedir, ou o café de quem passou do limite.
function desenharRecado() {
  const cafe = ganhaCafe(somar(pedido, cardapio), ajustes.cafePorNossaContaAcimaDe);
  recado.textContent = contar(pedido) === 0 ? 'Toque num item para pedir' : cafe ? 'Café por nossa conta' : '';
}

let quadro;
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

function mostrarTotal() {
  cancelAnimationFrame(quadro);
  total.textContent = formatarPreco(somar(pedido, cardapio));
  caixa.ariaBusy = 'false';
}

// O total conta de zero até o valor. Enquanto conta, o leitor de tela espera, para ler só o valor final.
function contarTotal() {
  const valor = somar(pedido, cardapio);
  const duracao = ajustes.milissegundosDaConta;
  if (valor === 0 || semMovimento.matches) return mostrarTotal();
  cancelAnimationFrame(quadro);
  caixa.ariaBusy = 'true';
  let inicio;
  const contarUmQuadro = (instante) => {
    inicio ??= instante;
    if (instante - inicio >= duracao) return mostrarTotal();
    total.textContent = formatarPreco(contarAte(valor, instante - inicio, duracao));
    quadro = requestAnimationFrame(contarUmQuadro);
  };
  quadro = requestAnimationFrame(contarUmQuadro);
}

// Um minuto sem toque, tecla nem rolagem, e a página pergunta. O primeiro sinal de vida traz de volta o que havia ali.
let espera;
let perguntou = false;

function esperar() {
  if (perguntou) desenharRecado();
  perguntou = false;
  clearTimeout(espera);
  espera = setTimeout(() => {
    perguntou = true;
    recado.textContent = 'Ainda está aí?';
  }, ajustes.milissegundosParado);
}
for (const sinal of ['pointerdown', 'pointermove', 'keydown', 'input', 'scroll']) {
  window.addEventListener(sinal, esperar, { capture: true, passive: true });
}
document.addEventListener('visibilitychange', esperar);
esperar();

// Só aparece no papel: a folha de estilo a esconde na tela. Monta-se na hora de imprimir, também pelo menu do navegador.
function desenharFolha() {
  mostrarTotal();
  desenharHoras();
  const linhas = montarFolha(pedido, cardapio, { nome: nome.value, hora: hora.value });
  folha.replaceChildren(...linhas.map((partes) => {
    const linha = document.createElement('li');
    linha.append(...partes.map((texto) => {
      const parte = document.createElement('span');
      parte.textContent = texto;
      return parte;
    }));
    return linha;
  }));
}

function desenharItem(item) {
  const linha = document.createElement('li');
  const botao = document.createElement('button');
  botao.type = 'button';
  const nome = document.createElement('span');
  nome.className = 'nome';
  nome.textContent = item.nome;
  linha.append(botao);
  const preco = document.createElement('span');
  // O que acabou ocupa uma linha só, apagada, e não se pode pedir.
  if (acabou(item)) {
    botao.disabled = true;
    preco.textContent = 'Volta amanhã';
    botao.append(nome, preco);
    return linha;
  }
  const baratinho = ehBaratinho(item, ajustes.baratinhoAbaixoDe);
  const marca = document.createElement('span');
  marca.className = 'marca';
  marca.textContent = 'baratinho';
  marca.hidden = !baratinho;
  const quantos = document.createElement('span');
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  detalhe.append(marca, quantos);
  const menos = document.createElement('button');
  menos.type = 'button';
  menos.className = 'menos';
  menos.textContent = '−';
  menos.ariaLabel = `Tirar um: ${item.nome}`;
  preco.className = 'preco';
  preco.textContent = formatarPreco(item.centavos);
  botao.append(nome, preco, detalhe);
  linha.append(menos);
  // Embaixo do nome, a quantidade toma o lugar da fornada assim que há um no pedido.
  const desenharQuantos = () => {
    const quantidade = pedido[item.id] ?? 0;
    quantos.textContent = quantidade ? `${quantidade} no pedido` : baratinho ? '' : detalhar(item);
    menos.disabled = quantidade === 0;
  };
  desenharQuantos();
  linhas.push(desenharQuantos);
  menos.addEventListener('click', () => {
    pedido = tirar(pedido, item.id);
    // O botão some quando não há mais o que tirar: quem usa o teclado continua no mesmo item.
    if (!pedido[item.id]) botao.focus();
    desenharPedido();
  });
  botao.addEventListener('click', () => {
    try {
      pedido = adicionar(pedido, cardapio, item.id);
      desenharPedido();
    } catch (erro) {
      recado.textContent = erro.message;
    }
  });
  return linha;
}

const filtro = document.createElement('select');
filtro.id = 'tipo';
filtro.ariaLabel = 'Mostrar por tipo';
filtro.append(
  new Option('Tudo', ''),
  ...tipos(cardapio).map((tipo) => new Option(tipo[0].toUpperCase() + tipo.slice(1), tipo)),
);
const ordem = document.createElement('select');
ordem.id = 'ordem';
ordem.ariaLabel = 'Ordenar por preço';
ordem.append(
  new Option('Ordem da padaria', ''),
  new Option('Mais barato primeiro', 'barato'),
  new Option('Mais caro primeiro', 'caro'),
);
const escolhas = document.createElement('div');
escolhas.className = 'escolhas';
escolhas.append(filtro, ordem);
lista.before(escolhas);

function desenharLista() {
  const visiveis = acabouNoFim(porPreco(doTipo(cardapio, filtro.value), ordem.value));
  linhas = [];
  lista.replaceChildren(...visiveis.map(desenharItem));
}

function trocarEscolha() {
  gravarEscolha({ tipo: filtro.value, ordem: ordem.value });
  desenharLista();
}

// A escolha da última visita entra antes do primeiro desenho.
const valores = (campo) => [...campo.options].map((opcao) => opcao.value);
const escolha = lerEscolha({ tipo: valores(filtro), ordem: valores(ordem) });
filtro.value = escolha.tipo;
ordem.value = escolha.ordem;
filtro.addEventListener('change', trocarEscolha);
ordem.addEventListener('change', trocarEscolha);
desenharLista();
desenharPedido();
// O ano vem do relógio do aparelho: vira sozinho, sem número para guardar.
document.querySelector('#ano').textContent = ` · ${new Date().getFullYear()}`;
window.addEventListener('beforeprint', desenharFolha);
// Falta o nome ou a hora: o próprio navegador aponta o campo e diz o que preencher.
imprimir.addEventListener('click', () => {
  desenharHoras();
  if (nome.reportValidity() && hora.reportValidity()) window.print();
});
document.querySelector('#limpar').addEventListener('click', () => {
  pedido = {};
  hora.value = '';
  nome.value = '';
  desenharPedido();
});
