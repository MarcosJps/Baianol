'use strict';
const { ErroBaianol } = require('./erros');
const { tokenizar } = require('./lexer');
const { PROPRIEDADES } = require('./lexemas');

const PREC = {
  '??': 1, '||': 2, '&&': 3,
  '==': 4, '!=': 4, '===': 4, '!==': 4,
  '<': 5, '>': 5, '<=': 5, '>=': 5,
  '+': 6, '-': 6, '*': 7, '/': 7, '%': 7, '**': 8,
};
const ATRIBUICAO = new Set(['=', '+=', '-=', '*=', '/=', '%=']);
const LITERAIS = { com_certeza: 'true', aonde: 'false', vazio: 'null', na_pindaiba: 'undefined' };
const RE_NUM_JSON = /^(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/;

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  // ---------- utilidades ----------
  peek(k = 0) { return this.tokens[Math.min(this.pos + k, this.tokens.length - 1)]; }
  avancar() {
    const t = this.tokens[this.pos];
    if (this.pos < this.tokens.length - 1) this.pos++;
    return t;
  }
  ehPont(v, k = 0) { const t = this.peek(k); return t.type === 'PUNCT' && t.value === v; }
  ehKw(v, k = 0) { const t = this.peek(k); return t.type === 'KW' && t.value === v; }
  ehFim() { return this.peek().type === 'EOF'; }
  descrever(t) { return t.type === 'EOF' ? 'o fim do arquivo' : `'${t.raw}'`; }
  erro(msg, t = this.peek()) { throw new ErroBaianol('sintático', msg, t.linha, t.coluna); }

  exigirPont(v, contexto = '') {
    if (!this.ehPont(v)) {
      this.erro(`esperava '${v}'${contexto ? ' ' + contexto : ''}, mas encontrei ${this.descrever(this.peek())}`);
    }
    return this.avancar();
  }
  exigirKw(v, contexto = '') {
    if (!this.ehKw(v)) {
      this.erro(`esperava '${v}'${contexto ? ' ' + contexto : ''}, mas encontrei ${this.descrever(this.peek())}`);
    }
    return this.avancar();
  }
  exigirIdent(contexto) {
    const t = this.peek();
    if (t.type !== 'IDENT') {
      const extra = t.type === 'KW' ? ' (é lexema reservado do baianol#)' : '';
      this.erro(`esperava um nome ${contexto}, mas encontrei ${this.descrever(t)}${extra}`);
    }
    return this.avancar();
  }
  // termina comando com ';' ou 'num_sabe' (opcional antes de '}', fim de arquivo ou 'morreu_ai')
  terminar() {
    if (this.ehPont(';')) { this.avancar(); return; }
    if (this.ehPont('}') || this.ehFim() || this.ehKw('morreu_ai')) return;
    this.erro(`faltou terminar o comando com ';' ou 'num_sabe' antes de ${this.descrever(this.peek())}`);
  }

  // ---------- programa e comandos ----------
  parsePrograma() {
    let saudacao = false;
    if (this.ehKw('cole')) { this.avancar(); this.terminar(); saudacao = true; }
    const corpo = [];
    while (!this.ehFim() && !this.ehKw('morreu_ai')) corpo.push(this.parseComando());
    if (this.ehKw('morreu_ai')) {
      if (!saudacao) this.erro("'morreu_ai' fecha um programa que não foi aberto com 'cole'");
      this.avancar();
      this.terminar();
    } else if (saudacao) {
      this.erro("o programa abriu com 'cole' e precisa terminar com 'morreu_ai'");
    }
    if (!this.ehFim()) this.erro(`sobrou código depois de 'morreu_ai': ${this.descrever(this.peek())}`);
    return { tipo: 'Programa', corpo, saudacao };
  }

  parseComando() {
    const t = this.peek();
    if (t.type === 'PUNCT') {
      if (t.value === '{') return this.parseBloco();
      if (t.value === ';') { this.avancar(); return { tipo: 'Vazio' }; }
    }
    if (t.type === 'KW') {
      switch (t.value) {
        case 'frasco':
        case 'mealheiro': { const d = this.parseDecl(); this.terminar(); return d; }
        case 'bora':
          if (this.peek(1).type === 'IDENT') return this.parseFuncaoDecl();
          break;
        case 'de_ca': {
          this.avancar();
          let arg = null;
          if (!(this.ehPont(';') || this.ehPont('}') || this.ehFim() || this.ehKw('morreu_ai'))) {
            arg = this.parseAtribuicao();
          }
          this.terminar();
          return { tipo: 'Retorno', arg, linha: t.linha, coluna: t.coluna };
        }
        case 'possa_ser': return this.parseSe();
        case 'corropio': {
          this.avancar();
          this.exigirPont('(', "depois de 'corropio'");
          const teste = this.parseAtribuicao();
          this.exigirPont(')', 'fechando a condição');
          return { tipo: 'Enquanto', teste, corpo: this.parseComando() };
        }
        case 'perainda': {
          this.avancar();
          const corpo = this.parseComando();
          this.exigirKw('corropio', "depois do corpo do 'perainda'");
          this.exigirPont('(', "depois de 'corropio'");
          const teste = this.parseAtribuicao();
          this.exigirPont(')', 'fechando a condição');
          this.terminar();
          return { tipo: 'FacaEnquanto', corpo, teste };
        }
        case 'paletada': return this.parsePara();
        case 'empatar': this.avancar(); this.terminar(); return { tipo: 'Quebra', linha: t.linha, coluna: t.coluna };
        case 'passar_batido': this.avancar(); this.terminar(); return { tipo: 'Continua', linha: t.linha, coluna: t.coluna };
        case 'se_armar': return this.parseTentar();
        case 'ave_maria': {
          this.avancar();
          const arg = this.parseAtribuicao();
          this.terminar();
          return { tipo: 'Lancar', arg };
        }
        default: break;
      }
    }
    const expr = this.parseAtribuicao();
    this.terminar();
    return { tipo: 'ExprStmt', expr };
  }

  parseBloco() {
    const abre = this.exigirPont('{');
    const corpo = [];
    while (!this.ehPont('}')) {
      if (this.ehFim()) this.erro("faltou fechar o bloco com '}'", abre);
      corpo.push(this.parseComando());
    }
    this.avancar();
    return { tipo: 'Bloco', corpo };
  }

  parseDecl() {
    const kw = this.avancar();
    const kind = kw.value === 'frasco' ? 'let' : 'const';
    const itens = [];
    do {
      const id = this.exigirIdent(`depois de '${kw.raw}'`);
      let init = null;
      if (this.ehPont('=')) { this.avancar(); init = this.parseAtribuicao(); }
      else if (kind === 'const') this.erro(`'${kw.raw}' precisa de valor inicial: ${kw.raw} ${id.raw} = ...`, id);
      itens.push({ nome: id.raw, init, linha: id.linha, coluna: id.coluna });
    } while (this.ehPont(',') && this.avancar());
    return { tipo: 'Decl', kind, itens, linha: kw.linha, coluna: kw.coluna };
  }

  parseParams() {
    this.exigirPont('(', 'para a lista de parâmetros');
    const ps = [];
    if (!this.ehPont(')')) {
      do {
        const id = this.exigirIdent('de parâmetro');
        let padrao = null;
        if (this.ehPont('=')) { this.avancar(); padrao = this.parseAtribuicao(); }
        ps.push({ nome: id.raw, padrao, linha: id.linha, coluna: id.coluna });
      } while (this.ehPont(',') && this.avancar());
    }
    this.exigirPont(')', 'fechando os parâmetros');
    return ps;
  }

  parseFuncaoDecl() {
    this.avancar(); // bora
    const nome = this.exigirIdent("depois de 'bora'");
    const params = this.parseParams();
    const corpo = this.parseBloco();
    return { tipo: 'FuncaoDecl', nome: nome.raw, params, corpo, linha: nome.linha, coluna: nome.coluna };
  }

  parseSe() {
    this.avancar(); // possa_ser
    this.exigirPont('(', "depois de 'possa_ser'");
    const teste = this.parseAtribuicao();
    this.exigirPont(')', 'fechando a condição');
    const entao = this.parseComando();
    let senao = null;
    if (this.ehKw('eu_mesmo_nao')) { this.avancar(); senao = this.parseComando(); }
    return { tipo: 'Se', teste, entao, senao };
  }

  parsePara() {
    this.avancar(); // paletada
    this.exigirPont('(', "depois de 'paletada'");
    if ((this.ehKw('frasco') || this.ehKw('mealheiro')) && this.peek(1).type === 'IDENT' && this.ehKw('de_fulano', 2)) {
      const kw = this.avancar();
      const id = this.avancar();
      this.avancar(); // de_fulano
      const iteravel = this.parseAtribuicao();
      this.exigirPont(')', "fechando o 'paletada'");
      return {
        tipo: 'ParaDe', kind: kw.value === 'frasco' ? 'let' : 'const', nome: id.raw,
        iteravel, corpo: this.parseComando(), linha: id.linha, coluna: id.coluna,
      };
    }
    let init = null;
    if (!this.ehPont(';')) {
      init = (this.ehKw('frasco') || this.ehKw('mealheiro')) ? this.parseDecl() : this.parseAtribuicao();
    }
    this.exigirPont(';', "depois do início do 'paletada'");
    const teste = this.ehPont(';') ? null : this.parseAtribuicao();
    this.exigirPont(';', "depois da condição do 'paletada'");
    const update = this.ehPont(')') ? null : this.parseAtribuicao();
    this.exigirPont(')', "fechando o 'paletada'");
    return { tipo: 'Para', init, teste, update, corpo: this.parseComando() };
  }

  parseTentar() {
    const kw = this.avancar(); // se_armar
    const bloco = this.parseBloco();
    let param = null, captura = null, finalmente = null;
    if (this.ehKw('se_lenhar')) {
      this.avancar();
      if (this.ehPont('(')) {
        this.avancar();
        param = this.exigirIdent("no 'se_lenhar'").raw;
        this.exigirPont(')');
      }
      captura = this.parseBloco();
    }
    if (this.ehKw('quando_acaba')) { this.avancar(); finalmente = this.parseBloco(); }
    if (!captura && !finalmente) this.erro("'se_armar' precisa de 'se_lenhar' e/ou 'quando_acaba'", kw);
    return { tipo: 'Tentar', bloco, param, captura, finalmente };
  }

  // ---------- expressões ----------
  ehArrowComParenteses() {
    let prof = 0;
    let k = 0;
    for (;;) {
      const t = this.peek(k);
      if (t.type === 'EOF') return false;
      if (t.type === 'PUNCT') {
        if (t.value === '(') prof++;
        else if (t.value === ')') { prof--; if (prof === 0) break; }
      }
      k++;
    }
    return this.ehPont('=>', k + 1);
  }

  parseArrow() {
    const ini = this.peek();
    let params;
    if (ini.type === 'IDENT') {
      this.avancar();
      params = [{ nome: ini.raw, padrao: null, linha: ini.linha, coluna: ini.coluna }];
    } else {
      params = this.parseParams();
    }
    this.exigirPont('=>');
    const corpo = this.ehPont('{') ? this.parseBloco() : this.parseAtribuicao();
    return { tipo: 'Arrow', params, corpo, linha: ini.linha, coluna: ini.coluna };
  }

  parseAtribuicao() {
    if (this.peek().type === 'IDENT' && this.ehPont('=>', 1)) return this.parseArrow();
    if (this.ehPont('(') && this.ehArrowComParenteses()) return this.parseArrow();
    const esq = this.parseCondicional();
    const t = this.peek();
    if (t.type === 'PUNCT' && ATRIBUICAO.has(t.value)) {
      if (esq.tipo !== 'Identificador' && esq.tipo !== 'Membro') {
        this.erro('o lado esquerdo da atribuição precisa ser uma variável ou propriedade', t);
      }
      this.avancar();
      const valor = this.parseAtribuicao();
      return { tipo: 'Atribuicao', op: t.value, alvo: esq, valor, linha: t.linha, coluna: t.coluna };
    }
    return esq;
  }

  parseCondicional() {
    const teste = this.parseBinario(1);
    if (this.ehPont('?')) {
      this.avancar();
      const a = this.parseAtribuicao();
      this.exigirPont(':', "no operador '?'");
      const b = this.parseAtribuicao();
      return { tipo: 'Condicional', teste, a, b };
    }
    return teste;
  }

  parseBinario(minPrec) {
    let esq = this.parseUnario();
    for (;;) {
      const t = this.peek();
      if (t.type !== 'PUNCT' || !Object.hasOwn(PREC, t.value)) break;
      const prec = PREC[t.value];
      if (prec < minPrec) break;
      this.avancar();
      const dir = this.parseBinario(t.value === '**' ? prec : prec + 1);
      esq = { tipo: 'Binario', op: t.value, esq, dir };
    }
    return esq;
  }

  parseUnario() {
    const t = this.peek();
    if (t.type === 'PUNCT' && ['!', '-', '+', '++', '--'].includes(t.value)) {
      this.avancar();
      const arg = this.parseUnario();
      if ((t.value === '++' || t.value === '--') && arg.tipo !== 'Identificador' && arg.tipo !== 'Membro') {
        this.erro(`'${t.value}' só funciona em variável ou propriedade`, t);
      }
      return { tipo: 'Unario', op: t.value, arg };
    }
    return this.parsePosfixo();
  }

  parsePosfixo() {
    const e = this.parseChamada();
    const t = this.peek();
    if (t.type === 'PUNCT' && (t.value === '++' || t.value === '--')) {
      if (e.tipo !== 'Identificador' && e.tipo !== 'Membro') {
        this.erro(`'${t.value}' só funciona em variável ou propriedade`, t);
      }
      this.avancar();
      return { tipo: 'Posfixo', op: t.value, arg: e };
    }
    return e;
  }

  parseArgs() {
    this.exigirPont('(');
    const args = [];
    if (!this.ehPont(')')) {
      do { args.push(this.parseAtribuicao()); } while (this.ehPont(',') && this.avancar());
    }
    this.exigirPont(')', 'fechando os argumentos');
    return args;
  }

  parseMembro(e) {
    if (this.ehPont('.')) {
      this.avancar();
      const w = this.peek();
      if (w.type !== 'IDENT' && w.type !== 'KW') {
        this.erro(`esperava o nome de uma propriedade depois do '.', mas encontrei ${this.descrever(w)}`);
      }
      this.avancar();
      const nome = Object.hasOwn(PROPRIEDADES, w.norm) ? PROPRIEDADES[w.norm] : w.raw;
      return { tipo: 'Membro', objeto: e, propriedade: nome, computado: false, linha: w.linha, coluna: w.coluna };
    }
    if (this.ehPont('[')) {
      this.avancar();
      const idx = this.parseAtribuicao();
      this.exigirPont(']', 'fechando o índice');
      return { tipo: 'Membro', objeto: e, propriedade: idx, computado: true };
    }
    return null;
  }

  parseChamada() {
    let e = this.parsePrimario();
    for (;;) {
      const m = this.parseMembro(e);
      if (m) { e = m; continue; }
      if (this.ehPont('(')) {
        const abre = this.peek();
        e = { tipo: 'Chamada', callee: e, args: this.parseArgs(), linha: abre.linha, coluna: abre.coluna };
        continue;
      }
      break;
    }
    return e;
  }

  parseNovo() {
    const kw = this.avancar(); // criatura
    const id = this.exigirIdent("depois de 'criatura'");
    let callee = { tipo: 'Identificador', nome: id.raw, alias: id.alias, linha: id.linha, coluna: id.coluna };
    for (;;) {
      const m = this.parseMembro(callee);
      if (!m) break;
      callee = m;
    }
    const args = this.ehPont('(') ? this.parseArgs() : [];
    return { tipo: 'Novo', callee, args, linha: kw.linha, coluna: kw.coluna };
  }

  subExpressao(parte) {
    const p = new Parser(tokenizar(parte.fonte, parte.linha));
    const x = p.parseAtribuicao();
    if (!p.ehFim()) p.erro(`sobrou ${p.descrever(p.peek())} dentro do \${...} do template`);
    return x;
  }

  parsePrimario() {
    const t = this.peek();
    switch (t.type) {
      case 'NUM': this.avancar(); return { tipo: 'Numero', raw: t.raw };
      case 'STR': this.avancar(); return { tipo: 'Texto', raw: t.raw };
      case 'TEMPLATE':
        this.avancar();
        return { tipo: 'Template', quasis: t.quasis, exprs: t.exprs.map((e) => this.subExpressao(e)) };
      case 'IDENT':
        this.avancar();
        return { tipo: 'Identificador', nome: t.raw, alias: t.alias, linha: t.linha, coluna: t.coluna };
      case 'KW': return this.parsePrimarioKw(t);
      case 'PUNCT':
        if (t.value === '(') {
          this.avancar();
          const e = this.parseAtribuicao();
          this.exigirPont(')', 'fechando os parênteses');
          return { tipo: 'Paren', expr: e };
        }
        if (t.value === '[') return this.parseArray();
        if (t.value === '{') return this.parseObjeto();
        break;
      default: break;
    }
    this.erro(`esperava uma expressão, mas encontrei ${this.descrever(t)}`);
    return null;
  }

  parsePrimarioKw(t) {
    if (Object.hasOwn(LITERAIS, t.value)) {
      this.avancar();
      return { tipo: 'Literal', js: LITERAIS[t.value] };
    }
    if (t.value === 'bora') {
      this.avancar();
      let nome = null;
      if (this.peek().type === 'IDENT') nome = this.avancar().raw;
      const params = this.parseParams();
      const corpo = this.parseBloco();
      return { tipo: 'FuncaoExpr', nome, params, corpo, linha: t.linha, coluna: t.coluna };
    }
    if (t.value === 'moco') {
      this.avancar();
      return { tipo: 'Json', valor: this.parseJsonValor() };
    }
    if (t.value === 'criatura') return this.parseNovo();
    this.erro(`'${t.raw}' é lexema reservado e não pode aparecer aqui`);
    return null;
  }

  parseArray() {
    this.exigirPont('[');
    const itens = [];
    while (!this.ehPont(']')) {
      itens.push(this.parseAtribuicao());
      if (!this.ehPont(',')) break;
      this.avancar();
    }
    this.exigirPont(']', 'fechando a lista');
    return { tipo: 'Array', itens };
  }

  parseObjeto() {
    this.exigirPont('{');
    const props = [];
    while (!this.ehPont('}')) {
      const k = this.peek();
      if (!['IDENT', 'KW', 'STR', 'NUM'].includes(k.type)) {
        this.erro(`esperava o nome de uma propriedade, mas encontrei ${this.descrever(k)}`);
      }
      this.avancar();
      if (this.ehPont(':')) {
        this.avancar();
        props.push({ chave: k.raw, valor: this.parseAtribuicao(), atalho: false });
      } else if (k.type === 'IDENT' && (this.ehPont(',') || this.ehPont('}'))) {
        props.push({
          chave: k.raw, atalho: true,
          valor: { tipo: 'Identificador', nome: k.raw, alias: k.alias, linha: k.linha, coluna: k.coluna },
        });
      } else {
        this.erro(`esperava ':' depois da propriedade '${k.raw}', mas encontrei ${this.descrever(this.peek())}`);
      }
      if (!this.ehPont(',')) break;
      this.avancar();
    }
    this.exigirPont('}', 'fechando o objeto');
    return { tipo: 'Objeto', props };
  }

  // ---------- subdialeto JSON ----------
  // json_valor = json_objeto | json_lista | TEXTO("...") | NUMERO | com_certeza | aonde | vazio
  parseJsonValor() {
    const t = this.peek();
    if (t.type === 'STR') {
      if (t.raw[0] !== '"') this.erro('no subdialeto JSON o texto usa aspas duplas ("...")');
      this.avancar();
      let valor;
      try { valor = JSON.parse(t.raw); } catch { this.erro('texto inválido no subdialeto JSON', t); }
      return { tipo: 'JStr', valor };
    }
    if (t.type === 'NUM' || (this.ehPont('-') && this.peek(1).type === 'NUM')) {
      const neg = t.type === 'PUNCT';
      if (neg) this.avancar();
      const num = this.avancar();
      if (!RE_NUM_JSON.test(num.raw)) this.erro(`número '${num.raw}' não é válido em JSON`, num);
      return { tipo: 'JNum', valor: neg ? -Number(num.raw) : Number(num.raw) };
    }
    if (t.type === 'KW') {
      if (t.value === 'com_certeza') { this.avancar(); return { tipo: 'JLit', valor: true }; }
      if (t.value === 'aonde') { this.avancar(); return { tipo: 'JLit', valor: false }; }
      if (t.value === 'vazio') { this.avancar(); return { tipo: 'JLit', valor: null }; }
      if (t.value === 'na_pindaiba') this.erro("'na_pindaiba' (undefined) não existe em JSON; use 'vazio'");
    }
    if (this.ehPont('[')) {
      this.avancar();
      const itens = [];
      while (!this.ehPont(']')) {
        itens.push(this.parseJsonValor());
        if (this.ehPont(',')) {
          this.avancar();
          if (this.ehPont(']')) this.erro("vírgula sobrando antes de ']' (JSON não aceita)");
        } else break;
      }
      this.exigirPont(']', 'fechando a lista JSON');
      return { tipo: 'JArr', itens };
    }
    if (this.ehPont('{')) {
      this.avancar();
      const pares = [];
      while (!this.ehPont('}')) {
        const k = this.peek();
        if (k.type !== 'STR' || k.raw[0] !== '"') {
          this.erro(`em JSON a chave é um texto entre aspas duplas, mas encontrei ${this.descrever(k)}`);
        }
        this.avancar();
        this.exigirPont(':', 'depois da chave JSON');
        pares.push([JSON.parse(k.raw), this.parseJsonValor()]);
        if (this.ehPont(',')) {
          this.avancar();
          if (this.ehPont('}')) this.erro("vírgula sobrando antes de '}' (JSON não aceita)");
        } else break;
      }
      this.exigirPont('}', 'fechando o objeto JSON');
      return { tipo: 'JObj', pares };
    }
    this.erro(`${this.descrever(t)} não é permitido no subdialeto JSON`);
    return null;
  }
}

function parsear(tokens) { return new Parser(tokens).parsePrograma(); }

function parsearJson(tokens) {
  const p = new Parser(tokens);
  const v = p.parseJsonValor();
  if (!p.ehFim()) p.erro(`sobrou ${p.descrever(p.peek())} depois do valor JSON`);
  return v;
}

module.exports = { Parser, parsear, parsearJson };
