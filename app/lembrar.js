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
