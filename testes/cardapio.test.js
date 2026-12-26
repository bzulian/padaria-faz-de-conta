import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { detalhar, doTipo, estaAcabando, formatarPreco, porPreco, porUrgencia, procurar, tipos } from '../app/cardapio.js';

const cardapio = JSON.parse(await readFile(new URL('../dados/cardapio.json', import.meta.url), 'utf8'));
const limites = JSON.parse(await readFile(new URL('../dados/acabando.json', import.meta.url), 'utf8'));

test('o preço usa vírgula', () => {
  assert.equal(formatarPreco(825), 'R$ 8,25');
});

test('o que acabou vai para o fim, em qualquer ordem de preço', () => {
  const balcao = [
    { id: 'a', nome: 'A', centavos: 100, restam: 0 }, { id: 'b', nome: 'B', centavos: 300, restam: 2 },
    { id: 'c', nome: 'C', centavos: 900, restam: 0 }, { id: 'd', nome: 'D', centavos: 200, restam: 1 },
  ];
  const ids = (ordem) => porUrgencia(porPreco(balcao, ordem), limites).map((i) => i.id);
  assert.deepEqual(ids(''), ['b', 'd', 'a', 'c']);
  assert.deepEqual(ids('barato'), ['d', 'b', 'a', 'c']);
  assert.deepEqual(ids('caro'), ['b', 'd', 'c', 'a']);
});

test('está acabando: pão com menos de dez, doce com menos de quinze; o que acabou e os outros tipos, não', () => {
  const avisa = (tipo, restam) => estaAcabando({ tipo, restam }, limites);
  assert.deepEqual([avisa('pão', 10), avisa('pão', 9), avisa('pão', 1), avisa('pão', 0)], [false, true, true, false]);
  assert.deepEqual([avisa('doce', 15), avisa('doce', 14), avisa('doce', 0)], [false, true, false]);
  assert.deepEqual([avisa('salgado', 1), avisa('bebida', 1)], [false, false]);
});

test('o que está acabando sobe para o alto, em qualquer ordem de preço, sem mexer no cardápio', () => {
  const balcao = [
    { id: 'cheio', nome: 'Cheio', tipo: 'pão', centavos: 100, restam: 50 }, { id: 'zero', nome: 'Zero', tipo: 'doce', centavos: 200, restam: 0 },
    { id: 'pao', nome: 'Pão', tipo: 'pão', centavos: 900, restam: 9 }, { id: 'doce', nome: 'Doce', tipo: 'doce', centavos: 300, restam: 14 },
  ];
  const ids = (ordem) => porUrgencia(porPreco(balcao, ordem), limites).map((i) => i.id);
  assert.deepEqual(ids(''), ['pao', 'doce', 'cheio', 'zero']);
  assert.deepEqual(ids('barato'), ['doce', 'pao', 'cheio', 'zero']);
  assert.deepEqual(ids('caro'), ['pao', 'doce', 'cheio', 'zero']);
  assert.equal(balcao[0].id, 'cheio');
});

test('cada limite é um número inteiro, de um tipo que existe no cardápio', () => {
  for (const [tipo, limite] of Object.entries(limites)) {
    assert.ok(tipos(cardapio).includes(tipo), tipo);
    assert.ok(Number.isInteger(limite) && limite > 0, tipo);
  }
});

test('bebida não tem fornada; o resto do cardápio tem', () => {
  for (const item of cardapio) {
    assert.equal('fornada' in item, item.tipo !== 'bebida', item.nome);
  }
});

test('o detalhe diz a fornada só de quem tem, e o aviso toma o lugar dela', () => {
  assert.equal(detalhar({ tipo: 'pão', fornada: '6:30', restam: 9 }, limites), 'corra, restam poucos');
  assert.equal(detalhar({ tipo: 'pão', fornada: '6:30', restam: 10 }, limites), 'da fornada das 6:30');
  assert.equal(detalhar({ tipo: 'bebida', restam: 60 }, limites), '');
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
