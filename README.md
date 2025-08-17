# README — Desafio FIDC (implementação NestJS)

Este repositório contém uma implementação em TypeScript (NestJS) da solução para o desafio FIDC. O foco aqui é a transformação de um extrato (XLSX) em lançamentos de CCBs que são persistidos em uma tabela de saída.

> Notas rápidas
> - Ao carregar o arquivo, o serviço já salva as transações e em seguida dispara o processamento automaticamente.

## Sumário
- Visão geral
- Fluxo do sistema
- Endpoints expostos
- Como executar
- Assunções e limitações

## Visão geral
O serviço lê um XLSX com transações brutas, persiste cada linha como um `TransactionEntity`. Após a persistência, o serviço executa a lógica que gera os lançamentos/CCBs (saída) e grava esses lançamentos na tabela de saída.

## Fluxo do sistema
1. `loadAndProcessTransactions(file)`
   - Lê o arquivo XLSX, converte linhas em DTOs e salva em `TransactionEntity`.
   - Ao finalizar a persistência, chama `processTransactions()` automaticamente, aplicando as regras (geração de CCBs, alocações, pagamentos).

## Endpoints (exemplo)
- `POST /transactions/load-process` — faz upload do XLSX, salva transações e processa. Retorna mensagem, número de CCBs gerados e lista de CCBs.

- `GET /transactions/ccbs` — faz um fetch apenas dos CCBs.

## Observações de implementação
- O processamento roda dentro de uma transação DB (QueryRunner).
- A lógica de distribuição dos valores para CCBs trabalha em centavos (`Math.round(value * 100)`) para evitar perda por arredondamento.

## Como rodar
```bash
# instalar
yarn install

# rodar migrations
yarn migration:run

# rodar em modo dev
yarn dev
```

## Como validar saída
- Após `POST /transactions/load-process` a resposta traz `ccbsGenerated` e `ccbs` (lista reconstruída).
- Também é possível usar `fetchOnlyCcbs()` para reconstruir CCBs a partir das linhas já gravadas.

