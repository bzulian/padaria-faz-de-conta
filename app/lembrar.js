// A escolha do freguês (o tipo e a ordem), guardada no próprio aparelho para quando ele voltar.
const CHAVE = 'escolha-do-cardapio';
const doNavegador = () => localStorage;

// `opcoes` diz o que existe hoje em cada campo, como { tipo: ['pão', 'doce'] }.
// O que não foi guardado, ou não existe mais, volta vazio: é o mesmo que não ter escolhido.
export function lerEscolha(opcoes, abrir = doNavegador) {
  let guardada;
  try {
    guardada = JSON.parse(abrir().getItem(CHAVE));
  } catch {
    // O navegador pode negar o acesso, e o texto pode estar estragado: a página abre assim mesmo.
  }
  return Object.fromEntries(Object.entries(opcoes).map(([campo, valores]) =>
    [campo, valores.includes(guardada?.[campo]) ? guardada[campo] : '']));
}

export function gravarEscolha(escolha, abrir = doNavegador) {
  try {
    abrir().setItem(CHAVE, JSON.stringify(escolha));
  } catch {
    // Sem lugar para guardar, a escolha vale só até fechar a página.
  }
}

// Os pedidos feitos hoje neste aparelho, para o balcão imprimir. Valem só para o dia: os de outro dia se apagam aqui.
const PEDIDOS = 'pedidos-do-dia';

export function lerPedidos(agora = new Date(), abrir = doNavegador) {
  try {
    const guardado = JSON.parse(abrir().getItem(PEDIDOS));
    if (guardado?.dia === agora.toDateString() && Array.isArray(guardado.pedidos)) return guardado.pedidos;
    if (guardado) abrir().removeItem(PEDIDOS);
  } catch {
    // Como na escolha: sem acesso, ou com o texto estragado, é o mesmo que não ter nada.
  }
  return [];
}

// O pedido impresso de novo, com o mesmo `id`, troca o que estava guardado.
export function gravarPedido(novo, agora = new Date(), abrir = doNavegador) {
  const antes = lerPedidos(agora, abrir);
  const pedidos = antes.some(({ id }) => id === novo.id)
    ? antes.map((feito) => (feito.id === novo.id ? novo : feito))
    : [...antes, novo];
  try {
    abrir().setItem(PEDIDOS, JSON.stringify({ dia: agora.toDateString(), pedidos }));
  } catch {
    // O freguês imprime assim mesmo; quem avisa que não dá para guardar é a página do balcão.
  }
}

// O balcão abre limpo, para começar o turno: apaga os pedidos guardados, uma vez por aba. Recarregar não apaga.
export function comecarTurno(abrir = doNavegador, daAba = () => sessionStorage) {
  try {
    if (daAba().getItem('turno')) return;
    abrir().removeItem(PEDIDOS);
    daAba().setItem('turno', 'aberto');
  } catch {
    // Sem acesso não há o que apagar, e a página avisa que o aparelho não guarda.
  }
}

// O navegador avisa as outras abas de tudo o que muda no aparelho. Só interessam os pedidos, ou tudo apagado de uma vez (sem chave).
export function mudouPedidos({ key }) {
  return key === PEDIDOS || key === null;
}

// Guarda e apaga uma palavra, para o balcão saber se este aparelho deixa guardar.
export function podeGuardar(abrir = doNavegador) {
  try {
    abrir().setItem('prova', 'prova');
    abrir().removeItem('prova');
    return true;
  } catch {
    return false;
  }
}
