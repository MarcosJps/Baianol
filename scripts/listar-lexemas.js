'use strict';
// Imprime a tabela de lexemas em Markdown (usada no relatório)
const { TABELA } = require('../src/lexemas');
console.log('| Lexema | Entrada no dicionário | Significado no dicionário | JavaScript | Uso |');
console.log('|---|---|---|---|---|');
for (const [t, o, s, , js, u] of TABELA) console.log(`| \`${t}\` | ${o} | ${s} | \`${js}\` | ${u} |`);
