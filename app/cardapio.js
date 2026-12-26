// O cardápio: o que há, quanto custa e o que ainda resta.
// Dinheiro anda sempre em centavos, em número inteiro.

export function formatarPreco(centavos) {
  return 'R$ ' + String(centavos / 100).replace('.', ',');
}

// Só o que ainda tem no balcão, na mesma ordem.
export function soOQueTem(cardapio) {
  return cardapio.filter((item) => item.restam > 0);
}

// Os tipos do cardápio inteiro, sem repetir: o que se esgotou também conta, para a página dizer que volta amanhã.
export function tipos(cardapio) {
  return [...new Set(cardapio.map((item) => item.tipo))];
}

// Sem tipo escolhido, vem tudo.
export function doTipo(cardapio, tipo) {
  return tipo ? cardapio.filter((item) => item.tipo === tipo) : cardapio;
}

// `ordem` é 'barato' ou 'caro', e diz quem vem primeiro. Sem ordem escolhida, fica a ordem da padaria.
// No mesmo preço, vale o nome, de A a Z, nos dois sentidos.
export function porPreco(cardapio, ordem) {
  if (!ordem) return cardapio;
  const sentido = ordem === 'caro' ? -1 : 1;
  return [...cardapio].sort((a, b) => sentido * (a.centavos - b.centavos) || a.nome.localeCompare(b.nome, 'pt-BR'));
}

// O que se lê embaixo do nome. Só o que vai ao forno tem fornada; bebida não tem.
export function detalhar(item) {
  return item.fornada ? `da fornada das ${item.fornada}` : '';
}

export function procurar(cardapio, id) {
  const item = cardapio.find((i) => i.id === id);
  if (!item) throw new Error(`Não existe no cardápio: ${id}`);
  return item;
}
