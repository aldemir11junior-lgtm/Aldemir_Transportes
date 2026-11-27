// ─────────────────────────────────────────────────────────────────────────
// MANUTENÇÃO — camada de dados + cálculos (peças, mão de obra, pneus)
// Tabelas criadas por sql/manutencao.sql:
//   manutencao_pecas, manutencao_servicos, pneus, pneus_movimentacoes
// Os dados ficam em STATE.manut e só são carregados ao abrir "Manutenção"
// (assim o resto do app continua funcionando mesmo antes de rodar o SQL).
// ─────────────────────────────────────────────────────────────────────────

const MANUT_TIPOS = { preventiva: 'Preventiva', corretiva: 'Corretiva', socorro: 'Socorro em viagem' };
const PRESTADOR_TIPOS = {
  interna: 'Oficina própria', oficina: 'Oficina terceirizada', autonomo: 'Mecânico autônomo',
  concessionaria: 'Concessionária', socorro: 'Socorro / guincho',
};
const MANUT_SISTEMAS = [
  'Motor', 'Filtros e lubrificação', 'Arrefecimento', 'Embreagem', 'Câmbio / transmissão', 'Diferencial / eixos',
  'Freios', 'Suspensão', 'Direção', 'Rodas e cubos', 'Elétrica', 'Iluminação', 'Ar comprimido / pneumático',
  'Cabine', 'Ar-condicionado', 'Quinta roda / engate', 'Implemento / carroceria', 'Tacógrafo / rastreador', 'Outros',
];

// Sugestões de peças por sistema (aparecem ao digitar; dá para escrever qualquer outra).
const SUGESTOES_PECAS = {
  'Motor': ['Correia do motor', 'Tensor da correia', 'Bico injetor', 'Bomba injetora', 'Turbina', 'Junta do cabeçote', 'Coxim do motor', 'Kit de retífica'],
  'Filtros e lubrificação': ['Óleo do motor', 'Filtro de óleo', 'Filtro de combustível', 'Filtro separador de água', 'Filtro de ar', 'Filtro de ar da cabine', 'Filtro secador de ar', 'Óleo do câmbio', 'Óleo do diferencial', 'Graxa', 'Arla 32'],
  'Arrefecimento': ['Radiador', 'Bomba d\'água', 'Válvula termostática', 'Mangueira do radiador', 'Aditivo de radiador', 'Ventoinha / viscoso', 'Reservatório de expansão'],
  'Embreagem': ['Kit de embreagem', 'Platô', 'Disco de embreagem', 'Rolamento de embreagem', 'Cilindro de embreagem', 'Servo da embreagem'],
  'Câmbio / transmissão': ['Cruzeta', 'Cardã', 'Rolamento do cardã', 'Trambulador', 'Sincronizado'],
  'Diferencial / eixos': ['Retentor do cubo', 'Coroa e pinhão', 'Semi-eixo', 'Rolamento do diferencial'],
  'Freios': ['Lona de freio', 'Pastilha de freio', 'Tambor de freio', 'Disco de freio', 'Catraca de freio', 'Cuíca / câmara de freio', 'Válvula de freio', 'Patim de freio', 'Mola de freio'],
  'Suspensão': ['Feixe de molas', 'Amortecedor', 'Bolsa de ar', 'Bucha da mola', 'Grampo da mola', 'Barra estabilizadora', 'Tirante'],
  'Direção': ['Terminal de direção', 'Barra de direção', 'Caixa de direção', 'Bomba da direção', 'Pino rei / bucha'],
  'Rodas e cubos': ['Rolamento de roda', 'Cubo de roda', 'Parafuso de roda', 'Porca de roda', 'Roda / aro'],
  'Elétrica': ['Bateria', 'Alternador', 'Motor de partida', 'Chicote elétrico', 'Fusível / relé', 'Sensor'],
  'Iluminação': ['Lâmpada', 'Farol', 'Lanterna traseira', 'Sinaleira', 'Faixa refletiva'],
  'Ar comprimido / pneumático': ['Compressor de ar', 'Válvula APU', 'Mangueira de ar', 'Engate rápido', 'Reservatório de ar'],
  'Cabine': ['Para-brisa', 'Retrovisor', 'Palheta do limpador', 'Banco', 'Fechadura', 'Coxim da cabine'],
  'Ar-condicionado': ['Gás do ar-condicionado', 'Compressor do ar', 'Filtro secador do ar'],
  'Quinta roda / engate': ['Quinta roda', 'Pino rei da carreta', 'Kit reparo da quinta roda'],
  'Implemento / carroceria': ['Lona de cobertura', 'Catraca de amarração', 'Cinta', 'Tampa / porta', 'Pé de apoio (macaco)', 'Assoalho', 'Para-lama'],
  'Tacógrafo / rastreador': ['Disco de tacógrafo', 'Tacógrafo', 'Rastreador'],
};

