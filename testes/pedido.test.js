import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { adicionar, contar, contarAte, dizerAberto, dizerConvite, dizerHorario, dizerPedidos, dizerVolta, ganhaCafe, horasDeRetirada, jaPassou, listar, momentoDe, montarFolha, proximaMudanca, retiradaDoDia, somar, somarDia, tirar } from '../app/pedido.js';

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

test('o pedido vazio tem zero itens', () => {
  assert.equal(contar({}), 0);
});

test('o pedido vazio soma zero centavos', () => {
  assert.equal(somar({}, cardapio), 0);
});

test('cinco itens de três produtos contam cinco', () => {
  assert.equal(contar({ pao: 2, cafe: 2, suco: 1 }), 5);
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
    ['Hora de retirada', '8h30'],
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
  assert.throws(() => adicionar({ pao: 1 }, [{ id: 'pao', nome: 'Pão', restam: 1 }], 'pao'), /Só resta 1 de Pão/);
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
  assert.equal(dizerHorario(retirada), 'aberta das 6h às 11h');
  assert.equal(dizerHorario({ das: '7:30', ate: '10:00' }), 'aberta das 7h30 às 10h');
});

test('cada dia da semana tem o horário do README, no alto e nas horas de retirada', async () => {
  const retirada = JSON.parse(await readFile(new URL('../dados/retirada.json', import.meta.url), 'utf8'));
  const semana = [
    ['domingo', 'hoje não abre', undefined, 0],
    ['segunda', 'aberta das 7h às 11h', '7:00', 9],
    ['terça', 'aberta das 7h às 11h', '7:00', 9],
    ['quarta', 'aberta das 6h às 11h', '6:00', 11],
    ['quinta', 'aberta das 7h às 11h', '7:00', 9],
    ['sexta', 'aberta das 7h às 11h', '7:00', 9],
    ['sábado', 'aberta das 6h às 11h', '6:00', 11],
  ];
  semana.forEach(([dia, horario, primeira, quantas], indice) => {
    // 4 de janeiro de 2026 é domingo.
    const doDia = retiradaDoDia(retirada, new Date(2026, 0, 4 + indice, 12));
    const horas = horasDeRetirada(doDia);
    assert.equal(dizerHorario(doDia), horario, dia);
    assert.equal(horas[0], primeira, dia);
    assert.equal(horas.length, quantas, dia);
    assert.equal(horas.at(-1), quantas ? '11:00' : undefined, dia);
  });
});

test('o que acabou volta amanhã, e no sábado volta segunda, porque domingo não abre', async () => {
  const retirada = JSON.parse(await readFile(new URL('../dados/retirada.json', import.meta.url), 'utf8'));
  // 4 de janeiro de 2026 é um domingo. As 23h59 provam que a conta é por dia, e não por 24 horas.
  const semana = [0, 1, 2, 3, 4, 5, 6].map((indice) => dizerVolta(retirada, new Date(2026, 0, 4 + indice, 23, 59)));
  assert.deepEqual(semana, [...Array(6).fill('Volta amanhã'), 'Volta segunda']);
  // Dois dias fechados seguidos, e na virada do mês: 31 de janeiro de 2026 é um sábado.
  const comSegundaFechada = { outrosDias: { domingo: { fechada: true }, segunda: { fechada: true } } };
  assert.equal(dizerVolta(comSegundaFechada, new Date(2026, 0, 31)), 'Volta terça');
});

test('as horas de retirada seguem os dados, e intervalo zero é recusado', () => {
  assert.deepEqual(horasDeRetirada({ das: '7:15', ate: '8:30', minutos: 45 }), ['7:15', '8:00']);
  assert.throws(() => horasDeRetirada({ das: '6:00', ate: '11:00', minutos: 0 }), /maior que zero/);
});

