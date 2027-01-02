// O pedido: um mapa de id do item para a quantidade.
import { dizerHora, formatarPreco, procurar } from './cardapio.js';

export function adicionar(pedido, cardapio, id) {
  const item = procurar(cardapio, id);
  const quantidade = (pedido[id] ?? 0) + 1;
  if (quantidade > item.restam) {
    throw new Error(`${item.restam === 1 ? 'Só resta 1' : `Só restam ${item.restam}`} de ${item.nome}`);
  }
  return { ...pedido, [id]: quantidade };
}

// Tira um. O item que chega a zero sai do pedido.
export function tirar(pedido, id) {
  const { [id]: quantidade = 0, ...resto } = pedido;
  return quantidade > 1 ? { ...pedido, [id]: quantidade - 1 } : resto;
}

// O que vai para o papel: uma linha por item, com o preço já multiplicado pela quantidade.
export function listar(pedido, cardapio) {
  return Object.entries(pedido).map(([id, quantidade]) => {
    const { nome, centavos } = procurar(cardapio, id);
    return { nome, quantidade, centavos: centavos * quantidade };
  });
}

// A folha inteira, uma linha por par: quem retira, a que horas, e os itens. Sem item no pedido, não há folha.
export function montarFolha(pedido, cardapio, { nome, hora }) {
  if (contar(pedido) === 0) return [];
  return [
    ['Nome', nome.trim() || '—'],
    ['Hora de retirada', dizerHora(hora) || '—'],
    ...listar(pedido, cardapio).map((item) => [`${item.quantidade} × ${item.nome}`, formatarPreco(item.centavos)]),
  ];
}

export function somar(pedido, cardapio) {
  return Object.entries(pedido).reduce(
    (total, [id, quantidade]) => total + procurar(cardapio, id).centavos * quantidade,
    0,
  );
}

// O total do dia, em centavos, dos pedidos guardados. Sem pedido, ou com algum guardado sem os centavos, não há total a dizer.
export function somarDia(pedidos) {
  if (pedidos.length === 0 || !pedidos.every(({ centavos }) => Number.isInteger(centavos))) return undefined;
  return pedidos.reduce((total, { centavos }) => total + centavos, 0);
}

export function contar(pedido) {
  return Object.values(pedido).reduce((total, quantidade) => total + quantidade, 0);
}

// O que se lê ao lado do total. Só ganha o café quem passa do valor; no valor exato, ainda não.
export function dizerTotal(quantos, centavos, cafeAcimaDe) {
  if (quantos === 0) return 'Toque num item para começar';
  return centavos > cafeAcimaDe ? 'Café por nossa conta' : 'Total';
}

// O valor que aparece enquanto o total conta de zero até ele, sempre em centavos inteiros.
export function contarAte(centavos, passou, duracao) {
  return passou >= duracao ? centavos : Math.floor((centavos * Math.max(passou, 0)) / duracao);
}

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

// O horário do dia de `agora`: o de sempre, com o que muda naquele dia da semana, se algo muda.
export function retiradaDoDia({ outrosDias = {}, ...sempre }, agora) {
  return { ...sempre, ...outrosDias[DIAS[agora.getDay()]] };
}

// O próximo dia em que a padaria abre, sem contar hoje: o dia em palavras e a hora de abrir.
function proximaAbertura(retirada, agora) {
  const volta = new Date(agora);
  let dias = 0;
  do {
    volta.setDate(volta.getDate() + 1);
    dias += 1;
  } while (dias < DIAS.length && retiradaDoDia(retirada, volta).fechada);
  return { dia: dias === 1 ? 'amanhã' : DIAS[volta.getDay()], das: retiradaDoDia(retirada, volta).das };
}

// Quando volta o que acabou.
export function dizerVolta(retirada, agora) {
  return `Volta ${proximaAbertura(retirada, agora).dia}`;
}

// O convite do rodapé, com os mesmos dados do horário: nunca chama para um dia em que a padaria não abre.
export function convidar(retirada, agora) {
  const { dia, das } = proximaAbertura(retirada, agora);
  return `Volte ${dia}, a partir das ${dizerHora(das)}`;
}

// As horas em que se pode retirar, da primeira à última, contando as duas. Os números vêm de dados/retirada.json.
export function horasDeRetirada({ das, ate, minutos, fechada }) {
  if (fechada) return [];
  if (!Number.isInteger(minutos) || minutos <= 0) {
    throw new Error('O intervalo da retirada precisa ser um número inteiro de minutos, maior que zero');
  }
  const horas = [];
  const fim = noRelogio(ate);
  for (const agora = noRelogio(das); agora <= fim; agora.setUTCMinutes(agora.getUTCMinutes() + minutos)) {
    horas.push(`${agora.getUTCHours()}:${String(agora.getUTCMinutes()).padStart(2, '0')}`);
  }
  return horas;
}

// O horário em palavras, com os mesmos dados da retirada: das 6h às 11h, das 7h30 às 11h, ou hoje não abre. Quem diz “aberto” é dizerSeAbriu.
export function dizerHorario({ das, ate, fechada }) {
  if (fechada) return 'hoje não abre';
  const [abre, fecha] = [das, ate].map(dizerHora);
  return `das ${abre} às ${fecha}`;
}

// Aberta a partir da hora de abrir; na hora de fechar, já fechou.
export function dizerSeAbriu({ das, ate, fechada }, agora) {
  return !fechada && momentoDe(das, agora) <= agora && agora < momentoDe(ate, agora) ? 'aberto agora' : 'fechado';
}

// Quantos pedidos já há numa hora, em palavras. A hora que não está nos dados ainda não tem nenhum.
export function dizerPedidos({ pedidos }, hora) {
  const quantos = pedidos[hora] ?? 0;
  return quantos === 0 ? 'nenhum pedido' : quantos === 1 ? '1 pedido' : `${quantos} pedidos`;
}

// A hora escrita vira um relógio, sempre no mesmo dia e sem fuso, e é ele quem passa de uma hora à outra.
function noRelogio(hora) {
  const relogio = new Date(0);
  relogio.setUTCHours(...hora.split(':').map(Number));
  return relogio;
}

// O momento em que a hora escrita chega, no dia de `agora` e pelo relógio do aparelho.
export function momentoDe(hora, agora) {
  const momento = new Date(agora);
  momento.setHours(...hora.split(':').map(Number), 0, 0);
  return momento;
}

export function jaPassou(hora, agora) {
  return momentoDe(hora, agora) < agora;
}
