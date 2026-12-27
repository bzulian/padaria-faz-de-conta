# Padaria Faz de Conta

O balcão de uma padaria que não existe: uma página com o cardápio do dia e a soma do pedido. É um projeto de exercício. Os produtos, os preços e as vendas são inventados, e nada está à venda.

## Ver a página

```
python3 -m http.server 8000
```

Depois, abra `http://localhost:8000`. A página lê `dados/cardapio.json`, por isso não abre com dois cliques no arquivo.

## Rodar os testes

```
npm test
```

Usa só o Node.js, da versão 20 em diante. Não há nada para instalar, e tudo roda em poucos segundos.

## As duas partes

| Parte | O que faz | Onde está |
|---|---|---|
| Cardápio | Mostra o que ainda tem, com o preço, e no fim o que acabou; filtra por tipo e ordena por preço; a escolha fica lembrada no aparelho; marca o que é baratinho | `app/cardapio.js`, `app/lembrar.js`, `dados/cardapio.json`, `dados/pagina.json` |
| Pedidos | Soma o que o freguês escolheu, diz quantos de cada item, tira um de cada vez e não deixa pedir mais do que resta; o freguês escolhe a hora de retirar, entre as que ainda não passaram, e vê quantos pedidos (inventados) cada uma já tem; a folha impressa traz o nome da padaria no alto, o nome do freguês, a hora, os itens e o total; a página diz o dia, se a padaria está aberta, quem ganhou o café, e pergunta se o freguês parado ainda está aí | `app/pedido.js`, `dados/retirada.json`, `dados/pagina.json` |

`app/pagina.js` liga as duas à página. Os limites e os tempos da página moram em `dados/pagina.json`: dinheiro em centavos, tempo em milésimos de segundo. `dados/sabados.csv` guarda seis sábados de vendas inventadas, para estudos.

## Como se trabalha aqui

As regras estão em [CLAUDE.md](CLAUDE.md). Em resumo: toda mudança tem um número de trabalho, vem num branch com esse número e entra por pull request.

Cada pull request traz o número do trabalho no título e uma linha assinada na descrição. O programa em `.github/numero` confere os dois antes da junção, com a versão do branch principal, e responde no pull request o que faltou. Sem isso, e sem os testes verdes, o GitHub não junta.

A padaria abre das 6h às 11h.

Domingo a padaria fecha.

Na segunda, a padaria abre às 7h.

Na terça também, às 7h.

Na quinta também, às 7h.

Na sexta também, às 7h.
