// O pedido: um mapa de id do item para a quantidade.
import { procurar } from './cardapio.js';

export function adicionar(pedido, cardapio, id) {
  const item = procurar(cardapio, id);
  const quantidade = (pedido[id] ?? 0) + 1;
  if (quantidade > item.restam) {
    throw new Error(`Só restam ${item.restam} de ${item.nome}`);
  }
  return { ...pedido, [id]: quantidade };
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

// A hora escrita vira um relógio, sempre no mesmo dia e sem fuso, e é ele quem passa de uma hora à outra.
function noRelogio(hora) {
  const relogio = new Date(0);
  relogio.setUTCHours(...hora.split(':').map(Number));
  return relogio;
}
// Horário: das 6h às 11h.
