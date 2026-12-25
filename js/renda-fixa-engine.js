(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FinancasRendaFixa = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Tabela regressiva oficial de IOF sobre rendimento (dias 1 a 29)
  const TABELA_IOF_PCT = [
    96, 93, 90, 86, 83, 80, 76, 73, 70, 66,
    63, 60, 56, 53, 50, 46, 43, 40, 36, 33,
    30, 26, 23, 20, 16, 13, 10, 6, 3,
  ];

  function round(v, d) {
    const f = Math.pow(10, d);
    return Math.round((Number(v) + Number.EPSILON) * f) / f;
  }

  function aliquotaIrRegressiva(prazoDias) {
    const d = Number(prazoDias);
    if (!Number.isInteger(d) || d < 1) {
      throw new RangeError('Prazo em dias deve ser um inteiro maior que zero.');
    }
    if (d <= 180) return 22.5;
    if (d <= 360) return 20.0;
    if (d <= 720) return 17.5;
    return 15.0;
  }

  function aliquotaIofRegressiva(prazoDias) {
    const d = Number(prazoDias);
    if (!Number.isInteger(d) || d < 1) {
      throw new RangeError('Prazo em dias deve ser um inteiro maior que zero.');
    }
    if (d >= 30) return 0;
    return TABELA_IOF_PCT[d - 1];
  }

  function compararCdbLci(entrada) {
    const valorAplicado = Number(entrada.valorAplicado);
    const prazoDias = Number(entrada.prazoDias);
    const cdiAnualPct = Number(entrada.cdiAnualPct);
    const cdbPctCdi = Number(entrada.cdbPctCdi);
    const lciPctCdi = Number(entrada.lciPctCdi);

    if (!Number.isFinite(valorAplicado) || valorAplicado <= 0) {
      throw new RangeError('Valor aplicado deve ser maior que zero.');
    }
    if (!Number.isInteger(prazoDias) || prazoDias < 1 || prazoDias > 7300) {
      throw new RangeError('Prazo deve ser um número inteiro entre 1 e 7.300 dias.');
    }
    if (!Number.isFinite(cdiAnualPct) || cdiAnualPct <= 0) {
      throw new RangeError('Taxa CDI anual deve ser maior que zero.');
    }
    if (!Number.isFinite(cdbPctCdi) || cdbPctCdi < 0 || !Number.isFinite(lciPctCdi) || lciPctCdi < 0) {
      throw new RangeError('Os percentuais do CDI devem ser maiores ou iguais a zero.');
    }

    const aliqIrPct = aliquotaIrRegressiva(prazoDias);
    const aliqIofPct = aliquotaIofRegressiva(prazoDias);
    const aliqIr = aliqIrPct / 100;
    const aliqIof = aliqIofPct / 100;

    const cdiAnual = cdiAnualPct / 100;
    const taxaAnualCdb = cdiAnual * (cdbPctCdi / 100);
    const taxaAnualLci = cdiAnual * (lciPctCdi / 100);
    const anos = prazoDias / 365;

    // CDB (tributado: IOF se < 30d + IR regressivo sobre o rendimento líquido de IOF)
    const fatorCdb = Math.pow(1 + taxaAnualCdb, anos);
    const rendimentoBrutoCdb = valorAplicado * (fatorCdb - 1);
    const iofCdb = rendimentoBrutoCdb * aliqIof;
    const irCdb = (rendimentoBrutoCdb - iofCdb) * aliqIr;
    const rendimentoLiquidoCdb = rendimentoBrutoCdb - iofCdb - irCdb;
    const montanteLiquidoCdb = valorAplicado + rendimentoLiquidoCdb;
    const taxaLiquidaAnualCdbPct = (Math.pow(montanteLiquidoCdb / valorAplicado, 1 / anos) - 1) * 100;

    // LCI / LCA (isento de IR e IOF para pessoa física)
    const fatorLci = Math.pow(1 + taxaAnualLci, anos);
    const rendimentoLiquidoLci = valorAplicado * (fatorLci - 1);
    const montanteLiquidoLci = valorAplicado + rendimentoLiquidoLci;
    const taxaLiquidaAnualLciPct = taxaAnualLci * 100;

    // Equivalência exata (Gross-up composto)
    const retencaoLiquida = (1 - aliqIof) * (1 - aliqIr);
    const lciEquivalentePctCdi =
      retencaoLiquida > 0
        ? ((Math.pow(1 + (fatorCdb - 1) * retencaoLiquida, 1 / anos) - 1) / cdiAnual) * 100
        : 0;

    const cdbEquivalentePctCdi =
      retencaoLiquida > 0
        ? ((Math.pow(1 + (fatorLci - 1) / retencaoLiquida, 1 / anos) - 1) / cdiAnual) * 100
        : 0;

    const diferencaLiquida = round(montanteLiquidoLci - montanteLiquidoCdb, 2);
    const vencedor =
      Math.abs(diferencaLiquida) < 0.01 ? 'empate' : diferencaLiquida > 0 ? 'lci' : 'cdb';

    return {
      prazoDias,
      aliquotaIrPct: aliqIrPct,
      aliquotaIofPct: aliqIofPct,
      cdb: {
        pctCdi: cdbPctCdi,
        taxaBrutaAnualPct: round(taxaAnualCdb * 100, 2),
        taxaLiquidaAnualPct: round(taxaLiquidaAnualCdbPct, 2),
        rendimentoBruto: round(rendimentoBrutoCdb, 2),
        iof: round(iofCdb, 2),
        ir: round(irCdb, 2),
        rendimentoLiquido: round(rendimentoLiquidoCdb, 2),
        montanteLiquido: round(montanteLiquidoCdb, 2),
      },
      lci: {
        pctCdi: lciPctCdi,
        taxaLiquidaAnualPct: round(taxaLiquidaAnualLciPct, 2),
        rendimentoLiquido: round(rendimentoLiquidoLci, 2),
        montanteLiquido: round(montanteLiquidoLci, 2),
      },
      vencedor,
      vantagemReais: round(Math.abs(montanteLiquidoLci - montanteLiquidoCdb), 2),
      lciEquivalenteAoCdbPctCdi: round(lciEquivalentePctCdi, 2),
      cdbEquivalenteALciPctCdi: round(cdbEquivalentePctCdi, 2),
    };
  }

  return {
    aliquotaIrRegressiva,
    aliquotaIofRegressiva,
    compararCdbLci,
  };
});
