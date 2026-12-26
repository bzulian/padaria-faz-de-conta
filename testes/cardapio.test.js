import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { acabou, detalhar, formatarPreco, procurar } from '../app/cardapio.js';

const cardapio = JSON.parse(await readFile(new URL('../dados/cardapio.json', import.meta.url), 'utf8'));

test('o preço usa vírgula', () => {
  assert.equal(formatarPreco(825), 'R$ 8,25');
});

test('o que tem zero no balcão acabou', () => {
  assert.equal(acabou({ restam: 0 }), true);
  assert.equal(acabou({ restam: 1 }), false);
});

test('bebida não tem fornada; o resto do cardápio tem', () => {
  for (const item of cardapio) {
    assert.equal('fornada' in item, item.tipo !== 'bebida', item.nome);
  }
});

test('o detalhe diz a fornada só de quem tem, e avisa o que acabou', () => {
  assert.equal(detalhar({ tipo: 'pão', fornada: '6:30', restam: 9 }), 'pão, da fornada das 6:30');
  assert.equal(detalhar({ tipo: 'bebida', restam: 60 }), 'bebida');
  assert.equal(detalhar({ tipo: 'bebida', restam: 0 }), 'acabou');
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