test('intervalo negativo, quebrado ou que não é número é recusado', () => {
  for (const minutos of [-30, 7.5, '30', undefined]) {
    assert.throws(() => horasDeRetirada({ das: '6:00', ate: '11:00', minutos }), /número inteiro de minutos/, String(minutos));
  }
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

test('o momento da retirada cai no mesmo dia, com os segundos zerados', () => {
  const momento = momentoDe('7:30', new Date(2026, 0, 5, 9, 41, 27, 350));
  assert.deepEqual(momento, new Date(2026, 0, 5, 7, 30));
});

test('achar o momento da retirada não muda o relógio recebido', () => {
  const agora = new Date(2026, 0, 5, 9, 41);
  momentoDe('7:30', agora);
  assert.deepEqual(agora, new Date(2026, 0, 5, 9, 41));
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

test('tirar devolve outro pedido, mesmo quando o item não está nele', () => {
  const antes = { pao: 2, cafe: 1 };
  for (const id of ['pao', 'cafe', 'suco']) assert.notEqual(tirar(antes, id), antes);
});

test('o total do dia soma os pedidos guardados, e não aparece se falta o valor de algum', () => {
  assert.equal(somarDia([{ centavos: 120 }, { centavos: 1050 }]), 1170);
  assert.equal(somarDia([{ centavos: 120 }, { total: 'R$ 4,75' }]), undefined);
  assert.equal(somarDia([]), undefined);
});

test('o que não existe no cardápio é recusado ao pôr no pedido, na lista e na soma', () => {
  assert.throws(() => adicionar({}, cardapio, 'sonho'), /Não existe no cardápio: sonho/);
  assert.throws(() => listar({ sonho: 1 }, cardapio), /Não existe no cardápio: sonho/);
  assert.throws(() => somar({ pao: 1, sonho: 1 }, cardapio), /Não existe no cardápio: sonho/);
});

test('ganha o café quem passa do limite, e não quem chega nele', () => {
  assert.equal(ganhaCafe(5000, 5000), false);
  assert.equal(ganhaCafe(5001, 5000), true);
});

test('o total conta de zero até o valor, sempre em centavos inteiros, e para nele', () => {
  assert.equal(contarAte(715, 0, 500), 0);
  assert.equal(contarAte(715, 250, 500), 358);
  assert.equal(contarAte(715, 500, 500), 715);
  assert.equal(contarAte(715, 9000, 500), 715);
});

test('está aberto da hora de abrir até antes da de fechar, e nunca no dia fechado', () => {
  const dia = { das: '6:00', ate: '11:00' };
  const as = (hora, minuto) => new Date(2026, 0, 7, hora, minuto);
  assert.equal(dizerAberto(dia, as(5, 59)), 'fechado');
  assert.equal(dizerAberto(dia, as(6, 0)), 'aberto agora');
  assert.equal(dizerAberto(dia, as(10, 59)), 'aberto agora');
  assert.equal(dizerAberto(dia, as(11, 0)), 'fechado');
  assert.equal(dizerAberto({ ...dia, fechada: true }, as(8, 0)), 'fechado');
});

test('o convite diz o próximo dia em que a padaria abre, com a hora daquele dia', async () => {
  const retirada = JSON.parse(await readFile(new URL('../dados/retirada.json', import.meta.url), 'utf8'));
  assert.equal(dizerConvite(retirada, new Date(2026, 0, 6, 9)), 'Volte amanhã, a partir das 6h');
  assert.equal(dizerConvite(retirada, new Date(2026, 0, 7, 9)), 'Volte amanhã, a partir das 7h');
  assert.equal(dizerConvite(retirada, new Date(2026, 0, 10, 9)), 'Volte segunda, a partir das 7h');
});

test('a próxima mudança é a hora seguinte, a de fechar ou a virada do dia', () => {
  const dia = { das: '6:00', ate: '11:15', minutos: 30 };
  const em = (hora, minuto) => proximaMudanca(dia, new Date(2026, 0, 7, hora, minuto));
  assert.deepEqual(em(5, 0), new Date(2026, 0, 7, 6));
  assert.deepEqual(em(8, 10), new Date(2026, 0, 7, 8, 30));
  assert.deepEqual(em(11, 1), new Date(2026, 0, 7, 11, 15));
  assert.deepEqual(em(12, 0), new Date(2026, 0, 8));
});
