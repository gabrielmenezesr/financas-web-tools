(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FinancasInflacao = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function round(v, d) {
    const f = Math.pow(10, d);
    return Math.round((Number(v) + Number.EPSILON) * f) / f;
  }

  /**
   * Equação de Fisher e projeção de poder de compra (valor nominal vs. valor real)
   */
  function calcularInflacaoEJuroReal(entrada) {
    const valorInicial = Number(entrada.valorInicial);
    const taxaNominalAnualPct = Number(entrada.taxaNominalAnualPct);
    const inflacaoAnualPct = Number(entrada.inflacaoAnualPct);
    const anos = Number(entrada.anos);

    if (!Number.isFinite(valorInicial) || valorInicial <= 0) {
      throw new RangeError('Valor inicial deve ser maior que zero.');
    }
    if (!Number.isFinite(taxaNominalAnualPct) || taxaNominalAnualPct < 0) {
      throw new RangeError('Taxa nominal anual deve ser maior ou igual a zero.');
    }
    if (!Number.isFinite(inflacaoAnualPct) || inflacaoAnualPct < 0) {
      throw new RangeError('Inflação anual deve ser maior ou igual a zero.');
    }
    if (!Number.isInteger(anos) || anos < 1 || anos > 100) {
      throw new RangeError('Prazo deve ser um inteiro entre 1 e 100 anos.');
    }

    const iNom = taxaNominalAnualPct / 100;
    const pi = inflacaoAnualPct / 100;

    // Equação de Fisher: (1 + r_real) = (1 + i_nom) / (1 + pi)
    const juroRealAnual = (1 + iNom) / (1 + pi) - 1;
    const inflacaoAcumuladaPct = (Math.pow(1 + pi, anos) - 1) * 100;

    const serie = [];
    for (let ano = 0; ano <= anos; ano++) {
      const fatorInf = Math.pow(1 + pi, ano);
      const valorNominal = valorInicial * Math.pow(1 + iNom, ano);
      const valorReal = valorNominal / fatorInf;
      const poderCompraParado = valorInicial / fatorInf;

      serie.push({
        ano,
        valorNominal: round(valorNominal, 2),
        valorReal: round(valorReal, 2),
        poderCompraParado: round(poderCompraParado, 2),
      });
    }

    const ultimo = serie[serie.length - 1];
    const capitalNecessarioManterPoder = round(valorInicial * Math.pow(1 + pi, anos), 2);
    const perdaPoderParadoPct = round((1 - ultimo.poderCompraParado / valorInicial) * 100, 2);

    return {
      juroRealAnualPct: round(juroRealAnual * 100, 2),
      aproximacaoLinearPct: round(taxaNominalAnualPct - inflacaoAnualPct, 2),
      inflacaoAcumuladaPct: round(inflacaoAcumuladaPct, 2),
      valorNominalFinal: ultimo.valorNominal,
      valorRealFinal: ultimo.valorReal,
      ganhoRealReais: round(ultimo.valorReal - valorInicial, 2),
      poderCompraParadoFinal: ultimo.poderCompraParado,
      perdaPoderParadoPct,
      capitalNecessarioManterPoder,
      serie,
    };
  }

  return {
    calcularInflacaoEJuroReal,
  };
});
