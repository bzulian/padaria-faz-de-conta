// Liga o cardápio e o pedido à página. As contas moram nos outros arquivos.
import { acabou, acabouNoFim, detalhar, doTipo, formatarPreco, porPreco, primeiro, tipos } from './cardapio.js';
import { gravarEscolha, lerEscolha } from './lembrar.js';
import {
  adicionar, contar, convidar, dizerHorario, dizerPedidos, estaAberta, horasDeRetirada, jaPassou, momentoDe, montarFolha, noCaminho, rotular, somar, tirar,
} from './pedido.js';

const cardapio = await (await fetch('dados/cardapio.json')).json();
const retirada = await (await fetch('dados/retirada.json')).json();
const regras = await (await fetch('dados/pagina.json')).json();
const lista = document.querySelector('#lista');
const total = document.querySelector('#total');
const itens = document.querySelector('#itens');
const folha = document.querySelector('#folha');
const imprimir = document.querySelector('#imprimir');
const nome = document.querySelector('#nome');
let pedido = {};
document.querySelector('#convite').textContent = convidar(retirada);

function desenharAlto(agora) {
  const hoje = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(agora);
  // Sem o «-feira», a data, o horário e o aberto cabem numa linha do celular.
  document.querySelector('#data').textContent = (hoje[0].toUpperCase() + hoje.slice(1)).replace('-feira', '');
  document.querySelector('#horario').textContent = ` · ${dizerHorario(retirada)} · ${estaAberta(retirada, agora) ? 'aberto agora' : 'fechado'}`;
}

// A hora fica no próprio campo, fora do pedido, que só guarda item e quantidade.
const hora = document.createElement('select');
hora.id = 'hora';
hora.ariaLabel = 'Hora de retirar';
const semHora = new Option('', '');
const horas = horasDeRetirada(retirada).map((opcao) => new Option(`Às ${opcao} · ${dizerPedidos(retirada, opcao)}`, opcao));
hora.append(semHora, ...horas);
nome.after(hora);
let proximaTroca;

// Acerta o alto, apaga as horas que já passaram, e volta a olhar quando a próxima chegar, ou à meia-noite.
function desenharHoras() {
  const agora = new Date();
  desenharAlto(agora);
  for (const opcao of horas) opcao.disabled = jaPassou(opcao.value, agora);
  if (hora.selectedOptions[0].disabled) hora.value = '';
  const proxima = horas.find((opcao) => !opcao.disabled);
  semHora.text = proxima ? 'Hora de retirar' : 'Hoje já não dá para retirar';
  // Depois da última hora não há o que escolher, e a folha sai sem ela.
  hora.required = Boolean(proxima);
  clearTimeout(proximaTroca);
  const amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
  proximaTroca = setTimeout(desenharHoras, (proxima ? momentoDe(proxima.value, agora) : amanha) - agora + 1);
}

// O celular dorme e o relógio da página para: ao voltar, ou ao tocar no campo, confere de novo.
document.addEventListener('visibilitychange', desenharHoras);
hora.addEventListener('focus', desenharHoras);
desenharHoras();

const caixa = total.parentElement;
let quadro;

function mostrarTotal(centavos) {
  cancelAnimationFrame(quadro);
  total.textContent = formatarPreco(centavos);
  caixa.ariaBusy = 'false';
}

// Conta de zero até o valor. Enquanto conta, o leitor de tela espera, e quem pediu menos movimento vê o valor direto.
function contarTotal() {
  const centavos = somar(pedido, cardapio);
  mostrarTotal(centavos);
  if (centavos === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const comeco = performance.now();
  caixa.ariaBusy = 'true';
  const passo = () => {
    const parte = (performance.now() - comeco) / regras.contarTotalEmMilissegundos;
    if (parte >= 1) return mostrarTotal(centavos);
    total.textContent = formatarPreco(noCaminho(centavos, parte));
    quadro = requestAnimationFrame(passo);
  };
  passo();
}

// Parada por um tempo, a página pergunta, no lugar do rótulo do total. Qualquer gesto traz o rótulo de volta.
let espera;
let perguntou = false;
function recomecarEspera() {
  if (perguntou) itens.textContent = rotular(pedido, cardapio, regras);
  perguntou = false;
  clearTimeout(espera);
  espera = setTimeout(() => {
    perguntou = true;
    itens.textContent = 'Ainda está aí?';
  }, regras.perguntarDepoisDeMilissegundos);
}
for (const gesto of ['pointerdown', 'pointermove', 'keydown', 'input', 'scroll']) {
  document.addEventListener(gesto, recomecarEspera, { passive: true });
}
recomecarEspera();

function desenharPedido() {
  itens.textContent = rotular(pedido, cardapio, regras);
  contarTotal();
  imprimir.hidden = contar(pedido) === 0;
  desenharLista();
}

// Só aparece no papel: a folha de estilo a esconde na tela. Monta-se na hora de imprimir, também pelo menu do navegador.
function desenharFolha() {
  desenharHoras();
  // O papel não espera a conta terminar.
  mostrarTotal(somar(pedido, cardapio));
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
  botao.dataset.toque = `mais ${item.id}`;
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
  const quantidade = pedido[item.id] ?? 0;
  detalhe.textContent = detalhar(item, regras, quantidade);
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
  if (quantidade) {
    const menos = document.createElement('button');
    menos.type = 'button';
    menos.className = 'menos';
    menos.dataset.toque = `menos ${item.id}`;
    menos.textContent = '−';
    menos.ariaLabel = `Tirar um: ${item.nome}`;
    menos.addEventListener('click', () => {
      pedido = tirar(pedido, item.id);
      desenharPedido();
    });
    linha.append(menos);
  }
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
  const tocado = lista.contains(document.activeElement) ? document.activeElement.dataset.toque : '';
  const agora = new Date();
  // Quem escolheu a ordem por preço fica com ela, mesmo de manhã.
  const manha = !ordem.value && agora < momentoDe(regras.manhaAte, agora);
  const visiveis = acabouNoFim(porPreco(doTipo(cardapio, filtro.value), ordem.value));
  lista.replaceChildren(...(manha ? primeiro(visiveis, regras.primeiroDeManha) : visiveis).map(desenharItem));
  // A lista é refeita a cada toque: quem usa o teclado continua onde estava, ou no item, se o botão de menos saiu.
  const achar = (toque) => [...lista.querySelectorAll('button')].find((botao) => botao.dataset.toque === toque);
  if (tocado) (achar(tocado) ?? achar(tocado.replace('menos', 'mais')))?.focus();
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
