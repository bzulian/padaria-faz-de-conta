// O pedido: um mapa de id do item para a quantidade.
import { formatarPreco, procurar } from './cardapio.js';

export function adicionar(pedido, cardapio, id) {
  const item = procurar(cardapio, id);
  const quantidade = (pedido[id] ?? 0) + 1;
  if (quantidade > item.restam) {
    throw new Error(`Só restam ${item.restam} de ${item.nome}`);
  }
  return { ...pedido, [id]: quantidade };
}

// Tira um. O item que chega a zero sai do pedido.
export function tirar(pedido, id) {
  const { [id]: quantos = 0, ...resto } = pedido;
  return quantos > 1 ? { ...pedido, [id]: quantos - 1 } : resto;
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
    ['Hora de retirada', hora || '—'],
    ...listar(pedido, cardapio).map((item) => [`${item.quantidade} × ${item.nome}`, formatarPreco(item.centavos)]),
  ];
}

export function somar(pedido, cardapio) {
  return Object.entries(pedido).reduce(
    (total, [id, quantidade]) => total + procurar(cardapio, id).centavos * quantidade,
    0,
  );
}

export function contar(pedido) {
  return Object.values(pedido).reduce((total, quantidade) => total + quantidade, 0);
}

export function ganhaCafe(centavos, acimaDe) {
  return centavos > acimaDe;
}

// O total no meio da contagem: sai de zero e chega ao valor quando `passou` alcança `dura`.
export function contarAte(centavos, passou, dura) {
  return passou >= dura ? centavos : Math.round(centavos * Math.max(0, passou) / dura);
}

// As horas em que se pode retirar, da primeira à última, contando as duas. Os números vêm de dados/retirada.json.
export function horasDeRetirada({ das, ate, minutos }) {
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

// O horário em palavras, com os mesmos dados da retirada: das 6h às 11h, ou das 7h30 às 11h.
export function dizerHorario({ das, ate }) {
  return `das ${dizerHora(das)} às ${dizerHora(ate)}`;
}

export function dizerHora(hora) {
  return hora.replace(':', 'h').replace(/h00$/, 'h');
}

// Na hora de fechar, já está fechado.
export function dizerSeAbriu({ das, ate }, agora) {
  return momentoDe(das, agora) <= agora && agora < momentoDe(ate, agora) ? 'aberto agora' : 'fechado';
}

// O dia por extenso, sem o «-feira», para caber na linha do horário: Segunda, 28 de dezembro.
export function dizerDia(agora) {
  const dia = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace('-feira', '');
  return dia[0].toUpperCase() + dia.slice(1);
}

export function viradaDoDia(agora) {
  const virada = new Date(agora);
  virada.setDate(virada.getDate() + 1);
  virada.setHours(0, 0, 0, 0);
  return virada;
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
// Horário: das 6h às 11h.
