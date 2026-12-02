'use strict';
// Transpila todos os exemplos para a pasta saida/
const fs = require('fs');
const path = require('path');
const { transpilar, transpilarJson } = require('../src');

const dirEx = path.join(__dirname, '..', 'exemplos');
const dirSaida = path.join(__dirname, '..', 'saida');
fs.mkdirSync(dirSaida, { recursive: true });

for (const f of fs.readdirSync(dirEx).sort()) {
  const fonte = fs.readFileSync(path.join(dirEx, f), 'utf8');
  const ext = path.extname(f);
  const base = path.basename(f, ext);
  if (ext === '.baianol') {
    fs.writeFileSync(path.join(dirSaida, `${base}.js`), transpilar(fonte, { origem: `exemplos/${f}` }));
    console.log(`${f} -> saida/${base}.js`);
  } else if (ext === '.bjson') {
    fs.writeFileSync(path.join(dirSaida, `${base}.json`), transpilarJson(fonte));
    console.log(`${f} -> saida/${base}.json`);
  }
}
