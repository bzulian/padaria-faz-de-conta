# Padaria Faz de Conta

O balcão de uma padaria que não existe: uma página com o cardápio do dia e a soma do pedido. É um projeto de exercício. Os produtos, os preços e as vendas são inventados, e nada está à venda.

## Ver a página

```
python3 -m http.server 8000
```

Depois, abra `http://localhost:8000`. A página lê `dados/cardapio.json`, por isso não abre com dois cliques no arquivo. Para fechar, aperte Ctrl+C no terminal.

## Rodar os testes

```
npm test
```

Usa só o Node.js, da versão 20 em diante. Não há nada para instalar, e tudo roda em poucos segundos. Se um teste falhar, o nome dele aparece na resposta. O GitHub roda os mesmos testes a cada envio. As páginas do cardápio e do balcão não têm teste próprio: olhe as duas no celular.

## As duas partes

| Parte | O que faz | Onde está |
|---|---|---|
| Cardápio | Mostra o que ainda tem, com o preço, e no fim o que acabou; filtra por tipo e ordena por preço; a escolha fica lembrada no aparelho; avisa quando resta pouco, marca o que é baratinho e, de manhã, põe o café primeiro | `app/cardapio.js`, `app/lembrar.js`, `dados/cardapio.json`, `dados/pagina.json` |
| Pedidos | Soma o que o freguês escolheu, mostra quantos de cada item, tira um de cada vez e não deixa pedir mais do que resta; o total conta de zero até o valor; acima de R$ 50, o pedido diz que o café é por nossa conta; o horário no alto, que diz também se está aberto agora, as horas de retirar e o convite do rodapé seguem o dia da semana; depois de um minuto parada, a página pergunta se ainda há alguém; o freguês escolhe a hora de retirar, entre as que ainda não passaram, e vê quantos pedidos (inventados) cada uma já tem; a folha impressa traz o nome da padaria no alto, o nome do freguês, a hora, os itens e o total; ao imprimir, o pedido fica guardado no aparelho, e o balcão imprime todos os do dia de uma vez e mostra o total do dia embaixo deles; os guardados se apagam à meia-noite, se a página do balcão estiver aberta, ou, se não, na próxima vez que alguém abrir uma das duas páginas, o que pode ser dias depois | `app/pedido.js`, `app/lembrar.js`, `app/balcao.js`, `dados/retirada.json` |

`app/pagina.js` liga as duas à página. A página do balcão é outra, `http://localhost:8000/balcao.html`: mostra os pedidos feitos hoje naquele mesmo aparelho e navegador. `dados/sabados.csv` guarda seis sábados de vendas inventadas, para estudos.

## O que há em cada arquivo

Na pasta `dados`, o que cada arquivo guarda:

- `dados/cardapio.json`: os produtos, cada um com o nome, o tipo, o preço em centavos, quantos restam e, no que vai ao forno, a hora da fornada.
- `dados/pagina.json`: as regras do cardápio na página: com menos de quantos aparece o aviso de que resta pouco, até que horas é manhã qual produto vem primeiro de manhã, abaixo de quanto o item é baratinho, acima de quanto o café é por nossa conta, em quanto tempo o total conta até o valor e depois de quanto tempo parada a página pergunta se ainda há alguém (os valores em centavos, os tempos em milésimos de segundo).
- `dados/retirada.json`: a hora de abrir e a de fechar, o intervalo entre as horas de retirar, o que muda em cada dia da semana e quantos pedidos inventados cada hora já tem.
- `dados/sabados.csv`: as vendas inventadas de seis sábados, uma linha por produto em cada sábado: quantos foram assados, quantos foram vendidos e a que horas acabou, se acabou.

Na pasta `testes`, o que cada arquivo confere:

- `testes/cardapio.test.js`: como se escrevem o preço e a hora, o filtro por tipo, a ordem por preço, o que acabou no fim da lista, o aviso de que resta pouco, a marca baratinho e se cada produto dos dados tem um código só dele, o preço e quanto resta.
- `testes/lembrar.test.js`: se a escolha do freguês e os pedidos do dia ficam guardados no aparelho, se os pedidos saem na virada do dia e se nada quebra quando o aparelho não deixa guardar.
- `testes/numero.test.js`: as regras do número do trabalho, uma a uma: o que faz um pull request passar e o que o faz ser recusado.
- `testes/pedido.test.js`: a soma, a contagem e a folha do pedido, o limite do que resta, o total do dia, o horário de cada dia da semana, se está aberto agora, as horas de retirar, o convite do rodapé, a contagem do total e o café por nossa conta.
- `testes/publico.test.js`: se nenhum outro arquivo do repositório traz e-mail, telefone, página privada, caminho de computador, chave ou senha.
- `testes/rodar.test.js`: a conferência do número do começo ao fim, com um GitHub imitado: que resposta ela deixa em cada pull request.

Na pasta `app`, o que cada arquivo faz:

- `app/balcao.js`: desenha a página do balcão, com os pedidos do dia e o total deles, e manda imprimir todos de uma vez.
- `app/cardapio.js`: faz as contas do cardápio: escreve o preço e a hora, filtra por tipo, ordena por preço, põe no fim o que acabou, avisa quando resta pouco e diz o que é baratinho.
- `app/lembrar.js`: guarda no aparelho a escolha do freguês e os pedidos do dia, lê os dois de volta e apaga os pedidos de outro dia.
- `app/pagina.js`: desenha a página do cardápio, responde aos toques do freguês e monta a folha que vai para a impressora.
- `app/pedido.js`: faz as contas do pedido: põe e tira itens, soma, prepara as linhas da folha e diz o horário do dia, se está aberto agora, as horas de retirar, quando volta o que acabou e quando o freguês pode voltar; conta o total até o valor e diz se o café é por nossa conta.

## Como se trabalha aqui

As regras estão em [CLAUDE.md](CLAUDE.md). Em resumo: toda mudança tem um número de trabalho, vem num branch com esse número e entra por pull request.

Cada pull request traz o número do trabalho no título e uma linha assinada na descrição. O programa em `.github/numero` confere os dois antes da junção, com a versão do branch principal, e responde no pull request o que faltou. Sem isso, e sem os testes verdes, o GitHub não junta.

A padaria abre das 6h às 11h.

Domingo a padaria fecha.

Na segunda, a padaria abre às 7h.

Na terça também, às 7h.

Na quinta também, às 7h.

Na sexta também, às 7h.

No alto da página, o dia da semana vem sem “-feira”: segunda, terça, quarta, quinta, sexta.

No alto da página, depois do dia, vem “aberta das 6h às 11h” ou “hoje não abre”, sem a palavra “horário”, e, do lado, “aberto agora” ou “fechado”.

No rodapé, o convite diz o próximo dia em que a padaria abre e a hora: “Volte amanhã, a partir das 6h” ou, no sábado, “Volte segunda, a partir das 7h”.

No cardápio, quando resta pouco, o aviso diz “só restam 9”, e, quando é um, “só resta 1”.
