'use strict';

/**
 * Erro lançado em qualquer fase do transpilador (léxica, sintática ou semântica).
 */
class ErroBaianol extends Error {
  constructor(fase, mensagem, linha = 0, coluna = 0) {
    super(`Ôxe! [erro ${fase}] linha ${linha}, coluna ${coluna}: ${mensagem}`);
    this.name = 'ErroBaianol';
    this.fase = fase;
    this.linha = linha;
    this.coluna = coluna;
    this.detalhe = mensagem;
  }
}

module.exports = { ErroBaianol };