// Sugestão de intervalo de troca (km / dias) — só preenche o campo, sempre dá para mudar.
// Ajuste conforme o manual do caminhão e a prática da empresa.
const INTERVALOS_SUGERIDOS = {
  'oleo do motor': { km: 20000 }, 'filtro de oleo': { km: 20000 }, 'filtro de combustivel': { km: 20000 },
  'filtro separador de agua': { km: 20000 }, 'filtro de ar': { km: 40000 }, 'filtro de ar da cabine': { dias: 180 },
  'filtro secador de ar': { dias: 365 }, 'oleo do cambio': { km: 100000 }, 'oleo do diferencial': { km: 100000 },
  'graxa': { km: 10000 }, 'aditivo de radiador': { dias: 365 }, 'disco de tacografo': { dias: 7 },
};

const SUGESTOES_SERVICOS = [
  'Troca de óleo e filtros', 'Revisão preventiva', 'Lubrificação geral (engraxar)', 'Alinhamento', 'Balanceamento',
  'Geometria', 'Regulagem de freio', 'Troca de lonas de freio', 'Troca de embreagem', 'Retífica de motor',
  'Regulagem de válvulas', 'Diagnóstico eletrônico (scanner)', 'Serviço elétrico', 'Solda', 'Funilaria / pintura',
  'Borracharia', 'Revisão do ar-condicionado', 'Lavagem / higienização', 'Socorro / guincho', 'Aferição do tacógrafo',
];

// ─── PNEUS: posições, tipos de movimentação, motivos ───────────────────
const LAYOUT_PNEUS = {
  cavalo: [
    { eixo: '1º eixo (direcional)', posicoes: ['1E', '1D'] },
    { eixo: '2º eixo', posicoes: ['2EE', '2EI', '2DI', '2DE'] },
    { eixo: '3º eixo', posicoes: ['3EE', '3EI', '3DI', '3DE'] },
  ],
  carreta: [
    { eixo: '1º eixo', posicoes: ['1EE', '1EI', '1DI', '1DE'] },
    { eixo: '2º eixo', posicoes: ['2EE', '2EI', '2DI', '2DE'] },
    { eixo: '3º eixo', posicoes: ['3EE', '3EI', '3DI', '3DE'] },
  ],
  estepes: { cavalo: ['EST1'], carreta: ['EST1', 'EST2'] },
};
const TIPOS_MOV_PNEU = {
  montagem: 'Montagem', rodizio: 'Rodízio (trocar de posição)', desmontagem: 'Desmontagem (volta ao estoque)',
  inspecao: 'Inspeção (sulco / pressão)', conserto: 'Conserto', recapagem: 'Recapagem', descarte: 'Descarte (sucata)',
};
const MOTIVOS_PNEU = ['Desgaste normal', 'Furo', 'Corte / avaria', 'Estouro', 'Desgaste irregular', 'Rodízio', 'Recapagem', 'Fim de vida', 'Venda', 'Outros'];
const SULCO_MINIMO_MM = 3;   // abaixo disso o pneu aparece em alerta (o mínimo legal é 1,6 mm)
const SULCO_ATENCAO_MM = 5;

function nomePosicao(pos) {
  if (!pos) return '-';
  if (pos.startsWith('EST')) return `Estepe ${pos.slice(3)}`;
  const eixo = pos[0];
  const lado = { E: 'esquerdo', D: 'direito', EE: 'esquerdo externo', EI: 'esquerdo interno', DI: 'direito interno', DE: 'direito externo' }[pos.slice(1)] || pos.slice(1);
  return `${eixo}º eixo · ${lado}`;
}

