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

// Põe um item na frente, se ele ainda tem; os outros ficam na mesma ordem.
export function primeiro(cardapio, id) {
  const naFrente = (item) => item.id === id && !acabou(item);
  return [...cardapio.filter(naFrente), ...cardapio.filter((item) => !naFrente(item))];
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

// O que se lê embaixo do nome: a marca do que é barato e mais uma coisa só, a que importa mais agora.
// O que já está no pedido vem antes do aviso de poucos, e a fornada só aparece quando não há nada disso, nem a marca.
export function detalhar(item, { avisarComMenosDe, baratinhoAbaixoDeCentavos }, quantidade = 0) {
  const marca = item.centavos < baratinhoAbaixoDeCentavos ? 'baratinho' : '';
  let resto = '';
  if (quantidade) resto = `${quantidade} no pedido`;
  else if (item.restam < avisarComMenosDe) resto = item.restam === 1 ? 'resta só 1' : `restam só ${item.restam}`;
  else if (item.fornada && !marca) resto = `fornada a partir das ${item.fornada}`;
  return [marca, resto].filter(Boolean).join(' · ');
}

export function procurar(cardapio, id) {
  const item = cardapio.find((i) => i.id === id);
  if (!item) throw new Error(`Não existe no cardápio: ${id}`);
  return item;
}
