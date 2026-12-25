(function () {
  'use strict';

  const engine = window.FinancasEngine;
  const rfEngine = window.FinancasRendaFixa;
  const infEngine = window.FinancasInflacao;
  const STORAGE_THEME = 'financas_web_tools_theme';
  const STORAGE_HISTORY = 'financas_web_tools_history';
  const MAX_HISTORY = 8;

  const fmtBRL = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const fmtPct2 = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const fmtPct4 = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });

  function formatMoney(v) {
    return fmtBRL.format(Number(v) || 0);
  }

  function formatPct(v, casas) {
    const num = Number(v) || 0;
    return `${casas === 4 ? fmtPct4.format(num) : fmtPct2.format(num)}%`;
  }

  function formatIsoBr(iso) {
    const parts = String(iso || '').split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function setText(id, value) {
    const el = $(id);
    if (el) el.textContent = value;
  }

  let toastTimer = null;
  function showToast(message) {
    const toast = $('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 2600);
  }

  // Tema claro / escuro
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_THEME);
    const preferred =
      saved === 'light' || saved === 'dark'
        ? saved
        : window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark';
    applyTheme(preferred);

    $('btn-theme').addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'dark';
      const next = current === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      localStorage.setItem(STORAGE_THEME, next);
    });
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    setText('theme-label', theme === 'dark' ? 'Tema claro' : 'Tema escuro');
  }

  // Abas com suporte a teclado
  let activeTab = 'compostos';
  function initTabs() {
    const tabs = Array.from(document.querySelectorAll('.tab'));
    const panels = Array.from(document.querySelectorAll('.panel'));

    function activate(tabName) {
      activeTab = tabName;
      tabs.forEach((btn) => {
        const selected = btn.dataset.tab === tabName;
        btn.classList.toggle('is-active', selected);
        btn.setAttribute('aria-selected', selected ? 'true' : 'false');
        btn.tabIndex = selected ? 0 : -1;
      });
      panels.forEach((panel) => {
        panel.hidden = panel.id !== `panel-${tabName}`;
      });
    }

    tabs.forEach((btn, idx) => {
      btn.addEventListener('click', () => activate(btn.dataset.tab));
      btn.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowRight') {
          ev.preventDefault();
          const next = tabs[(idx + 1) % tabs.length];
          next.focus();
          activate(next.dataset.tab);
        } else if (ev.key === 'ArrowLeft') {
          ev.preventDefault();
          const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
          prev.focus();
          activate(prev.dataset.tab);
        }
      });
    });

    return activate;
  }

  // Renderizador SVG puro para gráficos de linhas
  function renderLineChart(containerId, seriesList, xLabelFn) {
    const host = $(containerId);
    if (!host) return;
    host.textContent = '';

    const width = 620;
    const height = 220;
    const pad = { top: 16, right: 16, bottom: 28, left: 68 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;

    const allValues = seriesList.flatMap((s) => s.points.map((p) => p.y));
    const maxY = Math.max(...allValues, 1);
    const minY = Math.min(...allValues, 0);
    const spanY = maxY - minY || 1;
    const count = Math.max(seriesList[0].points.length, 2);

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('role', 'img');

    // Grade horizontal (4 linhas)
    for (let g = 0; g <= 3; g++) {
      const ratio = g / 3;
      const y = pad.top + innerH - ratio * innerH;
      const val = minY + ratio * spanY;

      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', String(pad.left));
      line.setAttribute('x2', String(width - pad.right));
      line.setAttribute('y1', y.toFixed(1));
      line.setAttribute('y2', y.toFixed(1));
      line.setAttribute('stroke', 'currentColor');
      line.setAttribute('stroke-opacity', '0.12');
      svg.appendChild(line);

      const label = document.createElementNS(ns, 'text');
      label.setAttribute('x', String(pad.left - 8));
      label.setAttribute('y', String(y + 4));
      label.setAttribute('text-anchor', 'end');
      label.setAttribute('fill', 'currentColor');
      label.setAttribute('fill-opacity', '0.6');
      label.setAttribute('font-size', '10.5');
      label.textContent = compactMoney(val);
      svg.appendChild(label);
    }

    // Rótulos do eixo X (início, meio, fim)
    const xIndices = [0, Math.floor((count - 1) / 2), count - 1];
    xIndices.forEach((idx) => {
      const pt = seriesList[0].points[idx];
      if (!pt) return;
      const x = pad.left + (idx / (count - 1)) * innerW;
      const label = document.createElementNS(ns, 'text');
      label.setAttribute('x', x.toFixed(1));
      label.setAttribute('y', String(height - 6));
      label.setAttribute('text-anchor', idx === 0 ? 'start' : idx === count - 1 ? 'end' : 'middle');
      label.setAttribute('fill', 'currentColor');
      label.setAttribute('fill-opacity', '0.6');
      label.setAttribute('font-size', '10.5');
      label.textContent = xLabelFn(pt.x);
      svg.appendChild(label);
    });

    // Linhas das séries
    seriesList.forEach((serie) => {
      const d = serie.points
        .map((pt, idx) => {
          const x = pad.left + (idx / (count - 1)) * innerW;
          const y = pad.top + innerH - ((pt.y - minY) / spanY) * innerH;
          return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', serie.color);
      path.setAttribute('stroke-width', serie.width || '2.4');
      if (serie.dash) path.setAttribute('stroke-dasharray', serie.dash);
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(path);
    });

    host.appendChild(svg);
  }

  function compactMoney(value) {
    if (value >= 1e6) return `R$ ${(value / 1e6).toFixed(1)}M`;
    if (value >= 1e3) return `R$ ${(value / 1e3).toFixed(1)}k`;
    return `R$ ${Math.round(value)}`;
  }

  // Exportação CSV
  function downloadCsv(filename, headers, rows) {
    const escapeCell = (cell) => `"${String(cell).replace(/"/g, '""')}"`;
    const lines = [headers.map(escapeCell).join(';'), ...rows.map((r) => r.map(escapeCell).join(';'))];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`CSV exportado: ${filename}`);
  }

  // Estado dos últimos cálculos para exportação
  let lastCompostos = null;
  let lastAmortizacao = null;

  // 1. Juros Compostos (+ Cenário B e estimativa de renda mensal)
  function updateCompostos() {
    setText('err-compostos', '');
    try {
      const principal = Number($('jc-principal').value);
      const aporteMensal = Number($('jc-aporte').value);
      const taxaMensalPct = Number($('jc-taxa').value);
      const meses = Number($('jc-meses').value);

      const res = engine.calcularJurosCompostos({
        principal,
        aporteMensal,
        taxaMensalPct,
        meses,
      });
      lastCompostos = res;

      const rendaMensalEst = res.montanteFinal * (taxaMensalPct / 100);
      const compararB = $('jc-comparar-b').checked;
      $('jc-cenario-b-box').hidden = !compararB;
      $('jc-legend-b').hidden = !compararB;

      setText('jc-out-montante', formatMoney(res.montanteFinal));
      setText('jc-out-rentabilidade', `Rendimento sobre capital: +${formatPct(res.rentabilidadePct, 2)}`);
      setText('jc-out-investido', formatMoney(res.totalInvestido));
      setText('jc-out-juros', formatMoney(res.totalJuros));
      setText('jc-out-renda-mensal', `Renda mensal nominal no final: ~${formatMoney(rendaMensalEst)}/mês`);

      const chartSeries = [
        {
          color: 'var(--text-muted)',
          dash: '4 4',
          width: '1.8',
          points: res.serie.map((p) => ({ x: p.mes, y: p.investido })),
        },
        {
          color: 'var(--secondary)',
          width: '2',
          points: res.serie.map((p) => ({ x: p.mes, y: p.saldoSimples })),
        },
        {
          color: 'var(--accent)',
          width: '2.8',
          points: res.serie.map((p) => ({ x: p.mes, y: p.saldoComposto })),
        },
      ];

      if (compararB) {
        const resB = engine.calcularJurosCompostos({
          principal,
          aporteMensal: Number($('jc-b-aporte').value),
          taxaMensalPct: Number($('jc-b-taxa').value),
          meses,
        });
        const diffB = resB.montanteFinal - res.montanteFinal;
        setText('jc-label-comp', 'Cenário B vs. Cenário A');
        setText('jc-out-vantagem', `${diffB >= 0 ? '+' : '−'}${formatMoney(Math.abs(diffB))}`);
        setText('jc-out-simples', `Cenário B chega a ${formatMoney(resB.montanteFinal)}`);
        chartSeries.push({
          color: 'var(--success)',
          width: '2.6',
          points: resB.serie.map((p) => ({ x: p.mes, y: p.saldoComposto })),
        });
      } else {
        setText('jc-label-comp', 'Vantagem sobre juros simples');
        setText('jc-out-vantagem', `+${formatMoney(res.diferencaCompostoSimples)}`);
        setText('jc-out-simples', `No juros simples seria ${formatMoney(res.montanteSimples)}`);
      }

      renderLineChart('chart-compostos', chartSeries, (m) => `Mês ${m}`);
      return res;
    } catch (err) {
      setText('err-compostos', err.message);
      return null;
    }
  }

  // 2. Taxas Equivalentes
  function updateTaxas() {
    setText('err-taxas', '');
    try {
      const res = engine.converterTaxas({
        taxaPct: Number($('tx-valor').value),
        periodoOrigem: $('tx-periodo').value,
      });

      setText('tx-out-d360', formatPct(res.diaria360Pct, 4));
      setText('tx-out-d252', formatPct(res.diaria252Pct, 4));
      setText('tx-out-mensal', formatPct(res.mensalPct, 4));
      setText('tx-out-trimestral', formatPct(res.trimestralPct, 4));
      setText('tx-out-semestral', formatPct(res.semestralPct, 4));
      setText('tx-out-anual', formatPct(res.anualPct, 4));
      setText('tx-out-nominal', `Referência nominal linear: ${formatPct(res.anualNominalRefPct, 2)} a.a.`);
      return res;
    } catch (err) {
      setText('err-taxas', err.message);
      return null;
    }
  }

  // 3. Desconto Comercial
  function updateDesconto() {
    setText('err-desconto', '');
    try {
      const res = engine.calcularDescontoComercial({
        valorFace: Number($('dc-face').value),
        taxaMensalPct: Number($('dc-taxa').value),
        prazoDias: Number($('dc-prazo').value),
        despesas: Number($('dc-despesas').value),
      });

      setText('dc-out-liquido', formatMoney(res.valorLiquido));
      setText('dc-out-pct-liquido', `${formatPct(res.percentualLiquido, 2)} do valor de face`);
      setText('dc-out-desconto', formatMoney(res.desconto));
      setText('dc-out-taxa-periodo', `Taxa nominal no prazo: ${formatPct(res.taxaPeriodoPct, 2)}`);
      setText('dc-out-custo', formatMoney(res.custoTotal));
      setText('dc-out-efetiva-mes', `${formatPct(res.taxaEfetivaMensalPct, 2)} a.m.`);
      setText('dc-out-efetiva-ano', `${formatPct(res.taxaEfetivaPeriodoPct, 2)} no prazo · ${formatPct(res.taxaEfetivaAnualPct, 2)} a.a.`);

      const bar = $('dc-bar-stack');
      bar.textContent = '';
      const pctLiq = Math.max(0, Math.min(100, (res.valorLiquido / res.valorFace) * 100));
      const pctDesc = Math.max(0, Math.min(100 - pctLiq, (res.desconto / res.valorFace) * 100));
      const pctDesp = Math.max(0, 100 - pctLiq - pctDesc);

      [
        ['bar-liquido', pctLiq],
        ['bar-desconto', pctDesc],
        ['bar-despesas', pctDesp],
      ].forEach(([cls, pct]) => {
        if (pct <= 0) return;
        const seg = document.createElement('div');
        seg.className = `bar-seg ${cls}`;
        seg.style.width = `${pct.toFixed(2)}%`;
        bar.appendChild(seg);
      });

      const list = $('dc-breakdown');
      list.textContent = '';
      [
        ['Valor de face', formatMoney(res.valorFace)],
        ['(−) Desconto comercial', `− ${formatMoney(res.desconto)}`],
        ['(−) Despesas adicionais', `− ${formatMoney(res.despesas)}`],
        ['Valor líquido estimado', formatMoney(res.valorLiquido)],
      ].forEach(([k, v]) => {
        const row = document.createElement('div');
        row.className = 'breakdown-row';
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        row.append(dt, dd);
        list.appendChild(row);
      });
      return res;
    } catch (err) {
      setText('err-desconto', err.message);
      return null;
    }
  }

  // 4. SAC vs. Price
  function updateAmortizacao() {
    setText('err-amortizacao', '');
    try {
      const res = engine.compararAmortizacao({
        valorFinanciado: Number($('am-valor').value),
        taxaMensalPct: Number($('am-taxa').value),
        meses: Number($('am-meses').value),
      });
      lastAmortizacao = res;

      setText('am-out-economia', formatMoney(res.economiaSac));
      setText(
        'am-out-sac-parcelas',
        `${formatMoney(res.sac.primeiraParcela)} → ${formatMoney(res.sac.ultimaParcela)}`
      );
      setText('am-out-sac-juros', `Total de juros SAC: ${formatMoney(res.sac.totalJuros)}`);
      setText('am-out-price-parcela', formatMoney(res.price.primeiraParcela));
      setText('am-out-price-juros', `Total de juros Price: ${formatMoney(res.price.totalJuros)}`);
      setText('am-out-totais', `${formatMoney(res.sac.totalPago)} / ${formatMoney(res.price.totalPago)}`);

      renderLineChart(
        'chart-amortizacao',
        [
          {
            color: 'var(--secondary)',
            width: '2.2',
            points: res.price.tabela.map((r) => ({ x: r.mes, y: r.parcela })),
          },
          {
            color: 'var(--accent)',
            width: '2.6',
            points: res.sac.tabela.map((r) => ({ x: r.mes, y: r.parcela })),
          },
        ],
        (m) => `Parc. ${m}`
      );

      const tbody = $('am-tbody');
      tbody.textContent = '';
      const total = res.sac.tabela.length;
      const indices = [];
      for (let i = 0; i < Math.min(12, total); i++) indices.push(i);
      if (total > 12) indices.push(total - 1);

      indices.forEach((idx, pos) => {
        if (pos === 12 && total > 13) {
          const sep = document.createElement('tr');
          const td = document.createElement('td');
          td.colSpan = 5;
          td.style.textAlign = 'center';
          td.className = 'muted';
          td.textContent = `… ${total - 13} parcela(s) intermediária(s) — exporte o CSV para a tabela completa …`;
          sep.appendChild(td);
          tbody.appendChild(sep);
        }
        const s = res.sac.tabela[idx];
        const p = res.price.tabela[idx];
        const tr = document.createElement('tr');
        [
          `${s.mes}º`,
          formatMoney(s.parcela),
          formatMoney(s.saldoDevedor),
          formatMoney(p.parcela),
          formatMoney(p.saldoDevedor),
        ].forEach((text) => {
          const td = document.createElement('td');
          td.textContent = text;
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      return res;
    } catch (err) {
      setText('err-amortizacao', err.message);
      return null;
    }
  }

  // 5. Dias Úteis BR
  function updateDiasUteis() {
    setText('err-dias-uteis', '');
    try {
      const res = engine.calcularDiasUteis({
        dataInicial: $('du-inicio').value,
        dataFinal: $('du-fim').value,
        incluirFacultativos: $('du-facultativos').checked,
      });

      setText('du-out-uteis', `${res.diasUteis} dia(s)`);
      setText('du-out-corridos', `${res.diasCorridos} dia(s)`);
      setText('du-out-fds', `${res.finsDeSemana} dia(s)`);
      setText('du-out-feriados', `${res.feriadosEmDiaSemana} dia(s)`);

      const list = $('du-holiday-list');
      list.textContent = '';

      if (res.feriadosNoPeriodo.length === 0) {
        const li = document.createElement('li');
        li.className = 'muted';
        li.textContent = 'Nenhum feriado nacional encontrado neste intervalo.';
        list.appendChild(li);
      } else {
        res.feriadosNoPeriodo.forEach((f) => {
          const li = document.createElement('li');
          li.className = 'holiday-item';

          const left = document.createElement('div');
          const strong = document.createElement('strong');
          strong.textContent = `${formatIsoBr(f.data)} (${f.diaSemana})`;
          const span = document.createElement('span');
          span.className = 'muted';
          span.textContent = ` — ${f.nome}`;
          left.append(strong, span);

          const badge = document.createElement('span');
          badge.className = f.tipo === 'facultativo' ? 'badge badge-warn' : 'badge';
          badge.textContent = f.caiuNoFimDeSemana
            ? 'Fim de semana'
            : f.tipo === 'facultativo'
              ? 'Facultativo'
              : 'Nacional';

          li.append(left, badge);
          list.appendChild(li);
        });
      }
      return res;
    } catch (err) {
      setText('err-dias-uteis', err.message);
      return null;
    }
  }

  // Histórico local
  function readHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveHistoryItem(entry) {
    const items = readHistory();
    items.unshift({
      ...entry,
      savedAt: new Date().toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    });
    localStorage.setItem(STORAGE_HISTORY, JSON.stringify(items.slice(0, MAX_HISTORY)));
    renderHistory();
    showToast('Simulação salva no histórico local.');
  }

  function renderHistory(activateTabFn) {
    const list = $('history-list');
    if (!list) return;
    list.textContent = '';

    const items = readHistory();
    if (items.length === 0) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = 'Nenhuma simulação salva ainda. Use "Salvar no histórico" em qualquer aba.';
      list.appendChild(li);
      return;
    }

    items.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'history-item';

      const meta = document.createElement('div');
      meta.className = 'history-meta';

      const summary = document.createElement('span');
      summary.className = 'history-summary';
      summary.textContent = `${item.label}: ${item.summary}`;

      const time = document.createElement('span');
      time.className = 'history-time';
      time.textContent = `Salvo em ${item.savedAt}`;

      meta.append(summary, time);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline';
      btn.textContent = 'Carregar';
      btn.addEventListener('click', () => {
        restoreHistoryItem(item, activateTabFn);
      });

      li.append(meta, btn);
      list.appendChild(li);
    });
  }

  let globalActivateTab = null;
  function restoreHistoryItem(item, activateTabFn) {
    const fn = activateTabFn || globalActivateTab;
    if (fn && item.tab) fn(item.tab);

    Object.entries(item.inputs || {}).forEach(([id, val]) => {
      const el = $(id);
      if (!el) return;
      if (el.type === 'checkbox') {
        el.checked = Boolean(val);
      } else {
        el.value = String(val);
      }
    });

    if (item.tab === 'compostos') updateCompostos();
    if (item.tab === 'taxas') updateTaxas();
    if (item.tab === 'desconto') updateDesconto();
    if (item.tab === 'amortizacao') updateAmortizacao();
    if (item.tab === 'dias-uteis') updateDiasUteis();
    if (item.tab === 'renda-fixa') updateRendaFixa();
    if (item.tab === 'inflacao') updateInflacao();
    showToast('Simulação restaurada.');
  }

  // 6. CDB vs. LCI/LCA
  function updateRendaFixa() {
    setText('err-renda-fixa', '');
    try {
      const res = rfEngine.compararCdbLci({
        valorAplicado: Number($('rf-valor').value),
        prazoDias: Number($('rf-prazo').value),
        cdiAnualPct: Number($('rf-cdi').value),
        cdbPctCdi: Number($('rf-cdb').value),
        lciPctCdi: Number($('rf-lci').value),
      });

      const vencTexto =
        res.vencedor === 'empate'
          ? 'Empate técnico no rendimento líquido'
          : res.vencedor === 'lci'
            ? `LCI / LCA vence por +${formatMoney(res.vantagemReais)}`
            : `CDB vence por +${formatMoney(res.vantagemReais)}`;

      setText('rf-out-vencedor', vencTexto);
      setText(
        'rf-out-tributos',
        `IR regressivo no CDB: ${formatPct(res.aliquotaIrPct, 2)}${res.aliquotaIofPct > 0 ? ` · IOF: ${formatPct(res.aliquotaIofPct, 0)}` : ' · Isento de IOF (≥ 30d)'}`
      );

      setText('rf-out-cdb-montante', formatMoney(res.cdb.montanteLiquido));
      setText(
        'rf-out-cdb-detalhe',
        `Líquido: +${formatMoney(res.cdb.rendimentoLiquido)} (IR −${formatMoney(res.cdb.ir)}${res.cdb.iof > 0 ? `, IOF −${formatMoney(res.cdb.iof)}` : ''}) · ${formatPct(res.cdb.taxaLiquidaAnualPct, 2)} a.a.`
      );

      setText('rf-out-lci-montante', formatMoney(res.lci.montanteLiquido));
      setText(
        'rf-out-lci-detalhe',
        `Líquido: +${formatMoney(res.lci.rendimentoLiquido)} (isento) · ${formatPct(res.lci.taxaLiquidaAnualPct, 2)} a.a.`
      );

      const list = $('rf-grossup-list');
      list.textContent = '';
      [
        [
          `Para empatar com este CDB (${res.cdb.pctCdi}% CDI)`,
          `LCI/LCA de ${formatPct(res.lciEquivalenteAoCdbPctCdi, 2)} do CDI`,
        ],
        [
          `Para empatar com esta LCI/LCA (${res.lci.pctCdi}% CDI)`,
          `CDB de ${formatPct(res.cdbEquivalenteALciPctCdi, 2)} do CDI`,
        ],
      ].forEach(([k, v]) => {
        const row = document.createElement('div');
        row.className = 'breakdown-row';
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        row.append(dt, dd);
        list.appendChild(row);
      });
      return res;
    } catch (err) {
      setText('err-renda-fixa', err.message);
      return null;
    }
  }

  // 7. Inflação & Juro Real (Fisher)
  function updateInflacao() {
    setText('err-inflacao', '');
    try {
      const res = infEngine.calcularInflacaoEJuroReal({
        valorInicial: Number($('inf-valor').value),
        taxaNominalAnualPct: Number($('inf-nominal').value),
        inflacaoAnualPct: Number($('inf-ipca').value),
        anos: Number($('inf-anos').value),
      });

      setText('inf-out-real', `${formatPct(res.juroRealAnualPct, 2)} a.a.`);
      setText('inf-out-linear', `Aproximação linear simples: ${formatPct(res.aproximacaoLinearPct, 2)} a.a.`);
      setText('inf-out-valor-real', formatMoney(res.valorRealFinal));
      setText('inf-out-nominal', `Valor nominal acumulado: ${formatMoney(res.valorNominalFinal)}`);
      setText('inf-out-parado', formatMoney(res.poderCompraParadoFinal));
      setText('inf-out-perda', `Perda de ${formatPct(res.perdaPoderParadoPct, 2)} sem rendimento`);
      setText('inf-out-manter', formatMoney(res.capitalNecessarioManterPoder));
      setText('inf-out-acumulada', `Inflação acumulada no período: ${formatPct(res.inflacaoAcumuladaPct, 2)}`);

      renderLineChart(
        'chart-inflacao',
        [
          {
            color: 'var(--secondary)',
            dash: '4 4',
            width: '2',
            points: res.serie.map((p) => ({ x: p.ano, y: p.poderCompraParado })),
          },
          {
            color: 'var(--success)',
            width: '2.6',
            points: res.serie.map((p) => ({ x: p.ano, y: p.valorReal })),
          },
          {
            color: 'var(--accent)',
            width: '2.6',
            points: res.serie.map((p) => ({ x: p.ano, y: p.valorNominal })),
          },
        ],
        (a) => `Ano ${a}`
      );
      return res;
    } catch (err) {
      setText('err-inflacao', err.message);
      return null;
    }
  }

  // Inicialização
  function init() {
    setText('footer-year', String(new Date().getFullYear()));
    initTheme();
    globalActivateTab = initTabs();

    // Datas iniciais padrão para Dias Úteis (hoje -> +45 dias)
    const today = new Date();
    const plus45 = new Date(today.getTime() + 45 * 86400000);
    const toIso = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    $('du-inicio').value = toIso(today);
    $('du-fim').value = toIso(plus45);

    // Eventos em tempo real
    ['jc-principal', 'jc-aporte', 'jc-taxa', 'jc-meses', 'jc-comparar-b', 'jc-b-aporte', 'jc-b-taxa'].forEach((id) => {
      $(id).addEventListener('input', updateCompostos);
      $(id).addEventListener('change', updateCompostos);
    });
    ['rf-valor', 'rf-prazo', 'rf-cdi', 'rf-cdb', 'rf-lci'].forEach((id) => {
      $(id).addEventListener('input', updateRendaFixa);
    });
    document.querySelectorAll('[data-rf-days]').forEach((chip) => {
      chip.addEventListener('click', () => {
        $('rf-prazo').value = chip.dataset.rfDays;
        updateRendaFixa();
      });
    });
    ['inf-valor', 'inf-nominal', 'inf-ipca', 'inf-anos'].forEach((id) => {
      $(id).addEventListener('input', updateInflacao);
    });
    ['tx-valor', 'tx-periodo'].forEach((id) => {
      $(id).addEventListener('input', updateTaxas);
      $(id).addEventListener('change', updateTaxas);
    });
    ['dc-face', 'dc-taxa', 'dc-prazo', 'dc-despesas'].forEach((id) => {
      $(id).addEventListener('input', updateDesconto);
    });
    ['am-valor', 'am-taxa', 'am-meses'].forEach((id) => {
      $(id).addEventListener('input', updateAmortizacao);
    });
    ['du-inicio', 'du-fim', 'du-facultativos'].forEach((id) => {
      $(id).addEventListener('change', updateDiasUteis);
    });

    // Salvar no histórico
    $('form-compostos').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const res = updateCompostos();
      if (!res) return;
      saveHistoryItem({
        tab: 'compostos',
        label: 'Juros Compostos',
        summary: `${formatMoney($('jc-principal').value)} + ${formatMoney($('jc-aporte').value)}/mês · ${$('jc-meses').value}m → ${formatMoney(res.montanteFinal)}`,
        inputs: {
          'jc-principal': $('jc-principal').value,
          'jc-aporte': $('jc-aporte').value,
          'jc-taxa': $('jc-taxa').value,
          'jc-meses': $('jc-meses').value,
        },
      });
    });

    $('form-taxas').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const res = updateTaxas();
      if (!res) return;
      saveHistoryItem({
        tab: 'taxas',
        label: 'Taxas Equivalentes',
        summary: `${formatPct(res.mensalPct, 2)} a.m. ↔ ${formatPct(res.anualPct, 2)} a.a.`,
        inputs: {
          'tx-valor': $('tx-valor').value,
          'tx-periodo': $('tx-periodo').value,
        },
      });
    });

    $('form-desconto').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const res = updateDesconto();
      if (!res) return;
      saveHistoryItem({
        tab: 'desconto',
        label: 'Desconto Comercial',
        summary: `Face ${formatMoney(res.valorFace)} (${$('dc-prazo').value}d) → Líquido ${formatMoney(res.valorLiquido)}`,
        inputs: {
          'dc-face': $('dc-face').value,
          'dc-taxa': $('dc-taxa').value,
          'dc-prazo': $('dc-prazo').value,
          'dc-despesas': $('dc-despesas').value,
        },
      });
    });

    $('form-amortizacao').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const res = updateAmortizacao();
      if (!res) return;
      saveHistoryItem({
        tab: 'amortizacao',
        label: 'SAC vs. Price',
        summary: `${formatMoney($('am-valor').value)} em ${$('am-meses').value}m · Economia SAC ${formatMoney(res.economiaSac)}`,
        inputs: {
          'am-valor': $('am-valor').value,
          'am-taxa': $('am-taxa').value,
          'am-meses': $('am-meses').value,
        },
      });
    });

    $('form-dias-uteis').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const res = updateDiasUteis();
      if (!res) return;
      saveHistoryItem({
        tab: 'dias-uteis',
        label: 'Dias Úteis BR',
        summary: `${formatIsoBr(res.dataInicial)} → ${formatIsoBr(res.dataFinal)}: ${res.diasUteis} úteis (${res.diasCorridos} corridos)`,
        inputs: {
          'du-inicio': $('du-inicio').value,
          'du-fim': $('du-fim').value,
          'du-facultativos': $('du-facultativos').checked,
        },
      });
    });

    $('form-renda-fixa').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const res = updateRendaFixa();
      if (!res) return;
      saveHistoryItem({
        tab: 'renda-fixa',
        label: 'CDB vs. LCI/LCA',
        summary: `CDB ${$('rf-cdb').value}% vs LCI ${$('rf-lci').value}% (${$('rf-prazo').value}d) → ${res.vencedor === 'lci' ? 'LCI vence' : res.vencedor === 'cdb' ? 'CDB vence' : 'Empate'}`,
        inputs: {
          'rf-valor': $('rf-valor').value,
          'rf-prazo': $('rf-prazo').value,
          'rf-cdi': $('rf-cdi').value,
          'rf-cdb': $('rf-cdb').value,
          'rf-lci': $('rf-lci').value,
        },
      });
    });

    $('form-inflacao').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const res = updateInflacao();
      if (!res) return;
      saveHistoryItem({
        tab: 'inflacao',
        label: 'Inflação & Juro Real',
        summary: `${$('inf-nominal').value}% nom. / ${$('inf-ipca').value}% inf. → Real ${formatPct(res.juroRealAnualPct, 2)} a.a.`,
        inputs: {
          'inf-valor': $('inf-valor').value,
          'inf-nominal': $('inf-nominal').value,
          'inf-ipca': $('inf-ipca').value,
          'inf-anos': $('inf-anos').value,
        },
      });
    });

    // Exportar CSV
    $('btn-csv-compostos').addEventListener('click', () => {
      if (!lastCompostos) return;
      downloadCsv(
        'juros-compostos.csv',
        ['Mês', 'Total Investido (R$)', 'Saldo Composto (R$)', 'Saldo Simples (R$)', 'Juros Acumulados (R$)'],
        lastCompostos.serie.map((r) => [
          r.mes,
          r.investido.toFixed(2).replace('.', ','),
          r.saldoComposto.toFixed(2).replace('.', ','),
          r.saldoSimples.toFixed(2).replace('.', ','),
          r.jurosAcumulados.toFixed(2).replace('.', ','),
        ])
      );
    });

    $('btn-csv-amortizacao').addEventListener('click', () => {
      if (!lastAmortizacao) return;
      const rows = lastAmortizacao.sac.tabela.map((s, idx) => {
        const p = lastAmortizacao.price.tabela[idx];
        return [
          s.mes,
          s.parcela.toFixed(2).replace('.', ','),
          s.amortizacao.toFixed(2).replace('.', ','),
          s.juros.toFixed(2).replace('.', ','),
          s.saldoDevedor.toFixed(2).replace('.', ','),
          p.parcela.toFixed(2).replace('.', ','),
          p.amortizacao.toFixed(2).replace('.', ','),
          p.juros.toFixed(2).replace('.', ','),
          p.saldoDevedor.toFixed(2).replace('.', ','),
        ];
      });
      downloadCsv(
        'comparacao-sac-price.csv',
        [
          'Mês',
          'SAC Parcela',
          'SAC Amortização',
          'SAC Juros',
          'SAC Saldo',
          'Price Parcela',
          'Price Amortização',
          'Price Juros',
          'Price Saldo',
        ],
        rows
      );
    });

    // Limpar histórico e imprimir
    $('btn-clear-history').addEventListener('click', () => {
      localStorage.removeItem(STORAGE_HISTORY);
      renderHistory(globalActivateTab);
      showToast('Histórico limpo.');
    });

    $('btn-print').addEventListener('click', () => {
      window.print();
    });

    // Primeira renderização
    updateCompostos();
    updateTaxas();
    updateDesconto();
    updateAmortizacao();
    updateDiasUteis();
    updateRendaFixa();
    updateInflacao();
    renderHistory(globalActivateTab);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
