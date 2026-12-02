// Código JavaScript gerado pelo transpilador baianol# (baianol# -> JavaScript)
// Origem: exemplos/03-fila-do-pelourinho.baianol
'use strict';

const caminho = require("path");
console.log("Arquivo:", caminho.basename("/home/baiano/acaraje.txt"));
function criarFila(nome) {
  let pessoas = [];
  return {
    nome,
    entrar: function (quem) {
      pessoas.push(quem);
      return pessoas.length;
    },
    atender: function () {
      if (pessoas.length === 0) {
        throw new Error("Aff! A fila de " + nome + " está vazia");
      }
      return pessoas.shift();
    },
    tamanho: () => pessoas.length
  };
}

const fila = criarFila("acarajé");
fila.entrar("Mainha");
fila.entrar("Painho");
console.log(`Na fila de ${fila.nome}: ${fila.tamanho()} pessoas`);
let rodada = 0;
do {
  rodada++;
  try {
    console.log(`Rodada ${rodada}: atendendo ${fila.atender()}`);
  } catch (erro) {
    console.log(`Rodada ${rodada}: ${erro.message}`);
  } finally {
    console.log(`  fim da rodada ${rodada}`);
  }
} while (rodada < 3);
const vendidos = new Set(["acarajé", "abará", "acarajé"]);
console.log("Itens diferentes vendidos:", vendidos.size);
function dividir(a, b) {
  if (b === 0) {
    throw new Error("Ôxe! Não dá pra dividir por zero");
  }
  return a / b;
}

try {
  console.log("10 / 4 =", dividir(10, 4));
  console.log("10 / 0 =", dividir(10, 0));
} catch (erro) {
  console.log("Deu ruim:", erro.message);
}
