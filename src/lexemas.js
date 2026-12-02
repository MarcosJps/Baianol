'use strict';

const normalizar = (s) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Lexemas do baianol#, todos extraídos do Dicionário Baianês
 * (https://acarajeedeliciasdabahia.com.br/dicionario-baianes/).
 * Expressões com mais de uma palavra são escritas com "_" (ex.: "Possa ser" -> possa_ser).
 * O reconhecimento ignora acentos e maiúsculas/minúsculas.
 *
 * [token, entrada no dicionário, significado no dicionário, categoria, equivalente JS, uso]
 */
const TABELA = [
  ['frasco', 'Frasco', 'Qualquer tipo de recipiente de vidro.', 'declaracao', 'let', 'Declara variável (o frasco pode ser esvaziado e reenchido).'],
  ['mealheiro', 'Mealheiro / Meaeiro', 'Cofrinho de dinheiro.', 'declaracao', 'const', 'Declara constante (o cofrinho guarda o valor).'],
  ['bora', 'Bora?', 'Vamos?', 'funcao', 'function', 'Declara função ou expressão de função: "bora soma(a, b) { ... }".'],
  ['de_ca', 'Dê cá', 'Me dê.', 'funcao', 'return', 'Devolve um valor da função: "de_ca resultado;".'],
  ['possa_ser', 'Possa ser', 'Pode ser.', 'controle', 'if', 'Condicional.'],
  ['eu_mesmo_nao', 'Eu mesmo não', 'Eu não.', 'controle', 'else', 'Ramo alternativo da condicional.'],
  ['corropio', 'Corropio', 'Rodopio.', 'controle', 'while', 'Laço enquanto (também fecha o "perainda").'],
  ['paletada', 'Paletada', 'Caminhada longa.', 'controle', 'for', 'Laço com contador ou sobre coleção.'],
  ['de_fulano', 'De fulano', 'Do fulano.', 'controle', 'of', 'Percorre os elementos: "paletada (mealheiro x de_fulano lista)".'],
  ['perainda', 'Perainda', 'Espera aí.', 'controle', 'do', 'Início do laço faça-enquanto.'],
  ['empatar', 'Empatar', 'Perturbar, atrapalhar.', 'controle', 'break', 'Interrompe o laço.'],
  ['passar_batido', 'Passar batido', 'Passar ligeiro, passar sem notar.', 'controle', 'continue', 'Pula para a próxima volta do laço.'],
  ['se_armar', 'Se armar', 'Se dar bem; arranjar uma mulher.', 'excecao', 'try', 'Bloco que tenta executar.'],
  ['se_lenhar', 'Se lenhar', 'Se dar mal.', 'excecao', 'catch', 'Bloco que trata o erro.'],
  ['quando_acaba', 'Quando acaba', 'Além de tudo, além do mais, ainda por cima.', 'excecao', 'finally', 'Bloco que sempre executa no fim.'],
  ['ave_maria', 'Ave Maria!', 'Interjeição pra qualquer situação.', 'excecao', 'throw', 'Lança um erro.'],
  ['criatura', 'Criatura', 'Pessoa, alguém.', 'objeto', 'new', 'Cria instância: "criatura Map()".'],
  ['com_certeza', 'Com certeza', 'Pode crer. (usado sempre como interjeição, respondendo afirmativamente)', 'literal', 'true', 'Valor verdadeiro.'],
  ['aonde', 'Aonde', 'De jeito nenhum.', 'literal', 'false', 'Valor falso.'],
  ['vazio', 'Vazio', 'Livre, disponível.', 'literal', 'null', 'Valor nulo.'],
  ['na_pindaiba', 'Na pindaíba', 'Na pior; sem grana.', 'literal', 'undefined', 'Valor indefinido.'],
  ['moco', 'Mocó', 'Sacola de palha.', 'json', '(literal JSON)', 'Abre o subdialeto JSON: "moco { ... }".'],
  ['trocar_ideias', 'Trocar idéias', 'Conversar.', 'builtin', 'console.log', 'Imprime na tela.'],
  ['enrolar', 'Enrolar', 'Embrulhar.', 'builtin', 'JSON.stringify(v, null, 2)', 'Embrulha um valor em texto JSON.'],
  ['despelar', 'Despelar', 'Descascar a pele queimada de praia.', 'builtin', 'JSON.parse', 'Descasca um texto JSON e devolve o valor.'],
  ['pongar', 'Pongar', 'Pegar carona; embarcar na idéia de alguém.', 'builtin', 'require', 'Pega carona em um módulo do Node.'],
  ['tope', 'Tope', 'Tamanho.', 'propriedade', 'length', 'Propriedade após ponto: "lista.tope".'],
  ['picar', 'Picar', 'Arremessar algo, jogar.', 'propriedade', 'push', 'Método após ponto: "lista.picar(x)".'],
  ['cole', 'Colé', 'E aí?, Tudo bom?', 'estrutura', '(abre o programa)', 'Saudação que abre o programa.'],
  ['morreu_ai', 'Morreu aí', 'Fim de papo.', 'estrutura', '(fecha o programa)', 'Fecha o programa aberto com "cole".'],
  ['num_sabe', 'Num sabe?', 'Sabe?', 'terminador', ';', 'Termina um comando (sinônimo de ";").'],
  ['matracar', 'Matracar', 'Falar mal da vida dos outros.', 'comentario', '//', 'Comentário até o fim da linha.'],
];

const CATEGORIAS_RESERVADAS = new Set([
  'declaracao', 'funcao', 'controle', 'excecao', 'objeto', 'literal', 'json', 'estrutura',
]);

const PALAVRAS_RESERVADAS = {};
const ALIASES = {};
const PROPRIEDADES = {};

for (const [token, original, significado, categoria, js, uso] of TABELA) {
  const info = { token, original, significado, categoria, js, uso };
  if (CATEGORIAS_RESERVADAS.has(categoria)) PALAVRAS_RESERVADAS[token] = info;
  if (categoria === 'builtin') {
    ALIASES[token] = token === 'enrolar' ? '__enrolar' : js;
  }
  if (categoria === 'propriedade') PROPRIEDADES[token] = js;
}

module.exports = { TABELA, PALAVRAS_RESERVADAS, ALIASES, PROPRIEDADES, normalizar };
