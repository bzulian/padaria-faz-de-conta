// Liga o cardápio e o pedido à página. As contas moram nos outros arquivos.
import { acabou, acabouNoFim, baratinho, detalhar, dizerHora, doTipo, formatarPreco, porPreco, primeiro, tipos } from './cardapio.js';
import { gravarEscolha, gravarPedido, lerEscolha, lerPedidos } from './lembrar.js';
import { adicionar, contar, contarAte, dizerAberto, dizerConvite, dizerHorario, dizerPedidos, dizerVolta, ganhaCafe, horasDeRetirada, jaPassou, momentoDe, montarFolha, proximaMudanca, retiradaDoDia, somar, tirar } from './pedido.js';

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

// O dia no alto, o horário, as horas de retirar e a volta do que acabou são do mesmo dia, e trocam juntos: se o dia virar com a página aberta, trocam à meia-noite, ou quando a pessoa volta a ela.
function desenharDia(agora) {
  if (dia === agora.toDateString()) return;
  dia = agora.toDateString();
  doDia = retiradaDoDia(retirada, agora);
  const hoje = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(agora).replace('-feira', '');
  document.querySelector('#data').textContent = hoje[0].toUpperCase() + hoje.slice(1);
  document.querySelector('#horario').textContent = ` · ${dizerHorario(doDia)}`;
  horas = horasDeRetirada(doDia).map((opcao) => new Option(`Às ${dizerHora(opcao)} · ${dizerPedidos(doDia, opcao)}`, opcao));
  hora.replaceChildren(semHora, ...horas);
  volta = dizerVolta(retirada, agora);
  document.querySelector('#convite').textContent = dizerConvite(retirada, agora);
  for (const texto of lista.querySelectorAll('.volta')) texto.textContent = volta;
}

// Apaga as horas que já passaram, diz se está aberto, e volta a olhar na próxima mudança.
function desenharHoras() {
  const agora = new Date();
  desenharDia(agora);
  document.querySelector('#aberto').textContent = `· ${dizerAberto(doDia, agora)}`;
  for (const opcao of horas) opcao.disabled = jaPassou(opcao.value, agora);
  if (hora.selectedOptions[0].disabled) hora.value = '';
  const proxima = horas.find((opcao) => !opcao.disabled);
  semHora.text = proxima ? 'Hora de retirar' : doDia.fechada ? 'Hoje a padaria não abre' : 'Hoje já não dá para retirar';
  // Depois da última hora, ou no dia fechado, não há o que escolher, e a folha sai sem ela.
  hora.required = Boolean(proxima);
  clearTimeout(proximaTroca);
  proximaTroca = setTimeout(desenharHoras, proximaMudanca(doDia, agora) - agora + 1);
}

// O celular dorme e o relógio da página para: ao voltar, ou ao tocar no campo, confere de novo.
document.addEventListener('visibilitychange', desenharHoras);
hora.addEventListener('focus', desenharHoras);
desenharHoras();

// A cada mudança, o total conta de zero até o valor. Quem pediu menos movimento no aparelho vê o valor de uma vez.
const secao = total.parentElement;
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
let soma = 0;
let quadro;

function mostrarTotal(centavos) {
  cancelAnimationFrame(quadro);
  total.textContent = formatarPreco(centavos);
  secao.ariaBusy = 'false';
}

function contarTotal() {
  const comeco = performance.now();
  // Enquanto conta, o leitor de tela espera: só o valor final é lido.
  secao.ariaBusy = 'true';
  const passo = () => {
    const passou = performance.now() - comeco;
    if (passou >= regras.contagemMs) return mostrarTotal(soma);
    total.textContent = formatarPreco(contarAte(soma, passou, regras.contagemMs));
    quadro = requestAnimationFrame(passo);
  };
  cancelAnimationFrame(quadro);
  passo();
}

function desenharPedido() {
  const quantos = contar(pedido);
  const nova = somar(pedido, cardapio);
  itens.textContent = quantos === 0 ? 'Toque num item para começar' : ganhaCafe(nova, regras.cafeAcimaDe) ? 'Café por nossa conta' : 'Total';
  const mudou = nova !== soma;
  soma = nova;
  if (mudou && soma > 0 && !semMovimento.matches) contarTotal();
  else if (mudou || soma === 0) mostrarTotal(soma);
  imprimir.hidden = quantos === 0;
  desenharLista();
}

// Só aparece no papel: a folha de estilo a esconde na tela. Monta-se na hora de imprimir, também pelo menu do navegador.
function desenharFolha() {
  desenharHoras();
  // O papel leva o valor inteiro, mesmo no meio da contagem.
  mostrarTotal(soma);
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
  const titulo = document.createElement('span');
  titulo.className = 'titulo';
  titulo.append(nome);
  linha.append(botao);
  botao.dataset.toque = `mais ${item.id}`;
  const preco = document.createElement('span');
  // O que acabou ocupa uma linha só, apagada, e não se pode pedir.
  if (acabou(item)) {
    botao.disabled = true;
    preco.className = 'volta';
    preco.textContent = volta;
    botao.append(titulo, preco);
    return linha;
  }
  if (baratinho(item, regras.baratinhoAbaixoDe)) {
    const marca = document.createElement('span');
    marca.className = 'marca';
    marca.textContent = 'baratinho';
    titulo.append(marca);
  }
  const detalhe = document.createElement('span');
  detalhe.className = 'detalhe';
  const quantidade = pedido[item.id] ?? 0;
  detalhe.textContent = quantidade ? `${quantidade} no pedido` : detalhar(item, regras.avisarComMenosDe);
  preco.className = 'preco';
  preco.textContent = formatarPreco(item.centavos);
  botao.append(titulo, preco, detalhe);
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

// Depois de um tempo sem toque, tecla nem rolagem, a página pergunta; qualquer sinal da pessoa tira a pergunta.
const parado = document.querySelector('#parado');
let espera;
function esperarSinal() {
  parado.hidden = true;
  clearTimeout(espera);
  espera = setTimeout(() => { parado.hidden = false; }, regras.paradoMs);
}
for (const sinal of ['pointerdown', 'pointermove', 'keydown', 'input', 'scroll']) window.addEventListener(sinal, esperarSinal, { passive: true });
document.addEventListener('visibilitychange', esperarSinal);
esperarSinal();
