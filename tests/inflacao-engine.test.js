'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inf = require('../js/inflacao-engine.js');

test('Equação de Fisher calcula juro real exato e corrosão do poder de compra', () => {
  const res = inf.calcularInflacaoEJuroReal({
    valorInicial: 100000,
    taxaNominalAnualPct: 12,
    inflacaoAnualPct: 5,
    anos: 10,
  });

  // Fisher: (1.12 / 1.05) - 1 = 0.066666... -> 6,67% a.a. (não 7,00%)
  assert.equal(res.juroRealAnualPct, 6.67);
  assert.equal(res.aproximacaoLinearPct, 7);
  assert.equal(res.serie.length, 11);
  assert.ok(res.valorRealFinal < res.valorNominalFinal);
  assert.ok(res.valorRealFinal > 100000);
  assert.ok(res.poderCompraParadoFinal < 100000);
  assert.ok(res.capitalNecessarioManterPoder > 160000);
});

test('Quando taxa nominal iguala inflação, juro real é 0% e valor real permanece constante', () => {
  const res = inf.calcularInflacaoEJuroReal({
    valorInicial: 50000,
    taxaNominalAnualPct: 6,
    inflacaoAnualPct: 6,
    anos: 5,
  });

  assert.equal(res.juroRealAnualPct, 0);
  assert.equal(res.valorRealFinal, 50000);
  assert.equal(res.ganhoRealReais, 0);
});

test('Validações recusam entradas inválidas em Inflação', () => {
  assert.throws(() =>
    inf.calcularInflacaoEJuroReal({ valorInicial: 0, taxaNominalAnualPct: 10, inflacaoAnualPct: 5, anos: 5 })
  );
  assert.throws(() =>
    inf.calcularInflacaoEJuroReal({ valorInicial: 1000, taxaNominalAnualPct: 10, inflacaoAnualPct: 5, anos: 0 })
  );
});
