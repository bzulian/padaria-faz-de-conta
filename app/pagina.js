// Liga o cardápio e o pedido à página. As contas moram nos outros dois arquivos.
import { detalhar, doTipo, formatarPreco, soOQueTem, tipos } from './cardapio.js';
import { adicionar, contar, somar } from './pedido.js';

const cardapio = await (await fetch('dados/cardapio.json')).json();
const lista = document.querySelector('#lista');
const total = document.querySelector('#total');
const itens = document.querySelector('#itens');
let pedido = {};

function desenharPedido() {
  const quantos = contar(pedido);
  itens.textContent = quantos === 0 ? 'Toque num item para pedir' : quantos === 1 ? '1 item' : `${quantos} itens`;
  total.textContent = formatarPreco(somar(pedido, cardapio));
}

function desenharItem(item) {
  const linha = document.createElement('li');
  const botao = document.createElement('button');
  botao.type = 'button';
  const nome = document.createElement('span');
  nome.className = 'nome';
  nome.textContent = item.nome;
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  detalhe.textContent = detalhar(item);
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

const filtro = document.createElement('select');
filtro.id = 'tipo';
filtro.ariaLabel = 'Mostrar por tipo';
filtro.append(
  new Option('Tudo', ''),
  ...tipos(cardapio).map((tipo) => new Option(tipo[0].toUpperCase() + tipo.slice(1), tipo)),
);
const vazio = document.createElement('p');
vazio.role = 'status';
lista.before(filtro, vazio);

function desenharLista() {
  const visiveis = soOQueTem(doTipo(cardapio, filtro.value));
  lista.replaceChildren(...visiveis.map(desenharItem));
  lista.hidden = visiveis.length === 0;
  vazio.textContent = lista.hidden ? 'Volta amanhã' : '';
  vazio.hidden = !lista.hidden;
}

filtro.addEventListener('change', desenharLista);
desenharLista();
desenharPedido();
document.querySelector('#limpar').addEventListener('click', () => {
  pedido = {};
  desenharPedido();
});
