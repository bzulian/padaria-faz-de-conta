// O cardápio: o que há, quanto custa e o que ainda resta.
// Dinheiro anda sempre em centavos, em número inteiro.

export function formatarPreco(centavos) {
  return 'R$ ' + (centavos / 100).toFixed(2).replace('.', ',');
}

// A hora em palavras, como 7h ou 8h30.
export function dizerHora(hora) {
  return hora.replace(':', 'h').replace(/h00$/, 'h');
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

// O limite, em centavos, vem de dados/pagina.json. O que custa o próprio limite já não é baratinho.
export function baratinho(item, abaixoDe) {
  return item.centavos < abaixoDe;
}

// O que se lê embaixo do nome. Com pouco no balcão, o aviso entra no lugar da fornada; no baratinho, a marca entra no lugar dela.
// Só o que vai ao forno tem fornada; bebida não tem.
export function detalhar(item, avisarComMenosDe, baratinhoAbaixoDe) {
  if (item.restam < avisarComMenosDe) return item.restam === 1 ? 'só resta 1' : `só restam ${item.restam}`;
  if (baratinho(item, baratinhoAbaixoDe)) return '';
  return item.fornada ? `fornada a partir das ${dizerHora(item.fornada)}` : '';
}

export function procurar(cardapio, id) {
  const item = cardapio.find((i) => i.id === id);
  if (!item) throw new Error(`Não existe no cardápio: ${id}`);
  return item;
}
