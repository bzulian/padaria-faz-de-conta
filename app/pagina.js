// Liga o cardápio e o pedido à página. As contas moram nos outros arquivos.
import { acabou, acabouNoFim, baratinho, detalhar, doTipo, formatarPreco, porPreco, tipos } from './cardapio.js';
import { gravarEscolha, lerEscolha } from './lembrar.js';
import {
  adicionar, contar, dizerConvite, dizerData, dizerHorario, dizerPedidos, estaAberta, ganhaCafe, horasDeRetirada,
  jaPassou, momentoDe, montarFolha, proximaMudanca, somar, tirar, totalNaSubida,
} from './pedido.js';

const cardapio = await (await fetch('dados/cardapio.json')).json();
const retirada = await (await fetch('dados/retirada.json')).json();
const avisos = await (await fetch('dados/avisos.json')).json();
const lista = document.querySelector('#lista');
const barra = document.querySelector('.pedido');
const total = document.querySelector('#total');
const itens = document.querySelector('#itens');
const folha = document.querySelector('#folha');
const imprimir = document.querySelector('#imprimir');
const nome = document.querySelector('#nome');
let pedido = {};
document.querySelector('#convite').textContent = dizerConvite(retirada);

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

let proximaVirada;

// A data e o «aberto agora» mudam sozinhos quando a padaria abre, quando fecha e à meia-noite.
function desenharHoje() {
  const agora = new Date();
  const situacao = estaAberta(retirada, agora) ? 'aberto agora' : 'fechado';
  document.querySelector('#hoje').textContent = [dizerData(agora), dizerHorario(retirada), situacao].join(' · ');
  clearTimeout(proximaVirada);
  proximaVirada = setTimeout(conferirRelogio, proximaMudanca(retirada, agora) - agora + 1);
}

function conferirRelogio() {
  desenharHoje();
  desenharHoras();
}

// O celular dorme e o relógio da página para: ao voltar, ou ao tocar no campo, confere de novo.
document.addEventListener('visibilitychange', conferirRelogio);
hora.addEventListener('focus', desenharHoras);
conferirRelogio();

const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)');
let quadro;

function mostrarTotal(centavos) {
  cancelAnimationFrame(quadro);
  total.textContent = formatarPreco(centavos);
  barra.ariaBusy = 'false';
}

// Conta de zero até o valor. Quem pediu menos movimento ao aparelho vê o valor direto.
function contarTotal() {
  const centavos = somar(pedido, cardapio);
  mostrarTotal(centavos);
  if (centavos === 0 || menosMovimento.matches) return;
  // Enquanto conta, o leitor de tela espera: só o valor final é lido.
  barra.ariaBusy = 'true';
  const inicio = performance.now();
  const passo = (agora) => {
    const parte = (agora - inicio) / avisos.totalContaPorMilissegundos;
    if (parte >= 1) return mostrarTotal(centavos);
    total.textContent = formatarPreco(totalNaSubida(centavos, parte));
    quadro = requestAnimationFrame(passo);
  };
  passo(inicio);
}

// Ao lado do total: como pedir, enquanto não há pedido, e o café de quem passou do limite.
function dizerRecado() {
  if (contar(pedido) === 0) return 'Toque num item para pedir';
  return ganhaCafe(somar(pedido, cardapio), avisos) ? 'Café por nossa conta' : '';
}

function desenharPedido() {
  for (const atualizar of linhas.values()) atualizar();
  itens.textContent = dizerRecado();
  imprimir.hidden = contar(pedido) === 0;
  contarTotal();
}

// Depois de um tempo sem ninguém mexer, a pergunta toma o lugar do recado, que volta no primeiro toque.
let parado;
let perguntando = false;
function alguemMexeu() {
  if (perguntando) itens.textContent = dizerRecado();
  perguntando = false;
  clearTimeout(parado);
  parado = setTimeout(() => {
    perguntando = true;
    itens.textContent = 'Ainda está aí?';
  }, avisos.paradoPorMilissegundos);
}
// `capture`: roda antes do toque no item, que pode ter o próprio recado a dar.
for (const gesto of ['pointerdown', 'pointermove', 'keydown', 'input', 'scroll']) {
  document.addEventListener(gesto, alguemMexeu, { capture: true, passive: true });
}
alguemMexeu();

// Só aparece no papel: a folha de estilo a esconde na tela. Monta-se na hora de imprimir, também pelo menu do navegador.
function desenharFolha() {
  desenharHoras();
  // O papel leva o valor final, mesmo que a conta ainda esteja subindo.
  mostrarTotal(somar(pedido, cardapio));
  const partesDaFolha = montarFolha(pedido, cardapio, { nome: nome.value, hora: hora.value });
  folha.replaceChildren(...partesDaFolha.map((partes) => {
    const linha = document.createElement('li');
    linha.append(...partes.map((texto) => {
      const parte = document.createElement('span');
      parte.textContent = texto;
      return parte;
    }));
    return linha;
  }));
}

// Uma função por item à vista: põe na linha dele a quantidade que está no pedido.
const linhas = new Map();

function desenharItem(item) {
  const linha = document.createElement('li');
  const botao = document.createElement('button');
  botao.type = 'button';
  const nome = document.createElement('span');
  nome.className = 'nome';
  nome.textContent = item.nome;
  // O nome que não cabe termina em reticências; inteiro, ele aparece aqui.
  nome.title = item.nome;
  linha.append(botao);
  const preco = document.createElement('span');
  // O que acabou ocupa uma linha só, apagada, e não se pode pedir.
  if (acabou(item)) {
    botao.disabled = true;
    preco.textContent = 'Volta amanhã';
    botao.append(nome, preco);
    return linha;
  }
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  preco.className = 'preco';
  preco.textContent = formatarPreco(item.centavos);
  botao.append(nome, preco, detalhe);
  const menos = document.createElement('button');
  menos.type = 'button';
  menos.className = 'menos';
  menos.ariaLabel = `Tirar um: ${item.nome}`;
  linha.append(menos);
  linhas.set(item.id, () => {
    const quantos = pedido[item.id] ?? 0;
    const texto = document.createElement('span');
    texto.textContent = detalhar(item, quantos);
    detalhe.replaceChildren(texto);
    if (baratinho(item, avisos)) {
      const marca = document.createElement('span');
      marca.className = 'marca';
      marca.textContent = 'baratinho';
      // A marca fica no lugar da fornada; a quantidade aparece ao lado dela.
      detalhe.replaceChildren(...(quantos > 0 ? [texto, marca] : [marca]));
    }
    linha.classList.toggle('pedida', quantos > 0);
    menos.hidden = quantos === 0;
  });
  menos.addEventListener('click', () => {
    pedido = tirar(pedido, item.id);
    desenharPedido();
    // O botão some com o último: o foco fica na linha, para quem usa o teclado.
    if (menos.hidden) botao.focus();
  });
  botao.addEventListener('click', () => {
    try {
      pedido = adicionar(pedido, cardapio, item.id);
      desenharPedido();
    } catch (erro) {
      itens.textContent = erro.message;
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
  linhas.clear();
  lista.replaceChildren(...visiveis.map(desenharItem));
  for (const atualizar of linhas.values()) atualizar();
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
