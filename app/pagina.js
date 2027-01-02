// Liga o cardápio e o pedido à página. As contas moram nos outros arquivos.
import { acabou, acabouNoFim, baratinho, detalhar, dizerHora, doTipo, formatarPreco, porPreco, primeiro, tipos } from './cardapio.js';
import { gravarEscolha, gravarPedido, lerEscolha, lerPedidos } from './lembrar.js';
import { adicionar, contar, contarAte, convidar, dizerHorario, dizerPedidos, dizerSeAbriu, dizerTotal, dizerVolta, horasDeRetirada, jaPassou, momentoDe, montarFolha, retiradaDoDia, somar, tirar } from './pedido.js';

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
// O pedido já guardado para o balcão. Imprimir de novo o troca; outro nome, ou esvaziar, começa outro.
let guardado;

// A hora fica no próprio campo, fora do pedido, que só guarda item e quantidade.
const hora = document.createElement('select');
hora.id = 'hora';
hora.ariaLabel = 'Hora de retirar';
const semHora = new Option('', '');
nome.after(hora);
let dia;
let doDia;
let horas;
let volta;
let proximaTroca;

// O dia no alto, o horário, as horas de retirar, a volta do que acabou e o convite do rodapé são do mesmo dia, e trocam juntos.
function desenharDia(agora) {
  if (dia === agora.toDateString()) return;
  dia = agora.toDateString();
  doDia = retiradaDoDia(retirada, agora);
  const hoje = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(agora).replace('-feira', '');
  document.querySelector('#data').textContent = hoje[0].toUpperCase() + hoje.slice(1);
  horas = horasDeRetirada(doDia).map((opcao) => new Option(`Às ${dizerHora(opcao)} · ${dizerPedidos(doDia, opcao)}`, opcao));
  hora.replaceChildren(semHora, ...horas);
  volta = dizerVolta(retirada, agora);
  for (const texto of lista.querySelectorAll('.volta')) texto.textContent = volta;
  document.querySelector('#convite').textContent = convidar(retirada, agora);
}

// Apaga as horas que já passaram, diz se está aberto, e volta a olhar quando algo disso mudar: na próxima hora de retirar, ao abrir, ao fechar ou à meia-noite.
function desenharHoras() {
  const agora = new Date();
  desenharDia(agora);
  // No dia em que não abre, o horário já diz tudo.
  document.querySelector('#horario').textContent = ` · ${dizerHorario(doDia)}${doDia.fechada ? '' : ` · ${dizerSeAbriu(doDia, agora)}`}`;
  for (const opcao of horas) opcao.disabled = jaPassou(opcao.value, agora);
  if (hora.selectedOptions[0].disabled) hora.value = '';
  const proxima = horas.find((opcao) => !opcao.disabled);
  semHora.text = proxima ? 'Hora de retirar' : doDia.fechada ? 'Hoje a padaria não abre' : 'Hoje já não dá para retirar';
  // Depois da última hora, ou no dia fechado, não há o que escolher, e a folha sai sem ela.
  hora.required = Boolean(proxima);
  clearTimeout(proximaTroca);
  const amanha = new Date(agora);
  amanha.setDate(amanha.getDate() + 1);
  amanha.setHours(0, 0, 0, 0);
  const trocas = [proxima?.value, doDia.das, doDia.ate].filter(Boolean).map((troca) => momentoDe(troca, agora));
  proximaTroca = setTimeout(desenharHoras, Math.min(amanha, ...trocas.filter((troca) => troca >= agora)) - agora + 1);
}

// O celular dorme e o relógio da página para: ao voltar, ou ao tocar no campo, confere de novo.
document.addEventListener('visibilitychange', desenharHoras);
hora.addEventListener('focus', desenharHoras);
desenharHoras();

// O total conta de zero até o valor a cada mudança. Quem pediu menos movimento ao aparelho vê logo o valor.
const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const barra = document.querySelector('.pedido');
let valor;
let quadro;

