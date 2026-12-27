// Liga o cardápio e o pedido à página. As contas moram nos outros arquivos.
import { acabou, acabouNoFim, baratinho, detalhar, doTipo, formatarPreco, porPreco, tipos } from './cardapio.js';
import { gravarEscolha, lerEscolha } from './lembrar.js';
import {
  adicionar, contar, contarAte, dizerConvite, dizerData, dizerHorario, dizerPedidos, dizerSeAbriu,
  ganhaCafe, horasDeRetirada, jaPassou, momentoDe, montarFolha, somar, tirar,
} from './pedido.js';

const cardapio = await (await fetch('dados/cardapio.json')).json();
const retirada = await (await fetch('dados/retirada.json')).json();
const avisos = await (await fetch('dados/avisos.json')).json();
const lista = document.querySelector('#lista');
const total = document.querySelector('#total');
const recado = document.querySelector('#recado');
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

// Diz o dia e se está aberto, apaga as horas que já passaram, e volta a olhar quando a próxima chegar.
function desenharHoras() {
  const agora = new Date();
  document.querySelector('#hoje').textContent = [dizerData(agora), dizerHorario(retirada), dizerSeAbriu(retirada, agora)].join(' · ');
  for (const opcao of horas) opcao.disabled = jaPassou(opcao.value, agora);
  if (hora.selectedOptions[0].disabled) hora.value = '';
  const proxima = horas.find((opcao) => !opcao.disabled);
  semHora.text = proxima ? 'Hora de retirar' : 'Hoje já não dá para retirar';
  // Depois da última hora não há o que escolher, e a folha sai sem ela.
  hora.required = Boolean(proxima);
  clearTimeout(proximaTroca);
  // Sem hora por vir, a próxima troca é a do dia, à meia-noite.
  const meiaNoite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
  proximaTroca = setTimeout(desenharHoras, (proxima ? momentoDe(proxima.value, agora) : meiaNoite) - agora + 1);
}

// O celular dorme e o relógio da página para: ao voltar, ou ao tocar no campo, confere de novo.
document.addEventListener('visibilitychange', desenharHoras);
hora.addEventListener('focus', desenharHoras);
desenharHoras();

// Um recado por vez, no mesmo lugar: a pergunta a quem parou, o que não deu para pedir, o café ou como se pede.
let parado = false;
let recusa = '';
function desenharRecado() {
  const cafe = ganhaCafe(somar(pedido, cardapio), avisos) ? 'Café por nossa conta' : '';
  const comoPedir = contar(pedido) === 0 ? 'Toque num item para pedir' : '';
  const texto = parado ? 'Ainda está aí?' : recusa || cafe || comoPedir;
  // Só escreve o que mudou, para o leitor de tela não repetir.
  if (recado.textContent !== texto) recado.textContent = texto;
}

let esperaParado;
function esperarParado() {
  clearTimeout(esperaParado);
  esperaParado = setTimeout(() => {
    parado = true;
    desenharRecado();
  }, avisos.milesimosParado);
  if (!parado) return;
  parado = false;
  desenharRecado();
}
for (const sinal of ['pointerdown', 'pointermove', 'keydown', 'input', 'scroll', 'visibilitychange']) {
  document.addEventListener(sinal, esperarParado, { passive: true });
}

// O total conta de zero até o valor. Quem pediu menos movimento ao aparelho vê logo o valor.
let quadro;
function mostrarTotal() {
  cancelAnimationFrame(quadro);
  total.textContent = formatarPreco(somar(pedido, cardapio));
  total.ariaBusy = 'false';
}
function contarTotal() {
  mostrarTotal();
  const valor = somar(pedido, cardapio);
  if (valor === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  total.ariaBusy = 'true';
  const comeco = performance.now();
  const contarMais = () => {
    const parte = (performance.now() - comeco) / avisos.milesimosDaContagem;
    if (parte >= 1) return mostrarTotal();
    total.textContent = formatarPreco(contarAte(valor, parte));
    quadro = requestAnimationFrame(contarMais);
  };
  contarMais();
}

// Cada linha da lista sabe se atualizar sem ser refeita: assim o foco não se perde a cada toque.
let linhas = [];
function desenharPedido() {
  recusa = '';
  for (const { atualizar } of linhas) atualizar();
  contarTotal();
  desenharRecado();
  imprimir.hidden = contar(pedido) === 0;
}

// Só aparece no papel: a folha de estilo a esconde na tela. Monta-se na hora de imprimir, também pelo menu do navegador.
function desenharFolha() {
  desenharHoras();
  mostrarTotal();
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

const semNada = () => {};

// Devolve a linha e como atualizar nela quantos o freguês já pôs.
function desenharItem(item) {
  const linha = document.createElement('li');
  const botao = document.createElement('button');
  botao.type = 'button';
  botao.className = 'item';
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
    return { linha, atualizar: semNada };
  }
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  const quantos = document.createElement('span');
  if (baratinho(item, avisos)) {
    const marca = document.createElement('span');
    marca.className = 'marca';
    marca.textContent = 'baratinho';
    detalhe.append(marca, ' ');
  }
  detalhe.append(quantos);
  preco.className = 'preco';
  preco.textContent = formatarPreco(item.centavos);
  botao.append(nome, preco, detalhe);
  botao.addEventListener('click', () => {
    try {
      pedido = adicionar(pedido, cardapio, item.id);
      desenharPedido();
    } catch (erro) {
      recusa = erro.message;
      desenharRecado();
    }
  });
  const menos = document.createElement('button');
  menos.type = 'button';
  menos.className = 'menos';
  menos.textContent = '−';
  menos.ariaLabel = `Tirar um: ${item.nome}`;
  menos.addEventListener('click', () => {
    pedido = tirar(pedido, item.id);
    // O botão some junto com o último; o foco passa para o item.
    if (!pedido[item.id]) botao.focus({ preventScroll: true });
    desenharPedido();
  });
  linha.append(menos);
  const atualizar = () => {
    const quantidade = pedido[item.id] ?? 0;
    quantos.textContent = detalhar(item, quantidade, avisos);
    menos.classList.toggle('guardado', quantidade === 0);
  };
  atualizar();
  return { linha, atualizar };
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
  linhas = visiveis.map(desenharItem);
  lista.replaceChildren(...linhas.map(({ linha }) => linha));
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
esperarParado();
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
