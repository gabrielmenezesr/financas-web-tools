'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../js/finance-engine.js');

test('juros compostos sem aporte bate com M = C * (1 + i)^n', () => {
  const res = engine.calcularJurosCompostos({
    principal: 10000,
    aporteMensal: 0,
    taxaMensalPct: 1,
    meses: 12,
  });

  // 10000 * (1.01)^12 = 11268.2503...
  assert.equal(res.totalInvestido, 10000);
  assert.equal(res.montanteFinal, 11268.25);
  assert.equal(res.totalJuros, 1268.25);
  assert.equal(res.montanteSimples, 11200);
  assert.equal(res.diferencaCompostoSimples, 68.25);
  assert.equal(res.serie.length, 13);
});

test('juros compostos com aportes mensais e taxa zero soma apenas capital', () => {
  const res = engine.calcularJurosCompostos({
    principal: 5000,
    aporteMensal: 500,
    taxaMensalPct: 0,
    meses: 10,
  });

  assert.equal(res.totalInvestido, 10000);
  assert.equal(res.montanteFinal, 10000);
  assert.equal(res.totalJuros, 0);
  assert.equal(res.rentabilidadePct, 0);
});

test('conversor de taxas equivalentes: 1% a.m. -> 12,6825% a.a.', () => {
  const res = engine.converterTaxas({
    taxaPct: 1,
    periodoOrigem: 'mensal',
  });

  assert.equal(res.mensalPct, 1);
  assert.equal(res.anualPct, 12.6825);
  assert.equal(res.anualNominalRefPct, 12);
  assert.equal(res.semestralPct, 6.152);
});

test('conversor de taxas equivalentes ida e volta anual -> mensal', () => {
  const res = engine.converterTaxas({
    taxaPct: 12.6825,
    periodoOrigem: 'anual',
  });

  assert.equal(res.mensalPct, 1);
});

test('desconto comercial simples calcula valor líquido e taxa efetiva', () => {
  const res = engine.calcularDescontoComercial({
    valorFace: 10000,
    taxaMensalPct: 3,
    prazoDias: 30,
    despesas: 50,
  });

  // Desconto = 300, despesas = 50 -> custo = 350 -> líquido = 9650
  assert.equal(res.desconto, 300);
  assert.equal(res.custoTotal, 350);
  assert.equal(res.valorLiquido, 9650);
  assert.equal(res.percentualLiquido, 96.5);
  // Efetiva no período = 350 / 9650 = 3.6269%
  assert.equal(res.taxaEfetivaPeriodoPct, 3.6269);
  assert.equal(res.taxaEfetivaMensalPct, 3.6269);
});

test('amortização SAC vs. Price zera saldo devedor e mostra economia do SAC', () => {
  const res = engine.compararAmortizacao({
    valorFinanciado: 120000,
    taxaMensalPct: 1,
    meses: 12,
  });

  // SAC: amortização fixa 10.000; 1ª parcela = 11.200; última = 10.100; total juros = 7.800
  assert.equal(res.sac.primeiraParcela, 11200);
  assert.equal(res.sac.ultimaParcela, 10100);
  assert.equal(res.sac.totalJuros, 7800);
  assert.equal(res.sac.tabela[11].saldoDevedor, 0);

  // Price: parcela fixa ≈ 10.661,85; total juros > SAC
  assert.equal(res.price.primeiraParcela, 10661.85);
  assert.equal(res.price.tabela[11].saldoDevedor, 0);
  assert.ok(res.economiaSac > 0);
});

test('dias úteis no Brasil identifica Sexta-feira Santa (2026-04-03) e Consciência Negra (2026-11-20)', () => {
  const feriados2026 = engine.feriadosNacionaisBrasil(2026);
  const datas = feriados2026.map((f) => f.data);

  // Páscoa 2026 = 05/04/2026 -> Sexta-feira Santa = 03/04/2026
  assert.ok(datas.includes('2026-04-03'));
  assert.ok(datas.includes('2026-11-20'));
  assert.equal(feriados2026.length, 10);

  // Semana santa 2026: seg 30/03 até seg 06/04 = 7 dias corridos
  // Dias contados: ter 31/03 (útil), qua 01/04 (útil), qui 02/04 (útil),
  // sex 03/04 (feriado), sáb 04/04 (fds), dom 05/04 (fds), seg 06/04 (útil) -> 4 dias úteis
  const calc = engine.calcularDiasUteis({
    dataInicial: '2026-03-30',
    dataFinal: '2026-04-06',
    incluirFacultativos: false,
  });

  assert.equal(calc.diasCorridos, 7);
  assert.equal(calc.diasUteis, 4);
  assert.equal(calc.finsDeSemana, 2);
  assert.equal(calc.feriadosEmDiaSemana, 1);
  assert.equal(calc.feriadosNoPeriodo[0].nome, 'Sexta-feira Santa');
});

test('dias úteis com pontos facultativos inclui Carnaval 2026 (16 e 17/02)', () => {
  const calc = engine.calcularDiasUteis({
    dataInicial: '2026-02-13',
    dataFinal: '2026-02-18',
    incluirFacultativos: true,
  });

  // 14 sáb, 15 dom, 16 seg (Carnaval), 17 ter (Carnaval), 18 qua (útil)
  assert.equal(calc.diasCorridos, 5);
  assert.equal(calc.diasUteis, 1);
  assert.equal(calc.feriadosEmDiaSemana, 2);
});

test('validações recusam entradas inválidas', () => {
  assert.throws(() => engine.calcularDescontoComercial({ valorFace: 0, taxaMensalPct: 2, prazoDias: 30 }));
  assert.throws(() => engine.calcularDiasUteis({ dataInicial: '2026-05-10', dataFinal: '2026-05-01' }));
  assert.throws(() => engine.converterTaxas({ taxaPct: 1, periodoOrigem: 'invalido' }));
});
