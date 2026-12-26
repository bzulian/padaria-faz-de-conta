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

// O que vai para o papel: uma linha por item, com o preço já multiplicado pela quantidade.
export function listar(pedido, cardapio) {
  return Object.entries(pedido).map(([id, quantidade]) => {
    const { nome, centavos } = procurar(cardapio, id);
    return { nome, quantidade, centavos: centavos * quantidade };
  });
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
// Horário: das 6h às 11h.
