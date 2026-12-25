(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.FinancasEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function round(value, decimals) {
    const factor = Math.pow(10, decimals);
    return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
  }

  function round2(value) {
    return round(value, 2);
  }

  function round4(value) {
    return round(value, 4);
  }

  function assertFinitePositiveOrZero(value, nome) {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
      throw new RangeError(`${nome} deve ser um número válido maior ou igual a zero.`);
    }
    return num;
  }

  function assertPositiveInteger(value, nome, max) {
    const num = Number(value);
    if (!Number.isInteger(num) || num < 1 || (max && num > max)) {
      throw new RangeError(
        max
          ? `${nome} deve ser um número inteiro entre 1 e ${max}.`
          : `${nome} deve ser um número inteiro maior que zero.`
      );
    }
    return num;
  }

  /**
   * 1. Juros Compostos vs. Juros Simples (com aportes mensais)
   */
  function calcularJurosCompostos(entrada) {
    const principal = assertFinitePositiveOrZero(entrada.principal, 'Valor inicial');
    const aporteMensal = assertFinitePositiveOrZero(entrada.aporteMensal || 0, 'Aporte mensal');
    const taxaMensalPct = assertFinitePositiveOrZero(entrada.taxaMensalPct, 'Taxa mensal');
    const meses = assertPositiveInteger(entrada.meses, 'Prazo em meses', 1200);

    const i = taxaMensalPct / 100;
    let saldoComposto = principal;
    let totalInvestido = principal;
    let jurosSimplesAcum = 0;

    const serie = [
      {
        mes: 0,
        investido: round2(principal),
        saldoComposto: round2(principal),
        saldoSimples: round2(principal),
        jurosAcumulados: 0,
      },
    ];

    for (let mes = 1; mes <= meses; mes++) {
      // Juros compostos sobre o saldo do início do período + aporte no fim do período
      const jurosMesComposto = saldoComposto * i;
      saldoComposto = saldoComposto + jurosMesComposto + aporteMensal;

      // Juros simples sobre o capital acumulado até o início do período
      jurosSimplesAcum += totalInvestido * i;
      totalInvestido += aporteMensal;

      const saldoSimples = totalInvestido + jurosSimplesAcum;
      serie.push({
        mes,
        investido: round2(totalInvestido),
        saldoComposto: round2(saldoComposto),
        saldoSimples: round2(saldoSimples),
        jurosAcumulados: round2(saldoComposto - totalInvestido),
      });
    }

    const montanteFinal = round2(saldoComposto);
    const investidoFinal = round2(totalInvestido);
    const totalJuros = round2(montanteFinal - investidoFinal);
    const montanteSimples = round2(totalInvestido + jurosSimplesAcum);
    const diferencaCompostoSimples = round2(montanteFinal - montanteSimples);
    const rentabilidadePct = investidoFinal > 0 ? round2((totalJuros / investidoFinal) * 100) : 0;

    return {
      totalInvestido: investidoFinal,
      totalJuros,
      montanteFinal,
      rentabilidadePct,
      montanteSimples,
      diferencaCompostoSimples,
      serie,
    };
  }

  /**
   * 2. Conversor de Taxas Equivalentes (capitalização composta + referência nominal)
   */
  function converterTaxas(entrada) {
    const taxaPct = assertFinitePositiveOrZero(entrada.taxaPct, 'Taxa');
    const periodoOrigem = String(entrada.periodoOrigem || 'mensal');
    const r = taxaPct / 100;

    let taxaAnual;
    switch (periodoOrigem) {
      case 'diaria360':
        taxaAnual = Math.pow(1 + r, 360) - 1;
        break;
      case 'diaria252':
        taxaAnual = Math.pow(1 + r, 252) - 1;
        break;
      case 'mensal':
        taxaAnual = Math.pow(1 + r, 12) - 1;
        break;
      case 'trimestral':
        taxaAnual = Math.pow(1 + r, 4) - 1;
        break;
      case 'semestral':
        taxaAnual = Math.pow(1 + r, 2) - 1;
        break;
      case 'anual':
        taxaAnual = r;
        break;
      default:
        throw new RangeError(`Período de origem inválido: ${periodoOrigem}.`);
    }

    const fatorAnual = 1 + taxaAnual;
    const mensal = (Math.pow(fatorAnual, 1 / 12) - 1) * 100;

    return {
      origem: periodoOrigem,
      taxaOrigemPct: round4(taxaPct),
      diaria360Pct: round4((Math.pow(fatorAnual, 1 / 360) - 1) * 100),
      diaria252Pct: round4((Math.pow(fatorAnual, 1 / 252) - 1) * 100),
      mensalPct: round4(mensal),
      trimestralPct: round4((Math.pow(fatorAnual, 1 / 4) - 1) * 100),
      semestralPct: round4((Math.pow(fatorAnual, 1 / 2) - 1) * 100),
      anualPct: round4(taxaAnual * 100),
      anualNominalRefPct: round4(mensal * 12),
    };
  }

  /**
   * 3. Simulador de Desconto Comercial Simples (desconto por fora)
   */
  function calcularDescontoComercial(entrada) {
    const valorFace = assertFinitePositiveOrZero(entrada.valorFace, 'Valor de face');
    if (valorFace <= 0) {
      throw new RangeError('Valor de face deve ser maior que zero.');
    }
    const taxaMensalPct = assertFinitePositiveOrZero(entrada.taxaMensalPct, 'Taxa mensal');
    const prazoDias = assertPositiveInteger(entrada.prazoDias, 'Prazo em dias', 3650);
    const despesas = assertFinitePositiveOrZero(entrada.despesas || 0, 'Despesas');

    const taxaPeriodo = (taxaMensalPct / 100) * (prazoDias / 30);
    const desconto = round2(valorFace * taxaPeriodo);
    const custoTotal = round2(desconto + despesas);
    const valorLiquido = round2(valorFace - custoTotal);

    let taxaEfetivaPeriodoPct = 0;
    let taxaEfetivaMensalPct = 0;
    let taxaEfetivaAnualPct = 0;

    if (valorLiquido > 0) {
      taxaEfetivaPeriodoPct = round4((custoTotal / valorLiquido) * 100);
      taxaEfetivaMensalPct = round4((Math.pow(valorFace / valorLiquido, 30 / prazoDias) - 1) * 100);
      taxaEfetivaAnualPct = round4((Math.pow(valorFace / valorLiquido, 360 / prazoDias) - 1) * 100);
    }

    return {
      valorFace: round2(valorFace),
      taxaPeriodoPct: round4(taxaPeriodo * 100),
      desconto,
      despesas: round2(despesas),
      custoTotal,
      valorLiquido,
      percentualLiquido: round2((valorLiquido / valorFace) * 100),
      taxaEfetivaPeriodoPct,
      taxaEfetivaMensalPct,
      taxaEfetivaAnualPct,
    };
  }

  /**
   * 4. Comparador de Amortização: SAC vs. Price
   */
  function compararAmortizacao(entrada) {
    const valorFinanciado = assertFinitePositiveOrZero(entrada.valorFinanciado, 'Valor financiado');
    if (valorFinanciado <= 0) {
      throw new RangeError('Valor financiado deve ser maior que zero.');
    }
    const taxaMensalPct = assertFinitePositiveOrZero(entrada.taxaMensalPct, 'Taxa mensal');
    const meses = assertPositiveInteger(entrada.meses, 'Prazo em meses', 600);

    const i = taxaMensalPct / 100;

    // SAC
    const sacTabela = [];
    const amortizacaoSac = valorFinanciado / meses;
    let saldoSac = valorFinanciado;
    let totalJurosSac = 0;
    let totalPagoSac = 0;

    for (let mes = 1; mes <= meses; mes++) {
      const juros = saldoSac * i;
      const parcela = amortizacaoSac + juros;
      saldoSac = Math.max(0, saldoSac - amortizacaoSac);
      totalJurosSac += juros;
      totalPagoSac += parcela;

      sacTabela.push({
        mes,
        parcela: round2(parcela),
        amortizacao: round2(amortizacaoSac),
        juros: round2(juros),
        saldoDevedor: mes === meses ? 0 : round2(saldoSac),
      });
    }

    // Price
    const priceTabela = [];
    const parcelaPrice =
      i === 0
        ? valorFinanciado / meses
        : valorFinanciado * ((i * Math.pow(1 + i, meses)) / (Math.pow(1 + i, meses) - 1));

    let saldoPrice = valorFinanciado;
    let totalJurosPrice = 0;
    let totalPagoPrice = 0;

    for (let mes = 1; mes <= meses; mes++) {
      const juros = saldoPrice * i;
      const amortizacao = mes === meses ? saldoPrice : parcelaPrice - juros;
      const parcela = mes === meses ? amortizacao + juros : parcelaPrice;
      saldoPrice = Math.max(0, saldoPrice - amortizacao);
      totalJurosPrice += juros;
      totalPagoPrice += parcela;

      priceTabela.push({
        mes,
        parcela: round2(parcela),
        amortizacao: round2(amortizacao),
        juros: round2(juros),
        saldoDevedor: mes === meses ? 0 : round2(saldoPrice),
      });
    }

    const totalJurosSacR = round2(totalJurosSac);
    const totalJurosPriceR = round2(totalJurosPrice);

    return {
      sac: {
        primeiraParcela: sacTabela[0].parcela,
        ultimaParcela: sacTabela[sacTabela.length - 1].parcela,
        totalJuros: totalJurosSacR,
        totalPago: round2(totalPagoSac),
        tabela: sacTabela,
      },
      price: {
        primeiraParcela: priceTabela[0].parcela,
        ultimaParcela: priceTabela[priceTabela.length - 1].parcela,
        totalJuros: totalJurosPriceR,
        totalPago: round2(totalPagoPrice),
        tabela: priceTabela,
      },
      economiaSac: round2(totalJurosPriceR - totalJurosSacR),
    };
  }

  /**
   * 5. Dias Úteis e Feriados Nacionais no Brasil (Meeus/Jones/Butcher para Páscoa)
   */
  function calcularPascoaUTC(ano) {
    const a = ano % 19;
    const b = Math.floor(ano / 100);
    const c = ano % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31);
    const dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(Date.UTC(ano, mes - 1, dia));
  }

  function formatIsoUTC(date) {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseIsoUTC(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').trim());
    if (!match) {
      throw new RangeError('Data inválida. Use o formato AAAA-MM-DD.');
    }
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (
      dt.getUTCFullYear() !== y ||
      dt.getUTCMonth() !== m - 1 ||
      dt.getUTCDate() !== d
    ) {
      throw new RangeError(`Data inexistente: ${iso}.`);
    }
    return dt;
  }

  function addDaysUTC(date, days) {
    const next = new Date(date.getTime());
    next.setUTCDate(next.getUTCDate() + days);
    return next;
  }

  function feriadosNacionaisBrasil(ano, opcoes) {
    const incluirFacultativos = Boolean(opcoes && opcoes.incluirFacultativos);
    const pascoa = calcularPascoaUTC(ano);
    const lista = [
      { data: `${ano}-01-01`, nome: 'Confraternização Universal', tipo: 'nacional' },
      { data: formatIsoUTC(addDaysUTC(pascoa, -2)), nome: 'Sexta-feira Santa', tipo: 'nacional' },
      { data: `${ano}-04-21`, nome: 'Tiradentes', tipo: 'nacional' },
      { data: `${ano}-05-01`, nome: 'Dia do Trabalho', tipo: 'nacional' },
      { data: `${ano}-09-07`, nome: 'Independência do Brasil', tipo: 'nacional' },
      { data: `${ano}-10-12`, nome: 'Nossa Senhora Aparecida', tipo: 'nacional' },
      { data: `${ano}-11-02`, nome: 'Finados', tipo: 'nacional' },
      { data: `${ano}-11-15`, nome: 'Proclamação da República', tipo: 'nacional' },
      { data: `${ano}-11-20`, nome: 'Dia Nacional de Zumbi e da Consciência Negra', tipo: 'nacional' },
      { data: `${ano}-12-25`, nome: 'Natal', tipo: 'nacional' },
    ];

    if (incluirFacultativos) {
      lista.push(
        { data: formatIsoUTC(addDaysUTC(pascoa, -48)), nome: 'Carnaval (segunda-feira)', tipo: 'facultativo' },
        { data: formatIsoUTC(addDaysUTC(pascoa, -47)), nome: 'Carnaval (terça-feira)', tipo: 'facultativo' },
        { data: formatIsoUTC(addDaysUTC(pascoa, 60)), nome: 'Corpus Christi', tipo: 'facultativo' }
      );
    }

    lista.sort((a, b) => a.data.localeCompare(b.data));
    return lista;
  }

  const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

  function calcularDiasUteis(entrada) {
    const dtInicio = parseIsoUTC(entrada.dataInicial);
    const dtFim = parseIsoUTC(entrada.dataFinal);
    const incluirFacultativos = Boolean(entrada.incluirFacultativos);

    if (dtFim.getTime() < dtInicio.getTime()) {
      throw new RangeError('A data final deve ser igual ou posterior à data inicial.');
    }

    const msDia = 86400000;
    const diasCorridos = Math.round((dtFim.getTime() - dtInicio.getTime()) / msDia);
    if (diasCorridos > 3660) {
      throw new RangeError('O intervalo máximo suportado é de 10 anos (3.660 dias).');
    }

    const mapaFeriados = new Map();
    for (let ano = dtInicio.getUTCFullYear(); ano <= dtFim.getUTCFullYear(); ano++) {
      for (const f of feriadosNacionaisBrasil(ano, { incluirFacultativos })) {
        mapaFeriados.set(f.data, f);
      }
    }

    let diasUteis = 0;
    let finsDeSemana = 0;
    let feriadosEmDiaSemana = 0;
    const feriadosNoPeriodo = [];

    // Contagem padrão de mercado financeiro: exclui data inicial, inclui data final (D+1 até D+N)
    for (let d = 1; d <= diasCorridos; d++) {
      const atual = addDaysUTC(dtInicio, d);
      const iso = formatIsoUTC(atual);
      const dow = atual.getUTCDay();
      const ehFds = dow === 0 || dow === 6;
      const feriado = mapaFeriados.get(iso);

      if (feriado) {
        feriadosNoPeriodo.push({
          data: iso,
          nome: feriado.nome,
          tipo: feriado.tipo,
          diaSemana: DIAS_SEMANA[dow],
          caiuNoFimDeSemana: ehFds,
        });
      }

      if (ehFds) {
        finsDeSemana += 1;
      } else if (feriado) {
        feriadosEmDiaSemana += 1;
      } else {
        diasUteis += 1;
      }
    }

    return {
      dataInicial: formatIsoUTC(dtInicio),
      dataFinal: formatIsoUTC(dtFim),
      diasCorridos,
      diasUteis,
      finsDeSemana,
      feriadosEmDiaSemana,
      feriadosNoPeriodo,
    };
  }

  return {
    round2,
    round4,
    calcularJurosCompostos,
    converterTaxas,
    calcularDescontoComercial,
    compararAmortizacao,
    feriadosNacionaisBrasil,
    calcularDiasUteis,
  };
});
