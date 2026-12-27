import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { acabouNoFim, baratinho, detalhar, doTipo, formatarPreco, porPreco, procurar, tipos } from '../app/cardapio.js';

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

test('bebida não tem fornada; o resto do cardápio tem', () => {
  for (const item of cardapio) {
    assert.equal('fornada' in item, item.tipo !== 'bebida', item.nome);
  }
});

test('o detalhe diz a fornada só de quem tem', () => {
  assert.equal(detalhar({ tipo: 'pão', fornada: '6:30', restam: 9 }), 'da fornada das 6:30');
  assert.equal(detalhar({ tipo: 'bebida', restam: 60 }), '');
});

test('o item que já está no pedido diz quantos, no lugar da fornada', () => {
  assert.equal(detalhar({ fornada: '6:30' }, 2), '2 no pedido');
  assert.equal(detalhar({ fornada: '6:30' }, 0), 'da fornada das 6:30');
  assert.equal(detalhar({ tipo: 'bebida' }, 1), '1 no pedido');
});

test('baratinho é o que custa menos de R$ 5; R$ 5 certos já não é', async () => {
  const avisos = JSON.parse(await readFile(new URL('../dados/avisos.json', import.meta.url), 'utf8'));
  assert.equal(baratinho({ centavos: 499 }, avisos), true);
  assert.equal(baratinho({ centavos: 500 }, avisos), false);
  assert.deepEqual(cardapio.filter((i) => baratinho(i, avisos)).map((i) => i.id), ['pao-frances', 'cafe-coado']);
});

test('os tipos não se repetem, e contam também o que se esgotou', () => {
  assert.deepEqual(tipos([{ tipo: 'pão', restam: 1 }, { tipo: 'bebida', restam: 0 }, { tipo: 'pão', restam: 2 }]), ['pão', 'bebida']);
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
