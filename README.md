<div align="center">

# Finanças Web Tools

**Suíte aberta de calculadoras financeiras rodando 100% no navegador — sem frameworks, sem build e sem envio de dados a servidores externos.**

[![Demo ao vivo](https://img.shields.io/badge/Demo_ao_vivo-GitHub_Pages-2563EB?style=for-the-badge&logo=githubpages&logoColor=white)](https://gabrielmenezesr.github.io/financas-web-tools/)
[![Licença MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-0EA5E9?style=for-the-badge)](./LICENSE)
[![Zero Dependências](https://img.shields.io/badge/Depend%C3%AAncias-Zero-10B981?style=for-the-badge)](#arquitetura-e-estrutura)
[![CI](https://github.com/gabrielmenezesr/financas-web-tools/actions/workflows/ci.yml/badge.svg)](https://github.com/gabrielmenezesr/financas-web-tools/actions/workflows/ci.yml)

<br />

**[Acessar aplicação no ar →](https://gabrielmenezesr.github.io/financas-web-tools/)**

</div>

---

## Visão geral

O **Finanças Web Tools** reúne ferramentas financeiras de uso diário em uma interface rápida, responsiva e limpa, construída exclusivamente com **HTML5, CSS3 e JavaScript puros**.

Todo o motor de cálculo é isolado em um módulo UMD puro (`js/finance-engine.js`) — o mesmo código roda diretamente no navegador e é validado por testes unitários nativos do Node.js (`node:test`) no GitHub Actions.

### Principais recursos

- **5 calculadoras integradas** com recálculo instantâneo conforme você digita
- **Gráficos comparativos em SVG puro** (sem bibliotecas pesadas de gráficos)
- **Exportação para CSV** (separador `;` e UTF-8 com BOM, pronto para abrir no Excel em português)
- **Histórico local (`localStorage`)** para salvar e restaurar simulações recentes com um clique
- **Tema escuro e tema claro** respeitando a preferência do sistema e persistido localmente
- **Impressão limpa (`@media print`)** ocultando menus e botões para gerar PDF diretamente do navegador
- **Acessibilidade:** navegação por teclado nas abas (`←` / `→`), rótulos semânticos, regiões vivas (`aria-live`) e suporte a `prefers-reduced-motion`
- **Privacidade total:** 100% client-side, sem cookies de rastreamento, sem backend e sem coleta de dados

---

## Calculadoras disponíveis

| Módulo | O que calcula | Extras |
|---|---|---|
| **1. Juros Compostos** | Montante final, total investido, juros acumulados, rentabilidade e comparação contra juros simples com aportes mensais | Gráfico SVG (Compostos × Simples × Investido) + Exportar CSV |
| **2. Taxas Equivalentes** | Conversão em capitalização composta entre diária (360 d.c. e 252 d.u.), mensal, trimestral, semestral e anual | Referência linear nominal (`mensal × 12`) |
| **3. Desconto Comercial** | Desconto por fora de um título, despesas adicionais, valor líquido e taxas efetivas (no período, mensal e anual) | Barra proporcional *da face ao líquido* e detalhamento |
| **4. SAC vs. Price** | Comparação completa entre Sistema de Amortização Constante e Tabela Price (parcelas, total pago e economia de juros) | Gráfico SVG das parcelas + tabela amostral + Exportar CSV completo |
| **5. Dias Úteis BR** | Contagem de dias corridos, dias úteis (`D+1` até data final), fins de semana e feriados nacionais no Brasil | Páscoa móvel (Meeus/Jones/Butcher), 20/11 (Lei 14.759/2023) e opção de pontos facultativos (Carnaval e Corpus Christi) |

---

## Fórmulas e convenções financeiras

### 1. Juros Compostos vs. Juros Simples
- **Compostos (mês a mês):** $S_t = S_{t-1} \cdot (1 + i) + A$, com $S_0 = C$ (capital inicial) e $A$ (aporte mensal).
- **Simples (referência):** juros incidindo apenas sobre o capital acumulado até o início de cada período, sem juros sobre juros.

### 2. Taxas Equivalentes (Regime Composto)
Preserva o fator anual efetivo $F_a = (1 + i_a)$:
- Diária comercial (360 d.c.): $i_{d360} = F_a^{1/360} - 1$
- Diária útil (252 d.u.): $i_{d252} = F_a^{1/252} - 1$
- Mensal: $i_m = F_a^{1/12} - 1$
- Trimestral: $i_t = F_a^{1/4} - 1$
- Semestral: $i_s = F_a^{1/2} - 1$

### 3. Desconto Comercial Simples (Por Fora)
- Taxa nominal no período: $d_p = i_m \cdot \frac{n}{30}$
- Desconto: $D = N \cdot d_p$
- Valor líquido: $V_L = N - D - \text{Despesas}$
- Taxa efetiva mensal equivalente: $i_{\text{ef,mês}} = \left(\frac{N}{V_L}\right)^{30/n} - 1$

### 4. Amortização SAC vs. Price
- **SAC:** amortização constante $A = \frac{P}{n}$, juros decrescentes $J_k = \text{Saldo}_{k-1} \cdot i$ e parcela $PMT_k = A + J_k$.
- **Price:** parcela constante $PMT = P \cdot \frac{i(1+i)^n}{(1+i)^n - 1}$, com amortização crescente ao longo do prazo.

### 5. Calendário de Dias Úteis (Brasil)
- **Feriados nacionais fixos:** 01/01, 21/04, 01/05, 07/09, 12/10, 02/11, 15/11, 20/11 (Dia Nacional de Zumbi e da Consciência Negra) e 25/12.
- **Feriado nacional móvel:** Sexta-feira Santa (`Páscoa - 2 dias`).
- **Pontos facultativos opcionais:** Segunda e Terça de Carnaval (`Páscoa - 48` e `-47`) e Corpus Christi (`Páscoa + 60`).

---

## Arquitetura e estrutura

```text
financas-web-tools/
├── .github/
│   └── workflows/
│       └── ci.yml                 # Testes automáticos no Node.js 24 (push e PR)
├── css/
│   └── styles.css                 # Design system responsivo, tema escuro/claro e @media print
├── js/
│   ├── finance-engine.js          # Motor financeiro puro em UMD (navegador + Node)
│   └── app.js                     # Interface, gráficos SVG, CSV e histórico localStorage
├── tests/
│   └── finance-engine.test.js     # Suíte de testes unitários com node:test
├── .gitattributes                 # Padronização de finais de linha (LF)
├── .gitignore
├── .nojekyll                      # Publicação estática direta no GitHub Pages
├── favicon.svg                    # Ícone vetorial
├── index.html                     # Estrutura semântica e acessível das 5 abas
├── LICENSE                        # Licença MIT
└── README.md
```

---

## Como rodar localmente

Por não usar build nem dependências, você pode abrir `index.html` diretamente no navegador ou subir um servidor estático local:

```bash
# Clonar o repositório
git clone https://github.com/gabrielmenezesr/financas-web-tools.git
cd financas-web-tools

# Opção 1: Python
python -m http.server 8080

# Opção 2: Node.js (npx)
npx serve .
```

Depois acesse `http://localhost:8080`.

### Executar os testes unitários

Requer Node.js 18+ (testado no Node.js 24):

```bash
node --test tests/finance-engine.test.js
```

---

## Roadmap (próximas evoluções)

- [ ] Comparador de investimentos **CDB vs. LCI/LCA** com tabela regressiva de IR
- [ ] Simulador de **poder de compra / inflação acumulada**
- [ ] Comparação de dois cenários lado a lado em Juros Compostos
- [ ] Suporte offline completo como **PWA** (`manifest.json` + Service Worker)
- [ ] Testes de interface automatizados em ambiente simulado

---

## Aviso

Este projeto tem caráter **educacional e informativo**. Os cálculos seguem fórmulas padrão de matemática financeira e não substituem validação contábil, jurídica ou contratual em operações reais.

## Licença

Distribuído sob a licença **MIT**. Consulte [LICENSE](./LICENSE) para mais detalhes.
