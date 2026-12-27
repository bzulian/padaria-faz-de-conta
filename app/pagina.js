// Liga o cardápio e o pedido à página. As contas moram nos outros arquivos.
import { acabou, acabouNoFim, detalhar, doTipo, formatarPreco, porPreco, tipos } from './cardapio.js';
import { gravarEscolha, lerEscolha } from './lembrar.js';
import {
  adicionar, contagem, contar, dizerConvite, dizerData, dizerDoTotal, dizerHorario, dizerPedidos, estaAberta,
  horasDeRetirada, jaPassou, momentoDe, montarFolha, proximaMudanca, somar, tirar,
} from './pedido.js';

const cardapio = await (await fetch('dados/cardapio.json')).json();
const retirada = await (await fetch('dados/retirada.json')).json();
const regras = await (await fetch('dados/pagina.json')).json();
const lista = document.querySelector('#lista');
const total = document.querySelector('#total');
const aviso = document.querySelector('#aviso');
const areaDoPedido = document.querySelector('.pedido');
const folha = document.querySelector('#folha');
const imprimir = document.querySelector('#imprimir');
const nome = document.querySelector('#nome');
let pedido = {};
document.querySelector('#convite').textContent = dizerConvite(retirada);

// A data, o horário e se está aberta. Volta a olhar quando a padaria abre, quando fecha e na virada do dia.
let trocaDoAlto;
function desenharAlto() {
  const agora = new Date();
  const estado = estaAberta(retirada, agora) ? 'aberto agora' : 'fechado';
  document.querySelector('#hoje').textContent = `${dizerData(agora)} · ${dizerHorario(retirada)} · ${estado}`;
  clearTimeout(trocaDoAlto);
  trocaDoAlto = setTimeout(desenharAlto, proximaMudanca(retirada, agora) - agora + 1);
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

function desenharPedido() {
  imprimir.hidden = contar(pedido) === 0;
  desenharAviso();
  contarTotal();
  desenharLista();
}

function desenharAviso() {
  aviso.textContent = dizerDoTotal(somar(pedido, cardapio), regras.cafeAcimaDe);
}

// O total conta de zero até o valor. Quem pediu menos movimento ao aparelho vê logo o valor.
let quadro;
function contarTotal() {
  const valor = somar(pedido, cardapio);
  if (valor === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return mostrarTotal();
  cancelAnimationFrame(quadro);
  const comeco = performance.now();
  // Enquanto conta, o leitor de tela espera, para ler só o valor final.
  areaDoPedido.ariaBusy = 'true';
  const contarMais = (agora) => {
    const passou = agora - comeco;
    if (passou >= regras.contagemEmMs) return mostrarTotal();
    total.textContent = formatarPreco(contagem(valor, passou, regras.contagemEmMs));
    quadro = requestAnimationFrame(contarMais);
  };
  contarMais(comeco);
}

function mostrarTotal() {
  cancelAnimationFrame(quadro);
  total.textContent = formatarPreco(somar(pedido, cardapio));
  areaDoPedido.ariaBusy = 'false';
}

// Depois de um tempo sem ninguém mexer, a página pergunta. Qualquer toque responde.
let parada;
let perguntou = false;
function contarParada() {
  if (perguntou) desenharAviso();
  perguntou = false;
  clearTimeout(parada);
  parada = setTimeout(() => {
    perguntou = true;
    aviso.textContent = 'Ainda está aí?';
  }, regras.paradaEmMs);
}
for (const sinal of ['pointerdown', 'pointermove', 'keydown', 'input', 'scroll', 'visibilitychange']) {
  document.addEventListener(sinal, contarParada, { passive: true });
}
contarParada();

// Só aparece no papel: a folha de estilo a esconde na tela. Monta-se na hora de imprimir, também pelo menu do navegador.
function desenharFolha() {
  desenharHoras();
  mostrarTotal();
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
  detalhe.textContent = detalhar(item, quantidade, regras.baratinhoAbaixoDe);
  preco.className = 'preco';
  preco.textContent = formatarPreco(item.centavos);
  botao.append(nome, preco, detalhe);
  botao.addEventListener('click', () => {
    try {
      pedido = adicionar(pedido, cardapio, item.id);
      desenharPedido();
    } catch (erro) {
      aviso.textContent = erro.message;
    }
  });
  if (quantidade > 0) {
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
  const visiveis = acabouNoFim(porPreco(doTipo(cardapio, filtro.value), ordem.value));
  lista.replaceChildren(...visiveis.map(desenharItem));
  // A lista é refeita a cada toque: quem usa o teclado continua no mesmo botão, ou no item, se o de menos saiu.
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
