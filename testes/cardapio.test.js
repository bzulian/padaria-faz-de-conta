import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { acabouNoFim, baratinho, detalhar, dizerHora, doTipo, formatarPreco, porPreco, primeiro, procurar, tipos } from '../app/cardapio.js';

const cardapio = JSON.parse(await readFile(new URL('../dados/cardapio.json', import.meta.url), 'utf8'));

test('o preço usa vírgula', () => {
  assert.equal(formatarPreco(825), 'R$ 8,25');
});

test('o que acabou vai para o fim, em qualquer ordem de preço', () => {
  const balcao = [
    { id: 'a', nome: 'A', centavos: 100, restam: 0 }, { id: 'b', nome: 'B', centavos: 300, restam: 2 },
    { id: 'c', nome: 'C', centavos: 900, restam: 0 }, { id: 'd', nome: 'D', centavos: 200, restam: 1 },
  ];
  const ids = (ordem) => acabouNoFim(porPreco(balcao, ordem)).map((i) => i.id);
  assert.deepEqual(ids(''), ['b', 'd', 'a', 'c']);
  assert.deepEqual(ids('barato'), ['d', 'b', 'a', 'c']);
  assert.deepEqual(ids('caro'), ['b', 'd', 'c', 'a']);
});

test('pôr o que acabou no fim não mexe no cardápio que recebeu', () => {
  const balcao = [{ id: 'a', restam: 0 }, { id: 'b', restam: 2 }];
  assert.deepEqual(acabouNoFim(balcao).map((i) => i.id), ['b', 'a']);
  assert.deepEqual(balcao.map((i) => i.id), ['a', 'b']);
});

test('quando tudo acabou, a ordem fica igual', () => {
  const tudoAcabou = cardapio.map((item) => ({ ...item, restam: 0 }));
  assert.deepEqual(acabouNoFim(tudoAcabou), tudoAcabou);
});

test('bebida não tem fornada; o resto do cardápio tem', () => {
  for (const item of cardapio) {
    assert.equal('fornada' in item, item.tipo !== 'bebida', item.nome);
  }
});

test('o detalhe diz a fornada só de quem tem', () => {
  assert.equal(detalhar({ tipo: 'pão', fornada: '6:30', restam: 10 }, 10), 'fornada a partir das 6h30');
  assert.equal(detalhar({ tipo: 'pão', fornada: '7:00', restam: 10 }, 10), 'fornada a partir das 7h');
  assert.equal(detalhar({ tipo: 'bebida', restam: 60 }, 10), '');
});

test('os tipos não se repetem, e contam também o que se esgotou', () => {
  assert.deepEqual(tipos([{ tipo: 'pão', restam: 1 }, { tipo: 'bebida', restam: 0 }, { tipo: 'pão', restam: 2 }]), ['pão', 'bebida']);
});

test('cardápio vazio não tem tipo nenhum', () => {
  assert.deepEqual(tipos([]), []);
});

test('o filtro mostra só o tipo escolhido; sem escolha, vem tudo', () => {
  assert.deepEqual(doTipo(cardapio, 'doce').map((i) => i.id), ['sonho-de-creme', 'bolo-de-cenoura']);
  assert.deepEqual(doTipo(cardapio, ''), cardapio);
});

test('a ordem por preço vai do mais barato ao mais caro e o contrário, sem mexer no cardápio', () => {
  const balcao = [{ id: 'medio', centavos: 550 }, { id: 'caro', centavos: 1050 }, { id: 'barato', centavos: 120 }];
  const ids = (ordem) => porPreco(balcao, ordem).map((i) => i.id);
  assert.deepEqual(ids('barato'), ['barato', 'medio', 'caro']);
  assert.deepEqual(ids('caro'), ['caro', 'medio', 'barato']);
  assert.deepEqual(ids(''), ['medio', 'caro', 'barato']);
});

test('no mesmo preço, vale o nome de A a Z, com acento, nos dois sentidos', () => {
  const balcao = [{ nome: 'Rosca', centavos: 500 }, { nome: 'Torta', centavos: 900 }, { nome: 'Éclair', centavos: 500 }, { nome: 'Cuca', centavos: 500 }];
  const nomes = (ordem) => porPreco(balcao, ordem).map((i) => i.nome);
  assert.deepEqual(nomes('barato'), ['Cuca', 'Éclair', 'Rosca', 'Torta']);
  assert.deepEqual(nomes('caro'), ['Torta', 'Cuca', 'Éclair', 'Rosca']);
});

