import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  adicionar, contagem, contar, dizerConvite, dizerData, dizerDoTotal, dizerHorario, dizerPedidos, estaAberta,
  horasDeRetirada, jaPassou, listar, montarFolha, proximaMudanca, somar, tirar,
} from '../app/pedido.js';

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

test('a folha traz nome, hora de retirada e itens, nesta ordem', () => {
  const pedido = { cafe: 1, pao: 2 };
  assert.deepEqual(montarFolha(pedido, cardapio, { nome: ' Freguês Inventado ', hora: '8:30' }), [
    ['Nome', 'Freguês Inventado'],
    ['Hora de retirada', '8:30'],
    ['1 × Café', 'R$ 4,75'],
    ['2 × Pão', 'R$ 2,40'],
  ]);
});

test('sem nome ou hora a folha põe um traço, e sem itens não há folha', () => {
  const linhas = montarFolha({ pao: 1 }, cardapio, { nome: '  ', hora: '' });
  assert.deepEqual(linhas.slice(0, 2), [['Nome', '—'], ['Hora de retirada', '—']]);
  assert.deepEqual(montarFolha({}, cardapio, { nome: 'Freguês Inventado', hora: '8:30' }), []);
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

test('retira-se das 6h às 11h, de meia em meia hora: onze horas', async () => {
  const retirada = JSON.parse(await readFile(new URL('../dados/retirada.json', import.meta.url), 'utf8'));
  assert.deepEqual(horasDeRetirada(retirada), [
    '6:00', '6:30', '7:00', '7:30', '8:00', '8:30', '9:00', '9:30', '10:00', '10:30', '11:00',
  ]);
});

test('o horário no alto diz das 6h às 11h, e segue os dados', async () => {
  const retirada = JSON.parse(await readFile(new URL('../dados/retirada.json', import.meta.url), 'utf8'));
  assert.equal(dizerHorario(retirada), 'das 6h às 11h');
  assert.equal(dizerHorario({ das: '7:30', ate: '10:00' }), 'das 7h30 às 10h');
});

test('as horas de retirada seguem os dados, e intervalo zero é recusado', () => {
  assert.deepEqual(horasDeRetirada({ das: '7:15', ate: '8:30', minutos: 45 }), ['7:15', '8:00']);
  assert.throws(() => horasDeRetirada({ das: '6:00', ate: '11:00', minutos: 0 }), /maior que zero/);
});

test('a hora que já passou é a de antes de agora, no mesmo dia', () => {
  const agora = new Date(2026, 0, 5, 8, 10);
  assert.equal(jaPassou('6:00', agora), true);
  assert.equal(jaPassou('8:00', agora), true);
  assert.equal(jaPassou('8:30', agora), false);
  assert.equal(jaPassou('10:00', agora), false);
});

test('a hora ainda vale no instante em que chega, e passa logo depois', () => {
  const agora = new Date(2026, 0, 5, 7, 30);
  assert.equal(jaPassou('7:30', agora), false);
  assert.equal(jaPassou('7:30', new Date(agora.getTime() + 1)), true);
});

test('cada hora diz quantos pedidos já tem', () => {
  const retirada = { pedidos: { '7:00': 9, '10:00': 1, '11:00': 0 } };
  assert.equal(dizerPedidos(retirada, '7:00'), '9 pedidos');
  assert.equal(dizerPedidos(retirada, '10:00'), '1 pedido');
  assert.equal(dizerPedidos(retirada, '11:00'), 'nenhum pedido');
  assert.equal(dizerPedidos(retirada, '9:30'), 'nenhum pedido');
});

test('os pedidos dos dados são números inteiros, em horas que se pode escolher', async () => {
  const retirada = JSON.parse(await readFile(new URL('../dados/retirada.json', import.meta.url), 'utf8'));
  const horas = horasDeRetirada(retirada);
  for (const [hora, quantos] of Object.entries(retirada.pedidos)) {
    assert.ok(horas.includes(hora), hora);
    assert.ok(Number.isInteger(quantos) && quantos >= 0, hora);
  }
});

test('tirar diminui um, e o último sai do pedido', () => {
  const antes = { pao: 2, cafe: 1 };
  assert.deepEqual(tirar(antes, 'pao'), { pao: 1, cafe: 1 });
  assert.deepEqual(tirar(antes, 'cafe'), { pao: 2 });
  assert.deepEqual(tirar(antes, 'suco'), antes);
  assert.deepEqual(antes, { pao: 2, cafe: 1 });
});

test('o café é de quem passa do valor, e não de quem chega nele', () => {
  assert.equal(dizerDoTotal(0, 5000), 'Toque num item para pedir');
  assert.equal(dizerDoTotal(5000, 5000), 'Total');
  assert.equal(dizerDoTotal(5001, 5000), 'Café por nossa conta');
});

test('o total conta de zero até o valor, em centavos inteiros', () => {
  assert.equal(contagem(825, 0, 500), 0);
  assert.equal(contagem(825, 250, 500), 413);
  assert.equal(contagem(825, 500, 500), 825);
  assert.equal(contagem(825, 900, 500), 825);
  assert.equal(contagem(825, -3, 500), 0);
});

test('aberta das 6h em ponto até antes das 11h', () => {
  const retirada = { das: '6:00', ate: '11:00' };
  const as = (hora, minuto) => estaAberta(retirada, new Date(2026, 0, 5, hora, minuto));
  assert.equal(as(5, 59), false);
  assert.equal(as(6, 0), true);
  assert.equal(as(10, 59), true);
  assert.equal(as(11, 0), false);
});

test('o alto muda ao abrir, ao fechar e na virada do dia', () => {
  const retirada = { das: '6:00', ate: '11:00' };
  const depoisDe = (hora) => proximaMudanca(retirada, new Date(2026, 11, 31, hora));
  assert.deepEqual(depoisDe(3), new Date(2026, 11, 31, 6));
  assert.deepEqual(depoisDe(6), new Date(2026, 11, 31, 11));
  assert.deepEqual(depoisDe(11), new Date(2027, 0, 1));
});

test('a data vem por extenso, sem o «-feira»', () => {
  assert.equal(dizerData(new Date(2026, 0, 5)), 'Segunda, 5 de janeiro');
  assert.equal(dizerData(new Date(2026, 0, 10)), 'Sábado, 10 de janeiro');
});

test('o convite do rodapé segue a hora de abrir', () => {
  assert.equal(dizerConvite({ das: '6:00' }), 'Volte amanhã, a partir das 6h');
  assert.equal(dizerConvite({ das: '7:30' }), 'Volte amanhã, a partir das 7h30');
});
