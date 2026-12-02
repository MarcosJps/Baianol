// Código JavaScript gerado pelo transpilador baianol# (baianol# -> JavaScript)
// Origem: exemplos/01-buzu-da-barra.baianol
'use strict';

const PASSAGEM = 5.6;
function custoViagem(passageiros, estudante) {
  let total = PASSAGEM * passageiros;
  if (estudante) {
    total = total / 2;
  }
  return total;
}

function fatorial(n) {
  if (n <= 1) {
    return 1;
  }
  return n * fatorial(n - 1);
}

function ehPrimo(n) {
  if (n < 2) {
    return false;
  }
  let d = 2;
  while (d * d <= n) {
    if (n % d === 0) {
      return false;
    }
    d++;
  }
  return true;
}

console.log("Colé, meu rei! Bem-vindo ao buzu da Barra");
let inteira = custoViagem(3, false);
let meia = custoViagem(3, true);
console.log(`3 passageiros pagando inteira: R$ ${inteira.toFixed(2)}`);
console.log(`3 estudantes pagando meia: R$ ${meia.toFixed(2)}`);
for (let i = 1; i <= 5; i++) {
  console.log(`${i}! = ${fatorial(i)}`);
}
let primos = [];
for (let n = 1; n <= 30; n++) {
  if (n % 2 === 0 && n !== 2) {
    continue;
  }
  if (ehPrimo(n)) {
    primos.push(n);
  } else if (n > 25) {
    break;
  }
}
console.log("Primos encontrados:", primos.join(", "));
console.log("Quantidade de primos:", primos.length);
