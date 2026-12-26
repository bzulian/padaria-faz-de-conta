import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gravarEscolha, lerEscolha } from '../app/lembrar.js';

const opcoes = { tipo: ['pão', 'doce'], ordem: ['uma', 'outra'] };

// Uma gaveta de mentira, no lugar da que o navegador traz.
function gaveta(inicial = null) {
  let texto = inicial;
  return () => ({ getItem: () => texto, setItem: (_, novo) => { texto = novo; } });
}

test('o tipo e a ordem voltam como foram deixados', () => {
  const abrir = gaveta();
  gravarEscolha({ tipo: 'doce', ordem: 'outra' }, abrir);
  assert.deepEqual(lerEscolha(opcoes, abrir), { tipo: 'doce', ordem: 'outra' });
});

test('vale a última escolha, e voltar para tudo também fica lembrado', () => {
  const abrir = gaveta();
  gravarEscolha({ tipo: 'doce', ordem: 'uma' }, abrir);
  gravarEscolha({ tipo: '', ordem: '' }, abrir);
  assert.deepEqual(lerEscolha(opcoes, abrir), { tipo: '', ordem: '' });
});

test('na primeira visita, nada está escolhido', () => {
  assert.deepEqual(lerEscolha(opcoes, gaveta()), { tipo: '', ordem: '' });
});

test('o tipo que não existe mais volta para tudo, sem perder a ordem', () => {
  const abrir = gaveta(JSON.stringify({ tipo: 'pizza', ordem: 'uma' }));
  assert.deepEqual(lerEscolha(opcoes, abrir), { tipo: '', ordem: 'uma' });
});

test('texto estragado não impede a página de abrir', () => {
  for (const texto of ['{', 'null', '3', '"doce"', '[]']) {
    assert.deepEqual(lerEscolha(opcoes, gaveta(texto)), { tipo: '', ordem: '' }, texto);
  }
});

test('se o navegador não deixa guardar, a página segue sem lembrar', () => {
  const negado = () => { throw new Error('negado'); };
  assert.doesNotThrow(() => gravarEscolha({ tipo: 'doce', ordem: '' }, negado));
  assert.deepEqual(lerEscolha(opcoes, negado), { tipo: '', ordem: '' });
});
