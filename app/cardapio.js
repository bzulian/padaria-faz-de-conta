// O cardápio: o que há, quanto custa e o que ainda resta.
// Dinheiro anda sempre em centavos, em número inteiro.

export function formatarPreco(centavos) {
  return 'R$ ' + String(centavos / 100).replace('.', ',');
}

export function acabou(item) {
  return item.restam === 0;
}

export function procurar(cardapio, id) {
  const item = cardapio.find((i) => i.id === id);
  if (!item) throw new Error(`Não existe no cardápio: ${id}`);
  return item;
}
// Horário: das 6h às 11h. (6c-so-o-ramo)