function mostrarTotal(centavos) {
  cancelAnimationFrame(quadro);
  total.textContent = formatarPreco(centavos);
  // Enquanto conta, o leitor de tela espera: só o valor final é lido.
  barra.ariaBusy = String(centavos !== valor);
}

function desenharTotal(centavos) {
  if (centavos === valor) return;
  valor = centavos;
  if (menosMovimento.matches) return mostrarTotal(valor);
  const comeco = performance.now();
  const contarMais = () => {
    const agora = contarAte(valor, performance.now() - comeco, regras.milissegundosDoTotal);
    mostrarTotal(agora);
    if (agora !== valor) quadro = requestAnimationFrame(contarMais);
  };
  contarMais();
}

function dizerPedido() {
  itens.textContent = dizerTotal(contar(pedido), somar(pedido, cardapio), regras.cafePorNossaContaAcimaDe);
}

function desenharPedido() {
  dizerPedido();
  desenharTotal(somar(pedido, cardapio));
  imprimir.hidden = contar(pedido) === 0;
  desenharLista();
}

// Parado por um minuto, a pergunta entra no lugar da frase ao lado do total, e sai no primeiro sinal de gente.
let parado;
let perguntou = false;

function esperar() {
  clearTimeout(parado);
  if (perguntou) dizerPedido();
  perguntou = false;
  parado = setTimeout(() => {
    itens.textContent = 'Ainda está aí?';
    perguntou = true;
  }, regras.milissegundosParado);
}

for (const sinal of ['pointerdown', 'pointermove', 'keydown', 'input', 'scroll']) window.addEventListener(sinal, esperar, { passive: true });
esperar();

// Só aparece no papel: a folha de estilo a esconde na tela. Monta-se na hora de imprimir, também pelo menu do navegador.
function desenharFolha() {
  desenharHoras();
  // O papel leva o valor final, mesmo que o total ainda esteja contando.
  mostrarTotal(valor);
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
    preco.className = 'volta';
    preco.textContent = volta;
    botao.append(nome, preco);
    return linha;
  }
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  const quantidade = pedido[item.id] ?? 0;
  // A marca entra no lugar da fornada, e dá o lugar à quantidade. O aviso de que resta pouco continua ao lado dela.
  const barato = !quantidade && baratinho(item, regras.baratinhoAbaixoDe);
  detalhe.textContent = quantidade ? `${quantidade} no pedido` : detalhar(barato ? { ...item, fornada: undefined } : item, regras.avisarComMenosDe);
  if (barato) {
    const marca = document.createElement('span');
    marca.className = 'marca';
    marca.textContent = 'baratinho';
    detalhe.prepend(marca, ' ');
  }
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
  new Option('Todos', ''),
  ...tipos(cardapio).map((tipo) => new Option(tipo[0].toUpperCase() + tipo.slice(1), tipo)),
);
const ordem = document.createElement('select');
ordem.id = 'ordem';
ordem.ariaLabel = 'Ordenar por preço';
ordem.append(
  new Option('Ordem da padaria', ''),
  new Option('Do mais barato', 'barato'),
  new Option('Do mais caro', 'caro'),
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
// Ler já apaga os pedidos de ontem, mesmo que ninguém abra a página do balcão.
lerPedidos();
// Falta o nome ou a hora: o próprio navegador aponta o campo e diz o que preencher.
imprimir.addEventListener('click', () => {
  desenharHoras();
  if (!nome.reportValidity() || !hora.reportValidity()) return;
  guardado ??= Date.now();
  const linhas = montarFolha(pedido, cardapio, { nome: nome.value, hora: hora.value });
  const centavos = somar(pedido, cardapio);
  gravarPedido({ id: guardado, linhas, centavos, total: formatarPreco(centavos) });
  window.print();
});
nome.addEventListener('input', () => { guardado = undefined; });
document.querySelector('#limpar').addEventListener('click', () => {
  pedido = {};
  guardado = undefined;
  hora.value = '';
  nome.value = '';
  desenharPedido();
});
