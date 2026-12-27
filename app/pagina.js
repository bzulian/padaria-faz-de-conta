// Liga o cardápio e o pedido à página. As contas moram nos outros arquivos.
import { acabou, acabouNoFim, baratinho, detalhar, doTipo, formatarPreco, porPreco, tipos } from './cardapio.js';
import { gravarEscolha, lerEscolha } from './lembrar.js';
import { adicionar, contar, contarAte, dizerDia, dizerHora, dizerHorario, dizerPedidos, dizerSeAbriu, ganhaCafe, horasDeRetirada, jaPassou, momentoDe, montarFolha, somar, tirar, viradaDoDia } from './pedido.js';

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
document.querySelector('#convite').textContent = `Volte amanhã, a partir das ${dizerHora(retirada.das)}`;

// A hora fica no próprio campo, fora do pedido, que só guarda item e quantidade.
const hora = document.createElement('select');
hora.id = 'hora';
hora.ariaLabel = 'Hora de retirar';
const semHora = new Option('', '');
const horas = horasDeRetirada(retirada).map((opcao) => new Option(`Às ${opcao} · ${dizerPedidos(retirada, opcao)}`, opcao));
hora.append(semHora, ...horas);
nome.after(hora);
let proximaTroca;

// Diz o dia e se está aberto, apaga as horas que já passaram, e volta a olhar na próxima hora ou na virada do dia.
function desenharHoras() {
  const agora = new Date();
  document.querySelector('#hoje').textContent = `${dizerDia(agora)} · ${dizerHorario(retirada)} · ${dizerSeAbriu(retirada, agora)}`;
  for (const opcao of horas) opcao.disabled = jaPassou(opcao.value, agora);
  if (hora.selectedOptions[0].disabled) hora.value = '';
  const proxima = horas.find((opcao) => !opcao.disabled);
  semHora.text = proxima ? 'Hora de retirar' : 'Hoje já não dá para retirar';
  // Depois da última hora não há o que escolher, e a folha sai sem ela.
  hora.required = Boolean(proxima);
  clearTimeout(proximaTroca);
  const quando = proxima ? momentoDe(proxima.value, agora) : viradaDoDia(agora);
  proximaTroca = setTimeout(desenharHoras, quando - agora + 1);
}

// O celular dorme e o relógio da página para: ao voltar, ou ao tocar no campo, confere de novo.
document.addEventListener('visibilitychange', desenharHoras);
hora.addEventListener('focus', desenharHoras);
desenharHoras();

let parado = false;
let espera;

// Uma frase de cada vez, sempre no mesmo lugar, ao lado do total.
function desenharFrase() {
  if (parado) itens.textContent = 'Ainda está aí?';
  else if (ganhaCafe(somar(pedido, cardapio), regras.cafePorNossaContaAcimaDe)) itens.textContent = 'Café por nossa conta';
  else itens.textContent = contar(pedido) === 0 ? 'Toque num item para pedir' : 'Total';
}

// Qualquer gesto responde à pergunta e recomeça a espera.
function mexeu() {
  clearTimeout(espera);
  espera = setTimeout(() => {
    parado = true;
    desenharFrase();
  }, regras.paradoPorMs);
  if (!parado) return;
  parado = false;
  desenharFrase();
}
for (const gesto of ['pointerdown', 'pointermove', 'keydown', 'input', 'scroll']) {
  document.addEventListener(gesto, mexeu, { capture: true, passive: true });
}
mexeu();

const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
let quadro;

function mostrarTotal() {
  cancelAnimationFrame(quadro);
  total.textContent = formatarPreco(somar(pedido, cardapio));
  total.ariaBusy = 'false';
}

// Enquanto conta, o total fica marcado como ocupado: o leitor de tela só diz o valor final.
function contarTotal() {
  mostrarTotal();
  const valor = somar(pedido, cardapio);
  if (valor === 0 || semMovimento.matches) return;
  const comeco = performance.now();
  const contarQuadro = () => {
    const passou = performance.now() - comeco;
    if (passou >= regras.totalContaEmMs) return mostrarTotal();
    total.textContent = formatarPreco(contarAte(valor, passou, regras.totalContaEmMs));
    quadro = requestAnimationFrame(contarQuadro);
  };
  total.ariaBusy = 'true';
  contarQuadro();
}

// O que cada item da lista precisa refazer quando o pedido muda.
let mostrarItens = [];

function desenharPedido() {
  for (const mostrar of mostrarItens) mostrar();
  desenharFrase();
  contarTotal();
  imprimir.hidden = contar(pedido) === 0;
}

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
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  const texto = document.createElement('span');
  if (baratinho(item, regras.baratinhoAbaixoDe)) {
    const marca = document.createElement('span');
    marca.className = 'marca';
    marca.textContent = 'baratinho';
    detalhe.append(marca, ' ');
  }
  detalhe.append(texto);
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
  const menos = document.createElement('button');
  menos.type = 'button';
  menos.className = 'menos';
  menos.textContent = '−';
  menos.ariaLabel = `Tirar um: ${item.nome}`;
  menos.addEventListener('click', () => {
    pedido = tirar(pedido, item.id);
    // O botão de menos some no zero: quem usa o teclado continua no item.
    if (!pedido[item.id]) botao.focus();
    desenharPedido();
  });
  linha.append(menos);
  const mostrar = () => {
    const quantos = pedido[item.id] ?? 0;
    texto.textContent = detalhar(item, { quantos, baratinhoAbaixoDe: regras.baratinhoAbaixoDe });
    menos.hidden = quantos === 0;
  };
  mostrar();
  mostrarItens.push(mostrar);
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
  mostrarItens = [];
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