// ─── CARREGAR / GRAVAR ──────────────────────────────────────────────────
// Busca TODAS as linhas (o Supabase devolve no máximo 1000 por vez).
async function buscarTodasLinhas(tabela, ordem) {
  const linhas = [];
  for (let inicio = 0; ; inicio += 1000) {
    let q = sb.from(tabela).select('*');
    for (const [col, asc] of ordem) q = q.order(col, { ascending: asc });
    const { data, error } = await q.range(inicio, inicio + 999);
    if (error) {
      const faltaTabela = error.code === 'PGRST205' || error.code === '42P01' || /does not exist|schema cache/i.test(error.message || '');
      const e = new Error(faltaTabela
        ? `A tabela "${tabela}" ainda não existe no banco. Rode o arquivo sql/manutencao.sql no Supabase (SQL Editor) e entre de novo.`
        : `Erro ao carregar ${tabela}: ${error.message}`);
      e.faltaTabela = faltaTabela;
      throw e;
    }
    linhas.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return linhas;
}

async function carregarManutencao() {
  const [pecas, servicos, pneus, movimentacoes] = await Promise.all([
    buscarTodasLinhas('manutencao_pecas', [['data', false], ['id', false]]),
    buscarTodasLinhas('manutencao_servicos', [['data_entrada', false], ['id', false]]),
    buscarTodasLinhas('pneus', [['numero_fogo', true]]),
    buscarTodasLinhas('pneus_movimentacoes', [['data', true], ['id', true]]),
  ]);
  const num = v => (v === null || v === undefined || v === '') ? null : Number(v);
  for (const p of pecas) { p.quantidade = num(p.quantidade) || 0; p.valor_unitario = num(p.valor_unitario) || 0; p.hodometro = num(p.hodometro); p.intervalo_km = num(p.intervalo_km); p.valor_total = p.quantidade * p.valor_unitario; }
  for (const s of servicos) { s.valor = num(s.valor) || 0; s.hodometro = num(s.hodometro); s.horas = num(s.horas); s.intervalo_km = num(s.intervalo_km); }
  for (const p of pneus) { p.valor_compra = num(p.valor_compra) || 0; p.sulco_inicial = num(p.sulco_inicial); }
  for (const m of movimentacoes) { m.valor = num(m.valor) || 0; m.hodometro = num(m.hodometro); m.sulco = num(m.sulco); m.pressao = num(m.pressao); }
  return { pecas, servicos, pneus, movimentacoes };
}
async function recarregarManutencao() {
  STATE.manut = await carregarManutencao();
}

function checarErroManut(error, contexto) {
  if (error) {
    console.error(contexto, error);
    let msg = error.message || '';
    if (/duplicate key.*numero_fogo/i.test(msg)) msg = 'Já existe um pneu com esse número de fogo.';
    else if (/violates foreign key/i.test(msg)) msg = 'Esse registro está ligado a outros lançamentos e não pode ser apagado.';
    else if (/row-level security|permission denied/i.test(msg)) msg = 'Sem permissão para essa ação (sessão expirada ou perfil sem acesso).';
    throw new Error(`${contexto}: ${msg}`);
  }
}
async function inserirManut(tabela, registros) {
  const { error } = await sb.from(tabela).insert(registros);
  checarErroManut(error, 'Erro ao salvar');
}
async function atualizarManut(tabela, id, registro) {
  const { error } = await sb.from(tabela).update(registro).eq('id', id);
  checarErroManut(error, 'Erro ao atualizar');
}
async function apagarManut(tabela, id) {
  const { error } = await sb.from(tabela).delete().eq('id', id);
  checarErroManut(error, 'Erro ao apagar');
}
async function inserirPneu(registro) {
  const { data, error } = await sb.from('pneus').insert(registro).select('id').single();
  checarErroManut(error, 'Erro ao cadastrar pneu');
  return data.id;
}

// ─── EQUIPAMENTO (cavalo ou carreta) ────────────────────────────────────
// Chave única: "v:ID" para cavalo, "c:ID" para carreta.
function chaveEquip(r) {
  if (r.veiculo_id !== null && r.veiculo_id !== undefined) return `v:${r.veiculo_id}`;
  if (r.carreta_id !== null && r.carreta_id !== undefined) return `c:${r.carreta_id}`;
  return '';
}
function camposEquip(chave) {
  const [t, id] = String(chave || '').split(':');
  return { veiculo_id: t === 'v' ? parseInt(id) : null, carreta_id: t === 'c' ? parseInt(id) : null };
}
function tipoEquip(chave) { return String(chave).startsWith('c:') ? 'carreta' : 'cavalo'; }
function nomeEquip(chave, comTipo = true) {
  if (!chave) return '-';
  const { veiculo_id, carreta_id } = camposEquip(chave);
  const item = veiculo_id ? buscarPorId(STATE.dados.veiculos, veiculo_id) : buscarPorId(STATE.dados.carretas, carreta_id);
  const placa = item ? item.placa : `#${veiculo_id || carreta_id}`;
  return comTipo ? `${placa} (${veiculo_id ? 'cavalo' : 'carreta'})` : placa;
}
function listaEquipamentos() {
  return [
    ...STATE.dados.veiculos.map(v => ({ chave: `v:${v.id}`, placa: v.placa, modelo: v.modelo, tipo: 'cavalo' })),
    ...STATE.dados.carretas.map(c => ({ chave: `c:${c.id}`, placa: c.placa, modelo: c.modelo, tipo: 'carreta' })),
  ];
}
function opcoesEquipHtml(selecionado, textoTodos) {
  const opt = e => `<option value="${e.chave}" ${selecionado === e.chave ? 'selected' : ''}>${escapeHtml(e.placa)}${e.modelo ? ' — ' + escapeHtml(e.modelo) : ''}</option>`;
  const eq = listaEquipamentos();
  return (textoTodos ? `<option value="">${escapeHtml(textoTodos)}</option>` : '') +
    `<optgroup label="Cavalos">${eq.filter(e => e.tipo === 'cavalo').map(opt).join('')}</optgroup>` +
    `<optgroup label="Carretas">${eq.filter(e => e.tipo === 'carreta').map(opt).join('')}</optgroup>`;
}

// ─── DATAS E TEXTO ──────────────────────────────────────────────────────
function hojeISO() { return dataISO(hojeBr()); }
function diasEntre(isoA, isoB) { return Math.round((parseISO(isoB) - parseISO(isoA)) / 86400000); }
function somarDias(iso, dias) { const d = parseISO(iso); d.setDate(d.getDate() + dias); return dataISO(d); }
function somarMeses(iso, meses) { const d = parseISO(iso); d.setMonth(d.getMonth() + meses); return dataISO(d); }
function normalizarTexto(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}
function numOuNulo(texto) { const n = parseNumeroBR(texto); return n > 0 ? n : null; }

// ─── KM ATUAL DE CADA CAVALO ─────────────────────────────────────────────
// Maior hodômetro registrado em qualquer lugar (abastecimentos, peças, serviços, pneus).
function mapaKmAtual() {
  const mapa = {};
  const considerar = (veiculoId, hod) => {
    const n = Number(hod);
    if (!veiculoId || !n || isNaN(n)) return;
    if (!(veiculoId in mapa) || n > mapa[veiculoId]) mapa[veiculoId] = n;
  };
  for (const a of STATE.dados.abastecimentos || []) considerar(a.veiculo_id, a.hodometro);
  // KM de todos os abastecimentos (inclusive de outros usuários), calculado pelo banco
  for (const [vid, km] of Object.entries(STATE.dados.km_atual_servidor || {})) considerar(Number(vid), km);
  const m = STATE.manut || {};
  for (const p of m.pecas || []) considerar(p.veiculo_id, p.hodometro);
  for (const s of m.servicos || []) considerar(s.veiculo_id, s.hodometro);
  for (const mv of m.movimentacoes || []) considerar(mv.veiculo_id, mv.hodometro);
  return mapa;
}

// ─── PNEUS: situação atual de cada pneu (calculada pelas movimentações) ─
// Não guardamos "onde o pneu está" no banco: é sempre recalculado a partir
// do histórico, então editar/apagar uma movimentação já corrige tudo.
function estadoPneus() {
  const m = STATE.manut;
  const kmAtual = mapaKmAtual();
  const movsPorPneu = {};
  for (const mv of m.movimentacoes) (movsPorPneu[mv.pneu_id] = movsPorPneu[mv.pneu_id] || []).push(mv);

  return m.pneus.map(p => {
    const movs = (movsPorPneu[p.id] || []).slice().sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : a.id - b.id);
    const st = {
      pneu: p, movs, status: 'estoque', equip: null, posicao: null, desde: null,
      vida: p.condicao === 'recapado' ? 1 : 0, sulco: p.sulco_inicial, pressao: null, ultimaInspecao: null,
      kmRodados: 0, hodInicio: null, custo: p.valor_compra, custoServicos: 0, recapagens: 0, consertos: 0,
      motivoSaida: null,
    };
    const fecharTrecho = hod => {
      if (st.status === 'montado' && st.hodInicio !== null && hod !== null && hod >= st.hodInicio) st.kmRodados += hod - st.hodInicio;
      st.hodInicio = null;
    };
    for (const mv of movs) {
      if (mv.tipo === 'montagem' || mv.tipo === 'rodizio') {
        fecharTrecho(mv.hodometro);
        st.status = 'montado'; st.equip = chaveEquip(mv); st.posicao = mv.posicao; st.desde = mv.data; st.hodInicio = mv.hodometro;
      } else if (mv.tipo === 'desmontagem' || mv.tipo === 'recapagem' || mv.tipo === 'descarte') {
        fecharTrecho(mv.hodometro);
        st.status = mv.tipo === 'descarte' ? 'descartado' : 'estoque';
        st.equip = null; st.posicao = null; st.desde = mv.data; st.motivoSaida = mv.motivo || null;
        if (mv.tipo === 'recapagem') { st.vida += 1; st.recapagens += 1; }
      } else if (mv.tipo === 'conserto') {
        st.consertos += 1;
      }
      if (mv.sulco !== null) st.sulco = mv.sulco;
      if (mv.tipo === 'inspecao') { st.ultimaInspecao = mv.data; if (mv.pressao !== null) st.pressao = mv.pressao; }
      st.custo += mv.valor; st.custoServicos += mv.valor;
    }
    // Pneu montado em cavalo: soma o que já rodou até o KM atual do cavalo.
    st.kmEmAndamento = 0;
    if (st.status === 'montado' && st.hodInicio !== null && st.equip.startsWith('v:')) {
      const atual = kmAtual[camposEquip(st.equip).veiculo_id];
      if (atual && atual > st.hodInicio) st.kmEmAndamento = atual - st.hodInicio;
    }
    st.kmTotal = st.kmRodados + st.kmEmAndamento;
    st.cpk = st.kmTotal > 0 ? (st.custo / st.kmTotal) * 1000 : null; // R$ por 1.000 km
    st.nivelSulco = st.sulco === null || st.sulco === undefined ? 'sem' : st.sulco < SULCO_MINIMO_MM ? 'critico' : st.sulco < SULCO_ATENCAO_MM ? 'atencao' : 'ok';
    return st;
  });
}
function rotuloStatusPneu(st) {
  if (st.status === 'montado') return `${nomeEquip(st.equip, false)} · ${st.posicao}`;
  return { estoque: 'Estoque', descartado: 'Descartado' }[st.status] || st.status;
}

