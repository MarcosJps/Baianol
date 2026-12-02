'use strict';
const { ErroBaianol } = require('./erros');
const { ALIASES, normalizar } = require('./lexemas');

const GLOBAIS = new Set([
  'Math', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean', 'Date', 'Error', 'TypeError',
  'RangeError', 'Map', 'Set', 'WeakMap', 'WeakSet', 'Promise', 'Symbol', 'RegExp', 'BigInt',
  'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'console', 'process', 'require', 'module',
  'exports', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Infinity', 'NaN',
  'undefined', 'globalThis', 'Buffer', '__dirname', '__filename', 'encodeURIComponent',
  'decodeURIComponent', 'structuredClone',
]);

class Escopo {
  constructor(pai) { this.pai = pai; this.vars = new Map(); }
  buscar(nome) {
    for (let e = this; e; e = e.pai) if (e.vars.has(nome)) return e.vars.get(nome);
    return null;
  }
}

/**
 * Verifica: variáveis declaradas, reatribuição de mealheiro (const), redeclaração,
 * 'de_ca' fora de função e 'empatar'/'passar_batido' fora de laço.
 */
function analisar(ast) {
  const estado = { funcoes: 0, lacos: 0 };
  const err = (msg, no) => { throw new ErroBaianol('semântico', msg, no.linha || 0, no.coluna || 0); };

  const declarar = (esc, nome, tipo, no) => {
    if (Object.hasOwn(ALIASES, normalizar(nome))) {
      err(`'${nome}' é lexema reservado do baianol# e não pode ser nome de variável`, no);
    }
    if (esc.vars.has(nome)) err(`'${nome}' já foi declarado neste escopo`, no);
    esc.vars.set(nome, tipo);
  };

  const hoist = (stmts, esc) => {
    for (const s of stmts) {
      if (s.tipo === 'Decl') for (const it of s.itens) declarar(esc, it.nome, s.kind, it);
      else if (s.tipo === 'FuncaoDecl') declarar(esc, s.nome, 'func', s);
    }
  };

  const comoBloco = (s, esc) => {
    if (s.tipo === 'Bloco') return stmt(s, esc);
    const e = new Escopo(esc);
    hoist([s], e);
    return stmt(s, e);
  };

  const funcao = (params, corpo, esc, nome = null) => {
    const e = new Escopo(esc);
    if (nome) e.vars.set(nome, 'func');
    for (const p of params) {
      if (e.vars.has(p.nome) && e.vars.get(p.nome) !== 'func') err(`parâmetro '${p.nome}' repetido`, p);
      e.vars.set(p.nome, 'param');
      if (p.padrao) expr(p.padrao, e);
    }
    const lacos = estado.lacos;
    estado.funcoes++;
    estado.lacos = 0;
    if (corpo.tipo === 'Bloco') {
      hoist(corpo.corpo, e);
      for (const s of corpo.corpo) stmt(s, e);
    } else {
      expr(corpo, e);
    }
    estado.funcoes--;
    estado.lacos = lacos;
  };

  const stmt = (s, esc) => {
    switch (s.tipo) {
      case 'Bloco': {
        const e = new Escopo(esc);
        hoist(s.corpo, e);
        for (const c of s.corpo) stmt(c, e);
        break;
      }
      case 'Decl': for (const it of s.itens) if (it.init) expr(it.init, esc); break;
      case 'FuncaoDecl': funcao(s.params, s.corpo, esc, s.nome); break;
      case 'Retorno':
        if (estado.funcoes === 0) err("'de_ca' só pode ser usado dentro de uma função ('bora')", s);
        if (s.arg) expr(s.arg, esc);
        break;
      case 'Se':
        expr(s.teste, esc);
        comoBloco(s.entao, esc);
        if (s.senao) comoBloco(s.senao, esc);
        break;
      case 'Enquanto':
        expr(s.teste, esc);
        estado.lacos++; comoBloco(s.corpo, esc); estado.lacos--;
        break;
      case 'FacaEnquanto':
        estado.lacos++; comoBloco(s.corpo, esc); estado.lacos--;
        expr(s.teste, esc);
        break;
      case 'Para': {
        const e = new Escopo(esc);
        if (s.init && s.init.tipo === 'Decl') { hoist([s.init], e); stmt(s.init, e); }
        else if (s.init) expr(s.init, e);
        if (s.teste) expr(s.teste, e);
        if (s.update) expr(s.update, e);
        estado.lacos++; comoBloco(s.corpo, e); estado.lacos--;
        break;
      }
      case 'ParaDe': {
        expr(s.iteravel, esc);
        const e = new Escopo(esc);
        declarar(e, s.nome, s.kind, s);
        estado.lacos++; comoBloco(s.corpo, e); estado.lacos--;
        break;
      }
      case 'Quebra': if (estado.lacos === 0) err("'empatar' só pode ser usado dentro de um laço", s); break;
      case 'Continua': if (estado.lacos === 0) err("'passar_batido' só pode ser usado dentro de um laço", s); break;
      case 'Tentar': {
        stmt(s.bloco, esc);
        if (s.captura) {
          const e = new Escopo(esc);
          if (s.param) e.vars.set(s.param, 'let');
          stmt(s.captura, e);
        }
        if (s.finalmente) stmt(s.finalmente, esc);
        break;
      }
      case 'Lancar': expr(s.arg, esc); break;
      case 'ExprStmt': expr(s.expr, esc); break;
      default: break;
    }
  };

  const checaEscrita = (alvo, esc) => {
    if (alvo.tipo === 'Identificador') {
      if (alvo.alias) err(`'${alvo.nome}' é lexema reservado do baianol# e não pode receber valor`, alvo);
      expr(alvo, esc);
      if (esc.buscar(alvo.nome) === 'const') {
        err(`'${alvo.nome}' foi declarado com 'mealheiro' e não pode ser alterado`, alvo);
      }
    } else {
      expr(alvo, esc);
    }
  };

  const expr = (n, esc) => {
    switch (n.tipo) {
      case 'Identificador':
        if (!n.alias && !esc.buscar(n.nome) && !GLOBAIS.has(n.nome)) {
          err(`'${n.nome}' não foi declarado; declare com 'frasco' ou 'mealheiro'`, n);
        }
        break;
      case 'Atribuicao': checaEscrita(n.alvo, esc); expr(n.valor, esc); break;
      case 'Unario':
        if (n.op === '++' || n.op === '--') checaEscrita(n.arg, esc); else expr(n.arg, esc);
        break;
      case 'Posfixo': checaEscrita(n.arg, esc); break;
      case 'Binario': expr(n.esq, esc); expr(n.dir, esc); break;
      case 'Condicional': expr(n.teste, esc); expr(n.a, esc); expr(n.b, esc); break;
      case 'Chamada': expr(n.callee, esc); n.args.forEach((a) => expr(a, esc)); break;
      case 'Novo': expr(n.callee, esc); n.args.forEach((a) => expr(a, esc)); break;
      case 'Membro':
        expr(n.objeto, esc);
        if (n.computado) expr(n.propriedade, esc);
        break;
      case 'Paren': expr(n.expr, esc); break;
      case 'Array': n.itens.forEach((a) => expr(a, esc)); break;
      case 'Objeto': n.props.forEach((p) => expr(p.valor, esc)); break;
      case 'Template': n.exprs.forEach((a) => expr(a, esc)); break;
      case 'Arrow': funcao(n.params, n.corpo, esc); break;
      case 'FuncaoExpr': funcao(n.params, n.corpo, esc, n.nome); break;
      default: break;
    }
  };

  const raiz = new Escopo(null);
  hoist(ast.corpo, raiz);
  for (const s of ast.corpo) stmt(s, raiz);
  return ast;
}

module.exports = { analisar };
