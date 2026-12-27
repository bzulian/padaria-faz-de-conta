import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comecarTurno, gravarEscolha, gravarPedido, lerEscolha, lerPedidos, mudouPedidos, podeGuardar } from '../app/lembrar.js';

const opcoes = { tipo: ['pão', 'doce'], ordem: ['uma', 'outra'] };

// Uma gaveta de mentira, no lugar da que o navegador traz.
function gaveta(inicial = null) {
  let texto = inicial;
  return () => ({ getItem: () => texto, setItem: (_, novo) => { texto = novo; }, removeItem: () => { texto = null; } });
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

const manha = new Date(2026, 0, 5, 8, 10);
const noite = new Date(2026, 0, 5, 23, 59);
const amanha = new Date(2026, 0, 6, 0, 0);

test('os pedidos do dia ficam guardados na ordem em que foram feitos', () => {
  const abrir = gaveta();
  gravarPedido({ id: 1, total: 'um' }, manha, abrir);
  gravarPedido({ id: 2, total: 'dois' }, manha, abrir);
  assert.deepEqual(lerPedidos(noite, abrir), [{ id: 1, total: 'um' }, { id: 2, total: 'dois' }]);
});

test('imprimir de novo troca o pedido, sem repetir', () => {
  const abrir = gaveta();
  gravarPedido({ id: 1, total: 'um' }, manha, abrir);
  gravarPedido({ id: 2, total: 'dois' }, manha, abrir);
  gravarPedido({ id: 1, total: 'outro' }, manha, abrir);
  assert.deepEqual(lerPedidos(manha, abrir), [{ id: 1, total: 'outro' }, { id: 2, total: 'dois' }]);
});

test('na virada do dia, os pedidos saem do aparelho', () => {
  const abrir = gaveta();
  gravarPedido({ id: 1 }, noite, abrir);
  assert.deepEqual(lerPedidos(amanha, abrir), []);
  assert.equal(abrir().getItem(), null);
});

test('sem lugar para guardar, ou com o texto estragado, não há pedido e a página segue', () => {
  const negado = () => { throw new Error('negado'); };
  assert.doesNotThrow(() => gravarPedido({ id: 1 }, manha, negado));
  assert.equal(podeGuardar(negado), false);
  assert.equal(podeGuardar(gaveta()), true);
  assert.deepEqual(lerPedidos(manha, negado), []);
  for (const texto of ['{', 'null', '3', '[]', '{"dia":1}']) assert.deepEqual(lerPedidos(manha, gaveta(texto)), [], texto);
});

test('o balcão só se redesenha quando os pedidos mudam em outra aba, ou quando tudo se apaga', () => {
  assert.equal(mudouPedidos({ key: 'pedidos-do-dia' }), true);
  assert.equal(mudouPedidos({ key: null }), true);
  for (const key of ['prova', 'escolha-do-cardapio']) assert.equal(mudouPedidos({ key }), false, key);
});

test('o balcão abre limpo uma vez por aba: recarregar não apaga, e sem acesso a página segue', () => {
  const [abrir, daAba] = [gaveta(), gaveta()];
  gravarPedido({ id: 1 }, manha, abrir);
  comecarTurno(abrir, daAba);
  assert.deepEqual(lerPedidos(manha, abrir), []);
  gravarPedido({ id: 2 }, manha, abrir);
  comecarTurno(abrir, daAba);
  assert.deepEqual(lerPedidos(manha, abrir), [{ id: 2 }]);
  assert.doesNotThrow(() => comecarTurno(() => { throw new Error('negado'); }, daAba));
  assert.doesNotThrow(() => comecarTurno(abrir, () => { throw new Error('negado'); }));
});
