// O cardápio: o que há, quanto custa e o que ainda resta.
// Dinheiro anda sempre em centavos, em número inteiro.

export function formatarPreco(centavos) {
  return 'R$ ' + String(centavos / 100).replace('.', ',');
}

export function acabou(item) {
  return item.restam === 0;
}

// `limites` vem de dados/acabando.json: está acabando o que tem menos que o limite do seu tipo. Tipo sem limite nunca avisa.
export function estaAcabando(item, limites) {
  return !acabou(item) && item.restam < limites[item.tipo];
}

// O que está acabando vem primeiro, e o que acabou, por último; dentro de cada parte, a ordem continua a mesma.
export function porUrgencia(cardapio, limites) {
  const parte = (item) => (acabou(item) ? 1 : estaAcabando(item, limites) ? -1 : 0);
  return [...cardapio].sort((a, b) => parte(a) - parte(b));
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

// O que se lê embaixo do nome. O aviso toma o lugar da fornada. Só o que vai ao forno tem fornada; bebida não tem.
export function detalhar(item, limites) {
  if (estaAcabando(item, limites)) return 'corra, restam poucos';
  return item.fornada ? `da fornada das ${item.fornada}` : '';
}

export function procurar(cardapio, id) {
  const item = cardapio.find((i) => i.id === id);
  if (!item) throw new Error(`Não existe no cardápio: ${id}`);
  return item;
}
