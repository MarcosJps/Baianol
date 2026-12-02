# baianol# → JavaScript

Transpilador da linguagem **baianol#** para JavaScript (Node.js), feito em JavaScript.
Trabalho A3 de Teoria da Computação e Compiladores (Unifacs).

Os lexemas vêm do [Dicionário Baianês](https://acarajeedeliciasdabahia.com.br/dicionario-baianes/).
Gramática completa em `docs/GRAMATICA.md`.

## Uso
```bash
node src/cli.js exemplos/01-buzu-da-barra.baianol          # imprime o JS
node src/cli.js exemplos/01-buzu-da-barra.baianol -o out.js # grava o JS
node src/cli.js exemplos/01-buzu-da-barra.baianol -x        # transpila e executa
node src/cli.js exemplos/pedido.bjson                       # subdialeto JSON -> JSON
node src/cli.js programa.baianol --tokens                   # tokens
node src/cli.js programa.baianol --ast                      # árvore sintática
npm test            # testes
npm run exemplos    # regenera saida/
npm run lexemas     # tabela de lexemas em Markdown
```
Requer Node.js 18+. Sem dependências externas.

## Pipeline
`lexer.js` (tokens) → `parser.js` (AST, descida recursiva) → `semantico.js` (escopos) → `gerador.js` (JS).

## Exemplo
```
cole;
mealheiro dobro = (x) => x * 2;
trocar_ideias("Massa!", dobro(21)) num_sabe
morreu_ai;
```
vira
```js
'use strict';
const dobro = (x) => x * 2;
console.log("Massa!", dobro(21));
```
