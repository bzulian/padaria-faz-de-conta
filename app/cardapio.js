// O cardápio: o que há, quanto custa e o que ainda resta.
// Dinheiro anda sempre em centavos, em número inteiro.

export function formatarPreco(centavos) {
  return 'R$ ' + (centavos / 100).toFixed(2).replace('.', ',');
}

export function acabou(item) {
  return item.restam === 0;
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

// O limite vem de dados/pagina.json. Quem custa o próprio limite já não é baratinho.
export function baratinho(item, abaixoDe) {
  return item.centavos < abaixoDe;
}

// O que se lê embaixo do nome: a marca de baratinho e quantos já estão no pedido.
// Sem nenhum dos dois, a fornada, que só tem quem vai ao forno.
export function detalhar(item, quantidade, abaixoDe) {
  const partes = [];
  if (baratinho(item, abaixoDe)) partes.push('baratinho');
  if (quantidade > 0) partes.push(`${quantidade} no pedido`);
  if (partes.length === 0 && item.fornada) partes.push(`da fornada das ${item.fornada}`);
  return partes.join(' · ');
}

export function procurar(cardapio, id) {
  const item = cardapio.find((i) => i.id === id);
  if (!item) throw new Error(`Não existe no cardápio: ${id}`);
  return item;
}
