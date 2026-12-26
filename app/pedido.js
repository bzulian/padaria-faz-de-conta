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
  for (let minuto = emMinutos(das); minuto <= emMinutos(ate); minuto += minutos) {
    horas.push(`${Math.floor(minuto / 60)}:${String(minuto % 60).padStart(2, '0')}`);
  }
  return horas;
}

function emMinutos(hora) {
  const [horas, minutos] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}
// Horário: das 6h às 11h.
