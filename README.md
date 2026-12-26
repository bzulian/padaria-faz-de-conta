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
| Cardápio | Mostra o que há, o preço e o que já acabou | `app/cardapio.js`, `dados/cardapio.json` |
| Pedidos | Soma o que o freguês escolheu e não deixa pedir mais do que resta | `app/pedido.js` |

`app/pagina.js` liga as duas à página. `dados/sabados.csv` guarda seis sábados de vendas inventadas, para estudos.

## Como se trabalha aqui

As regras estão em [CLAUDE.md](CLAUDE.md). Em resumo: toda mudança tem um número de trabalho, vem num branch com esse número e entra por pull request.

A conferência automática do número ainda não está ligada. Quando estiver, ficará em `.github/workflows/`, ao lado da que roda os testes.

## O número do trabalho

Cada pull request traz o número do trabalho no título e uma linha assinada na descrição. O programa em `.github/numero` confere os dois antes da junção, com a versão do branch principal, e responde no pull request o que faltou.