test('procurar acha pelo id e recusa o que não existe', () => {
  assert.equal(procurar(cardapio, 'broa-de-milho').nome, 'Broa de milho');
  assert.throws(() => procurar(cardapio, 'pizza'), /Não existe no cardápio/);
});

test('todo item tem id único, preço em centavos inteiros e quanto resta', () => {
  assert.equal(new Set(cardapio.map((i) => i.id)).size, cardapio.length);
  for (const item of cardapio) {
    assert.ok(Number.isInteger(item.centavos) && item.centavos > 0, item.nome);
    assert.ok(Number.isInteger(item.restam) && item.restam >= 0, item.nome);
  }
});

test('o preço tem sempre duas casas', () => {
  assert.equal(formatarPreco(120), 'R$ 1,20');
  assert.equal(formatarPreco(0), 'R$ 0,00');
});

test('com menos que o limite, o aviso entra no lugar da fornada', () => {
  assert.equal(detalhar({ fornada: '6:30', restam: 9 }, 10), 'só restam 9');
  assert.equal(detalhar({ restam: 1 }, 10), 'só resta 1');
});

test('o primeiro vai para a frente, menos quando acabou', () => {
  const ids = (restam) => primeiro([{ id: 'pao', restam: 3 }, { id: 'cafe', restam }], 'cafe').map((i) => i.id);
  assert.deepEqual(ids(5), ['cafe', 'pao']);
  assert.deepEqual(ids(0), ['pao', 'cafe']);
});

test('pôr na frente um item que não existe deixa a ordem igual', () => {
  const balcao = [{ id: 'pao', restam: 3 }, { id: 'cafe', restam: 5 }];
  assert.deepEqual(primeiro(balcao, 'suco').map((i) => i.id), ['pao', 'cafe']);
});

test('pôr um item na frente não mexe no cardápio que recebeu', () => {
  const balcao = [{ id: 'pao', restam: 3 }, { id: 'cafe', restam: 5 }];
  assert.deepEqual(primeiro(balcao, 'cafe').map((i) => i.id), ['cafe', 'pao']);
  assert.deepEqual(balcao.map((i) => i.id), ['pao', 'cafe']);
});

test('a hora cheia se escreve sem os minutos', () => {
  assert.equal(dizerHora('7:00'), '7h');
  assert.equal(dizerHora('11:00'), '11h');
});

test('a hora e meia leva os minutos', () => {
  assert.equal(dizerHora('8:30'), '8h30');
});

test('a hora quebrada leva os minutos que tem', () => {
  assert.equal(dizerHora('7:15'), '7h15');
  assert.equal(dizerHora('10:45'), '10h45');
});

test('o filtro de um tipo que não existe não mostra nada', () => {
  assert.deepEqual(doTipo(cardapio, 'salgado de festa'), []);
  assert.deepEqual(doTipo([], 'doce'), []);
});

test('baratinho é o que custa menos que o limite, e não o que custa o próprio limite', () => {
  assert.equal(baratinho({ centavos: 499 }, 500), true);
  assert.equal(baratinho({ centavos: 500 }, 500), false);
});

test('com os dados de hoje, são baratinhos o pão francês e o café', async () => {
  const regras = JSON.parse(await readFile(new URL('../dados/pagina.json', import.meta.url), 'utf8'));
  const ids = cardapio.filter((item) => baratinho(item, regras.baratinhoAbaixoDe)).map((i) => i.id);
  assert.deepEqual(ids, ['pao-frances', 'cafe-coado']);
});

test('no baratinho, a marca toma o lugar da fornada, e o aviso de que resta pouco continua', () => {
  assert.equal(detalhar({ centavos: 120, fornada: '7:00', restam: 84 }, 10, 500), '');
  assert.equal(detalhar({ centavos: 120, fornada: '7:00', restam: 3 }, 10, 500), 'só restam 3');
  assert.equal(detalhar({ centavos: 675, fornada: '6:30', restam: 84 }, 10, 500), 'fornada a partir das 6h30');
});
