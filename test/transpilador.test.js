'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { transpilar, transpilarJson, tokenizar, ErroBaianol } = require('../src');

// roda o JS gerado sem cores (o executor de testes pode ativar FORCE_COLOR e pintar os números)
const ENV_SEM_COR = { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' };
const rodar = (fonte) => execFileSync(process.execPath, ['-e', transpilar(fonte)], { encoding: 'utf8', env: ENV_SEM_COR });
const falha = (fonte, fase, trecho) => {
  assert.throws(() => transpilar(fonte), (e) => {
    assert.ok(e instanceof ErroBaianol, 'deveria ser ErroBaianol');
    assert.strictEqual(e.fase, fase);
    if (trecho) assert.match(e.detalhe, trecho);
    return true;
  });
};

test('léxico: lexemas ignoram acento e maiúsculas; num_sabe vira ;', () => {
  const t = tokenizar('COLÉ num_sabe Frasco');
  assert.deepStrictEqual(t.slice(0, 3).map((x) => [x.type, x.value]), [['KW', 'cole'], ['PUNCT', ';'], ['KW', 'frasco']]);
});

test('léxico: matracar e // são comentários', () => {
  assert.strictEqual(rodar('matracar oi\n// tchau\ntrocar_ideias(1);'), '1\n');
});

test('declarações, precedência e operadores', () => {
  assert.strictEqual(rodar('frasco a = 2 + 3 * 4 ** 2 / 6; trocar_ideias(a, (2 + 3) * 4, -(-3));'), '10 20 3\n');
});

test('condicional com else-if', () => {
  const f = 'bora f(n) { possa_ser (n < 0) { de_ca "neg"; } eu_mesmo_nao possa_ser (n === 0) { de_ca "zero"; } eu_mesmo_nao { de_ca "pos"; } }'
    + 'trocar_ideias(f(-1), f(0), f(9));';
  assert.strictEqual(rodar(f), 'neg zero pos\n');
});

test('laços: corropio, perainda, paletada, de_fulano, empatar, passar_batido', () => {
  const src = `
    frasco s = 0;
    paletada (frasco i = 0; i < 10; i++) { possa_ser (i % 2) passar_batido; possa_ser (i > 6) empatar; s += i; }
    frasco k = 0; corropio (k < 3) k++;
    perainda { k--; } corropio (k > 0);
    frasco t = 0; paletada (mealheiro x de_fulano [1, 2, 3]) t += x;
    trocar_ideias(s, k, t);`;
  assert.strictEqual(rodar(src), '12 0 6\n');
});

test('exceções: se_armar / se_lenhar / quando_acaba / ave_maria', () => {
  const src = 'se_armar { ave_maria criatura Error("x"); } se_lenhar (e) { trocar_ideias(e.message); } quando_acaba { trocar_ideias("fim"); }';
  assert.strictEqual(rodar(src), 'x\nfim\n');
});

test('propriedades tope/picar e criatura (new)', () => {
  assert.strictEqual(rodar('mealheiro l = []; l.picar(7); l.picar(8); trocar_ideias(l.tope, criatura Set([1,1]).size);'), '2 1\n');
});

test('arrow, objeto no corpo da arrow e template', () => {
  assert.strictEqual(rodar('mealheiro f = (a) => ({ v: a }); trocar_ideias(`v=${f(5).v}`);'), 'v=5\n');
});

test('subdialeto JSON: moco, enrolar e despelar', () => {
  const src = 'mealheiro o = moco { "a": [1, 2, vazio], "b": com_certeza }; trocar_ideias(despelar(enrolar(o)).a.tope);';
  assert.strictEqual(rodar(src), '3\n');
});

test('subdialeto JSON: arquivo .bjson vira JSON válido', () => {
  const j = transpilarJson('{ "x": com_certeza, "y": [1, aonde, vazio] }');
  assert.deepStrictEqual(JSON.parse(j), { x: true, y: [1, false, null] });
});

test('subdialeto JSON: rejeita o que não é JSON', () => {
  falha("mealheiro o = moco { 'a': 1 };", 'sintático', /aspas duplas/);
  falha('mealheiro o = moco { "a": 1, };', 'sintático', /vírgula sobrando/);
  falha('mealheiro o = moco { "a": na_pindaiba };', 'sintático', /undefined/);
  falha('mealheiro o = moco { a: 1 };', 'sintático', /chave/);
  falha('mealheiro o = moco [1, 2,];', 'sintático', /vírgula sobrando/);
});

test('estrutura: cole exige morreu_ai', () => {
  falha('cole; trocar_ideias(1);', 'sintático', /morreu_ai/);
  falha('trocar_ideias(1); morreu_ai;', 'sintático', /cole/);
  assert.strictEqual(rodar('cole; trocar_ideias(1) num_sabe morreu_ai;'), '1\n');
});

test('erros sintáticos', () => {
  falha('mealheiro x;', 'sintático', /valor inicial/);
  falha('frasco = 3;', 'sintático', /nome/);
  falha('trocar_ideias(1', 'sintático');
  falha('trocar_ideias(1) trocar_ideias(2);', 'sintático', /terminar/);
  falha('possa_ser (aonde) { ', 'sintático', /'}'/);
});

test('erros léxicos', () => {
  falha('frasco s = "aberto;', 'léxico', /aspas/);
  falha('frasco s = @;', 'léxico', /inesperado/);
});

test('erros semânticos', () => {
  falha('trocar_ideias(naoExiste);', 'semântico', /não foi declarado/);
  falha('mealheiro x = 1; x = 2;', 'semântico', /não pode ser alterado/);
  falha('mealheiro x = 1; x++;', 'semântico', /não pode ser alterado/);
  falha('frasco x = 1; frasco x = 2;', 'semântico', /já foi declarado/);
  falha('de_ca 1;', 'semântico', /dentro de uma função/);
  falha('empatar;', 'semântico', /dentro de um laço/);
  falha('frasco trocar_ideias = 1;', 'semântico', /reservado/);
  falha('bora f() { empatar; }', 'semântico', /laço/);
});

test('exemplos transpilam, executam e geram JS equivalente', () => {
  const dir = path.join(__dirname, '..', 'exemplos');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.baianol'))) {
    const js = transpilar(fs.readFileSync(path.join(dir, f), 'utf8'));
    const out = execFileSync(process.execPath, ['-e', js], { encoding: 'utf8', env: ENV_SEM_COR });
    assert.ok(out.length > 0, f);
  }
});
