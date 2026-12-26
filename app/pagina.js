// Liga o cardápio e o pedido à página. As contas moram nos outros arquivos.
import { acabandoNoAlto, acabou, acabouNoFim, detalhar, doTipo, estaAcabando, formatarPreco, porPreco, tipos } from './cardapio.js';
import { gravarEscolha, lerEscolha } from './lembrar.js';
import { adicionar, contar, dizerHorario, dizerPedidos, horasDeRetirada, jaPassou, listar, momentoDe, pegouOUltimo, somar } from './pedido.js';

const cardapio = await (await fetch('dados/cardapio.json')).json();
const retirada = await (await fetch('dados/retirada.json')).json();
const limites = await (await fetch('dados/acabando.json')).json();
const lista = document.querySelector('#lista');
const total = document.querySelector('#total');
const itens = document.querySelector('#itens');
const folha = document.querySelector('#folha');
const imprimir = document.querySelector('#imprimir');
let pedido = {};
document.querySelector('#horario').textContent = ` · Horário: ${dizerHorario(retirada)}`;

// A hora fica no próprio campo, fora do pedido, que só guarda item e quantidade.
const hora = document.createElement('select');
hora.id = 'hora';
hora.ariaLabel = 'Hora de retirar';
const semHora = new Option('', '');
const horas = horasDeRetirada(retirada).map((opcao) => new Option(`Retirar às ${opcao} · ${dizerPedidos(retirada, opcao)}`, opcao));
hora.append(semHora, ...horas);
document.querySelector('.pedido').append(hora);
let proximaTroca;

// Apaga as horas que já passaram, e volta a olhar quando a próxima chegar.
function desenharHoras() {
  const agora = new Date();
  for (const opcao of horas) opcao.disabled = jaPassou(opcao.value, agora);
  if (hora.selectedOptions[0].disabled) hora.value = '';
  const proxima = horas.find((opcao) => !opcao.disabled);
  semHora.text = proxima ? 'Escolha a hora de retirar' : 'Hoje já não dá para retirar';
  clearTimeout(proximaTroca);
  if (proxima) proximaTroca = setTimeout(desenharHoras, momentoDe(proxima.value, agora) - agora + 1);
}

// O celular dorme e o relógio da página para: ao voltar, ou ao tocar no campo, confere de novo.
document.addEventListener('visibilitychange', desenharHoras);
hora.addEventListener('focus', desenharHoras);
desenharHoras();

// O aviso toma o lugar da contagem, junto do total, até o próximo toque.
function avisar(texto) {
  itens.textContent = texto;
  itens.classList.add('aviso');
}

function desenharPedido() {
  itens.classList.remove('aviso');
  const quantos = contar(pedido);
  itens.textContent = quantos === 0 ? 'Toque num item para pedir' : quantos === 1 ? '1 item' : `${quantos} itens`;
  total.textContent = formatarPreco(somar(pedido, cardapio));
  folha.replaceChildren(...listar(pedido, cardapio).map(desenharLinhaDaFolha));
  imprimir.hidden = quantos === 0;
}

// Só aparece no papel: a folha de estilo a esconde na tela.
function desenharLinhaDaFolha({ nome, quantidade, centavos }) {
  const linha = document.createElement('li');
  const oQue = document.createElement('span');
  oQue.textContent = `${quantidade} × ${nome}`;
  const preco = document.createElement('span');
  preco.textContent = formatarPreco(centavos);
  linha.append(oQue, preco);
  return linha;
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
  const detalhe = document.createElement('span');
  // O aviso entra no lugar da fornada, para a linha não crescer.
  const acabando = estaAcabando(item, limites);
  detalhe.className = acabando ? 'detalhe acabando' : 'detalhe';
  detalhe.textContent = acabando ? 'corra, restam poucos' : detalhar(item);
  preco.className = 'preco';
  preco.textContent = formatarPreco(item.centavos);
  botao.append(nome, preco, detalhe);
  botao.addEventListener('click', () => {
    try {
      pedido = adicionar(pedido, cardapio, item.id);
      desenharPedido();
      if (pegouOUltimo(pedido, cardapio, item.id)) avisar(`Você pegou o último: ${item.nome}`);
    } catch (erro) {
      avisar(erro.message);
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
  const visiveis = acabandoNoAlto(acabouNoFim(porPreco(doTipo(cardapio, filtro.value), ordem.value)), limites);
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
imprimir.addEventListener('click', () => window.print());
document.querySelector('#limpar').addEventListener('click', () => {
  pedido = {};
  hora.value = '';
  desenharPedido();
});
