// O cardápio: o que há, quanto custa e o que ainda resta.
// Dinheiro anda sempre em centavos, em número inteiro.

export function formatarPreco(centavos) {
  return 'R$ ' + String(centavos / 100).replace('.', ',');
}

export function acabou(item) {
  return item.restam === 0;
}

// `limites` vem de dados/acabando.json e diz, por tipo, a partir de quanto já não é pouco: com menos que isso, está acabando.
// Tipo sem limite nunca avisa.
export function acabando(item, limites) {
  return !acabou(item) && item.restam < limites[item.tipo];
}

// O que está acabando vai para o alto; dentro de cada parte, a ordem continua a mesma.
export function acabandoNoAlto(cardapio, limites) {
  return [...cardapio.filter((item) => acabando(item, limites)), ...cardapio.filter((item) => !acabando(item, limites))];
}

// O que acabou vai para o fim; dentro de cada parte, a ordem continua a mesma.
export function acabouNoFim(cardapio) {
  return [...cardapio.filter((item) => !acabou(item)), ...cardapio.filter(acabou)];
}

// Os tipos do cardápio inteiro, sem repetir: o que se esgotou também conta, porque aparece no fim da lista.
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

// O que se lê embaixo do nome. No que está acabando, o aviso entra no lugar da fornada.
// Só o que vai ao forno tem fornada; bebida não tem.
export function detalhar(item, limites) {
  if (acabando(item, limites)) return 'corra, restam poucos';
  return item.fornada ? `da fornada das ${item.fornada}` : '';
}

export function procurar(cardapio, id) {
  const item = cardapio.find((i) => i.id === id);
  if (!item) throw new Error(`Não existe no cardápio: ${id}`);
  return item;
}
