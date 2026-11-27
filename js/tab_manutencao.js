// ─────────────────────────────────────────────────────────────────────────
// MANUTENÇÃO — Peças · Mão de obra · Pneus · Histórico
// O painel com gastos, alertas e gráficos fica no Dashboard (renderPainelManutencao).
// Dados e cálculos em js/data_manutencao.js; tabelas em sql/manutencao.sql
// ─────────────────────────────────────────────────────────────────────────
let MANUT_ABA = 'pecas';
const MANUT_SUB = { pecas: 'novo', servicos: 'novo', pneus: 'mapa' };
let MANUT_MSG = '';
let MANUT_ULTIMO_EQUIP = '';
let MANUT_EQUIP_HIST = '';
let PNEU_MAPA_EQUIP = '';
let PNEU_PRESET = null;
const MANUT_FILTRO_PECAS = { equip: '', sistema: '', tipo: '', busca: '', ini: '', fim: '' };
const MANUT_FILTRO_SERV = { equip: '', sistema: '', status: '', busca: '', ini: '', fim: '' };
const MANUT_FILTRO_PNEUS = { status: 'ativos', busca: '' };
const MANUT_FILTRO_HIST = { sistema: '', origem: '' };

const COR_PECAS = '#2DD4BF', COR_SERVICOS = '#60a5fa', COR_PNEUS = '#f39c12';
const CORES_TIPO = { preventiva: '#2ecc71', corretiva: '#f39c12', socorro: '#e74c3c' };
const PALETA = ['#2DD4BF', '#60a5fa', '#f39c12', '#a78bfa', '#f87171', '#4ade80', '#fbbf24', '#38bdf8', '#fb7185', '#94a3b8', '#c084fc', '#34d399'];
const NOMES_ORIGEM = { peca: 'Peças', servico: 'Mão de obra', pneu: 'Pneus' };

const ICONES_MANUT = {
  geral: '<svg viewBox="0 0 24 24"><path d="M3 20h18M6 20V11M11 20V5M16 20v-6M21 20V9"/></svg>',
  pecas: '<svg viewBox="0 0 24 24"><path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><circle cx="12" cy="12" r="3.3"/></svg>',
  servicos: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a4.2 4.2 0 0 0-5.5 5.5L3.5 17.5l3 3 5.7-5.7a4.2 4.2 0 0 0 5.5-5.5l-2.7 2.7-2.3-.6-.6-2.3z"/></svg>',
  pneus: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="3.8"/><path d="M12 2.5v5.7M12 15.8v5.7M2.5 12h5.7M15.8 12h5.7"/></svg>',
  historico: '<svg viewBox="0 0 24 24"><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3 3.5V8h4.5"/><path d="M12 7.5V12l3 2"/></svg>',
};

// ─── PÁGINA ─────────────────────────────────────────────────────────────
async function renderManutencao() {
  const box = qs('#app');
  try {
    // Sempre busca do banco ao entrar, para ver o que outras pessoas lançaram.
    {
      box.innerHTML = `${barraNavegacaoSuperior()}<div class="page-title">Manutenção</div><div class="alerta alerta-info">Carregando dados de manutenção...</div>`;
      ligarBarraNavegacaoSuperior();
      try {
        await recarregarManutencao();
        STATE.manutUsuarioId = STATE.usuario.id;
      } catch (e) {
        if (STATE.paginaAtual !== 'manutencao') return;
        box.innerHTML = `${barraNavegacaoSuperior()}<div class="page-title">Manutenção</div>
          <div class="alerta ${e.faltaTabela ? 'alerta-warning' : 'alerta-error'}">${escapeHtml(e.message)}</div>
          <button class="btn" id="manut-tentar">Tentar de novo</button>`;
        ligarBarraNavegacaoSuperior();
        qs('#manut-tentar').addEventListener('click', renderManutencao);
        return;
      }
      if (STATE.paginaAtual !== 'manutencao') return;
    }
    desenharManutencao();
  } catch (e) {
    console.error('Erro na manutenção:', e);
    box.innerHTML = `${barraNavegacaoSuperior()}<div class="alerta alerta-error">Erro ao abrir a manutenção: ${escapeHtml(e.message)}</div>`;
    ligarBarraNavegacaoSuperior();
  }
}

function desenharManutencao() {
  const box = qs('#app');
  const m = STATE.manut;
  const alertas = calcularAlertasTroca();
  const nAlertas = alertas.filter(a => a.situacao === 'vencido' || a.situacao === 'proximo').length;
  const naOficina = m.servicos.filter(s => !s.data_saida).length;
  const montados = estadoPneus().filter(s => s.status === 'montado').length;
  const abas = [
    { k: 'pecas', t: 'Peças', n: `${m.pecas.length} lançamento(s)` },
    { k: 'servicos', t: 'Mão de obra', n: naOficina ? `${naOficina} na oficina` : `${m.servicos.length} serviço(s)`, alerta: naOficina > 0 },
    { k: 'pneus', t: 'Pneus', n: `${montados} montado(s)` },
    { k: 'historico', t: 'Histórico', n: nAlertas ? `${nAlertas} troca(s) a fazer` : 'por veículo', alerta: nAlertas > 0 },
  ];
  box.innerHTML = `
    ${barraNavegacaoSuperior()}
    <div class="page-title">Manutenção</div>
    <div class="manut-tabs">
      ${abas.map(a => `<button class="manut-tab ${MANUT_ABA === a.k ? 'active' : ''}" data-aba="${a.k}">
        <span class="manut-tab-ic">${ICONES_MANUT[a.k]}</span>
        <span class="manut-tab-t">${a.t}</span>
        <span class="manut-tab-n ${a.alerta ? 'alerta' : ''}">${escapeHtml(a.n)}</span>
      </button>`).join('')}
    </div>
    <div id="manut-msg">${MANUT_MSG ? `<div class="alerta alerta-success">${escapeHtml(MANUT_MSG)}</div>` : ''}</div>
    <div id="manut-corpo"></div>
    <div class="manut-rodape"><button class="btn btn-sm" id="manut-recarregar">Atualizar dados</button></div>
  `;
  MANUT_MSG = '';
  ligarBarraNavegacaoSuperior();
  qsa('[data-aba]', box).forEach(b => b.addEventListener('click', () => { MANUT_ABA = b.dataset.aba; desenharManutencao(); }));
  qs('#manut-recarregar').addEventListener('click', async () => { STATE.manut = null; await atualizarDados(); renderManutencao(); });

  const corpo = qs('#manut-corpo');
  if (MANUT_ABA === 'servicos') renderManutServicos(corpo);
  else if (MANUT_ABA === 'pneus') renderManutPneus(corpo);
  else if (MANUT_ABA === 'historico') renderManutHistorico(corpo);
  else renderManutPecas(corpo);
}

