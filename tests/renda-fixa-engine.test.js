'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const rf = require('../js/renda-fixa-engine.js');

test('Tabela regressiva de IR e IOF retorna faixas oficiais', () => {
  assert.equal(rf.aliquotaIrRegressiva(90), 22.5);
  assert.equal(rf.aliquotaIrRegressiva(180), 22.5);
  assert.equal(rf.aliquotaIrRegressiva(181), 20.0);
  assert.equal(rf.aliquotaIrRegressiva(360), 20.0);
  assert.equal(rf.aliquotaIrRegressiva(500), 17.5);
  assert.equal(rf.aliquotaIrRegressiva(721), 15.0);

  assert.equal(rf.aliquotaIofRegressiva(1), 96);
  assert.equal(rf.aliquotaIofRegressiva(15), 50);
  assert.equal(rf.aliquotaIofRegressiva(29), 3);
  assert.equal(rf.aliquotaIofRegressiva(30), 0);
});

test('Comparador CDB 100% CDI vs LCI 90% CDI em 365 dias: LCI vence (IR 17,5%) e gross-up empata', () => {
  const res = rf.compararCdbLci({
    valorAplicado: 50000,
    prazoDias: 365,
    cdiAnualPct: 12,
    cdbPctCdi: 100,
    lciPctCdi: 90,
  });

  // Em 365 dias: IR = 17,5%, IOF = 0%
  // CDB bruto = 6.000, IR = 1.050, líquido = 4.950 (82,5% do CDI)
  // LCI 90% CDI = 5.400 líquido -> LCI vence por R$ 450,00
  assert.equal(res.aliquotaIrPct, 17.5);
  assert.equal(res.aliquotaIofPct, 0);
  assert.equal(res.cdb.rendimentoBruto, 6000);
  assert.equal(res.cdb.ir, 1050);
  assert.equal(res.cdb.rendimentoLiquido, 4950);
  assert.equal(res.lci.rendimentoLiquido, 5400);
  assert.equal(res.vencedor, 'lci');
  assert.equal(res.vantagemReais, 450);
  assert.equal(res.lciEquivalenteAoCdbPctCdi, 82.5);
  assert.equal(res.cdbEquivalenteALciPctCdi, 109.09);
});

test('Resgate curto (< 30 dias) aplica IOF antes do IR no CDB', () => {
  const res = rf.compararCdbLci({
    valorAplicado: 10000,
    prazoDias: 15,
    cdiAnualPct: 12,
    cdbPctCdi: 100,
    lciPctCdi: 80,
  });

  assert.equal(res.aliquotaIofPct, 50);
  assert.equal(res.aliquotaIrPct, 22.5);
  assert.ok(res.cdb.iof > 0);
  assert.equal(res.vencedor, 'lci');
});

test('Validações recusam entradas inválidas em Renda Fixa', () => {
  assert.throws(() =>
    rf.compararCdbLci({ valorAplicado: 0, prazoDias: 365, cdiAnualPct: 12, cdbPctCdi: 100, lciPctCdi: 90 })
  );
  assert.throws(() =>
    rf.compararCdbLci({ valorAplicado: 1000, prazoDias: 0, cdiAnualPct: 12, cdbPctCdi: 100, lciPctCdi: 90 })
  );
});