// ─── ALERTAS DE TROCA / REVISÃO ─────────────────────────────────────────
// Para cada equipamento + peça (ou serviço), pega a ÚLTIMA troca e calcula
// quando vence pelo intervalo (km e/ou dias) informado no lançamento.
function calcularAlertasTroca() {
  const m = STATE.manut;
  const kmAtual = mapaKmAtual();
  const hoje = hojeISO();
  const grupos = {};
  const add = (origem, r, nome, data) => {
    const chave = `${chaveEquip(r)}|${origem}|${normalizarTexto(nome)}`;
    (grupos[chave] = grupos[chave] || []).push({ origem, r, nome, data });
  };
  for (const p of m.pecas) add('peca', p, p.peca, p.data);
  for (const s of m.servicos) add('servico', s, s.servico, s.data_entrada);

  const alertas = [];
  for (const lista of Object.values(grupos)) {
    lista.sort((a, b) => a.data < b.data ? 1 : a.data > b.data ? -1 : b.r.id - a.r.id);
    const ultimo = lista[0];
    // intervalo = o mais recente que foi informado para essa peça/serviço nesse equipamento
    const comIntervalo = lista.find(x => x.r.intervalo_km || x.r.intervalo_dias);
    if (!comIntervalo) continue;
    const intKm = comIntervalo.r.intervalo_km, intDias = comIntervalo.r.intervalo_dias;
    const equip = chaveEquip(ultimo.r);
    const kmAgora = equip.startsWith('v:') ? (kmAtual[camposEquip(equip).veiculo_id] || null) : null;
    const venceKm = intKm && ultimo.r.hodometro ? ultimo.r.hodometro + intKm : null;
    const venceData = intDias ? somarDias(ultimo.data, intDias) : null;
    const faltaKm = venceKm !== null && kmAgora !== null ? venceKm - kmAgora : null;
    const faltaDias = venceData ? diasEntre(hoje, venceData) : null;
    let situacao = 'ok';
    if ((faltaKm !== null && faltaKm <= 0) || (faltaDias !== null && faltaDias <= 0)) situacao = 'vencido';
    else if ((faltaKm !== null && faltaKm <= Math.max(1000, intKm * 0.1)) || (faltaDias !== null && faltaDias <= Math.max(7, Math.min(30, intDias * 0.1)))) situacao = 'proximo';
    if (venceKm === null && venceData === null) situacao = 'sem_base';
    alertas.push({
      origem: ultimo.origem, nome: ultimo.nome, sistema: ultimo.r.sistema, equip, ultimaData: ultimo.data,
      ultimoKm: ultimo.r.hodometro, kmAgora, intKm, intDias, venceKm, venceData, faltaKm, faltaDias, situacao,
      trocas: lista.length,
    });
  }
  const peso = { vencido: 0, proximo: 1, ok: 2, sem_base: 3 };
  return alertas.sort((a, b) => peso[a.situacao] - peso[b.situacao] || (a.faltaKm ?? a.faltaDias ?? 0) - (b.faltaKm ?? b.faltaDias ?? 0));
}
function badgeSituacao(sit) {
  const m = { vencido: ['vencido', 'Vencido'], proximo: ['proximo', 'Próximo'], ok: ['ok', 'Em dia'], sem_base: ['outros', 'Sem KM base'] }[sit] || ['outros', sit];
  return `<span class="badge badge-${m[0]}">${m[1]}</span>`;
}
function textoFalta(a) {
  const partes = [];
  if (a.faltaKm !== null) partes.push(a.faltaKm <= 0 ? `passou ${formatarNumero(-a.faltaKm, 0)} km` : `faltam ${formatarNumero(a.faltaKm, 0)} km`);
  if (a.faltaDias !== null) partes.push(a.faltaDias <= 0 ? `venceu há ${-a.faltaDias} dia(s)` : `faltam ${a.faltaDias} dia(s)`);
  return partes.join(' · ') || '-';
}

