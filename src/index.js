'use strict';
const { tokenizar } = require('./lexer');
const { parsear, parsearJson } = require('./parser');
const { analisar } = require('./semantico');
const { gerar, gerarJson } = require('./gerador');
const { ErroBaianol } = require('./erros');

/** baianol# -> JavaScript (Node.js) */
function transpilar(fonte, opcoes = {}) {
  const tokens = tokenizar(fonte);
  const ast = parsear(tokens);
  analisar(ast);
  return gerar(ast, opcoes);
}

/** subdialeto JSON (.bjson) -> JSON válido */
function transpilarJson(fonte) {
  return gerarJson(parsearJson(tokenizar(fonte)));
}

module.exports = { transpilar, transpilarJson, tokenizar, parsear, parsearJson, analisar, gerar, ErroBaianol };
