'use strict';

function jsonParaValor(no) {
  switch (no.tipo) {
    case 'JObj': {
      const o = Object.create(null);
      for (const [k, v] of no.pares) o[k] = jsonParaValor(v);
      return o;
    }
    case 'JArr': return no.itens.map(jsonParaValor);
    default: return no.valor; // JStr, JNum, JLit
  }
}

// primeiro nó "à esquerda" de uma expressão (para decidir se o comando precisa de parênteses)
function maisAEsquerda(n) {
  for (;;) {
    switch (n.tipo) {
      case 'Binario': n = n.esq; break;
      case 'Membro': n = n.objeto; break;
      case 'Chamada': n = n.callee; break;
      case 'Atribuicao': n = n.alvo; break;
      case 'Posfixo': n = n.arg; break;
      case 'Condicional': n = n.teste; break;
      default: return n;
    }
  }
}
function comecaComChaveOuFuncao(n) {
  const e = maisAEsquerda(n);
  return e.tipo === 'Objeto' || e.tipo === 'FuncaoExpr' || (e.tipo === 'Json' && e.valor.tipo === 'JObj');
}

class Gerador {
  constructor(opcoes = {}) {
    this.opcoes = opcoes;
    this.nivel = 0;
    this.usaEnrolar = false;
  }

  indent(n = this.nivel) { return '  '.repeat(n); }

  gerarPrograma(ast) {
    const corpo = this.lista(ast.corpo);
    let cab = '// Código JavaScript gerado pelo transpilador baianol# (baianol# -> JavaScript)\n';
    if (this.opcoes.origem) cab += `// Origem: ${this.opcoes.origem}\n`;
    cab += "'use strict';\n";
    if (this.usaEnrolar) cab += '\nconst __enrolar = (valor) => JSON.stringify(valor, null, 2);\n';
    return `${cab}\n${corpo}\n`;
  }

  // gera uma sequência de comandos no nível atual
  lista(stmts) {
    const linhas = [];
    stmts.forEach((s, i) => {
      linhas.push(this.indent() + this.stmt(s));
      if (s.tipo === 'FuncaoDecl' && i < stmts.length - 1) linhas.push('');
    });
    return linhas.join('\n');
  }

  bloco(n) {
    if (n.corpo.length === 0) return '{}';
    this.nivel++;
    const interno = this.lista(n.corpo);
    this.nivel--;
    return `{\n${interno}\n${this.indent()}}`;
  }

  corpo(s) { return s.tipo === 'Bloco' ? this.bloco(s) : this.bloco({ corpo: [s] }); }

  decl(s) {
    const itens = s.itens.map((it) => (it.init ? `${it.nome} = ${this.expr(it.init)}` : it.nome));
    return `${s.kind} ${itens.join(', ')}`;
  }

  params(ps) {
    return ps.map((p) => (p.padrao ? `${p.nome} = ${this.expr(p.padrao)}` : p.nome)).join(', ');
  }

  se(s) {
    let out = `if (${this.expr(s.teste)}) ${this.corpo(s.entao)}`;
    if (s.senao) out += ` else ${s.senao.tipo === 'Se' ? this.se(s.senao) : this.corpo(s.senao)}`;
    return out;
  }

  stmt(s) {
    switch (s.tipo) {
      case 'Vazio': return ';';
      case 'Bloco': return this.bloco(s);
      case 'Decl': return `${this.decl(s)};`;
      case 'FuncaoDecl': return `function ${s.nome}(${this.params(s.params)}) ${this.bloco(s.corpo)}`;
      case 'Retorno': return s.arg ? `return ${this.expr(s.arg)};` : 'return;';
      case 'Se': return this.se(s);
      case 'Enquanto': return `while (${this.expr(s.teste)}) ${this.corpo(s.corpo)}`;
      case 'FacaEnquanto': return `do ${this.corpo(s.corpo)} while (${this.expr(s.teste)});`;
      case 'Para': {
        const init = !s.init ? '' : s.init.tipo === 'Decl' ? this.decl(s.init) : this.expr(s.init);
        const teste = s.teste ? this.expr(s.teste) : '';
        const update = s.update ? this.expr(s.update) : '';
        return `for (${init}; ${teste}; ${update}) ${this.corpo(s.corpo)}`;
      }
      case 'ParaDe': return `for (${s.kind} ${s.nome} of ${this.expr(s.iteravel)}) ${this.corpo(s.corpo)}`;
      case 'Quebra': return 'break;';
      case 'Continua': return 'continue;';
      case 'Tentar': {
        let out = `try ${this.bloco(s.bloco)}`;
        if (s.captura) out += ` catch${s.param ? ` (${s.param})` : ''} ${this.bloco(s.captura)}`;
        if (s.finalmente) out += ` finally ${this.bloco(s.finalmente)}`;
        return out;
      }
      case 'Lancar': return `throw ${this.expr(s.arg)};`;
      case 'ExprStmt': {
        const e = this.expr(s.expr);
        return comecaComChaveOuFuncao(s.expr) ? `(${e});` : `${e};`;
      }
      default: throw new Error(`comando desconhecido: ${s.tipo}`);
    }
  }

