'use strict';
const { ErroBaianol } = require('./erros');
const { normalizar, PALAVRAS_RESERVADAS, ALIASES } = require('./lexemas');

const PONTUADORES = [
  '===', '!==', '**', '==', '!=', '<=', '>=', '&&', '||', '??', '++', '--',
  '+=', '-=', '*=', '/=', '%=', '=>',
  '+', '-', '*', '/', '%', '=', '<', '>', '!', '?', ':', ',', ';', '.',
  '(', ')', '[', ']', '{', '}',
];

const RE_INICIO_ID = /[\p{L}_$]/u;
const RE_PARTE_ID = /[\p{L}\p{N}_$]/u;
const RE_NUMERO = /\d+(\.\d+)?([eE][+-]?\d+)?/y;

/**
 * Transforma o código-fonte em uma lista de tokens.
 * Tipos: NUM, STR, TEMPLATE, IDENT, KW, PUNCT, EOF.
 */
function tokenizar(fonte, linhaBase = 1) {
  const tokens = [];
  const n = fonte.length;
  let i = 0;
  let linha = linhaBase;
  let col = 1;

  const avancar = (k = 1) => {
    for (let j = 0; j < k; j++) {
      if (fonte[i] === '\n') { linha++; col = 1; } else { col++; }
      i++;
    }
  };
  const erro = (msg, l = linha, c = col) => { throw new ErroBaianol('léxico', msg, l, c); };
  const empurrar = (type, raw, l, c, extra = {}) =>
    tokens.push({ type, value: raw, raw, linha: l, coluna: c, ...extra });

  while (i < n) {
    const c = fonte[i];

    if (/\s/.test(c)) { avancar(); continue; }

    // comentários: // linha, /* bloco */
    if (c === '/' && fonte[i + 1] === '/') {
      while (i < n && fonte[i] !== '\n') avancar();
      continue;
    }
    if (c === '/' && fonte[i + 1] === '*') {
      const l0 = linha, c0 = col;
      avancar(2);
      while (i < n && !(fonte[i] === '*' && fonte[i + 1] === '/')) avancar();
      if (i >= n) erro("comentário '/*' sem fechar", l0, c0);
      avancar(2);
      continue;
    }

    const l0 = linha, c0 = col;

    // textos "..." ou '...'
    if (c === '"' || c === "'") {
      let j = i + 1;
      let fechou = false;
      while (j < n) {
        if (fonte[j] === '\\') { j += 2; continue; }
        if (fonte[j] === c) { fechou = true; break; }
        if (fonte[j] === '\n') break;
        j++;
      }
      if (!fechou) erro('texto sem fechar aspas', l0, c0);
      const raw = fonte.slice(i, j + 1);
      avancar(raw.length);
      empurrar('STR', raw, l0, c0);
      continue;
    }

    // template `...${expr}...`
    if (c === '`') {
      let j = i + 1;
      let atual = '';
      const quasis = [];
      const exprs = [];
      let fechou = false;
      while (j < n) {
        const ch = fonte[j];
        if (ch === '\\') { atual += fonte.slice(j, j + 2); j += 2; continue; }
        if (ch === '`') { fechou = true; break; }
        if (ch === '$' && fonte[j + 1] === '{') {
          quasis.push(atual);
          atual = '';
          let prof = 1;
          let k = j + 2;
          const ini = k;
          while (k < n && prof > 0) {
            const d = fonte[k];
            if (d === '{') prof++;
            else if (d === '}') prof--;
            else if (d === '"' || d === "'" || d === '`') {
              k++;
              while (k < n && fonte[k] !== d) { if (fonte[k] === '\\') k++; k++; }
            }
            if (prof > 0) k++;
          }
          if (prof > 0) erro("'${' sem fechar dentro do template", l0, c0);
          const trecho = fonte.slice(ini, k);
          const quebras = (fonte.slice(i, ini).match(/\n/g) || []).length;
          exprs.push({ fonte: trecho, linha: l0 + quebras });
          j = k + 1;
          continue;
        }
        atual += ch;
        j++;
      }
      if (!fechou) erro('template sem fechar a crase', l0, c0);
      quasis.push(atual);
      const raw = fonte.slice(i, j + 1);
      avancar(raw.length);
      empurrar('TEMPLATE', raw, l0, c0, { quasis, exprs });
      continue;
    }

    // números
    if (/[0-9]/.test(c)) {
      RE_NUMERO.lastIndex = i;
      const m = RE_NUMERO.exec(fonte);
      const raw = m[0];
      if (i + raw.length < n && RE_PARTE_ID.test(fonte[i + raw.length])) {
        erro(`número mal formado perto de '${raw}${fonte[i + raw.length]}'`, l0, c0);
      }
      avancar(raw.length);
      empurrar('NUM', raw, l0, c0);
      continue;
    }

    // palavras: lexemas do baianol# ou identificadores
    if (RE_INICIO_ID.test(c)) {
      let j = i;
      while (j < n && RE_PARTE_ID.test(fonte[j])) j++;
      const raw = fonte.slice(i, j);
      const norm = normalizar(raw);
      avancar(raw.length);

      if (norm === 'matracar') { // comentário de linha no estilo baiano
        while (i < n && fonte[i] !== '\n') avancar();
        continue;
      }
      if (norm === 'num_sabe') { // terminador de comando
        empurrar('PUNCT', ';', l0, c0, { raw, norm });
        continue;
      }
      if (Object.hasOwn(PALAVRAS_RESERVADAS, norm)) {
        empurrar('KW', norm, l0, c0, { raw, norm });
        continue;
      }
      empurrar('IDENT', raw, l0, c0, {
        norm,
        alias: Object.hasOwn(ALIASES, norm) ? ALIASES[norm] : null,
      });
      continue;
    }

    // pontuação e operadores (maior casamento primeiro)
    const p = PONTUADORES.find((op) => fonte.startsWith(op, i));
    if (p) {
      avancar(p.length);
      empurrar('PUNCT', p, l0, c0);
      continue;
    }

    erro(`caractere inesperado '${c}'`, l0, c0);
  }

  tokens.push({ type: 'EOF', value: '', raw: '', linha, coluna: col });
  return tokens;
}

module.exports = { tokenizar };
