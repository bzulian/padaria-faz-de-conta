import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adicionar, contar, listar, somar } from '../app/pedido.js';

const cardapio = [
  { id: 'pao', nome: 'Pão', centavos: 120, restam: 2 },
  { id: 'cafe', nome: 'Café', centavos: 475, restam: 5 },
  { id: 'suco', nome: 'Suco', centavos: 1050, restam: 0 },
];

test('soma o pedido em centavos', () => {
  let pedido = {};
  pedido = adicionar(pedido, cardapio, 'pao');
  pedido = adicionar(pedido, cardapio, 'pao');
  pedido = adicionar(pedido, cardapio, 'cafe');
  assert.equal(contar(pedido), 3);
  assert.equal(somar(pedido, cardapio), 715);
});

test('lista o pedido para o papel, com o preço de cada linha', () => {
  const pedido = { cafe: 1, pao: 2 };
  assert.deepEqual(listar(pedido, cardapio), [
    { nome: 'Café', quantidade: 1, centavos: 475 },
    { nome: 'Pão', quantidade: 2, centavos: 240 },
  ]);
  assert.deepEqual(listar({}, cardapio), []);
});

test('recusa mais do que resta e o que acabou', () => {
  const pedido = { pao: 2 };
  assert.throws(() => adicionar(pedido, cardapio, 'pao'), /Só restam 2 de Pão/);
  assert.throws(() => adicionar({}, cardapio, 'suco'), /Só restam 0 de Suco/);
});

test('adicionar não muda o pedido que recebeu', () => {
  const antes = { pao: 1 };
  adicionar(antes, cardapio, 'pao');
  assert.deepEqual(antes, { pao: 1 });
});
