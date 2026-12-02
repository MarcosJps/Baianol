#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { transpilar, transpilarJson, tokenizar, parsear, parsearJson, ErroBaianol } = require('./index');

const AJUDA = `baianol# -> JavaScript

Uso:
  baianol <arquivo.baianol> [opções]
  baianol <arquivo.bjson>   (subdialeto JSON -> JSON)

Opções:
  -o, --saida <arquivo>   grava o resultado no arquivo (padrão: imprime na tela)
  -x, --executar          transpila e executa no Node.js
      --tokens            mostra os tokens
      --ast               mostra a árvore sintática
  -h, --ajuda             esta ajuda
`;

function mostrarTrecho(fonte, e) {
  const linha = fonte.split('\n')[e.linha - 1];
  if (linha === undefined) return '';
  return `\n  ${linha}\n  ${' '.repeat(Math.max(0, e.coluna - 1))}^\n`;
}

function main(argv) {
  const opts = { arquivo: null, saida: null, executar: false, tokens: false, ast: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--ajuda') { console.log(AJUDA); return 0; }
    else if (a === '-o' || a === '--saida') opts.saida = argv[++i];
    else if (a === '-x' || a === '--executar') opts.executar = true;
    else if (a === '--tokens') opts.tokens = true;
    else if (a === '--ast') opts.ast = true;
    else if (!opts.arquivo) opts.arquivo = a;
    else { console.error(`Ôxe! argumento inesperado: ${a}`); return 1; }
  }
  if (!opts.arquivo) { console.log(AJUDA); return 1; }

  let fonte;
  try { fonte = fs.readFileSync(opts.arquivo, 'utf8'); }
  catch (e) { console.error(`Ôxe! não consegui ler '${opts.arquivo}': ${e.message}`); return 1; }

  const ehJson = path.extname(opts.arquivo) === '.bjson';
  try {
    if (opts.tokens) { console.log(tokenizar(fonte).map((t) => `${t.linha}:${t.coluna}\t${t.type}\t${t.raw}`).join('\n')); return 0; }
    if (opts.ast) {
      const ast = ehJson ? parsearJson(tokenizar(fonte)) : parsear(tokenizar(fonte));
      console.log(JSON.stringify(ast, null, 2));
      return 0;
    }
    const saida = ehJson ? transpilarJson(fonte) : transpilar(fonte, { origem: path.basename(opts.arquivo) });
    if (opts.saida) fs.writeFileSync(opts.saida, saida);
    if (opts.executar && !ehJson) {
      const r = spawnSync(process.execPath, ['-e', saida], { stdio: 'inherit' });
      return r.status ?? 1;
    }
    if (!opts.saida) process.stdout.write(saida);
    return 0;
  } catch (e) {
    if (e instanceof ErroBaianol) { console.error(e.message + mostrarTrecho(fonte, e)); return 1; }
    throw e;
  }
}

process.exitCode = main(process.argv.slice(2));