// ─── LISTAS UNIFICADAS (para gráficos, histórico e exportação) ─────────
// Cada item: { data, origem, equip, sistema, descricao, tipo, valor, hodometro, ref }
function eventosManutencao() {
  const m = STATE.manut;
  const ev = [];
  for (const p of m.pecas) ev.push({
    data: p.data, origem: 'peca', equip: chaveEquip(p), sistema: p.sistema, tipo: p.tipo, valor: p.valor_total, hodometro: p.hodometro,
    descricao: `${p.peca}${p.marca ? ' · ' + p.marca : ''}${p.quantidade !== 1 ? ` (${formatarNumero(p.quantidade, p.quantidade % 1 ? 2 : 0)} un)` : ''}`, ref: p,
  });
  for (const s of m.servicos) ev.push({
    data: s.data_entrada, origem: 'servico', equip: chaveEquip(s), sistema: s.sistema, tipo: s.tipo, valor: s.valor, hodometro: s.hodometro,
    descricao: `${s.servico}${s.prestador ? ' · ' + s.prestador : ''}`, ref: s,
  });
  const pneusPorId = Object.fromEntries(m.pneus.map(p => [p.id, p]));
  for (const mv of m.movimentacoes) {
    const p = pneusPorId[mv.pneu_id];
    ev.push({
      data: mv.data, origem: 'pneu', equip: chaveEquip(mv), sistema: 'Pneus', tipo: null, valor: mv.valor, hodometro: mv.hodometro,
      descricao: `Pneu ${p ? p.numero_fogo : '#' + mv.pneu_id}: ${TIPOS_MOV_PNEU[mv.tipo].split(' (')[0]}${mv.posicao ? ' · ' + mv.posicao : ''}${mv.sulco !== null ? ` · sulco ${formatarNumero(mv.sulco, 1)} mm` : ''}${mv.motivo ? ' · ' + mv.motivo : ''}`,
      ref: mv,
    });
  }
  return ev;
}
// Gastos (para painéis): peças + mão de obra + pneus (compra e serviços de pneu)
function gastosManutencao() {
  const g = eventosManutencao().filter(e => e.valor > 0).map(e => ({ data: e.data, origem: e.origem, equip: e.equip, sistema: e.sistema, tipo: e.tipo, valor: e.valor }));
  for (const p of STATE.manut.pneus) if (p.valor_compra > 0 && p.data_compra) g.push({ data: p.data_compra, origem: 'pneu', equip: '', sistema: 'Pneus', tipo: null, valor: p.valor_compra });
  return g;
}
