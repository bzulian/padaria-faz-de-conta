import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { acabou, formatarPreco, procurar } from '../app/cardapio.js';

const cardapio = JSON.parse(await readFile(new URL('../dados/cardapio.json', import.meta.url), 'utf8'));

test('o preço usa vírgula', () => {
  assert.equal(formatarPreco(825), 'R$ 8,25');
});

test('o preço sempre mostra duas casas depois da vírgula', () => {
  assert.equal(formatarPreco(120), 'R$ 1,20');
  assert.equal(formatarPreco(750), 'R$ 7,50');
  assert.equal(formatarPreco(600), 'R$ 6,00');
  assert.equal(formatarPreco(5), 'R$ 0,05');
  assert.equal(formatarPreco(0), 'R$ 0,00');
});

test('o que tem zero no balcão acabou', () => {
  assert.equal(acabou({ restam: 0 }), true);
  assert.equal(acabou({ restam: 1 }), false);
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