// Depois de gravar: recarrega do banco e redesenha com mensagem de sucesso.
async function concluirGravacaoManut(msg, ajustes) {
  await recarregarManutencao();
  MANUT_MSG = msg;
  if (ajustes) ajustes();
  desenharManutencao();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ─── PEDACINHOS DE FORMULÁRIO ───────────────────────────────────────────
function distintos(valores) {
  const mapa = new Map();
  for (const v of valores) {
    const t = String(v ?? '').trim();
    if (t && !mapa.has(normalizarTexto(t))) mapa.set(normalizarTexto(t), t);
  }
  return [...mapa.values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
function datalist(id, valores) { return `<datalist id="${id}">${valores.map(v => `<option value="${escapeHtml(v)}">`).join('')}</datalist>`; }
function opcoesObj(obj, sel) { return Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${escapeHtml(v)}</option>`).join(''); }
function opcoesLista(lista, sel, textoVazio) {
  return (textoVazio !== undefined ? `<option value="">${escapeHtml(textoVazio)}</option>` : '') +
    lista.map(v => `<option value="${escapeHtml(v)}" ${v === sel ? 'selected' : ''}>${escapeHtml(v)}</option>`).join('');
}
function opcoesMotorista(sel) {
  return `<option value="">— não informar —</option>` + STATE.dados.motoristas.map(m => `<option value="${m.id}" ${sel === m.id ? 'selected' : ''}>${escapeHtml(m.nome)}</option>`).join('');
}
function campoNum(id, valor, casas, cls = '') {
  const v = valor === null || valor === undefined || valor === '' || Number(valor) === 0 ? '' : valorInputBR(valor, casas);
  return `<input type="text" inputmode="decimal" data-casas="${casas}" id="${id}" class="${cls}" value="${v}" placeholder="${casas ? '0,' + '0'.repeat(casas) : '0'}">`;
}
function textoKmAtual(equip) {
  if (!equip) return '';
  if (tipoEquip(equip) === 'carreta') return 'Carreta: KM opcional (use o hodômetro do cavalo, se quiser controlar).';
  const km = mapaKmAtual()[camposEquip(equip).veiculo_id];
  return km ? `Último KM registrado deste cavalo: <b>${formatarNumero(km, 0)}</b>` : 'Nenhum KM registrado ainda para este cavalo.';
}
function valorCampo(sel, root) { const e = qs(sel, root); return e ? e.value.trim() : ''; }
function nuloSeVazio(s) { s = String(s ?? '').trim(); return s ? s : null; }
function badgeTipoManut(tipo) {
  const cls = { preventiva: 'receita', corretiva: 'variavel', socorro: 'vencido' }[tipo] || 'outros';
  return `<span class="badge badge-${cls}">${escapeHtml(MANUT_TIPOS[tipo] || tipo || '-')}</span>`;
}
function filtroPeriodo(lista, campoData, ini, fim) {
  return lista.filter(r => { const d = String(r[campoData] || '').slice(0, 10); return (!ini || d >= ini) && (!fim || d <= fim); });
}
function ehGerente() { return STATE.usuario && STATE.usuario.perfil === 'gerente'; }

// Exporta uma tabela: xlsx (números e datas de verdade), csv (padrão BR) ou impressão.
function exportarManut(formato, titulo, nomeArquivo, cabecalho, linhas, colunasData = []) {
  const ehData = i => colunasData.includes(i);
  if (formato === 'xlsx') {
    const dados = [cabecalho, ...linhas.map(l => l.map((v, i) => ehData(i) && v ? parseISO(v) : (v ?? '')))];
    const ws = XLSX.utils.aoa_to_sheet(dados, { cellDates: true, dateNF: 'dd/mm/yyyy' });
    ws['!cols'] = cabecalho.map(h => ({ wch: Math.max(10, h.length + 2) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, titulo.slice(0, 30));
    XLSX.writeFile(wb, nomeArquivo + '.xlsx');
    return;
  }
  const texto = linhas.map(l => l.map((v, i) => {
    if (v === null || v === undefined) return '';
    if (ehData(i)) return fmtDataBR(v);
    if (typeof v === 'number') return formatarNumero(v, Number.isInteger(v) ? 0 : 2);
    return String(v);
  }));
  if (formato === 'csv') {
    const ws = XLSX.utils.aoa_to_sheet([cabecalho, ...texto]);
    const csv = XLSX.utils.sheet_to_csv(ws, { FS: ';' });
    baixarBlob(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }), nomeArquivo + '.csv');
    return;
  }
  const colunas = cabecalho.map((_, i) => 'c' + i);
  imprimirTabela(`${titulo} — Aldemir Transportes`, texto.map(l => Object.fromEntries(l.map((v, i) => ['c' + i, v]))), cabecalho, colunas);
}
function botoesExportar(prefixo) {
  return `<div class="manut-export">
    <button class="btn btn-sm" id="${prefixo}-xlsx">Excel</button>
    <button class="btn btn-sm" id="${prefixo}-csv">CSV</button>
    <button class="btn btn-sm" id="${prefixo}-print">Imprimir / PDF</button>
  </div>`;
}
function ligarExportar(prefixo, fn) {
  ['xlsx', 'csv', 'print'].forEach(f => qs(`#${prefixo}-${f}`)?.addEventListener('click', () => fn(f)));
}

// ─── GRÁFICOS ───────────────────────────────────────────────────────────
function graficoEmpilhado(canvasId, labels, datasets, horizontal = false) {
  destruirGrafico(canvasId);
  const eixoValor = { stacked: true, beginAtZero: true, ticks: { color: corTexto(), callback: v => 'R$ ' + Number(v).toLocaleString('pt-BR') }, grid: { color: corGrid() } };
  const eixoCat = { stacked: true, ticks: { color: corTexto(), autoSkip: false, maxRotation: 30 }, grid: { display: false } };
  CHART_REGISTRY[canvasId] = new Chart(qs('#' + canvasId).getContext('2d'), {
    type: 'bar',
    data: { labels, datasets: datasets.map(d => ({ ...d, borderWidth: 0, borderRadius: 3 })) },
    options: {
      indexAxis: horizontal ? 'y' : 'x',
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { color: corTexto() } },
        tooltip: { callbacks: {
          label: c => `${c.dataset.label}: ${fmtBRL(horizontal ? c.parsed.x : c.parsed.y)}`,
          footer: itens => 'Total: ' + fmtBRL(itens.length ? c_total(itens[0].chart, itens[0].dataIndex) : 0),
        } },
      },
      scales: horizontal ? { x: eixoValor, y: eixoCat } : { x: eixoCat, y: eixoValor },
    },
  });
}
function c_total(chart, idx) { return chart.data.datasets.reduce((s, d, i) => s + (chart.isDatasetVisible(i) ? (d.data[idx] || 0) : 0), 0); }
function graficoRosca(canvasId, labels, valores, cores) {
  destruirGrafico(canvasId);
  const total = valores.reduce((s, v) => s + v, 0);
  CHART_REGISTRY[canvasId] = new Chart(qs('#' + canvasId).getContext('2d'), {
    type: 'doughnut',
    data: { labels, datasets: [{ data: valores, backgroundColor: cores || PALETA, borderColor: '#1E293B', borderWidth: 2 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '58%',
      plugins: {
        legend: { position: 'right', labels: { color: corTexto(), boxWidth: 12 } },
        tooltip: { callbacks: { label: c => `${c.label}: ${fmtBRL(c.parsed)} (${total ? formatarNumero(c.parsed / total * 100, 1) : 0}%)` } },
      },
    },
  });
}
function caixaGrafico(id, titulo, altura = 300) {
  return `<div class="chart-box"><div class="manut-chart-titulo">${escapeHtml(titulo)}</div><div style="position:relative;height:${altura}px"><canvas id="${id}"></canvas></div></div>`;
}
function rotuloMes(chave) {
  const [ano, mes] = chave.split('-').map(Number);
  return `${['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'][mes - 1]}/${String(ano).slice(-2)}`;
}

// ═════════════════════════════════════════════════════════════════════════
// PAINEL DE MANUTENÇÃO (mostrado no Dashboard)
// ═════════════════════════════════════════════════════════════════════════
// Busca os dados de manutenção uma vez a cada abertura do Dashboard;
// mudar os filtros do Dashboard só redesenha.
let DASH_MANUT_CARREGADO = false;
async function mostrarManutencaoNoDashboard(box, ini, fim, placaSel) {
  if (!box) return;
  if (!DASH_MANUT_CARREGADO || !STATE.manut) {
    box.innerHTML = `<div class="alerta alerta-info">Carregando manutenção...</div>`;
    try {
      await recarregarManutencao();
      STATE.manutUsuarioId = STATE.usuario.id;
      DASH_MANUT_CARREGADO = true;
    } catch (e) {
      if (document.body.contains(box)) box.innerHTML = `<div class="alerta ${e.faltaTabela ? 'alerta-warning' : 'alerta-error'}">${escapeHtml(e.message)}</div>`;
      return;
    }
    if (!document.body.contains(box)) return;
  }
  const v = placaSel && placaSel !== 'Todos' ? STATE.dados.veiculos.find(x => x.placa === placaSel) : null;
  renderPainelManutencao(box, ini, fim, v ? `v:${v.id}` : '');
}

function renderPainelManutencao(conteudo, ini, fim, equip) {
  const m = STATE.manut;
  const doEquip = r => !equip || chaveEquip(r) === equip;
  const gastos = filtroPeriodo(gastosManutencao(), 'data', ini, fim).filter(g => !equip || g.equip === equip);
  const soma = f => gastos.filter(f).reduce((s, g) => s + g.valor, 0);
  const total = soma(() => true), tPecas = soma(g => g.origem === 'peca'), tServ = soma(g => g.origem === 'servico'), tPneus = soma(g => g.origem === 'pneu');

  let abast = filtroPeriodo(abastecimentosParaLista(STATE.dados), 'data', ini, fim).filter(a => a.km_rodado > 0);
  if (equip) abast = equip.startsWith('v:') ? abast.filter(a => a.veiculo_id === camposEquip(equip).veiculo_id) : [];
  const km = abast.reduce((s, a) => s + a.km_rodado, 0);

  const naOficina = m.servicos.filter(s => !s.data_saida && doEquip(s));
  const alertas = calcularAlertasTroca().filter(a => !equip || a.equip === equip);
  const vencidos = alertas.filter(a => a.situacao === 'vencido'), proximos = alertas.filter(a => a.situacao === 'proximo');
  const pneusCriticos = estadoPneus().filter(s => s.status === 'montado' && s.nivelSulco === 'critico' && (!equip || s.equip === equip));
  const preventivo = soma(g => g.tipo === 'preventiva'), comTipo = soma(g => !!g.tipo);

  let html = `
    <div class="kpi-row">
      <div class="kpi vermelho"><div class="kpi-label">Gasto com manutenção</div><div class="kpi-value neg">${fmtBRL(total)}</div></div>
      <div class="kpi"><div class="kpi-label">Peças</div><div class="kpi-value" style="color:${COR_PECAS}">${fmtBRL(tPecas)}</div></div>
      <div class="kpi"><div class="kpi-label">Mão de obra</div><div class="kpi-value" style="color:${COR_SERVICOS}">${fmtBRL(tServ)}</div></div>
      <div class="kpi"><div class="kpi-label">Pneus</div><div class="kpi-value" style="color:${COR_PNEUS}">${fmtBRL(tPneus)}</div></div>
    </div>
    <div class="kpi-row" style="margin-top:14px">
      <div class="kpi amarelo"><div class="kpi-label">Manutenção por KM rodado</div><div class="kpi-value neu">${km > 0 ? fmtBRL(total / km) : '-'}</div><div class="kpi-sub">${km > 0 ? formatarNumero(km, 0) + ' km no período' : 'sem KM no período'}</div></div>
      <div class="kpi verde"><div class="kpi-label">Preventiva (peças + mão de obra)</div><div class="kpi-value pos">${comTipo ? formatarNumero(preventivo / comTipo * 100, 0) + '%' : '-'}</div><div class="kpi-sub">quanto maior, menos quebra na estrada</div></div>
      <div class="kpi roxo"><div class="kpi-label">Na oficina agora</div><div class="kpi-value neu">${naOficina.length}</div><div class="kpi-sub">veículo(s) parado(s)</div></div>
      <div class="kpi ${vencidos.length ? 'vermelho' : 'verde'}"><div class="kpi-label">Trocas vencidas / próximas</div><div class="kpi-value ${vencidos.length ? 'neg' : 'pos'}">${vencidos.length} / ${proximos.length}</div><div class="kpi-sub">${pneusCriticos.length} pneu(s) com sulco crítico</div></div>
    </div>

    <div class="section-title">Atenção agora</div>
    <div class="manut-atencao">
      <div class="manut-card">
        <div class="manut-card-titulo">Na oficina</div>
        ${naOficina.length ? naOficina.map(s => `<div class="manut-linha-alerta">
            <b>${escapeHtml(nomeEquip(chaveEquip(s), false))}</b> · ${escapeHtml(s.servico)}
            <div class="caption">desde ${fmtDataBR(s.data_entrada)} (${diasEntre(s.data_entrada, hojeISO())} dia(s))${s.prestador ? ' · ' + escapeHtml(s.prestador) : ''}</div>
          </div>`).join('') : '<div class="caption">Nenhum veículo parado.</div>'}
      </div>
      <div class="manut-card">
        <div class="manut-card-titulo">Trocas e revisões</div>
        ${[...vencidos, ...proximos].slice(0, 8).map(a => `<div class="manut-linha-alerta">
            ${badgeSituacao(a.situacao)} <b>${escapeHtml(nomeEquip(a.equip, false))}</b> · ${escapeHtml(a.nome)}
            <div class="caption">${textoFalta(a)}</div>
          </div>`).join('') || '<div class="caption">Nenhuma troca vencida ou próxima.</div>'}
        ${vencidos.length + proximos.length > 8 ? `<div class="caption">+ ${vencidos.length + proximos.length - 8} — veja em Manutenção → Histórico.</div>` : ''}
      </div>
      <div class="manut-card">
        <div class="manut-card-titulo">Pneus com sulco crítico (&lt; ${SULCO_MINIMO_MM} mm)</div>
        ${pneusCriticos.length ? pneusCriticos.map(s => `<div class="manut-linha-alerta">
            <b>Pneu ${escapeHtml(s.pneu.numero_fogo)}</b> · ${escapeHtml(rotuloStatusPneu(s))}
            <div class="caption">sulco ${formatarNumero(s.sulco, 1)} mm${s.ultimaInspecao ? ' · inspecionado em ' + fmtDataBR(s.ultimaInspecao) : ''}</div>
          </div>`).join('') : '<div class="caption">Nenhum pneu montado abaixo do limite.</div>'}
      </div>
    </div>
  `;

  if (!gastos.length) {
    html += `<div class="alerta alerta-info" style="margin-top:16px">Nenhum gasto de manutenção no período. Lance peças, mão de obra ou pneus para ver os gráficos.</div>`;
    conteudo.innerHTML = html;
    return;
  }

  html += `
    <div class="section-title">Para onde vai o dinheiro</div>
    ${caixaGrafico('mg-chart-mes', 'Gasto por mês')}
    <div class="two-col" style="margin-top:14px">
      ${caixaGrafico('mg-chart-sistema', 'Por sistema do caminhão', 280)}
      ${caixaGrafico('mg-chart-tipo', 'Preventiva x corretiva x socorro', 280)}
    </div>
    ${equip ? '' : `<div style="margin-top:14px">${caixaGrafico('mg-chart-equip', 'Por veículo', Math.max(220, 34 * new Set(gastos.map(g => g.equip)).size + 70))}</div>`}
    <div class="section-title">Peças que mais pesaram no período</div>
    <div id="mg-top-pecas"></div>
  `;
  conteudo.innerHTML = html;

  // Por mês (empilhado)
  const meses = [...new Set(gastos.map(g => g.data.slice(0, 7)))].sort();
  const porMes = origem => meses.map(mm => gastos.filter(g => g.origem === origem && g.data.startsWith(mm)).reduce((s, g) => s + g.valor, 0));
  graficoEmpilhado('mg-chart-mes', meses.map(rotuloMes), [
    { label: 'Peças', data: porMes('peca'), backgroundColor: COR_PECAS },
    { label: 'Mão de obra', data: porMes('servico'), backgroundColor: COR_SERVICOS },
    { label: 'Pneus', data: porMes('pneu'), backgroundColor: COR_PNEUS },
  ]);

  // Por sistema
  const porSistema = somarPorChave(gastos, g => g.sistema || 'Outros', g => g.valor);
  const sistemas = Object.keys(porSistema).sort((a, b) => porSistema[b] - porSistema[a]);
  graficoRosca('mg-chart-sistema', sistemas, sistemas.map(s => porSistema[s]));

  // Por tipo
  const tipos = Object.keys(MANUT_TIPOS).filter(t => soma(g => g.tipo === t) > 0);
  graficoRosca('mg-chart-tipo', tipos.map(t => MANUT_TIPOS[t]), tipos.map(t => soma(g => g.tipo === t)), tipos.map(t => CORES_TIPO[t]));

  // Por veículo
  if (!equip) {
    const equips = [...new Set(gastos.map(g => g.equip))];
    const totalEq = e => gastos.filter(g => g.equip === e).reduce((s, g) => s + g.valor, 0);
    equips.sort((a, b) => totalEq(b) - totalEq(a));
    const rot = equips.map(e => e ? nomeEquip(e) : 'Pneus comprados (estoque)');
    const serie = origem => equips.map(e => gastos.filter(g => g.equip === e && g.origem === origem).reduce((s, g) => s + g.valor, 0));
    graficoEmpilhado('mg-chart-equip', rot, [
      { label: 'Peças', data: serie('peca'), backgroundColor: COR_PECAS },
      { label: 'Mão de obra', data: serie('servico'), backgroundColor: COR_SERVICOS },
      { label: 'Pneus', data: serie('pneu'), backgroundColor: COR_PNEUS },
    ], true);
  }

  // Top peças
  const pecas = filtroPeriodo(m.pecas, 'data', ini, fim).filter(doEquip);
  const grupos = {};
  for (const p of pecas) {
    const k = normalizarTexto(p.peca);
    const g = grupos[k] = grupos[k] || { nome: p.peca, sistema: p.sistema, vezes: 0, qtd: 0, total: 0, ultima: '' };
    g.vezes++; g.qtd += p.quantidade; g.total += p.valor_total; if (p.data > g.ultima) g.ultima = p.data;
  }
  const top = Object.values(grupos).sort((a, b) => b.total - a.total).slice(0, 10);
  qs('#mg-top-pecas').innerHTML = top.length ? `<table class="tabela-simples"><thead><tr>
      <th>Peça</th><th>Sistema</th><th>Lançamentos</th><th>Quantidade</th><th>Total</th><th>Última compra</th>
    </tr></thead><tbody>${top.map(g => `<tr>
      <td>${escapeHtml(g.nome)}</td><td>${escapeHtml(g.sistema)}</td><td>${g.vezes}</td><td>${formatarNumero(g.qtd, g.qtd % 1 ? 2 : 0)}</td>
      <td class="lanc-valor neg">${fmtBRL(g.total)}</td><td>${fmtDataBR(g.ultima)}</td>
    </tr>`).join('')}</tbody></table>` : '<div class="caption">Nenhuma peça no período.</div>';
}

// ═════════════════════════════════════════════════════════════════════════
// PEÇAS
// ═════════════════════════════════════════════════════════════════════════
function renderManutPecas(corpo) {
  corpo.innerHTML = `
    <div class="login-abas" style="max-width:420px;">
      <button class="login-aba-btn ${MANUT_SUB.pecas === 'novo' ? 'active' : ''}" data-sub="novo">Lançar peças</button>
      <button class="login-aba-btn ${MANUT_SUB.pecas === 'lista' ? 'active' : ''}" data-sub="lista">Lançamentos (${STATE.manut.pecas.length})</button>
    </div>
    <div id="pc-corpo"></div>
  `;
  qsa('[data-sub]', corpo).forEach(b => b.addEventListener('click', () => { MANUT_SUB.pecas = b.dataset.sub; renderManutPecas(corpo); }));
  if (MANUT_SUB.pecas === 'novo') renderFormPecas(qs('#pc-corpo'), null);
  else renderListaPecas(qs('#pc-corpo'));
}

function renderFormPecas(container, registro, aoCancelar) {
  if (!listaEquipamentos().length) {
    container.innerHTML = `<div class="alerta alerta-warning">Cadastre ao menos um cavalo ou carreta (Cadastro → Frota) antes de lançar peças.</div>`;
    return;
  }
  const m = STATE.manut;
  const suf = registro ? 'e' + registro.id : 'novo';
  const equip = registro ? chaveEquip(registro) : (MANUT_ULTIMO_EQUIP || listaEquipamentos()[0].chave);
  const todasPecas = distintos([...Object.values(SUGESTOES_PECAS).flat(), ...m.pecas.map(p => p.peca)]);

  container.innerHTML = `
    <div id="pc-msg-${suf}"></div>
    ${datalist(`dl-forn-${suf}`, distintos(m.pecas.map(p => p.fornecedor)))}
    ${datalist(`dl-marca-${suf}`, distintos(m.pecas.map(p => p.marca)))}
    ${datalist(`dl-os-${suf}`, distintos([...m.pecas.map(p => p.os_numero), ...m.servicos.map(s => s.os_numero)]))}
    <div class="manut-card">
      <div class="manut-card-titulo">${registro ? `Editando lançamento #${registro.id}` : 'Dados da compra / troca'}</div>
      <div class="form-row cols-4">
        <div class="field"><label>Data *</label><input type="date" id="pc-data-${suf}" value="${registro ? registro.data : hojeISO()}"></div>
        <div class="field"><label>Veículo *</label><select id="pc-equip-${suf}">${opcoesEquipHtml(equip)}</select></div>
        <div class="field"><label>Hodômetro (KM)</label>${campoNum(`pc-hod-${suf}`, registro ? registro.hodometro : null, 0)}<div class="campo-dica" id="pc-kmdica-${suf}"></div></div>
        <div class="field"><label>Motorista</label><select id="pc-mot-${suf}">${opcoesMotorista(registro ? registro.motorista_id : null)}</select></div>
      </div>
      <div class="form-row cols-4">
        <div class="field"><label>Tipo de manutenção *</label><select id="pc-tipo-${suf}">${opcoesObj(MANUT_TIPOS, registro ? registro.tipo : 'corretiva')}</select></div>
        <div class="field"><label>Nº da OS / referência</label><input type="text" id="pc-os-${suf}" list="dl-os-${suf}" value="${escapeHtml(registro ? registro.os_numero || '' : '')}" placeholder="liga peças e mão de obra"></div>
        <div class="field"><label>Fornecedor / loja</label><input type="text" id="pc-forn-${suf}" list="dl-forn-${suf}" value="${escapeHtml(registro ? registro.fornecedor || '' : '')}"></div>
        <div class="field"><label>Nota fiscal</label><input type="text" id="pc-nf-${suf}" value="${escapeHtml(registro ? registro.nota_fiscal || '' : '')}"></div>
      </div>
    </div>
    <div id="pc-itens-${suf}"></div>
    ${registro ? '' : `<button class="btn btn-sm" id="pc-add-${suf}">+ Adicionar outra peça nesta mesma nota</button>`}
    <div class="field" style="margin-top:12px"><label>Observações</label><textarea id="pc-obs-${suf}" rows="2" placeholder="Ex.: barulho na roda, trocado na estrada...">${escapeHtml(registro ? registro.observacoes || '' : '')}</textarea></div>
    <div class="manut-total">Total do lançamento: <b id="pc-total-${suf}">R$ 0,00</b></div>
    <div class="form-row ${registro ? 'cols-2' : ''}">
      <button class="btn btn-primary btn-block" id="pc-salvar-${suf}">${registro ? 'Salvar alterações' : 'Salvar peças'}</button>
      ${registro ? `<button class="btn btn-block" id="pc-cancelar-${suf}">Cancelar</button>` : ''}
    </div>
    ${datalist(`dl-pecas-todas-${suf}`, todasPecas)}
  `;

  const itensBox = qs(`#pc-itens-${suf}`, container);
  let contador = 0;
  const equipAtual = () => qs(`#pc-equip-${suf}`, container).value;

  const recalcular = () => {
    let total = 0;
    const cards = qsa('.manut-item', itensBox);
    cards.forEach((card, i) => {
      const t = parseNumeroBR(qs('.it-qtd', card).value) * parseNumeroBR(qs('.it-valor', card).value);
      qs('.it-total', card).value = fmtBRL(t);
      qs('.it-numero', card).textContent = `Peça ${i + 1}`;
      total += t;
    });
    qsa('.it-remover', itensBox).forEach(b => { b.style.display = cards.length > 1 ? '' : 'none'; });
    qs(`#pc-total-${suf}`, container).textContent = fmtBRL(total);
  };

  // Mostra quando essa peça foi trocada pela última vez neste veículo.
  const atualizarDica = card => {
    const nome = normalizarTexto(qs('.it-peca', card).value);
    const dica = qs('.it-dica', card);
    if (!nome) { dica.innerHTML = ''; return; }
    const eq = equipAtual();
    const anteriores = m.pecas.filter(p => chaveEquip(p) === eq && normalizarTexto(p.peca) === nome && (!registro || p.id !== registro.id))
      .sort((a, b) => a.data < b.data ? 1 : -1);
    if (!anteriores.length) { dica.innerHTML = `<span class="caption">Primeira vez que essa peça é lançada para ${escapeHtml(nomeEquip(eq, false))}.</span>`; return; }
    const u = anteriores[0];
    const dataAtual = qs(`#pc-data-${suf}`, container).value || hojeISO();
    const hodAtual = parseNumeroBR(qs(`#pc-hod-${suf}`, container).value);
    const kmDesde = u.hodometro && hodAtual ? hodAtual - u.hodometro : null;
    dica.innerHTML = `🕓 Última troca neste veículo: <b>${fmtDataBR(u.data)}</b>${u.hodometro ? ` com ${formatarNumero(u.hodometro, 0)} km` : ''}
      — há ${diasEntre(u.data, dataAtual)} dia(s)${kmDesde !== null ? `, rodou ${formatarNumero(kmDesde, 0)} km` : ''}.
      ${anteriores.length > 1 ? `Já foram ${anteriores.length} troca(s).` : ''} ${u.marca ? `Marca anterior: ${escapeHtml(u.marca)}.` : ''}`;
  };

  // Sugere o intervalo de troca: primeiro o que já foi usado nesse veículo, depois a tabela de sugestões.
  const sugerirIntervalo = card => {
    const nome = normalizarTexto(qs('.it-peca', card).value);
    const inKm = qs('.it-intkm', card), inDias = qs('.it-intdias', card);
    if (!nome || parseNumeroBR(inKm.value) || parseNumeroBR(inDias.value)) return;
    const anterior = m.pecas.filter(p => normalizarTexto(p.peca) === nome && (p.intervalo_km || p.intervalo_dias))
      .sort((a, b) => (chaveEquip(b) === equipAtual()) - (chaveEquip(a) === equipAtual()) || (a.data < b.data ? 1 : -1))[0];
    const sug = anterior ? { km: anterior.intervalo_km, dias: anterior.intervalo_dias } : INTERVALOS_SUGERIDOS[nome];
    if (!sug) return;
    if (sug.km) inKm.value = formatarNumero(sug.km, 0);
    if (sug.dias) inDias.value = formatarNumero(sug.dias, 0);
    qs('.it-intorigem', card).textContent = anterior ? '(mesmo intervalo do último lançamento)' : '(sugestão — ajuste se precisar)';
  };

  const adicionarItem = (dados = {}) => {
    const i = contador++;
    const card = el(`<div class="manut-item">
      <div class="manut-item-topo"><span class="it-numero">Peça</span><button class="btn btn-xs btn-danger it-remover" type="button">Remover</button></div>
      <div class="form-row cols-3">
        <div class="field"><label>Sistema *</label><select class="it-sistema">${opcoesLista(MANUT_SISTEMAS, dados.sistema || 'Filtros e lubrificação')}</select></div>
        <div class="field"><label>Peça *</label><input type="text" class="it-peca" list="dl-pecas-${suf}-${i}" value="${escapeHtml(dados.peca || '')}" placeholder="Digite ou escolha"></div>
        <div class="field"><label>Código / referência</label><input type="text" class="it-codigo" value="${escapeHtml(dados.codigo || '')}"></div>
      </div>
      <div class="form-row cols-4">
        <div class="field"><label>Marca</label><input type="text" class="it-marca" list="dl-marca-${suf}" value="${escapeHtml(dados.marca || '')}"></div>
        <div class="field"><label>Quantidade *</label>${campoNum('', dados.quantidade ?? 1, 0, 'it-qtd')}</div>
        <div class="field"><label>Valor unitário (R$)</label>${campoNum('', dados.valor_unitario, 2, 'it-valor')}</div>
        <div class="field"><label>Total</label><input type="text" class="it-total" readonly tabindex="-1"></div>
      </div>
      <div class="form-row cols-3">
        <div class="field"><label>Garantia (meses)</label>${campoNum('', dados.garantia_meses, 0, 'it-garantia')}</div>
        <div class="field"><label>Trocar de novo a cada (KM)</label>${campoNum('', dados.intervalo_km, 0, 'it-intkm')}</div>
        <div class="field"><label>… ou a cada (dias)</label>${campoNum('', dados.intervalo_dias, 0, 'it-intdias')}<div class="campo-dica it-intorigem"></div></div>
      </div>
      <div class="manut-dica it-dica"></div>
      <datalist id="dl-pecas-${suf}-${i}"></datalist>
    </div>`);
    itensBox.appendChild(card);
    const preencherSugestoes = () => {
      const sis = qs('.it-sistema', card).value;
      const lista = distintos([...(SUGESTOES_PECAS[sis] || []), ...m.pecas.filter(p => p.sistema === sis).map(p => p.peca)]);
      qs(`#dl-pecas-${suf}-${i}`, card).innerHTML = (lista.length ? lista : todasPecas).map(v => `<option value="${escapeHtml(v)}">`).join('');
    };
    preencherSugestoes();
    qs('.it-sistema', card).addEventListener('change', preencherSugestoes);
    qs('.it-peca', card).addEventListener('change', () => {
      // Se a peça é conhecida, ajusta o sistema automaticamente.
      const nome = normalizarTexto(qs('.it-peca', card).value);
      const sis = Object.keys(SUGESTOES_PECAS).find(s => SUGESTOES_PECAS[s].some(p => normalizarTexto(p) === nome))
        || (m.pecas.find(p => normalizarTexto(p.peca) === nome) || {}).sistema;
      if (sis && MANUT_SISTEMAS.includes(sis)) { qs('.it-sistema', card).value = sis; preencherSugestoes(); }
      sugerirIntervalo(card); atualizarDica(card);
    });
    // setTimeout: deixa a máscara de número (helpers.js) formatar o campo antes de recalcular
    qsa('.it-qtd, .it-valor', card).forEach(inp => inp.addEventListener('input', () => setTimeout(recalcular)));
    qs('.it-remover', card).addEventListener('click', () => { card.remove(); recalcular(); });
    if (dados.peca) atualizarDica(card);
    recalcular();
  };

  adicionarItem(registro || {});
  qs(`#pc-add-${suf}`, container)?.addEventListener('click', () => adicionarItem({ sistema: qs('.manut-item:last-child .it-sistema', itensBox)?.value }));
  const atualizarKm = () => {
    qs(`#pc-kmdica-${suf}`, container).innerHTML = textoKmAtual(equipAtual());
    qsa('.manut-item', itensBox).forEach(atualizarDica);
  };
  qs(`#pc-equip-${suf}`, container).addEventListener('change', atualizarKm);
  qs(`#pc-hod-${suf}`, container).addEventListener('change', () => qsa('.manut-item', itensBox).forEach(atualizarDica));
  qs(`#pc-data-${suf}`, container).addEventListener('change', () => qsa('.manut-item', itensBox).forEach(atualizarDica));
  atualizarKm();
  qs(`#pc-cancelar-${suf}`, container)?.addEventListener('click', () => aoCancelar && aoCancelar());
  qs(`#pc-salvar-${suf}`, container).addEventListener('click', () => salvarPecas(container, suf, registro));
}

async function salvarPecas(container, suf, registro) {
  const msg = qs(`#pc-msg-${suf}`, container);
  const equip = qs(`#pc-equip-${suf}`, container).value;
  const cabecalho = {
    data: qs(`#pc-data-${suf}`, container).value,
    ...camposEquip(equip),
    hodometro: numOuNulo(qs(`#pc-hod-${suf}`, container).value),
    motorista_id: qs(`#pc-mot-${suf}`, container).value ? parseInt(qs(`#pc-mot-${suf}`, container).value) : null,
    tipo: qs(`#pc-tipo-${suf}`, container).value,
    os_numero: nuloSeVazio(qs(`#pc-os-${suf}`, container).value),
    fornecedor: nuloSeVazio(qs(`#pc-forn-${suf}`, container).value),
    nota_fiscal: nuloSeVazio(qs(`#pc-nf-${suf}`, container).value),
    observacoes: nuloSeVazio(qs(`#pc-obs-${suf}`, container).value),
  };
  const itens = qsa('.manut-item', container).map(card => ({
    sistema: qs('.it-sistema', card).value,
    peca: qs('.it-peca', card).value.trim(),
    codigo: nuloSeVazio(qs('.it-codigo', card).value),
    marca: nuloSeVazio(qs('.it-marca', card).value),
    quantidade: parseNumeroBR(qs('.it-qtd', card).value),
    valor_unitario: parseNumeroBR(qs('.it-valor', card).value),
    garantia_meses: numOuNulo(qs('.it-garantia', card).value),
    intervalo_km: numOuNulo(qs('.it-intkm', card).value),
    intervalo_dias: numOuNulo(qs('.it-intdias', card).value),
  }));

  const erros = [];
  if (!cabecalho.data) erros.push('Informe a data.');
  if (cabecalho.data > hojeISO()) erros.push('A data não pode ser no futuro.');
  if (!equip) erros.push('Escolha o veículo.');
  itens.forEach((it, i) => {
    const n = itens.length > 1 ? ` (peça ${i + 1})` : '';
    if (!it.peca) erros.push(`Informe o nome da peça${n}.`);
    if (it.quantidade <= 0) erros.push(`Informe a quantidade${n}.`);
    if (it.intervalo_km && !cabecalho.hodometro && tipoEquip(equip) === 'cavalo') erros.push(`Para avisar a próxima troca por KM, informe o hodômetro${n}.`);
  });
  if (erros.length) { msg.innerHTML = erros.map(e => `<div class="alerta alerta-error">${escapeHtml(e)}</div>`).join(''); msg.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }

  const btn = qs(`#pc-salvar-${suf}`, container);
  btn.disabled = true; btn.textContent = 'Salvando...';
  try {
    if (registro) {
      await atualizarManut('manutencao_pecas', registro.id, { ...cabecalho, ...itens[0] });
    } else {
      await inserirManut('manutencao_pecas', itens.map(it => ({ ...cabecalho, ...it, criado_por_id: STATE.usuario.id })));
    }
    MANUT_ULTIMO_EQUIP = equip;
    const total = itens.reduce((s, it) => s + it.quantidade * it.valor_unitario, 0);
    await concluirGravacaoManut(registro ? 'Lançamento atualizado.' : `${itens.length} peça(s) lançada(s) para ${nomeEquip(equip, false)} — ${fmtBRL(total)}.`,
      () => { MANUT_SUB.pecas = registro ? 'lista' : 'novo'; });
  } catch (e) {
    msg.innerHTML = `<div class="alerta alerta-error">${escapeHtml(e.message)}</div>`;
    btn.disabled = false; btn.textContent = registro ? 'Salvar alterações' : 'Salvar peças';
  }
}

function renderListaPecas(container) {
  const m = STATE.manut;
  if (!m.pecas.length) { container.innerHTML = `<div class="alerta alerta-info">Nenhuma peça lançada ainda.</div>`; return; }
  const f = MANUT_FILTRO_PECAS;
  container.innerHTML = `
    <div class="manut-filtros">
      <div class="field"><label>Veículo</label><select id="fp-equip">${opcoesEquipHtml(f.equip, 'Todos')}</select></div>
      <div class="field"><label>Sistema</label><select id="fp-sistema">${opcoesLista(MANUT_SISTEMAS, f.sistema, 'Todos')}</select></div>
      <div class="field"><label>Tipo</label><select id="fp-tipo"><option value="">Todos</option>${opcoesObj(MANUT_TIPOS, f.tipo)}</select></div>
      <div class="field"><label>De</label><input type="date" id="fp-ini" value="${f.ini}"></div>
      <div class="field"><label>Até</label><input type="date" id="fp-fim" value="${f.fim}"></div>
      <div class="field"><label>Buscar</label><input type="search" id="fp-busca" value="${escapeHtml(f.busca)}" placeholder="peça, marca, NF, OS..."></div>
    </div>
    <div id="fp-editor"></div>
    <div id="fp-resultado"></div>
  `;
  const aplicar = () => {
    Object.assign(f, { equip: qs('#fp-equip').value, sistema: qs('#fp-sistema').value, tipo: qs('#fp-tipo').value, ini: qs('#fp-ini').value, fim: qs('#fp-fim').value, busca: qs('#fp-busca').value });
    desenharResultadoPecas();
  };
  ['fp-equip', 'fp-sistema', 'fp-tipo', 'fp-ini', 'fp-fim'].forEach(id => qs('#' + id).addEventListener('change', aplicar));
  qs('#fp-busca').addEventListener('input', aplicar);
  desenharResultadoPecas();
}

function desenharResultadoPecas() {
  const f = MANUT_FILTRO_PECAS;
  const busca = normalizarTexto(f.busca);
  const lista = filtroPeriodo(STATE.manut.pecas, 'data', f.ini, f.fim).filter(p =>
    (!f.equip || chaveEquip(p) === f.equip) && (!f.sistema || p.sistema === f.sistema) && (!f.tipo || p.tipo === f.tipo) &&
    (!busca || normalizarTexto([p.peca, p.marca, p.codigo, p.fornecedor, p.nota_fiscal, p.os_numero, p.observacoes, nomeEquip(chaveEquip(p))].join(' ')).includes(busca)));
  const total = lista.reduce((s, p) => s + p.valor_total, 0);
  const box = qs('#fp-resultado');
  box.innerHTML = `
    <div class="manut-resumo-lista"><span><b>${lista.length}</b> lançamento(s)</span><span>Total: <b class="lanc-valor neg">${fmtBRL(total)}</b></span>${botoesExportar('fp-exp')}</div>
    ${lista.length ? `<div class="tabela-rolagem"><table class="tabela-simples"><thead><tr>
      <th>Data</th><th>Veículo</th><th>KM</th><th>Sistema</th><th>Peça</th><th>Marca</th><th>Qtd</th><th>Unitário</th><th>Total</th><th>Tipo</th><th>Fornecedor</th><th>NF / OS</th><th>Próxima troca</th><th></th>
    </tr></thead><tbody>${lista.map(p => `<tr>
      <td>${fmtDataBR(p.data)}</td><td>${escapeHtml(nomeEquip(chaveEquip(p)))}</td><td>${p.hodometro ? formatarNumero(p.hodometro, 0) : '-'}</td>
      <td>${escapeHtml(p.sistema)}</td><td><b>${escapeHtml(p.peca)}</b>${p.codigo ? `<div class="caption">${escapeHtml(p.codigo)}</div>` : ''}</td>
      <td>${escapeHtml(p.marca || '-')}</td><td>${formatarNumero(p.quantidade, p.quantidade % 1 ? 2 : 0)}</td><td>${fmtBRL(p.valor_unitario)}</td>
      <td class="lanc-valor neg">${fmtBRL(p.valor_total)}</td><td>${badgeTipoManut(p.tipo)}</td><td>${escapeHtml(p.fornecedor || '-')}</td>
      <td>${escapeHtml([p.nota_fiscal && 'NF ' + p.nota_fiscal, p.os_numero && 'OS ' + p.os_numero].filter(Boolean).join(' · ') || '-')}</td>
      <td>${textoProximaTroca(p)}</td>
      <td class="acoes"><button class="btn btn-xs" data-edit="${p.id}">Editar</button>${ehGerente() ? `<button class="btn btn-xs btn-danger" data-del="${p.id}">Apagar</button>` : ''}</td>
    </tr>`).join('')}</tbody></table></div>` : '<div class="alerta alerta-info">Nenhum lançamento com esses filtros.</div>'}
  `;
  qsa('[data-edit]', box).forEach(b => b.addEventListener('click', () => {
    const reg = buscarPorId(STATE.manut.pecas, parseInt(b.dataset.edit));
    const ed = qs('#fp-editor');
    renderFormPecas(ed, reg, () => { ed.innerHTML = ''; });
    ed.scrollIntoView({ behavior: 'smooth' });
  }));
  qsa('[data-del]', box).forEach(b => b.addEventListener('click', async () => {
    const reg = buscarPorId(STATE.manut.pecas, parseInt(b.dataset.del));
    if (!confirm(`Apagar "${reg.peca}" de ${fmtDataBR(reg.data)} (${nomeEquip(chaveEquip(reg), false)})? Não dá para desfazer.`)) return;
    try { await apagarManut('manutencao_pecas', reg.id); await concluirGravacaoManut('Lançamento apagado.'); }
    catch (e) { alert(e.message); }
  }));
  ligarExportar('fp-exp', formato => exportarManut(formato, 'Peças', 'manutencao_pecas',
    ['Data', 'Veículo', 'Tipo veículo', 'Hodômetro', 'Sistema', 'Peça', 'Código', 'Marca', 'Quantidade', 'Valor unitário', 'Total', 'Tipo manutenção', 'Fornecedor', 'Nota fiscal', 'OS', 'Garantia (meses)', 'Intervalo KM', 'Intervalo dias', 'Motorista', 'Observações'],
    lista.map(p => [p.data, nomeEquip(chaveEquip(p), false), tipoEquip(chaveEquip(p)), p.hodometro, p.sistema, p.peca, p.codigo, p.marca, p.quantidade, p.valor_unitario, p.valor_total,
      MANUT_TIPOS[p.tipo], p.fornecedor, p.nota_fiscal, p.os_numero, p.garantia_meses, p.intervalo_km, p.intervalo_dias, p.motorista_id ? nomeMotorista(STATE.dados, p.motorista_id) : '', p.observacoes]),
    [0]));
}
function textoProximaTroca(r) {
  const partes = [];
  if (r.intervalo_km && r.hodometro) partes.push(`${formatarNumero(r.hodometro + r.intervalo_km, 0)} km`);
  if (r.intervalo_dias) partes.push(fmtDataBR(somarDias(r.data || r.data_entrada, r.intervalo_dias)));
  return partes.join(' ou ') || '-';
}

// ═════════════════════════════════════════════════════════════════════════
// MÃO DE OBRA
// ═════════════════════════════════════════════════════════════════════════
function renderManutServicos(corpo) {
  corpo.innerHTML = `
    <div class="login-abas" style="max-width:420px;">
      <button class="login-aba-btn ${MANUT_SUB.servicos === 'novo' ? 'active' : ''}" data-sub="novo">Lançar serviço</button>
      <button class="login-aba-btn ${MANUT_SUB.servicos === 'lista' ? 'active' : ''}" data-sub="lista">Lançamentos (${STATE.manut.servicos.length})</button>
    </div>
    <div id="sv-corpo"></div>
  `;
  qsa('[data-sub]', corpo).forEach(b => b.addEventListener('click', () => { MANUT_SUB.servicos = b.dataset.sub; renderManutServicos(corpo); }));
  if (MANUT_SUB.servicos === 'novo') renderFormServico(qs('#sv-corpo'), null);
  else renderListaServicos(qs('#sv-corpo'));
}

async function renderFormServico(container, registro, aoCancelar) {
  if (!listaEquipamentos().length) {
    container.innerHTML = `<div class="alerta alerta-warning">Cadastre ao menos um cavalo ou carreta (Cadastro → Frota) antes de lançar serviços.</div>`;
    return;
  }
  const m = STATE.manut;
  const suf = registro ? 'e' + registro.id : 'novo';
  const r = registro || {};
  const equip = registro ? chaveEquip(registro) : (MANUT_ULTIMO_EQUIP || listaEquipamentos()[0].chave);
  const naOficina = registro ? !registro.data_saida : false;

  container.innerHTML = `
    <div id="sv-msg-${suf}"></div>
    ${datalist(`dl-serv-${suf}`, distintos([...SUGESTOES_SERVICOS, ...m.servicos.map(s => s.servico)]))}
    ${datalist(`dl-prest-${suf}`, distintos(m.servicos.map(s => s.prestador)))}
    ${datalist(`dl-os-sv-${suf}`, distintos([...m.pecas.map(p => p.os_numero), ...m.servicos.map(s => s.os_numero)]))}
    <datalist id="dl-cid-sv-${suf}"></datalist>
    <div class="manut-card">
      <div class="manut-card-titulo">${registro ? `Editando serviço #${registro.id}` : 'Veículo e período na oficina'}</div>
      <div class="form-row cols-4">
        <div class="field"><label>Veículo *</label><select id="sv-equip-${suf}">${opcoesEquipHtml(equip)}</select></div>
        <div class="field"><label>Entrada *</label><input type="date" id="sv-ent-${suf}" value="${r.data_entrada || hojeISO()}"></div>
        <div class="field"><label>Saída</label><input type="date" id="sv-sai-${suf}" value="${r.data_saida || (registro ? '' : hojeISO())}" ${naOficina ? 'disabled' : ''}>
          <label class="manut-check"><input type="checkbox" id="sv-aberto-${suf}" ${naOficina ? 'checked' : ''}> ainda está na oficina</label></div>
        <div class="field"><label>Hodômetro (KM)</label>${campoNum(`sv-hod-${suf}`, r.hodometro, 0)}<div class="campo-dica" id="sv-kmdica-${suf}"></div></div>
      </div>
      <div class="manut-dica" id="sv-parado-${suf}"></div>
    </div>
    <div class="manut-card">
      <div class="manut-card-titulo">Serviço</div>
      <div class="form-row cols-3">
        <div class="field"><label>Tipo de manutenção *</label><select id="sv-tipo-${suf}">${opcoesObj(MANUT_TIPOS, r.tipo || 'corretiva')}</select></div>
        <div class="field"><label>Sistema *</label><select id="sv-sis-${suf}">${opcoesLista(MANUT_SISTEMAS, r.sistema || 'Motor')}</select></div>
        <div class="field"><label>Serviço realizado *</label><input type="text" id="sv-serv-${suf}" list="dl-serv-${suf}" value="${escapeHtml(r.servico || '')}" placeholder="Digite ou escolha"></div>
      </div>
      <div class="manut-dica" id="sv-dica-${suf}"></div>
      <div class="form-row cols-4">
        <div class="field"><label>Quem fez *</label><select id="sv-ptipo-${suf}">${opcoesObj(PRESTADOR_TIPOS, r.prestador_tipo || 'oficina')}</select></div>
        <div class="field"><label>Oficina / mecânico</label><input type="text" id="sv-prest-${suf}" list="dl-prest-${suf}" value="${escapeHtml(r.prestador || '')}"></div>
        <div class="field"><label>Cidade</label><input type="text" id="sv-cid-${suf}" list="dl-cid-sv-${suf}" value="${escapeHtml(r.cidade || '')}"></div>
        <div class="field"><label>Motorista</label><select id="sv-mot-${suf}">${opcoesMotorista(r.motorista_id ?? null)}</select></div>
      </div>
    </div>
    <div class="manut-card">
      <div class="manut-card-titulo">Valores e garantia</div>
      <div class="form-row cols-4">
        <div class="field"><label>Valor da mão de obra (R$) *</label>${campoNum(`sv-valor-${suf}`, r.valor, 2)}</div>
        <div class="field"><label>Horas trabalhadas</label>${campoNum(`sv-horas-${suf}`, r.horas, 1)}<div class="campo-dica" id="sv-valorhora-${suf}"></div></div>
        <div class="field"><label>Nota fiscal / recibo</label><input type="text" id="sv-nf-${suf}" value="${escapeHtml(r.nota_fiscal || '')}"></div>
        <div class="field"><label>Nº da OS / referência</label><input type="text" id="sv-os-${suf}" list="dl-os-sv-${suf}" value="${escapeHtml(r.os_numero || '')}"></div>
      </div>
      <div class="form-row cols-3">
        <div class="field"><label>Garantia do serviço (dias)</label>${campoNum(`sv-gar-${suf}`, r.garantia_dias, 0)}</div>
        <div class="field"><label>Repetir a cada (KM)</label>${campoNum(`sv-intkm-${suf}`, r.intervalo_km, 0)}</div>
        <div class="field"><label>… ou a cada (dias)</label>${campoNum(`sv-intdias-${suf}`, r.intervalo_dias, 0)}</div>
      </div>
      <div class="field"><label>Observações / defeito encontrado</label><textarea id="sv-obs-${suf}" rows="2">${escapeHtml(r.observacoes || '')}</textarea></div>
    </div>
    <div class="form-row ${registro ? 'cols-2' : ''}">
      <button class="btn btn-primary btn-block" id="sv-salvar-${suf}">${registro ? 'Salvar alterações' : 'Salvar serviço'}</button>
      ${registro ? `<button class="btn btn-block" id="sv-cancelar-${suf}">Cancelar</button>` : ''}
    </div>
  `;
  const $ = s => qs(`#sv-${s}-${suf}`, container);
  const atualizarInfo = () => {
    $('kmdica').innerHTML = textoKmAtual($('equip').value);
    const ent = $('ent').value, sai = $('aberto').checked ? hojeISO() : $('sai').value;
    $('parado').innerHTML = ent && sai && sai >= ent
      ? `⏱ Veículo parado: <b>${diasEntre(ent, sai) + 1} dia(s)</b>${$('aberto').checked ? ' até hoje (ainda na oficina)' : ''}.` : '';
    const v = parseNumeroBR($('valor').value), h = parseNumeroBR($('horas').value);
    $('valorhora').textContent = v && h ? `${fmtBRL(v / h)} por hora` : '';
    const nome = normalizarTexto($('serv').value);
    const ant = nome ? m.servicos.filter(s => chaveEquip(s) === $('equip').value && normalizarTexto(s.servico) === nome && (!registro || s.id !== registro.id))
      .sort((a, b) => a.data_entrada < b.data_entrada ? 1 : -1) : [];
    $('dica').innerHTML = ant.length ? `🕓 Último "${escapeHtml(ant[0].servico)}" neste veículo: <b>${fmtDataBR(ant[0].data_entrada)}</b>${ant[0].hodometro ? ` com ${formatarNumero(ant[0].hodometro, 0)} km` : ''}${ant[0].prestador ? ` (${escapeHtml(ant[0].prestador)})` : ''} — há ${diasEntre(ant[0].data_entrada, ent || hojeISO())} dia(s). Feito ${ant.length} vez(es) antes.` : '';
    if (nome && !parseNumeroBR($('intkm').value) && !parseNumeroBR($('intdias').value)) {
      const comInt = m.servicos.filter(s => normalizarTexto(s.servico) === nome && (s.intervalo_km || s.intervalo_dias)).sort((a, b) => a.data_entrada < b.data_entrada ? 1 : -1)[0];
      if (comInt) { if (comInt.intervalo_km) $('intkm').value = formatarNumero(comInt.intervalo_km, 0); if (comInt.intervalo_dias) $('intdias').value = formatarNumero(comInt.intervalo_dias, 0); }
    }
  };
  $('aberto').addEventListener('change', () => { $('sai').disabled = $('aberto').checked; if ($('aberto').checked) $('sai').value = ''; else if (!$('sai').value) $('sai').value = hojeISO(); atualizarInfo(); });
  ['equip', 'ent', 'sai', 'serv'].forEach(k => $(k).addEventListener('change', atualizarInfo));
  ['valor', 'horas'].forEach(k => $(k).addEventListener('input', () => setTimeout(atualizarInfo)));
  $('ptipo').addEventListener('change', () => { if ($('ptipo').value === 'socorro') $('tipo').value = 'socorro'; });
  qs(`#sv-cancelar-${suf}`, container)?.addEventListener('click', () => aoCancelar && aoCancelar());
  $('salvar').addEventListener('click', () => salvarServico(container, suf, registro));
  atualizarInfo();

  const cidades = await carregarCidadesBrasil();
  const dlCid = qs(`#dl-cid-sv-${suf}`, container);
  if (dlCid) dlCid.innerHTML = distintos([...m.servicos.map(s => s.cidade), ...cidades]).map(c => `<option value="${escapeHtml(c)}">`).join('');
}

async function salvarServico(container, suf, registro) {
  const $ = s => qs(`#sv-${s}-${suf}`, container);
  const msg = $('msg');
  const equip = $('equip').value;
  const reg = {
    ...camposEquip(equip),
    data_entrada: $('ent').value,
    data_saida: $('aberto').checked ? null : ($('sai').value || null),
    hodometro: numOuNulo($('hod').value),
    tipo: $('tipo').value, sistema: $('sis').value, servico: $('serv').value.trim(),
    prestador_tipo: $('ptipo').value, prestador: nuloSeVazio($('prest').value), cidade: nuloSeVazio($('cid').value),
    motorista_id: $('mot').value ? parseInt($('mot').value) : null,
    valor: parseNumeroBR($('valor').value), horas: numOuNulo($('horas').value),
    nota_fiscal: nuloSeVazio($('nf').value), os_numero: nuloSeVazio($('os').value),
    garantia_dias: numOuNulo($('gar').value), intervalo_km: numOuNulo($('intkm').value), intervalo_dias: numOuNulo($('intdias').value),
    observacoes: nuloSeVazio($('obs').value),
  };
  const erros = [];
  if (!equip) erros.push('Escolha o veículo.');
  if (!reg.data_entrada) erros.push('Informe a data de entrada.');
  if (reg.data_entrada > hojeISO()) erros.push('A entrada não pode ser no futuro.');
  if (!$('aberto').checked && !reg.data_saida) erros.push('Informe a data de saída ou marque "ainda está na oficina".');
  if (reg.data_saida && reg.data_saida < reg.data_entrada) erros.push('A saída não pode ser antes da entrada.');
  if (!reg.servico) erros.push('Informe o serviço realizado.');
  if (reg.intervalo_km && !reg.hodometro && tipoEquip(equip) === 'cavalo') erros.push('Para avisar a próxima vez por KM, informe o hodômetro.');
  if (erros.length) { msg.innerHTML = erros.map(e => `<div class="alerta alerta-error">${escapeHtml(e)}</div>`).join(''); msg.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }

  const btn = $('salvar');
  btn.disabled = true; btn.textContent = 'Salvando...';
  try {
    if (registro) await atualizarManut('manutencao_servicos', registro.id, reg);
    else await inserirManut('manutencao_servicos', [{ ...reg, criado_por_id: STATE.usuario.id }]);
    MANUT_ULTIMO_EQUIP = equip;
    await concluirGravacaoManut(registro ? 'Serviço atualizado.' : `Serviço lançado para ${nomeEquip(equip, false)} — ${fmtBRL(reg.valor)}.`,
      () => { MANUT_SUB.servicos = registro ? 'lista' : 'novo'; });
  } catch (e) {
    msg.innerHTML = `<div class="alerta alerta-error">${escapeHtml(e.message)}</div>`;
    btn.disabled = false; btn.textContent = registro ? 'Salvar alterações' : 'Salvar serviço';
  }
}

function renderListaServicos(container) {
  const m = STATE.manut;
  if (!m.servicos.length) { container.innerHTML = `<div class="alerta alerta-info">Nenhum serviço lançado ainda.</div>`; return; }
  const f = MANUT_FILTRO_SERV;
  container.innerHTML = `
    <div class="manut-filtros">
      <div class="field"><label>Veículo</label><select id="fs-equip">${opcoesEquipHtml(f.equip, 'Todos')}</select></div>
      <div class="field"><label>Sistema</label><select id="fs-sistema">${opcoesLista(MANUT_SISTEMAS, f.sistema, 'Todos')}</select></div>
      <div class="field"><label>Situação</label><select id="fs-status">${opcoesObj({ '': 'Todos', aberto: 'Na oficina', concluido: 'Concluídos' }, f.status)}</select></div>
      <div class="field"><label>De</label><input type="date" id="fs-ini" value="${f.ini}"></div>
      <div class="field"><label>Até</label><input type="date" id="fs-fim" value="${f.fim}"></div>
      <div class="field"><label>Buscar</label><input type="search" id="fs-busca" value="${escapeHtml(f.busca)}" placeholder="serviço, oficina, NF..."></div>
    </div>
    <div id="fs-editor"></div>
    <div id="fs-resultado"></div>
  `;
  const aplicar = () => {
    Object.assign(f, { equip: qs('#fs-equip').value, sistema: qs('#fs-sistema').value, status: qs('#fs-status').value, ini: qs('#fs-ini').value, fim: qs('#fs-fim').value, busca: qs('#fs-busca').value });
    desenharResultadoServicos();
  };
  ['fs-equip', 'fs-sistema', 'fs-status', 'fs-ini', 'fs-fim'].forEach(id => qs('#' + id).addEventListener('change', aplicar));
  qs('#fs-busca').addEventListener('input', aplicar);
  desenharResultadoServicos();
}

function desenharResultadoServicos() {
  const f = MANUT_FILTRO_SERV;
  const busca = normalizarTexto(f.busca);
  const hoje = hojeISO();
  const lista = filtroPeriodo(STATE.manut.servicos, 'data_entrada', f.ini, f.fim).filter(s =>
    (!f.equip || chaveEquip(s) === f.equip) && (!f.sistema || s.sistema === f.sistema) &&
    (!f.status || (f.status === 'aberto') === !s.data_saida) &&
    (!busca || normalizarTexto([s.servico, s.prestador, s.cidade, s.nota_fiscal, s.os_numero, s.observacoes, nomeEquip(chaveEquip(s))].join(' ')).includes(busca)));
  const total = lista.reduce((s, x) => s + x.valor, 0);
  const diasParado = lista.reduce((s, x) => s + diasEntre(x.data_entrada, x.data_saida || hoje) + 1, 0);
  const box = qs('#fs-resultado');
  box.innerHTML = `
    <div class="manut-resumo-lista"><span><b>${lista.length}</b> serviço(s)</span><span>Total: <b class="lanc-valor neg">${fmtBRL(total)}</b></span><span>Dias parados: <b>${diasParado}</b></span>${botoesExportar('fs-exp')}</div>
    ${lista.length ? `<div class="tabela-rolagem"><table class="tabela-simples"><thead><tr>
      <th>Entrada</th><th>Situação</th><th>Veículo</th><th>KM</th><th>Sistema</th><th>Serviço</th><th>Quem fez</th><th>Valor</th><th>Tipo</th><th>NF / OS</th><th>Próxima vez</th><th></th>
    </tr></thead><tbody>${lista.map(s => {
      const dias = diasEntre(s.data_entrada, s.data_saida || hoje) + 1;
      return `<tr>
      <td>${fmtDataBR(s.data_entrada)}</td>
      <td>${s.data_saida ? `<span class="badge badge-receita">Saiu ${fmtDataBR(s.data_saida)}</span><div class="caption">${dias} dia(s) parado</div>` : `<span class="badge badge-vencido">Na oficina</span><div class="caption">há ${dias} dia(s)</div>`}</td>
      <td>${escapeHtml(nomeEquip(chaveEquip(s)))}</td><td>${s.hodometro ? formatarNumero(s.hodometro, 0) : '-'}</td>
      <td>${escapeHtml(s.sistema)}</td><td><b>${escapeHtml(s.servico)}</b>${s.observacoes ? `<div class="caption">${escapeHtml(s.observacoes.slice(0, 60))}</div>` : ''}</td>
      <td>${escapeHtml(s.prestador || PRESTADOR_TIPOS[s.prestador_tipo] || '-')}${s.cidade ? `<div class="caption">${escapeHtml(s.cidade)}</div>` : ''}</td>
      <td class="lanc-valor neg">${fmtBRL(s.valor)}${s.horas ? `<div class="caption">${formatarNumero(s.horas, 1)} h</div>` : ''}</td>
      <td>${badgeTipoManut(s.tipo)}</td>
      <td>${escapeHtml([s.nota_fiscal && 'NF ' + s.nota_fiscal, s.os_numero && 'OS ' + s.os_numero].filter(Boolean).join(' · ') || '-')}</td>
      <td>${textoProximaTroca(s)}</td>
      <td class="acoes">${!s.data_saida ? `<button class="btn btn-xs btn-primary" data-saida="${s.id}">Saiu hoje</button>` : ''}<button class="btn btn-xs" data-edit="${s.id}">Editar</button>${ehGerente() ? `<button class="btn btn-xs btn-danger" data-del="${s.id}">Apagar</button>` : ''}</td>
    </tr>`; }).join('')}</tbody></table></div>` : '<div class="alerta alerta-info">Nenhum serviço com esses filtros.</div>'}
  `;
  qsa('[data-saida]', box).forEach(b => b.addEventListener('click', async () => {
    const reg = buscarPorId(STATE.manut.servicos, parseInt(b.dataset.saida));
    if (!confirm(`Registrar a saída de ${nomeEquip(chaveEquip(reg), false)} da oficina hoje (${fmtDataBR(hojeISO())})?`)) return;
    try { await atualizarManut('manutencao_servicos', reg.id, { data_saida: hojeISO() }); await concluirGravacaoManut('Saída registrada.'); }
    catch (e) { alert(e.message); }
  }));
  qsa('[data-edit]', box).forEach(b => b.addEventListener('click', () => {
    const reg = buscarPorId(STATE.manut.servicos, parseInt(b.dataset.edit));
    const ed = qs('#fs-editor');
    renderFormServico(ed, reg, () => { ed.innerHTML = ''; });
    ed.scrollIntoView({ behavior: 'smooth' });
  }));
  qsa('[data-del]', box).forEach(b => b.addEventListener('click', async () => {
    const reg = buscarPorId(STATE.manut.servicos, parseInt(b.dataset.del));
    if (!confirm(`Apagar o serviço "${reg.servico}" de ${fmtDataBR(reg.data_entrada)}? Não dá para desfazer.`)) return;
    try { await apagarManut('manutencao_servicos', reg.id); await concluirGravacaoManut('Serviço apagado.'); }
    catch (e) { alert(e.message); }
  }));
  ligarExportar('fs-exp', formato => exportarManut(formato, 'Mão de obra', 'manutencao_mao_de_obra',
    ['Entrada', 'Saída', 'Dias parado', 'Veículo', 'Tipo veículo', 'Hodômetro', 'Sistema', 'Serviço', 'Tipo manutenção', 'Quem fez', 'Oficina / mecânico', 'Cidade', 'Horas', 'Valor', 'Nota fiscal', 'OS', 'Garantia (dias)', 'Intervalo KM', 'Intervalo dias', 'Motorista', 'Observações'],
    lista.map(s => [s.data_entrada, s.data_saida, diasEntre(s.data_entrada, s.data_saida || hoje) + 1, nomeEquip(chaveEquip(s), false), tipoEquip(chaveEquip(s)), s.hodometro, s.sistema, s.servico,
      MANUT_TIPOS[s.tipo], PRESTADOR_TIPOS[s.prestador_tipo], s.prestador, s.cidade, s.horas, s.valor, s.nota_fiscal, s.os_numero, s.garantia_dias, s.intervalo_km, s.intervalo_dias,
      s.motorista_id ? nomeMotorista(STATE.dados, s.motorista_id) : '', s.observacoes]),
    [0, 1]));
}

// ═════════════════════════════════════════════════════════════════════════
// PNEUS
// ═════════════════════════════════════════════════════════════════════════
function renderManutPneus(corpo) {
  const subs = { mapa: 'Mapa da frota', movimentar: 'Movimentar', lista: 'Cadastro e estoque', analise: 'Análise' };
  corpo.innerHTML = `
    <div class="login-abas manut-subabas">
      ${Object.entries(subs).map(([k, t]) => `<button class="login-aba-btn ${MANUT_SUB.pneus === k ? 'active' : ''}" data-sub="${k}">${t}</button>`).join('')}
    </div>
    <div id="pn-corpo"></div>
  `;
  qsa('[data-sub]', corpo).forEach(b => b.addEventListener('click', () => { MANUT_SUB.pneus = b.dataset.sub; renderManutPneus(corpo); }));
  const box = qs('#pn-corpo');
  if (MANUT_SUB.pneus === 'movimentar') renderPneuMovimentar(box);
  else if (MANUT_SUB.pneus === 'lista') renderPneusLista(box);
  else if (MANUT_SUB.pneus === 'analise') renderPneusAnalise(box);
  else renderPneusMapa(box);
}
function irParaMovimentar(preset) {
  PNEU_PRESET = preset;
  MANUT_SUB.pneus = 'movimentar';
  renderManutPneus(qs('#manut-corpo'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function textoVida(vida) { return vida === 0 ? 'Novo (1ª vida)' : `${vida}ª recapagem`; }
function badgeSulco(st) {
  if (st.sulco === null || st.sulco === undefined) return '<span class="badge badge-outros">sem medição</span>';
  const cls = { critico: 'vencido', atencao: 'proximo', ok: 'ok' }[st.nivelSulco];
  return `<span class="badge badge-${cls}">${formatarNumero(st.sulco, 1)} mm</span>`;
}

// ─── MAPA DA FROTA ──────────────────────────────────────────────────────
function renderPneusMapa(box) {
  const eqs = listaEquipamentos();
  if (!eqs.length) { box.innerHTML = `<div class="alerta alerta-warning">Cadastre cavalos e carretas (Cadastro → Frota) para montar pneus.</div>`; return; }
  if (!eqs.find(e => e.chave === PNEU_MAPA_EQUIP)) PNEU_MAPA_EQUIP = eqs[0].chave;
  const estados = estadoPneus();
  const montados = estados.filter(s => s.status === 'montado' && s.equip === PNEU_MAPA_EQUIP);
  const porPos = Object.fromEntries(montados.map(s => [s.posicao, s]));
  const tipo = tipoEquip(PNEU_MAPA_EQUIP);
  const layout = LAYOUT_PNEUS[tipo];
  const conhecidas = new Set([...layout.flatMap(e => e.posicoes), ...LAYOUT_PNEUS.estepes[tipo]]);
  const extras = montados.filter(s => !conhecidas.has(s.posicao));
  const comSulco = montados.filter(s => s.sulco !== null && s.sulco !== undefined);
  const resumoFrota = eqs.map(e => {
    const ms = estados.filter(s => s.status === 'montado' && s.equip === e.chave);
    return { e, n: ms.length, crit: ms.filter(s => s.nivelSulco === 'critico').length, aten: ms.filter(s => s.nivelSulco === 'atencao').length };
  });

  const slot = pos => {
    const st = porPos[pos];
    if (!st) return `<button class="pneu-slot vazio" data-vazio="${pos}" title="Montar pneu em ${escapeHtml(nomePosicao(pos))}"><span class="pneu-pos">${pos}</span><span class="pneu-num">+ montar</span></button>`;
    return `<button class="pneu-slot nivel-${st.nivelSulco}" data-pneu="${st.pneu.id}" title="${escapeHtml(nomePosicao(pos))} — ${escapeHtml(st.pneu.marca || '')} ${escapeHtml(st.pneu.medida || '')}">
      <span class="pneu-pos">${pos}</span><span class="pneu-num">${escapeHtml(st.pneu.numero_fogo)}</span>
      <span class="pneu-sulco">${st.sulco !== null && st.sulco !== undefined ? formatarNumero(st.sulco, 1) + ' mm' : '—'}</span></button>`;
  };

  box.innerHTML = `
    <div class="pneu-frota">${resumoFrota.map(r => `<button class="pneu-frota-item ${r.e.chave === PNEU_MAPA_EQUIP ? 'active' : ''}" data-equip="${r.e.chave}">
        <b>${escapeHtml(r.e.placa)}</b><span>${r.e.tipo}</span><span>${r.n} pneu(s)${r.crit ? ` · <i class="txt-crit">${r.crit} crítico(s)</i>` : r.aten ? ` · <i class="txt-aten">${r.aten} atenção</i>` : ''}</span>
      </button>`).join('')}</div>
    <div class="pneu-mapa-wrap">
      <div class="pneu-mapa ${tipo}">
        <div class="pneu-mapa-frente">${tipo === 'cavalo' ? '▲ FRENTE (cabine)' : '▲ FRENTE (engate)'}</div>
        ${layout.map(eixo => `<div class="pneu-eixo">
          <div class="pneu-lado">${eixo.posicoes.filter(p => p[1] === 'E').map(slot).join('')}</div>
          <div class="pneu-eixo-barra"><span>${eixo.eixo}</span></div>
          <div class="pneu-lado">${eixo.posicoes.filter(p => p[1] === 'D').map(slot).join('')}</div>
        </div>`).join('')}
        <div class="pneu-estepes"><span>Estepe</span>${LAYOUT_PNEUS.estepes[tipo].map(slot).join('')}</div>
        ${extras.length ? `<div class="pneu-estepes"><span>Outras posições</span>${extras.map(s => slot(s.posicao)).join('')}</div>` : ''}
      </div>
      <div class="pneu-mapa-lateral">
        <div class="manut-card">
          <div class="manut-card-titulo">${escapeHtml(nomeEquip(PNEU_MAPA_EQUIP))}</div>
          <div class="pneu-num-grande">${montados.length}</div><div class="caption">pneus montados</div>
          <div style="margin-top:10px">Sulco médio: <b>${comSulco.length ? formatarNumero(comSulco.reduce((s, x) => s + x.sulco, 0) / comSulco.length, 1) + ' mm' : '-'}</b></div>
          <div>Menor sulco: <b>${comSulco.length ? formatarNumero(Math.min(...comSulco.map(x => x.sulco)), 1) + ' mm' : '-'}</b></div>
          ${tipo === 'cavalo' ? `<div>KM atual: <b>${(mapaKmAtual()[camposEquip(PNEU_MAPA_EQUIP).veiculo_id] && formatarNumero(mapaKmAtual()[camposEquip(PNEU_MAPA_EQUIP).veiculo_id], 0)) || '-'}</b></div>` : ''}
          <button class="btn btn-primary btn-block" id="pn-inspecao" style="margin-top:12px" ${montados.length ? '' : 'disabled'}>Inspeção rápida (todos)</button>
        </div>
        <div class="pneu-legenda">
          <span><i class="cor ok"></i>≥ ${SULCO_ATENCAO_MM} mm</span><span><i class="cor atencao"></i>${SULCO_MINIMO_MM}–${SULCO_ATENCAO_MM} mm</span>
          <span><i class="cor critico"></i>&lt; ${SULCO_MINIMO_MM} mm</span><span><i class="cor sem"></i>sem medição</span>
        </div>
        <div class="caption">Toque num pneu para ver a ficha. Toque numa posição vazia para montar.</div>
      </div>
    </div>
    <div id="pn-detalhe"></div>
  `;
  qsa('[data-equip]', box).forEach(b => b.addEventListener('click', () => { PNEU_MAPA_EQUIP = b.dataset.equip; renderPneusMapa(box); }));
  qsa('[data-vazio]', box).forEach(b => b.addEventListener('click', () => irParaMovimentar({ tipo: 'montagem', equip: PNEU_MAPA_EQUIP, posicao: b.dataset.vazio })));
  qsa('[data-pneu]', box).forEach(b => b.addEventListener('click', () => {
    const det = qs('#pn-detalhe');
    renderFichaPneu(det, parseInt(b.dataset.pneu));
    det.scrollIntoView({ behavior: 'smooth' });
  }));
  qs('#pn-inspecao').addEventListener('click', () => { const det = qs('#pn-detalhe'); renderInspecaoRapida(det, montados); det.scrollIntoView({ behavior: 'smooth' }); });
}

function renderInspecaoRapida(box, montados) {
  const ordem = p => { const pos = p.posicao || ''; return pos.startsWith('EST') ? 99 : parseInt(pos) * 10 + ['E', 'EE', 'EI', 'DI', 'D', 'DE'].indexOf(pos.slice(1)); };
  const lista = montados.slice().sort((a, b) => ordem(a) - ordem(b));
  const ehCavalo = tipoEquip(PNEU_MAPA_EQUIP) === 'cavalo';
  box.innerHTML = `
    <div class="manut-card">
      <div class="manut-card-titulo">Inspeção rápida — ${escapeHtml(nomeEquip(PNEU_MAPA_EQUIP))}</div>
      <div id="ir-msg"></div>
      <div class="form-row cols-3">
        <div class="field"><label>Data *</label><input type="date" id="ir-data" value="${hojeISO()}"></div>
        <div class="field"><label>Hodômetro (KM)</label>${campoNum('ir-hod', ehCavalo ? mapaKmAtual()[camposEquip(PNEU_MAPA_EQUIP).veiculo_id] : null, 0)}</div>
        <div class="field"><label>&nbsp;</label><div class="caption">Preencha só o que mediu. Linha vazia não é gravada.</div></div>
      </div>
      <table class="tabela-simples"><thead><tr><th>Posição</th><th>Pneu</th><th>Último sulco</th><th>Sulco agora (mm)</th><th>Pressão (psi)</th></tr></thead>
      <tbody>${lista.map(s => `<tr>
        <td>${s.posicao} <span class="caption">${escapeHtml(nomePosicao(s.posicao))}</span></td><td><b>${escapeHtml(s.pneu.numero_fogo)}</b> <span class="caption">${escapeHtml(s.pneu.marca || '')}</span></td>
        <td>${badgeSulco(s)}</td>
        <td><input type="text" inputmode="decimal" data-casas="1" class="ir-sulco" data-id="${s.pneu.id}" placeholder="0,0" style="max-width:110px"></td>
        <td><input type="text" inputmode="decimal" data-casas="0" class="ir-pressao" data-id="${s.pneu.id}" placeholder="0" style="max-width:110px"></td>
      </tr>`).join('')}</tbody></table>
      <button class="btn btn-primary btn-block" id="ir-salvar" style="margin-top:12px">Salvar inspeção</button>
    </div>
  `;
  qs('#ir-salvar').addEventListener('click', async () => {
    const data = qs('#ir-data').value, hod = numOuNulo(qs('#ir-hod').value);
    const regs = [];
    for (const s of lista) {
      const sulcoTxt = qs(`.ir-sulco[data-id="${s.pneu.id}"]`).value, presTxt = qs(`.ir-pressao[data-id="${s.pneu.id}"]`).value;
      const sulco = sulcoTxt.trim() ? parseNumeroBR(sulcoTxt) : null, pressao = numOuNulo(presTxt);
      if (sulco === null && pressao === null) continue;
      regs.push({ pneu_id: s.pneu.id, data, tipo: 'inspecao', ...camposEquip(s.equip), posicao: s.posicao, hodometro: hod, sulco, pressao, valor: 0, criado_por_id: STATE.usuario.id });
    }
    const erro = !data ? 'Informe a data.' : data > hojeISO() ? 'A data não pode ser no futuro.' : !regs.length ? 'Preencha o sulco ou a pressão de pelo menos um pneu.'
      : lista.some(s => s.movs.length && data < s.movs[s.movs.length - 1].data) ? 'Há pneu com movimentação depois dessa data. Use uma data igual ou posterior.' : '';
    if (erro) { qs('#ir-msg').innerHTML = `<div class="alerta alerta-error">${erro}</div>`; return; }
    const btn = qs('#ir-salvar'); btn.disabled = true; btn.textContent = 'Salvando...';
    try { await inserirManut('pneus_movimentacoes', regs); await concluirGravacaoManut(`Inspeção salva: ${regs.length} pneu(s).`); }
    catch (e) { qs('#ir-msg').innerHTML = `<div class="alerta alerta-error">${escapeHtml(e.message)}</div>`; btn.disabled = false; btn.textContent = 'Salvar inspeção'; }
  });
}

// ─── FICHA DO PNEU ──────────────────────────────────────────────────────
function renderFichaPneu(box, pneuId) {
  const st = estadoPneus().find(s => s.pneu.id === pneuId);
  if (!st) { box.innerHTML = ''; return; }
  const p = st.pneu;
  const movsDesc = st.movs.slice().reverse();
  const ultima = st.movs[st.movs.length - 1];
  box.innerHTML = `
    <div class="manut-card pneu-ficha">
      <div class="manut-card-titulo">Ficha do pneu ${escapeHtml(p.numero_fogo)}
        <span class="badge ${st.status === 'montado' ? 'badge-transport' : st.status === 'descartado' ? 'badge-outros' : 'badge-receita'}">${escapeHtml(rotuloStatusPneu(st))}</span></div>
      <div class="pneu-ficha-grid">
        <div><span>Marca / modelo</span><b>${escapeHtml([p.marca, p.modelo].filter(Boolean).join(' ') || '-')}</b></div>
        <div><span>Medida</span><b>${escapeHtml(p.medida || '-')}</b></div>
        <div><span>DOT</span><b>${escapeHtml(p.dot || '-')}</b></div>
        <div><span>Vida</span><b>${textoVida(st.vida)}</b></div>
        <div><span>Sulco atual</span><b>${badgeSulco(st)}</b></div>
        <div><span>Última pressão</span><b>${st.pressao ? formatarNumero(st.pressao, 0) + ' psi' : '-'}</b></div>
        <div><span>KM rodados</span><b>${st.kmTotal ? formatarNumero(st.kmTotal, 0) + ' km' : '-'}</b>${st.kmEmAndamento ? `<i class="caption">${formatarNumero(st.kmEmAndamento, 0)} na posição atual</i>` : ''}</div>
        <div><span>Custo total</span><b>${fmtBRL(st.custo)}</b><i class="caption">compra ${fmtBRL(p.valor_compra)} + serviços ${fmtBRL(st.custoServicos)}</i></div>
        <div><span>Custo por 1.000 km</span><b>${st.cpk !== null ? fmtBRL(st.cpk) : '-'}</b></div>
        <div><span>Compra</span><b>${p.data_compra ? fmtDataBR(p.data_compra) : '-'}</b><i class="caption">${escapeHtml([p.fornecedor, p.nota_fiscal && 'NF ' + p.nota_fiscal].filter(Boolean).join(' · '))}</i></div>
        <div><span>Recapagens / consertos</span><b>${st.recapagens} / ${st.consertos}</b></div>
        <div><span>Sulco quando novo</span><b>${p.sulco_inicial ? formatarNumero(p.sulco_inicial, 1) + ' mm' : '-'}</b></div>
      </div>
      ${p.observacoes ? `<div class="caption">${escapeHtml(p.observacoes)}</div>` : ''}
      <div class="manut-export" style="margin:12px 0">
        ${st.status !== 'descartado' ? `<button class="btn btn-sm btn-primary" id="fp-mov">Movimentar este pneu</button>` : ''}
        <button class="btn btn-sm" id="fp-editar">Editar cadastro</button>
        ${ehGerente() && ultima ? `<button class="btn btn-sm btn-danger" id="fp-desfazer">Desfazer última movimentação</button>` : ''}
        ${ehGerente() ? `<button class="btn btn-sm btn-danger" id="fp-apagar">Apagar pneu</button>` : ''}
      </div>
      <div id="fp-edicao"></div>
      <div class="section-title" style="margin-top:6px">Vida do pneu</div>
      ${movsDesc.length ? `<div class="pneu-timeline">${movsDesc.map(mv => `<div class="pneu-tl-item tl-${mv.tipo}">
          <div class="pneu-tl-data">${fmtDataBR(mv.data)}</div>
          <div class="pneu-tl-corpo"><b>${escapeHtml(TIPOS_MOV_PNEU[mv.tipo].split(' (')[0])}</b>
            ${chaveEquip(mv) ? ` · ${escapeHtml(nomeEquip(chaveEquip(mv), false))}` : ''}${mv.posicao ? ` · ${escapeHtml(mv.posicao)}` : ''}
            ${mv.hodometro ? ` · ${formatarNumero(mv.hodometro, 0)} km` : ''}${mv.sulco !== null ? ` · sulco ${formatarNumero(mv.sulco, 1)} mm` : ''}
            ${mv.pressao !== null ? ` · ${formatarNumero(mv.pressao, 0)} psi` : ''}${mv.valor ? ` · <span class="lanc-valor neg">${fmtBRL(mv.valor)}</span>` : ''}
            ${mv.motivo || mv.fornecedor || mv.observacoes ? `<div class="caption">${escapeHtml([mv.motivo, mv.fornecedor, mv.observacoes].filter(Boolean).join(' · '))}</div>` : ''}
          </div></div>`).join('')}
        <div class="pneu-tl-item tl-compra"><div class="pneu-tl-data">${p.data_compra ? fmtDataBR(p.data_compra) : '—'}</div><div class="pneu-tl-corpo"><b>Cadastro / compra</b> · ${p.condicao}${p.valor_compra ? ` · ${fmtBRL(p.valor_compra)}` : ''}</div></div>
      </div>` : '<div class="caption">Nenhuma movimentação ainda — o pneu está no estoque.</div>'}
    </div>
  `;
  qs('#fp-mov', box)?.addEventListener('click', () => irParaMovimentar({ pneuId: p.id }));
  qs('#fp-editar', box).addEventListener('click', () => { renderFormPneu(qs('#fp-edicao', box), p, () => { qs('#fp-edicao', box).innerHTML = ''; }); });
  qs('#fp-desfazer', box)?.addEventListener('click', async () => {
    if (!confirm(`Desfazer a última movimentação do pneu ${p.numero_fogo} (${TIPOS_MOV_PNEU[ultima.tipo].split(' (')[0]} em ${fmtDataBR(ultima.data)})?`)) return;
    try { await apagarManut('pneus_movimentacoes', ultima.id); await concluirGravacaoManut('Movimentação desfeita.'); }
    catch (e) { alert(e.message); }
  });
  qs('#fp-apagar', box)?.addEventListener('click', async () => {
    if (!confirm(`Apagar o pneu ${p.numero_fogo} e TODO o histórico dele? Não dá para desfazer. (Para pneu que acabou, prefira "Descarte".)`)) return;
    try { await apagarManut('pneus', p.id); await concluirGravacaoManut('Pneu apagado.'); }
    catch (e) { alert(e.message); }
  });
}

// ─── CADASTRO E ESTOQUE ─────────────────────────────────────────────────
function renderPneusLista(box) {
  const f = MANUT_FILTRO_PNEUS;
  box.innerHTML = `
    <details class="manut-card" ${STATE.manut.pneus.length ? '' : 'open'} id="pn-novo-box">
      <summary class="manut-card-titulo">+ Cadastrar pneu(s) novo(s)</summary>
      <div id="pn-novo"></div>
    </details>
    <div class="manut-filtros">
      <div class="field"><label>Situação</label><select id="pl-status">${opcoesObj({ ativos: 'Ativos (montados + estoque)', montado: 'Montados', estoque: 'Em estoque', descartado: 'Descartados', todos: 'Todos' }, f.status)}</select></div>
      <div class="field"><label>Buscar</label><input type="search" id="pl-busca" value="${escapeHtml(f.busca)}" placeholder="nº de fogo, marca, medida, placa..."></div>
    </div>
    <div id="pl-resultado"></div>
    <div id="pl-ficha"></div>
  `;
  renderFormPneu(qs('#pn-novo'), null);
  const aplicar = () => { f.status = qs('#pl-status').value; f.busca = qs('#pl-busca').value; desenharListaPneus(); };
  qs('#pl-status').addEventListener('change', aplicar);
  qs('#pl-busca').addEventListener('input', aplicar);
  desenharListaPneus();
}

function desenharListaPneus() {
  const f = MANUT_FILTRO_PNEUS;
  const busca = normalizarTexto(f.busca);
  const lista = estadoPneus().filter(s =>
    (f.status === 'todos' || (f.status === 'ativos' ? s.status !== 'descartado' : s.status === f.status)) &&
    (!busca || normalizarTexto([s.pneu.numero_fogo, s.pneu.marca, s.pneu.modelo, s.pneu.medida, s.pneu.dot, rotuloStatusPneu(s)].join(' ')).includes(busca)))
    .sort((a, b) => String(a.pneu.numero_fogo).localeCompare(String(b.pneu.numero_fogo), 'pt-BR', { numeric: true }));
  const box = qs('#pl-resultado');
  box.innerHTML = `
    <div class="manut-resumo-lista"><span><b>${lista.length}</b> pneu(s)</span>${botoesExportar('pl-exp')}</div>
    ${lista.length ? `<div class="tabela-rolagem"><table class="tabela-simples"><thead><tr>
      <th>Nº fogo</th><th>Marca / modelo</th><th>Medida</th><th>Onde está</th><th>Vida</th><th>Sulco</th><th>KM rodados</th><th>Custo</th><th>R$ / 1.000 km</th><th></th>
    </tr></thead><tbody>${lista.map(s => `<tr>
      <td><b>${escapeHtml(s.pneu.numero_fogo)}</b></td><td>${escapeHtml([s.pneu.marca, s.pneu.modelo].filter(Boolean).join(' ') || '-')}</td>
      <td>${escapeHtml(s.pneu.medida || '-')}</td><td>${escapeHtml(rotuloStatusPneu(s))}</td><td>${textoVida(s.vida)}</td><td>${badgeSulco(s)}</td>
      <td>${s.kmTotal ? formatarNumero(s.kmTotal, 0) : '-'}</td><td>${fmtBRL(s.custo)}</td><td>${s.cpk !== null ? fmtBRL(s.cpk) : '-'}</td>
      <td class="acoes"><button class="btn btn-xs" data-ficha="${s.pneu.id}">Ficha</button></td>
    </tr>`).join('')}</tbody></table></div>` : '<div class="alerta alerta-info">Nenhum pneu encontrado.</div>'}
  `;
  qsa('[data-ficha]', box).forEach(b => b.addEventListener('click', () => {
    const det = qs('#pl-ficha'); renderFichaPneu(det, parseInt(b.dataset.ficha)); det.scrollIntoView({ behavior: 'smooth' });
  }));
  ligarExportar('pl-exp', formato => exportarManut(formato, 'Pneus', 'pneus',
    ['Nº fogo', 'Marca', 'Modelo', 'Medida', 'DOT', 'Condição na compra', 'Data compra', 'Valor compra', 'Fornecedor', 'Situação', 'Veículo', 'Posição', 'Vida', 'Recapagens', 'Sulco atual (mm)', 'KM rodados', 'Custo total', 'R$ por 1.000 km'],
    lista.map(s => [s.pneu.numero_fogo, s.pneu.marca, s.pneu.modelo, s.pneu.medida, s.pneu.dot, s.pneu.condicao, s.pneu.data_compra, s.pneu.valor_compra, s.pneu.fornecedor,
      s.status, s.equip ? nomeEquip(s.equip, false) : '', s.posicao, textoVida(s.vida), s.recapagens, s.sulco, s.kmTotal || null, s.custo, s.cpk]),
    [6]));
}

function renderFormPneu(container, pneu, aoCancelar) {
  const m = STATE.manut;
  const suf = pneu ? 'e' + pneu.id : 'novo';
  const p = pneu || {};
  container.innerHTML = `
    <div id="pf-msg-${suf}"></div>
    ${datalist(`dl-pmarca-${suf}`, distintos(m.pneus.map(x => x.marca)))}
    ${datalist(`dl-pmodelo-${suf}`, distintos(m.pneus.map(x => x.modelo)))}
    ${datalist(`dl-pmedida-${suf}`, distintos(['295/80R22.5', '275/80R22.5', '11.00R22', '1000R20', '385/65R22.5', ...m.pneus.map(x => x.medida)]))}
    ${datalist(`dl-pforn-${suf}`, distintos(m.pneus.map(x => x.fornecedor)))}
    <div class="form-row cols-4">
      <div class="field"><label>${pneu ? 'Número de fogo *' : 'Número(s) de fogo *'}</label><input type="text" id="pf-fogo-${suf}" value="${escapeHtml(p.numero_fogo || '')}" placeholder="${pneu ? '' : 'Ex.: 101, 102, 103 ou 101-110'}">
        ${pneu ? '' : '<div class="campo-dica">Vários pneus iguais de uma vez: separe por vírgula ou use faixa (101-110).</div>'}</div>
      <div class="field"><label>Marca</label><input type="text" id="pf-marca-${suf}" list="dl-pmarca-${suf}" value="${escapeHtml(p.marca || '')}"></div>
      <div class="field"><label>Modelo / desenho</label><input type="text" id="pf-modelo-${suf}" list="dl-pmodelo-${suf}" value="${escapeHtml(p.modelo || '')}"></div>
      <div class="field"><label>Medida</label><input type="text" id="pf-medida-${suf}" list="dl-pmedida-${suf}" value="${escapeHtml(p.medida || '')}" placeholder="295/80R22.5"></div>
    </div>
    <div class="form-row cols-4">
      <div class="field"><label>Condição na compra</label><select id="pf-cond-${suf}">${opcoesObj({ novo: 'Novo', recapado: 'Recapado', usado: 'Usado' }, p.condicao || 'novo')}</select></div>
      <div class="field"><label>DOT (semana/ano)</label><input type="text" id="pf-dot-${suf}" value="${escapeHtml(p.dot || '')}" placeholder="Ex.: 2325"></div>
      <div class="field"><label>Sulco inicial (mm)</label>${campoNum(`pf-sulco-${suf}`, p.sulco_inicial, 1)}</div>
      <div class="field"><label>Data da compra</label><input type="date" id="pf-data-${suf}" value="${p.data_compra || (pneu ? '' : hojeISO())}"></div>
    </div>
    <div class="form-row cols-3">
      <div class="field"><label>Valor (R$ por pneu)</label>${campoNum(`pf-valor-${suf}`, p.valor_compra, 2)}</div>
      <div class="field"><label>Fornecedor</label><input type="text" id="pf-forn-${suf}" list="dl-pforn-${suf}" value="${escapeHtml(p.fornecedor || '')}"></div>
      <div class="field"><label>Nota fiscal</label><input type="text" id="pf-nf-${suf}" value="${escapeHtml(p.nota_fiscal || '')}"></div>
    </div>
    <div class="field"><label>Observações</label><input type="text" id="pf-obs-${suf}" value="${escapeHtml(p.observacoes || '')}"></div>
    <div class="form-row cols-2" style="margin-top:10px">
      <button class="btn btn-primary btn-block" id="pf-salvar-${suf}">${pneu ? 'Salvar cadastro' : 'Cadastrar no estoque'}</button>
      ${pneu ? `<button class="btn btn-block" id="pf-cancelar-${suf}">Cancelar</button>` : ''}
    </div>
  `;
  qs(`#pf-cancelar-${suf}`, container)?.addEventListener('click', () => aoCancelar && aoCancelar());
  qs(`#pf-salvar-${suf}`, container).addEventListener('click', async () => {
    const $ = s => qs(`#pf-${s}-${suf}`, container);
    const msg = $('msg');
    const dados = {
      marca: nuloSeVazio($('marca').value), modelo: nuloSeVazio($('modelo').value), medida: nuloSeVazio($('medida').value.toUpperCase()),
      condicao: $('cond').value, dot: nuloSeVazio($('dot').value), sulco_inicial: numOuNulo($('sulco').value),
      data_compra: $('data').value || null, valor_compra: parseNumeroBR($('valor').value),
      fornecedor: nuloSeVazio($('forn').value), nota_fiscal: nuloSeVazio($('nf').value), observacoes: nuloSeVazio($('obs').value),
    };
    const numeros = pneu ? [$('fogo').value.trim()] : expandirNumerosFogo($('fogo').value);
    const existentes = new Set(m.pneus.filter(x => !pneu || x.id !== pneu.id).map(x => normalizarTexto(x.numero_fogo)));
    const repetidos = numeros.filter(n => existentes.has(normalizarTexto(n)));
    const erro = !numeros.length || !numeros[0] ? 'Informe o número de fogo.' : numeros.length > 100 ? 'No máximo 100 pneus por vez.'
      : repetidos.length ? `Já existe pneu com o número: ${repetidos.join(', ')}.` : new Set(numeros.map(normalizarTexto)).size !== numeros.length ? 'Há números repetidos na lista.' : '';
    if (erro) { msg.innerHTML = `<div class="alerta alerta-error">${escapeHtml(erro)}</div>`; return; }
    const btn = $('salvar'); btn.disabled = true; btn.textContent = 'Salvando...';
    try {
      if (pneu) await atualizarManut('pneus', pneu.id, { ...dados, numero_fogo: numeros[0] });
      else await inserirManut('pneus', numeros.map(n => ({ ...dados, numero_fogo: n, criado_por_id: STATE.usuario.id })));
      await concluirGravacaoManut(pneu ? 'Cadastro do pneu atualizado.' : `${numeros.length} pneu(s) cadastrado(s) no estoque: ${numeros.join(', ')}.`);
    } catch (e) {
      msg.innerHTML = `<div class="alerta alerta-error">${escapeHtml(e.message)}</div>`;
      btn.disabled = false; btn.textContent = pneu ? 'Salvar cadastro' : 'Cadastrar no estoque';
    }
  });
}
// "101, 102, 105-108" → ["101","102","105","106","107","108"]
function expandirNumerosFogo(texto) {
  const saida = [];
  for (const parte of String(texto).split(/[,;\n]+/).map(s => s.trim()).filter(Boolean)) {
    const faixa = parte.match(/^(\D*)(\d+)\s*-\s*\1?(\d+)$/);
    if (faixa && parseInt(faixa[3]) >= parseInt(faixa[2]) && parseInt(faixa[3]) - parseInt(faixa[2]) < 200) {
      const largura = faixa[2].length;
      for (let n = parseInt(faixa[2]); n <= parseInt(faixa[3]); n++) saida.push(faixa[1] + String(n).padStart(largura, '0'));
    } else saida.push(parte);
  }
  return saida;
}

// ─── MOVIMENTAR ─────────────────────────────────────────────────────────
function renderPneuMovimentar(box) {
  const estados = estadoPneus().filter(s => s.status !== 'descartado');
  if (!estados.length) {
    box.innerHTML = `<div class="alerta alerta-info">Nenhum pneu ativo. Cadastre pneus em <b>Cadastro e estoque</b> primeiro.</div>`;
    return;
  }
  const preset = PNEU_PRESET || {};
  PNEU_PRESET = null;
  const estoque = estados.filter(s => s.status === 'estoque'), montados = estados.filter(s => s.status === 'montado');
  let pneuIni = preset.pneuId || (preset.tipo === 'montagem' && estoque[0] ? estoque[0].pneu.id : estados[0].pneu.id);
  const op = s => `<option value="${s.pneu.id}" ${s.pneu.id === pneuIni ? 'selected' : ''}>${escapeHtml(s.pneu.numero_fogo)} — ${escapeHtml([s.pneu.marca, s.pneu.medida].filter(Boolean).join(' '))}${s.status === 'montado' ? ` (${escapeHtml(rotuloStatusPneu(s))})` : ''}</option>`;
  box.innerHTML = `
    <div id="mv-msg"></div>
    ${preset.tipo === 'montagem' && preset.posicao ? `<div class="alerta alerta-info">Montando em <b>${escapeHtml(nomeEquip(preset.equip))}</b> — posição <b>${escapeHtml(preset.posicao)}</b> (${escapeHtml(nomePosicao(preset.posicao))}).</div>` : ''}
    ${preset.tipo === 'montagem' && !estoque.length ? `<div class="alerta alerta-warning">Não há pneu no estoque. Cadastre um pneu ou desmonte outro primeiro.</div>` : ''}
    <div class="manut-card">
      <div class="form-row cols-3">
        <div class="field"><label>Pneu *</label><select id="mv-pneu">
          ${estoque.length ? `<optgroup label="Em estoque">${estoque.map(op).join('')}</optgroup>` : ''}
          ${montados.length ? `<optgroup label="Montados">${montados.map(op).join('')}</optgroup>` : ''}
        </select></div>
        <div class="field"><label>O que foi feito *</label><select id="mv-tipo"></select></div>
        <div class="field"><label>Data *</label><input type="date" id="mv-data" value="${hojeISO()}"></div>
      </div>
      <div class="manut-dica" id="mv-situacao"></div>
      <div id="mv-campos"></div>
      <div class="field"><label>Observações</label><input type="text" id="mv-obs"></div>
      <button class="btn btn-primary btn-block" id="mv-salvar" style="margin-top:12px">Salvar movimentação</button>
    </div>
  `;
  const estadoSel = () => estados.find(s => s.pneu.id === parseInt(qs('#mv-pneu').value));
  const tiposPara = st => st.status === 'montado' ? ['rodizio', 'desmontagem', 'inspecao', 'conserto', 'descarte'] : ['montagem', 'inspecao', 'conserto', 'recapagem', 'descarte'];

  const desenharTipos = (tipoPreferido) => {
    const st = estadoSel();
    const tipos = tiposPara(st);
    const atual = tipos.includes(tipoPreferido) ? tipoPreferido : tipos[0];
    qs('#mv-tipo').innerHTML = tipos.map(t => `<option value="${t}" ${t === atual ? 'selected' : ''}>${TIPOS_MOV_PNEU[t]}</option>`).join('');
    qs('#mv-situacao').innerHTML = `Situação atual: <b>${escapeHtml(rotuloStatusPneu(st))}</b>${st.status === 'montado' ? ` (${escapeHtml(nomePosicao(st.posicao))}) desde ${fmtDataBR(st.desde)}` : ''} · ${textoVida(st.vida)} · sulco ${st.sulco !== null && st.sulco !== undefined ? formatarNumero(st.sulco, 1) + ' mm' : 'não medido'}`;
    desenharCampos();
  };

  const opcoesPosicao = (equip, posAtualDoPneu, pneuId, permitirTroca) => {
    const tipo = tipoEquip(equip);
    const todas = [...LAYOUT_PNEUS[tipo].flatMap(e => e.posicoes), ...LAYOUT_PNEUS.estepes[tipo]];
    const ocup = Object.fromEntries(estadoPneus().filter(s => s.status === 'montado' && s.equip === equip && s.pneu.id !== pneuId).map(s => [s.posicao, s]));
    return todas.filter(p => p !== posAtualDoPneu).map(p => {
      const o = ocup[p];
      if (o && !permitirTroca) return `<option value="${p}" disabled>${p} — ${escapeHtml(nomePosicao(p))} (ocupada: ${escapeHtml(o.pneu.numero_fogo)})</option>`;
      return `<option value="${p}" ${preset.posicao === p ? 'selected' : ''}>${p} — ${escapeHtml(nomePosicao(p))}${o ? ` (troca com o ${escapeHtml(o.pneu.numero_fogo)})` : ' (livre)'}</option>`;
    }).join('');
  };

  const desenharCampos = () => {
    const st = estadoSel(), tipo = qs('#mv-tipo').value;
    const montado = st.status === 'montado';
    const kmSug = e => e && e.startsWith('v:') ? mapaKmAtual()[camposEquip(e).veiculo_id] : null;
    const campoHod = equip => `<div class="field"><label>Hodômetro (KM)${equip && tipoEquip(equip) === 'carreta' ? ' — opcional' : ''}</label>${campoNum('mv-hod', kmSug(equip), 0)}<div class="campo-dica">${equip ? textoKmAtual(equip) : ''}</div></div>`;
    const campoSulco = (obrig) => `<div class="field"><label>Sulco (mm)${obrig ? ' *' : ''}</label>${campoNum('mv-sulco', null, 1)}</div>`;
    const campoMotivo = (lista, obrig) => `<div class="field"><label>Motivo${obrig ? ' *' : ''}</label><select id="mv-motivo">${opcoesLista(lista, '', obrig ? undefined : '—')}</select></div>`;
    const campoValor = (rot) => `<div class="field"><label>${rot}</label>${campoNum('mv-valor', null, 2)}</div>`;
    const campoForn = (rot) => `<div class="field"><label>${rot}</label><input type="text" id="mv-forn" list="dl-mv-forn" value=""></div>${datalist('dl-mv-forn', distintos(STATE.manut.movimentacoes.map(x => x.fornecedor)))}`;
    let html = '';
    if (tipo === 'montagem') {
      const equip = preset.equip || PNEU_MAPA_EQUIP || listaEquipamentos()[0].chave;
      html = `<div class="form-row cols-3">
          <div class="field"><label>Veículo *</label><select id="mv-equip">${opcoesEquipHtml(equip)}</select></div>
          <div class="field"><label>Posição *</label><select id="mv-pos">${opcoesPosicao(equip, null, st.pneu.id, false)}</select></div>
          ${campoHod(equip)}
        </div><div class="form-row cols-3">${campoSulco(false)}<div class="field"><label>Pressão (psi)</label>${campoNum('mv-pressao', null, 0)}</div></div>`;
    } else if (tipo === 'rodizio') {
      html = `<div class="form-row cols-3">
          <div class="field"><label>Nova posição em ${escapeHtml(nomeEquip(st.equip, false))} *</label><select id="mv-pos">${opcoesPosicao(st.equip, st.posicao, st.pneu.id, true)}</select>
            <div class="campo-dica">Se a posição estiver ocupada, os dois pneus trocam de lugar.</div></div>
          ${campoHod(st.equip)}${campoSulco(false)}
        </div>`;
    } else if (tipo === 'desmontagem') {
      html = `<div class="form-row cols-3">${campoHod(st.equip)}${campoSulco(false)}${campoMotivo(MOTIVOS_PNEU, false)}</div>`;
    } else if (tipo === 'inspecao') {
      html = `<div class="form-row cols-3">${campoSulco(true)}<div class="field"><label>Pressão (psi)</label>${campoNum('mv-pressao', null, 0)}</div>${montado ? campoHod(st.equip) : ''}</div>`;
    } else if (tipo === 'conserto') {
      html = `<div class="form-row cols-3">${campoValor('Valor do conserto (R$)')}${campoForn('Borracharia')}${campoMotivo(['Furo', 'Corte / avaria', 'Vazamento na válvula', 'Outros'], false)}</div>
        ${montado ? `<div class="form-row cols-3">${campoHod(st.equip)}</div>` : ''}`;
    } else if (tipo === 'recapagem') {
      html = `<div class="form-row cols-3">${campoValor('Valor da recapagem (R$) *')}${campoForn('Recapadora')}${campoSulco(false).replace('Sulco (mm)', 'Sulco depois da recapagem (mm)')}</div>
        <div class="caption">O pneu volta para o estoque na ${st.vida + 1}ª recapagem.</div>`;
    } else if (tipo === 'descarte') {
      html = `<div class="form-row cols-3">${campoMotivo(['Fim de vida', 'Estouro', 'Corte / avaria', 'Desgaste irregular', 'Carcaça sem recapagem', 'Venda', 'Outros'], true)}${campoSulco(false).replace('Sulco (mm)', 'Sulco final (mm)')}${montado ? campoHod(st.equip) : ''}</div>`;
    }
    qs('#mv-campos').innerHTML = html;
    qs('#mv-equip')?.addEventListener('change', () => {
      const e = qs('#mv-equip').value;
      qs('#mv-pos').innerHTML = opcoesPosicao(e, null, st.pneu.id, false);
      const km = kmSug(e);
      qs('#mv-hod').value = km ? formatarNumero(km, 0) : '';
      qs('#mv-hod').closest('.field').querySelector('.campo-dica').innerHTML = textoKmAtual(e);
    });
  };

  qs('#mv-pneu').addEventListener('change', () => desenharTipos(qs('#mv-tipo').value));
  qs('#mv-tipo').addEventListener('change', desenharCampos);
  desenharTipos(preset.tipo);
  qs('#mv-salvar').addEventListener('click', () => salvarMovimentacao(estadoSel()));
}

async function salvarMovimentacao(st) {
  const msg = qs('#mv-msg');
  const tipo = qs('#mv-tipo').value, data = qs('#mv-data').value;
  const v = id => qs('#' + id) ? qs('#' + id).value : '';
  const sulcoTxt = v('mv-sulco').trim();
  const base = {
    pneu_id: st.pneu.id, data, tipo,
    hodometro: numOuNulo(v('mv-hod')), sulco: sulcoTxt ? parseNumeroBR(sulcoTxt) : null, pressao: numOuNulo(v('mv-pressao')),
    valor: parseNumeroBR(v('mv-valor')), fornecedor: nuloSeVazio(v('mv-forn')), motivo: nuloSeVazio(v('mv-motivo')),
    observacoes: nuloSeVazio(v('mv-obs')), criado_por_id: STATE.usuario.id,
    veiculo_id: null, carreta_id: null, posicao: null,
  };
  const erros = [];
  if (!data) erros.push('Informe a data.');
  if (data > hojeISO()) erros.push('A data não pode ser no futuro.');
  if (st.movs.length && data < st.movs[st.movs.length - 1].data) erros.push(`A última movimentação deste pneu foi em ${fmtDataBR(st.movs[st.movs.length - 1].data)}. Use essa data ou uma posterior.`);
  const registros = [];
  if (tipo === 'montagem') {
    const equip = v('mv-equip'), pos = v('mv-pos');
    if (!equip || !pos) erros.push('Escolha o veículo e a posição.');
    const ocupante = estadoPneus().find(s => s.status === 'montado' && s.equip === equip && s.posicao === pos);
    if (ocupante) erros.push(`A posição ${pos} já tem o pneu ${ocupante.pneu.numero_fogo}. Desmonte-o antes.`);
    Object.assign(base, camposEquip(equip), { posicao: pos });
    registros.push(base);
  } else if (tipo === 'rodizio') {
    const pos = v('mv-pos');
    if (!pos) erros.push('Escolha a nova posição.');
    Object.assign(base, camposEquip(st.equip), { posicao: pos });
    registros.push(base);
    const outro = estadoPneus().find(s => s.status === 'montado' && s.equip === st.equip && s.posicao === pos && s.pneu.id !== st.pneu.id);
    if (outro) {
      if (outro.movs.length && data < outro.movs[outro.movs.length - 1].data) erros.push(`O pneu ${outro.pneu.numero_fogo} tem movimentação depois dessa data.`);
      registros.push({ ...base, pneu_id: outro.pneu.id, posicao: st.posicao, sulco: null, pressao: null, observacoes: `Troca de posição com o pneu ${st.pneu.numero_fogo}` });
    }
  } else {
    if (st.status === 'montado') Object.assign(base, camposEquip(st.equip), { posicao: st.posicao });
    if (tipo === 'inspecao' && base.sulco === null && base.pressao === null) erros.push('Informe o sulco (ou a pressão).');
    if (tipo === 'recapagem' && base.valor <= 0) erros.push('Informe o valor da recapagem.');
    if (tipo === 'descarte' && !base.motivo) erros.push('Informe o motivo do descarte.');
    registros.push(base);
  }
  if (erros.length) { msg.innerHTML = erros.map(e => `<div class="alerta alerta-error">${escapeHtml(e)}</div>`).join(''); return; }
  if (tipo === 'descarte' && !confirm(`Descartar o pneu ${st.pneu.numero_fogo}? Ele sai da frota (o histórico fica guardado).`)) return;

  const btn = qs('#mv-salvar'); btn.disabled = true; btn.textContent = 'Salvando...';
  try {
    await inserirManut('pneus_movimentacoes', registros);
    const equipMapa = registros[0].veiculo_id || registros[0].carreta_id ? chaveEquip(registros[0]) : null;
    await concluirGravacaoManut(`Pneu ${st.pneu.numero_fogo}: ${TIPOS_MOV_PNEU[tipo].split(' (')[0].toLowerCase()} registrada${registros.length > 1 ? ' (trocou de lugar com outro pneu)' : ''}.`,
      () => { if (equipMapa && (tipo === 'montagem' || tipo === 'rodizio')) { PNEU_MAPA_EQUIP = equipMapa; MANUT_SUB.pneus = 'mapa'; } });
  } catch (e) {
    msg.innerHTML = `<div class="alerta alerta-error">${escapeHtml(e.message)}</div>`;
    btn.disabled = false; btn.textContent = 'Salvar movimentação';
  }
}

// ─── ANÁLISE ────────────────────────────────────────────────────────────
function renderPneusAnalise(box) {
  const estados = estadoPneus();
  if (!estados.length) { box.innerHTML = `<div class="alerta alerta-info">Cadastre pneus para ver a análise.</div>`; return; }
  const ativos = estados.filter(s => s.status !== 'descartado');
  const descartados = estados.filter(s => s.status === 'descartado');
  const custoTotal = estados.reduce((s, x) => s + x.custo, 0);
  const kmTotal = estados.reduce((s, x) => s + x.kmTotal, 0);

  const grupos = {};
  for (const s of estados) {
    const k = [s.pneu.marca || 'Sem marca', s.pneu.modelo || ''].join(' ').trim();
    const g = grupos[k] = grupos[k] || { nome: k, qtd: 0, km: 0, comKm: 0, custo: 0, recap: 0, descartados: 0, kmDescartados: 0 };
    g.qtd++; g.custo += s.custo; g.recap += s.recapagens; g.km += s.kmTotal; if (s.kmTotal > 0) g.comKm++;
    if (s.status === 'descartado') { g.descartados++; g.kmDescartados += s.kmTotal; }
  }
  const linhas = Object.values(grupos).sort((a, b) => (a.km ? a.custo / a.km : 1e9) - (b.km ? b.custo / b.km : 1e9));
  const motivos = somarPorChave(descartados, s => s.motivoSaida || 'Não informado', () => 1);
  const ranking = estados.filter(s => s.cpk !== null && s.kmTotal >= 1000).sort((a, b) => a.cpk - b.cpk);

  box.innerHTML = `
    <div class="kpi-row">
      <div class="kpi"><div class="kpi-label">Pneus ativos</div><div class="kpi-value neu">${ativos.length}</div><div class="kpi-sub">${ativos.filter(s => s.status === 'montado').length} montados · ${ativos.filter(s => s.status === 'estoque').length} no estoque</div></div>
      <div class="kpi vermelho"><div class="kpi-label">Sulco crítico (montados)</div><div class="kpi-value neg">${ativos.filter(s => s.status === 'montado' && s.nivelSulco === 'critico').length}</div><div class="kpi-sub">${ativos.filter(s => s.status === 'montado' && s.nivelSulco === 'atencao').length} em atenção</div></div>
      <div class="kpi amarelo"><div class="kpi-label">Gasto com pneus (total)</div><div class="kpi-value neu">${fmtBRL(custoTotal)}</div><div class="kpi-sub">compra + recapagem + conserto</div></div>
      <div class="kpi verde"><div class="kpi-label">Custo médio por 1.000 km</div><div class="kpi-value pos">${kmTotal ? fmtBRL(custoTotal / kmTotal * 1000) : '-'}</div><div class="kpi-sub">${formatarNumero(kmTotal, 0)} km rodados no total</div></div>
    </div>
    <div class="section-title">Qual marca compensa mais</div>
    <div class="caption">Ordenado do menor para o maior custo por 1.000 km. KM só é contado quando o pneu tem hodômetro na montagem e na saída (ou está montado num cavalo).</div>
    <div class="tabela-rolagem"><table class="tabela-simples"><thead><tr>
      <th>Marca / modelo</th><th>Pneus</th><th>KM médio por pneu</th><th>Recapagens</th><th>Custo total</th><th>R$ / 1.000 km</th><th>Descartados</th><th>KM médio até o descarte</th>
    </tr></thead><tbody>${linhas.map(g => `<tr>
      <td><b>${escapeHtml(g.nome)}</b></td><td>${g.qtd}</td><td>${g.comKm ? formatarNumero(g.km / g.comKm, 0) : '-'}</td><td>${g.recap}</td>
      <td>${fmtBRL(g.custo)}</td><td><b>${g.km ? fmtBRL(g.custo / g.km * 1000) : '-'}</b></td><td>${g.descartados}</td>
      <td>${g.descartados && g.kmDescartados ? formatarNumero(g.kmDescartados / g.descartados, 0) : '-'}</td>
    </tr>`).join('')}</tbody></table></div>
    <div class="two-col" style="margin-top:14px">
      <div>
        <div class="section-title">Melhores pneus (menor R$ / 1.000 km)</div>
        ${ranking.length ? `<table class="tabela-simples"><thead><tr><th>Nº fogo</th><th>Marca</th><th>KM</th><th>R$ / 1.000 km</th></tr></thead><tbody>
          ${ranking.slice(0, 8).map(s => `<tr><td>${escapeHtml(s.pneu.numero_fogo)}</td><td>${escapeHtml(s.pneu.marca || '-')}</td><td>${formatarNumero(s.kmTotal, 0)}</td><td class="lanc-valor pos">${fmtBRL(s.cpk)}</td></tr>`).join('')}
        </tbody></table>` : '<div class="caption">Ainda sem KM suficiente (mínimo 1.000 km por pneu).</div>'}
      </div>
      <div>
        <div class="section-title">Por que os pneus foram descartados</div>
        ${descartados.length ? `<div class="chart-box"><div style="position:relative;height:240px"><canvas id="pa-motivos"></canvas></div></div>` : '<div class="caption">Nenhum pneu descartado ainda.</div>'}
      </div>
    </div>
  `;
  if (descartados.length) {
    const ks = Object.keys(motivos);
    destruirGrafico('pa-motivos');
    CHART_REGISTRY['pa-motivos'] = new Chart(qs('#pa-motivos').getContext('2d'), {
      type: 'doughnut',
      data: { labels: ks, datasets: [{ data: ks.map(k => motivos[k]), backgroundColor: PALETA, borderColor: '#1E293B', borderWidth: 2 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '58%', plugins: { legend: { position: 'right', labels: { color: corTexto(), boxWidth: 12 } } } },
    });
  }
}

// ═════════════════════════════════════════════════════════════════════════
// HISTÓRICO POR VEÍCULO
// ═════════════════════════════════════════════════════════════════════════
function renderManutHistorico(corpo) {
  const eqs = listaEquipamentos();
  if (!eqs.length) { corpo.innerHTML = `<div class="alerta alerta-warning">Nenhum veículo cadastrado.</div>`; return; }
  if (!eqs.find(e => e.chave === MANUT_EQUIP_HIST)) MANUT_EQUIP_HIST = eqs[0].chave;
  const f = MANUT_FILTRO_HIST;
  corpo.innerHTML = `
    <div class="manut-filtros">
      <div class="field"><label>Veículo</label><select id="mh-equip">${opcoesEquipHtml(MANUT_EQUIP_HIST)}</select></div>
      <div class="field"><label>Sistema</label><select id="mh-sistema">${opcoesLista([...MANUT_SISTEMAS, 'Pneus'], f.sistema, 'Todos')}</select></div>
      <div class="field"><label>Mostrar</label><select id="mh-origem">${opcoesObj({ '': 'Tudo', peca: 'Só peças', servico: 'Só mão de obra', pneu: 'Só pneus' }, f.origem)}</select></div>
    </div>
    <div id="mh-conteudo"></div>
  `;
  qs('#mh-equip').addEventListener('change', () => { MANUT_EQUIP_HIST = qs('#mh-equip').value; desenharHistorico(); });
  qs('#mh-sistema').addEventListener('change', () => { f.sistema = qs('#mh-sistema').value; desenharHistorico(); });
  qs('#mh-origem').addEventListener('change', () => { f.origem = qs('#mh-origem').value; desenharHistorico(); });
  desenharHistorico();
}

function desenharHistorico() {
  const equip = MANUT_EQUIP_HIST;
  const f = MANUT_FILTRO_HIST;
  const m = STATE.manut;
  const hoje = hojeISO();
  const ehCavalo = tipoEquip(equip) === 'cavalo';
  const kmAtual = ehCavalo ? mapaKmAtual()[camposEquip(equip).veiculo_id] || null : null;
  const eventos = eventosManutencao().filter(e => e.equip === equip);
  const gasto = o => eventos.filter(e => e.origem === o).reduce((s, e) => s + e.valor, 0);
  const total = gasto('peca') + gasto('servico') + gasto('pneu');
  const servicos = m.servicos.filter(s => chaveEquip(s) === equip);
  const anoAtual = hoje.slice(0, 4);
  const diasParadoAno = servicos.reduce((s, x) => {
    const ini = x.data_entrada > `${anoAtual}-01-01` ? x.data_entrada : `${anoAtual}-01-01`;
    const fim = x.data_saida || hoje;
    return fim >= ini ? s + diasEntre(ini, fim) + 1 : s;
  }, 0);
  // Só o gerente vê todos os abastecimentos; para os outros a soma de KM sairia incompleta.
  const kmAbast = ehCavalo && ehGerente() ? abastecimentosParaLista(STATE.dados).filter(a => a.veiculo_id === camposEquip(equip).veiculo_id && a.km_rodado > 0).reduce((s, a) => s + a.km_rodado, 0) : 0;

  // Última troca de cada peça / serviço
  const grupos = {};
  const add = (origem, r, nome, data) => {
    const k = origem + '|' + normalizarTexto(nome);
    (grupos[k] = grupos[k] || { origem, nome, sistema: r.sistema, itens: [] }).itens.push({ r, data });
  };
  m.pecas.filter(p => chaveEquip(p) === equip).forEach(p => add('peca', p, p.peca, p.data));
  servicos.forEach(s => add('servico', s, s.servico, s.data_entrada));
  const alertasPorNome = Object.fromEntries(calcularAlertasTroca().filter(a => a.equip === equip).map(a => [a.origem + '|' + normalizarTexto(a.nome), a]));
  let resumo = Object.entries(grupos).map(([k, g]) => {
    const it = g.itens.sort((a, b) => a.data < b.data ? -1 : 1);
    const u = it[it.length - 1];
    const kms = [], dias = [];
    for (let i = 1; i < it.length; i++) {
      if (it[i].r.hodometro && it[i - 1].r.hodometro) kms.push(it[i].r.hodometro - it[i - 1].r.hodometro);
      dias.push(diasEntre(it[i - 1].data, it[i].data));
    }
    const media = l => l.length ? l.reduce((s, x) => s + x, 0) / l.length : null;
    return { ...g, sistema: u.r.sistema, vezes: it.length, ultima: u.data, kmUltima: u.r.hodometro,
      rodou: kmAtual && u.r.hodometro ? kmAtual - u.r.hodometro : null, diasDesde: diasEntre(u.data, hoje),
      mediaKm: media(kms), mediaDias: media(dias), alerta: alertasPorNome[k] || null, gasto: it.reduce((s, x) => s + (x.r.valor_total ?? x.r.valor ?? 0), 0) };
  });
  if (f.sistema) resumo = resumo.filter(r => r.sistema === f.sistema);
  if (f.origem) resumo = resumo.filter(r => r.origem === f.origem);
  const peso = r => r.alerta ? { vencido: 0, proximo: 1, ok: 2, sem_base: 3 }[r.alerta.situacao] : 4;
  resumo.sort((a, b) => peso(a) - peso(b) || (a.ultima < b.ultima ? 1 : -1));

  let linhaTempo = eventos.slice();
  if (f.sistema) linhaTempo = linhaTempo.filter(e => e.sistema === f.sistema);
  if (f.origem) linhaTempo = linhaTempo.filter(e => e.origem === f.origem);
  linhaTempo.sort((a, b) => a.data < b.data ? 1 : a.data > b.data ? -1 : 0);
  const porMes = {};
  for (const e of linhaTempo) (porMes[e.data.slice(0, 7)] = porMes[e.data.slice(0, 7)] || []).push(e);

  const pneusMontados = estadoPneus().filter(s => s.status === 'montado' && s.equip === equip);

  qs('#mh-conteudo').innerHTML = `
    <div class="kpi-row">
      <div class="kpi vermelho"><div class="kpi-label">Gasto total com manutenção</div><div class="kpi-value neg">${fmtBRL(total)}</div><div class="kpi-sub">peças ${fmtBRL(gasto('peca'))} · mão de obra ${fmtBRL(gasto('servico'))} · pneus ${fmtBRL(gasto('pneu'))}</div></div>
      <div class="kpi"><div class="kpi-label">KM atual</div><div class="kpi-value neu">${kmAtual ? formatarNumero(kmAtual, 0) : '-'}</div><div class="kpi-sub">${ehCavalo ? 'maior hodômetro registrado' : 'carreta não tem hodômetro próprio'}</div></div>
      <div class="kpi amarelo"><div class="kpi-label">Manutenção por KM</div><div class="kpi-value neu">${kmAbast ? fmtBRL(total / kmAbast) : '-'}</div><div class="kpi-sub">${kmAbast ? formatarNumero(kmAbast, 0) + ' km pelos abastecimentos' : ehGerente() ? 'sem KM dos abastecimentos' : 'disponível para o gerente'}</div></div>
      <div class="kpi roxo"><div class="kpi-label">Dias parado em ${anoAtual}</div><div class="kpi-value neu">${diasParadoAno}</div><div class="kpi-sub">${servicos.filter(s => !s.data_saida).length ? 'NA OFICINA AGORA' : `${servicos.length} serviço(s) no total`}</div></div>
    </div>

    <div class="section-title">Quando foi trocado cada item</div>
    ${resumo.length ? `<div class="tabela-rolagem"><table class="tabela-simples"><thead><tr>
      <th>Item</th><th>Sistema</th><th>Última vez</th><th>KM na troca</th><th>Rodou desde</th><th>Dias desde</th><th>Vezes</th><th>Média entre trocas</th><th>Próxima</th><th>Situação</th>
    </tr></thead><tbody>${resumo.map(r => `<tr>
      <td><span class="tag-origem tag-${r.origem}">${r.origem === 'peca' ? 'Peça' : 'Serviço'}</span> <b>${escapeHtml(r.nome)}</b></td>
      <td>${escapeHtml(r.sistema)}</td><td>${fmtDataBR(r.ultima)}</td><td>${r.kmUltima ? formatarNumero(r.kmUltima, 0) : '-'}</td>
      <td>${r.rodou !== null ? formatarNumero(r.rodou, 0) + ' km' : '-'}</td><td>${r.diasDesde}</td><td>${r.vezes}</td>
      <td>${[r.mediaKm !== null ? formatarNumero(r.mediaKm, 0) + ' km' : '', r.mediaDias !== null ? formatarNumero(r.mediaDias, 0) + ' dias' : ''].filter(Boolean).join(' · ') || '-'}</td>
      <td>${r.alerta ? [r.alerta.venceKm ? formatarNumero(r.alerta.venceKm, 0) + ' km' : '', r.alerta.venceData ? fmtDataBR(r.alerta.venceData) : ''].filter(Boolean).join(' ou ') || '-' : '-'}</td>
      <td>${r.alerta ? badgeSituacao(r.alerta.situacao) + `<div class="caption">${textoFalta(r.alerta)}</div>` : '<span class="caption">sem intervalo</span>'}</td>
    </tr>`).join('')}</tbody></table></div>` : '<div class="alerta alerta-info">Nada lançado para este veículo com esses filtros.</div>'}

    ${pneusMontados.length && (!f.origem || f.origem === 'pneu') && (!f.sistema || f.sistema === 'Pneus') ? `<div class="section-title">Pneus montados agora</div>
      <div class="manut-chips">${pneusMontados.sort((a, b) => String(a.posicao).localeCompare(String(b.posicao))).map(s => `<span class="manut-chip"><b>${escapeHtml(s.posicao)}</b> ${escapeHtml(s.pneu.numero_fogo)} ${badgeSulco(s)}</span>`).join('')}</div>` : ''}

    <div class="section-title">Linha do tempo</div>
    ${linhaTempo.length ? `<div class="manut-export" style="margin-bottom:8px">${botoesExportar('mh-exp')}</div>
      <div class="manut-timeline">${Object.entries(porMes).map(([mes, evs]) => `
        <div class="tl-mes"><span>${rotuloMes(mes)}</span><b>${fmtBRL(evs.reduce((s, e) => s + e.valor, 0))}</b></div>
        ${evs.map(e => `<div class="tl-item tl-${e.origem}">
          <div class="tl-data">${fmtDataBR(e.data)}</div>
          <div class="tl-corpo"><span class="tag-origem tag-${e.origem}">${NOMES_ORIGEM[e.origem]}</span> ${escapeHtml(e.descricao)}
            <div class="caption">${escapeHtml(e.sistema)}${e.hodometro ? ' · ' + formatarNumero(e.hodometro, 0) + ' km' : ''}${e.tipo ? ' · ' + MANUT_TIPOS[e.tipo] : ''}</div></div>
          <div class="tl-valor">${e.valor ? fmtBRL(e.valor) : ''}</div>
        </div>`).join('')}`).join('')}
      </div>` : '<div class="caption">Sem eventos.</div>'}
  `;
  ligarExportar('mh-exp', formato => exportarManut(formato, `Histórico ${nomeEquip(equip, false)}`, `historico_${nomeEquip(equip, false)}`,
    ['Data', 'Tipo', 'Sistema', 'Descrição', 'Hodômetro', 'Tipo manutenção', 'Valor'],
    linhaTempo.map(e => [e.data, NOMES_ORIGEM[e.origem], e.sistema, e.descricao, e.hodometro, e.tipo ? MANUT_TIPOS[e.tipo] : '', e.valor]), [0]));
}
