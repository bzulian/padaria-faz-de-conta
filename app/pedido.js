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

// O café é por conta da casa para quem passa do limite; o valor igual ao limite ainda não passa.
export function ganhaCafe(centavos, acimaDe) {
  return centavos > acimaDe;
}

// O que o total mostra enquanto conta de zero até o valor: `passou` e `dura` na mesma medida de tempo.
export function contarAte(centavos, passou, dura) {
  return passou >= dura ? centavos : Math.round(centavos * Math.max(0, passou) / dura);
}

// O total do dia, em centavos, dos pedidos guardados. Sem pedido, ou com algum guardado sem os centavos, não há total a dizer.
export function somarDia(pedidos) {
  if (pedidos.length === 0 || !pedidos.every(({ centavos }) => Number.isInteger(centavos))) return undefined;
  return pedidos.reduce((total, { centavos }) => total + centavos, 0);
}

export function contar(pedido) {
  return Object.values(pedido).reduce((total, quantidade) => total + quantidade, 0);
}

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

// O horário do dia de `agora`: o de sempre, com o que muda naquele dia da semana, se algo muda.
export function retiradaDoDia({ outrosDias = {}, ...sempre }, agora) {
  return { ...sempre, ...outrosDias[DIAS[agora.getDay()]] };
}

// O próximo dia em que a padaria abre: amanhã, ou o primeiro depois, se amanhã ela não abre.
function proximoDia(retirada, agora) {
  const volta = new Date(agora);
  let dias = 0;
  do {
    volta.setDate(volta.getDate() + 1);
    dias += 1;
  } while (dias < DIAS.length && retiradaDoDia(retirada, volta).fechada);
  return { quando: dias === 1 ? 'amanhã' : DIAS[volta.getDay()], das: retiradaDoDia(retirada, volta).das };
}

// Quando volta o que acabou.
export function dizerVolta(retirada, agora) {
  return `Volta ${proximoDia(retirada, agora).quando}`;
}

// O convite do rodapé, com a hora em que a padaria abre naquele dia.
export function dizerConvite(retirada, agora) {
  const { quando, das } = proximoDia(retirada, agora);
  return `Volte ${quando}, a partir das ${dizerHora(das)}`;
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

// O horário em palavras, com os mesmos dados da retirada: aberta das 6h às 11h, aberta das 7h30 às 11h, ou hoje não abre.
export function dizerHorario({ das, ate, fechada }) {
  if (fechada) return 'hoje não abre';
  const [abre, fecha] = [das, ate].map(dizerHora);
  return `aberta das ${abre} às ${fecha}`;
}

// Na hora de abrir já está aberto; na de fechar, já não está.
export function dizerAberto({ das, ate, fechada }, agora) {
  return !fechada && momentoDe(das, agora) <= agora && agora < momentoDe(ate, agora) ? 'aberto agora' : 'fechado';
}

// O próximo momento em que algo do dia muda na página: uma hora de retirar, a de fechar ou a virada do dia.
export function proximaMudanca(doDia, agora) {
  const virada = new Date(agora);
  virada.setDate(virada.getDate() + 1);
  virada.setHours(0, 0, 0, 0);
  const momentos = [...horasDeRetirada(doDia), doDia.ate].map((hora) => momentoDe(hora, agora)).filter((momento) => momento >= agora);
  return new Date(Math.min(virada, ...momentos));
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
