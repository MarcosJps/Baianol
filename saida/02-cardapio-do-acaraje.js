// Código JavaScript gerado pelo transpilador baianol# (baianol# -> JavaScript)
// Origem: exemplos/02-cardapio-do-acaraje.baianol
'use strict';

const __enrolar = (valor) => JSON.stringify(valor, null, 2);

const cardapio = {
  "baiana": "Dona Dalva",
  "ponto": "Rio Vermelho",
  "aberto": true,
  "desconto": null,
  "itens": [
    {
      "nome": "Acarajé",
      "preco": 8.5,
      "pimenta": true
    },
    {
      "nome": "Abará",
      "preco": 7,
      "pimenta": false
    },
    {
      "nome": "Bolinho de estudante",
      "preco": 3.5,
      "pimenta": false
    }
  ]
};
const texto = __enrolar(cardapio);
console.log(texto);
const copia = JSON.parse(texto);
console.log(`Ponto da ${copia.baiana}: ${copia.ponto}`);
let total = 0;
for (const item of copia.itens) {
  total += item.preco;
  if (item.pimenta) {
    console.log(`${item.nome} vem com pimenta`);
  } else {
    console.log(`${item.nome} sem pimenta`);
  }
}
console.log("Total do pedido completo: R$", total.toFixed(2));
const semPimenta = copia.itens.filter((i) => !i.pimenta).map((i) => i.nome);
console.log("Sem pimenta:", semPimenta.join(" e "));
const maisBarato = copia.itens.reduce((menor, i) => i.preco < menor.preco ? i : menor, copia.itens[0]);
console.log(`Mais barato: ${maisBarato.nome} (R$ ${maisBarato.preco})`);
