// O cardápio: o que há, quanto custa e o que ainda resta.
// Dinheiro anda sempre em centavos, em número inteiro.

export function formatarPreco(centavos) {
  return 'R$ ' + String(centavos / 100).replace('.', ',');
}

export function acabou(item) {
  return item.restam === 0;
}

// O que se lê embaixo do nome. Só o que vai ao forno tem fornada; bebida não tem.
export function detalhar(item) {
  if (acabou(item)) return 'acabou';
  return item.fornada ? `${item.tipo}, da fornada das ${item.fornada}` : item.tipo;
}

export function procurar(cardapio, id) {
  const item = cardapio.find((i) => i.id === id);
  if (!item) throw new Error(`Não existe no cardápio: ${id}`);
  return item;
}