  // junta itens de lista/objeto em uma linha ou em várias, conforme o tamanho
  agrupar(abre, fecha, itens) {
    if (itens.length === 0) return `${abre}${fecha}`;
    const linha = abre === '{' ? `{ ${itens.join(', ')} }` : `${abre}${itens.join(', ')}${fecha}`;
    if (linha.length <= 72 && !linha.includes('\n')) return linha;
    const ind = this.indent(this.nivel + 1);
    return `${abre}\n${itens.map((i) => ind + i).join(',\n')}\n${this.indent()}${fecha}`;
  }

  expr(n) {
    switch (n.tipo) {
      case 'Numero':
      case 'Texto': return n.raw;
      case 'Template':
        return '`' + n.quasis.map((q, i) => q + (i < n.exprs.length ? '${' + this.expr(n.exprs[i]) + '}' : '')).join('') + '`';
      case 'Identificador':
        if (n.alias) {
          if (n.alias === '__enrolar') this.usaEnrolar = true;
          return n.alias;
        }
        return n.nome;
      case 'Literal': return n.js;
      case 'Paren': return `(${this.expr(n.expr)})`;
      case 'Array': {
        this.nivel++;
        const itens = n.itens.map((i) => this.expr(i));
        this.nivel--;
        return this.agrupar('[', ']', itens);
      }
      case 'Objeto': {
        this.nivel++;
        const itens = n.props.map((p) => (p.atalho ? p.chave : `${p.chave}: ${this.expr(p.valor)}`));
        this.nivel--;
        return this.agrupar('{', '}', itens);
      }
      case 'Json': {
        const valor = jsonParaValor(n.valor);
        const compacto = JSON.stringify(valor);
        if (compacto.length <= 60) return compacto;
        return JSON.stringify(valor, null, 2).split('\n').join('\n' + this.indent());
      }
      case 'Unario': {
        const a = this.expr(n.arg);
        const sep = (n.op[0] === '+' || n.op[0] === '-') && a[0] === n.op[0] ? ' ' : '';
        return `${n.op}${sep}${a}`;
      }
      case 'Posfixo': return `${this.expr(n.arg)}${n.op}`;
      case 'Binario': return `${this.expr(n.esq)} ${n.op} ${this.expr(n.dir)}`;
      case 'Condicional': return `${this.expr(n.teste)} ? ${this.expr(n.a)} : ${this.expr(n.b)}`;
      case 'Atribuicao': return `${this.expr(n.alvo)} ${n.op} ${this.expr(n.valor)}`;
      case 'Membro':
        return n.computado
          ? `${this.expr(n.objeto)}[${this.expr(n.propriedade)}]`
          : `${this.expr(n.objeto)}.${n.propriedade}`;
      case 'Chamada': return `${this.expr(n.callee)}(${n.args.map((a) => this.expr(a)).join(', ')})`;
      case 'Novo': return `new ${this.expr(n.callee)}(${n.args.map((a) => this.expr(a)).join(', ')})`;
      case 'FuncaoExpr':
        return `function ${n.nome ? n.nome : ''}(${this.params(n.params)}) ${this.bloco(n.corpo)}`.replace('function (', 'function (');
      case 'Arrow': {
        const ps = `(${this.params(n.params)})`;
        if (n.corpo.tipo === 'Bloco') return `${ps} => ${this.bloco(n.corpo)}`;
        const c = this.expr(n.corpo);
        return comecaComChaveOuFuncao(n.corpo) && maisAEsquerda(n.corpo).tipo !== 'FuncaoExpr'
          ? `${ps} => (${c})` : `${ps} => ${c}`;
      }
      default: throw new Error(`expressão desconhecida: ${n.tipo}`);
    }
  }
}

function gerar(ast, opcoes = {}) {
  return new Gerador(opcoes).gerarPrograma(ast);
}

function gerarJson(no) {
  return JSON.stringify(jsonParaValor(no), null, 2) + '\n';
}

module.exports = { gerar, gerarJson, jsonParaValor };
