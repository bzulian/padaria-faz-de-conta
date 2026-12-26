// Liga o cardápio e o pedido à página. As contas moram nos outros dois arquivos.
import { acabou, formatarPreco } from './cardapio.js';
import { adicionar, contar, somar } from './pedido.js';

const cardapio = await (await fetch('dados/cardapio.json')).json();
const lista = document.querySelector('#lista');
const total = document.querySelector('#total');
const itens = document.querySelector('#itens');
const MINIMO = 1500;
let pedido = {};

function desenharPedido() {
  const quantos = contar(pedido);
  itens.textContent = quantos === 0 ? `Pedido mínimo: ${formatarPreco(MINIMO)}` : quantos === 1 ? '1 item' : `${quantos} itens`;
  total.textContent = formatarPreco(somar(pedido, cardapio));
}

function desenharItem(item) {
  const linha = document.createElement('li');
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.disabled = acabou(item);
  const nome = document.createElement('span');
  nome.className = 'nome';
  nome.textContent = item.nome;
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  detalhe.textContent = acabou(item) ? 'acabou' : `${item.tipo}, da fornada das ${item.fornada}`;
  const preco = document.createElement('span');
  preco.className = 'preco';
  preco.textContent = formatarPreco(item.centavos);
  botao.append(nome, preco, detalhe);
  botao.addEventListener('click', () => {
    try {
      pedido = adicionar(pedido, cardapio, item.id);
      desenharPedido();
    } catch (erro) {
      itens.textContent = erro.message;
    }
  });
  linha.append(botao);
  return linha;
}

lista.replaceChildren(...cardapio.map(desenharItem));
desenharPedido();
document.querySelector('#limpar').addEventListener('click', () => {
  pedido = {};
  desenharPedido();
});
