// A página do balcão: os pedidos feitos hoje neste aparelho, e um toque para imprimir todos.
import { formatarPreco } from './cardapio.js';
import { lerPedidos, mudouPedidos, podeGuardar } from './lembrar.js';
import { dizerConvite, somarDia } from './pedido.js';

const retirada = await (await fetch('dados/retirada.json')).json();
const quantos = document.querySelector('#quantos');
const todos = document.querySelector('#todos');
const feitos = document.querySelector('#feitos');
const modelo = document.querySelector('#modelo');
const dia = document.querySelector('#dia');
let virada;

function desenharLinha(partes) {
  const linha = document.createElement('li');
  linha.append(...partes.map((texto) => {
    const parte = document.createElement('span');
    parte.textContent = texto;
    return parte;
  }));
  return linha;
}

function desenharFeito({ linhas, total }) {
  const feito = modelo.content.cloneNode(true);
  feito.querySelector('ul').append(...linhas.map(desenharLinha));
  feito.querySelector('strong').textContent = total;
  feito.querySelector('.convite').textContent = dizerConvite(retirada, new Date());
  feito.querySelector('.ano').textContent = ` · ${new Date().getFullYear()}`;
  return feito;
}

function desenhar() {
  const pedidos = lerPedidos();
  const conta = pedidos.length === 0 ? 'Nenhum pedido hoje' : pedidos.length === 1 ? '1 pedido hoje' : `${pedidos.length} pedidos hoje`;
  // A prova se repete a cada desenho, porque o aparelho pode parar de guardar com a página aberta.
  quantos.textContent = podeGuardar() ? conta : `${conta}. Este aparelho não está deixando guardar pedidos.`;
  todos.hidden = pedidos.length === 0;
  feitos.replaceChildren(...pedidos.map(desenharFeito));
  const soma = somarDia(pedidos);
  dia.hidden = soma === undefined;
  if (soma !== undefined) dia.querySelector('strong').textContent = formatarPreco(soma);
  // À meia-noite, os pedidos do dia saem da tela e do aparelho.
  const amanha = new Date();
  amanha.setDate(amanha.getDate() + 1);
  amanha.setHours(0, 0, 0, 0);
  clearTimeout(virada);
  virada = setTimeout(desenhar, amanha - new Date());
}

desenhar();
// Um pedido novo, feito em outra aba, entra sozinho; e o aparelho que dormiu confere de novo ao voltar.
window.addEventListener('storage', (aviso) => { if (mudouPedidos(aviso)) desenhar(); });
document.addEventListener('visibilitychange', desenhar);
window.addEventListener('beforeprint', desenhar);
todos.addEventListener('click', () => window.print());
