// Painel reutilizado pela página pública e pela área restrita.
function startDashboard(o) {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const parse = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
  const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const br = s => s ? parse(s).toLocaleDateString('pt-BR') : '';
  const today = new Date(); today.setHours(0,0,0,0);
  const PAL = ['#c8102e','#1f6feb','#2da44e','#d4a72c','#8250df','#e16f24','#0aa5a5','#6e7781','#bf3989','#4c9be8'];
  const LBL = {nome:'Nome',matricula:'Matrícula',vinc:'Vínc.',cpf:'CPF',cargo:'Cargo',perfil:'Perfil',setor:'Setor',
    inicio:'Início',termino:'Término',dias:'Dias p/ término',vig:'Vigência',processo:'Processo',envio:'Status envio',obs:'Observação'};
  const COLS = o.cols.map(k => [k, LBL[k]]);
  const FILT = {cargo:'Todos os cargos', perfil:'Todos os perfis', setor:'Todos os setores',
    vig:'Todas as vigências', envio:'Todos os status', prazo:'Todos os prazos'};
  const S = {q:'', dist:false, sort:'dias', dir:1, cargo:'', perfil:'', setor:'', vig:'', envio:'', prazo:''};
  let DATA = [], charts = {};

  $('#dash').innerHTML = `
    <section id="kpis" class="kpis"></section>
    <section class="charts">
      <div class="card"><h3>Por cargo</h3><canvas id="c1"></canvas></div>
      <div class="card"><h3>Status de envio</h3><canvas id="c2"></canvas></div>
      <div class="card"><h3>Vigência</h3><canvas id="c3"></canvas></div>
      <div class="card"><h3>Setores (top 10)</h3><canvas id="c4"></canvas></div>
    </section>
    <section class="filters card">
      <input id="q" type="search" placeholder="Buscar por nome, matrícula ou processo…">
      ${Object.keys(FILT).map(k => `<select id="f-${k}"></select>`).join('')}
      <label><input id="f-dist" type="checkbox"> Incluir distratos</label>
      <button id="limpar" class="ghost">Limpar</button><button id="csv" class="ghost">⬇ CSV</button>
    </section>
    <p id="count" class="muted"></p>
    <div class="tablewrap"><table id="tb"><thead></thead><tbody></tbody></table></div>`;

  // Regras idênticas às fórmulas da planilha
  function enrich(r) {
    const ini = parse(r.inicio), fim = parse(r.termino);
    r.vig = today >= add(ini,1095) ? '3º VIGÊNCIA' : today >= add(ini,730) ? '2º VIGÊNCIA' : '1º VIGÊNCIA';
    r.dias = Math.round((fim - today) / 864e5);
    r.envio = /^SES-PRO/i.test(r.processo || '') ? 'ENVIADO' : r.dias <= 75 ? 'PENDENTE DE ENVIO' : 'PENDENTE';
    r.prazo = r.dias < 0 ? 'Vencido' : r.dias <= 30 ? 'Vence em até 30 dias' : r.dias <= 75 ? 'Vence em até 75 dias' : 'No prazo';
    return r;
  }
  const badge = (t, c) => `<span class="b ${c}">${esc(t)}</span>`;
  function cell(r, k) {
    if (k === 'inicio' || k === 'termino') return br(r[k]);
    if (k === 'envio') return badge(r.envio, r.envio === 'ENVIADO' ? 'ok' : r.envio === 'PENDENTE' ? 'warn' : 'bad');
    if (k === 'dias') return badge(r.dias, r.dias < 0 ? 'bad' : r.dias <= 75 ? 'warn' : 'ok');
    return esc(r[k]);
  }
  function filtered() {
    const q = S.q.toLowerCase();
    return DATA.filter(r => (S.dist || !r.distrato) &&
      (!q || [r.nome, r.matricula, r.processo].some(v => String(v ?? '').toLowerCase().includes(q))) &&
      Object.keys(FILT).every(k => !S[k] || r[k] === S[k]));
  }
  const countBy = (rows, k) => Object.entries(rows.reduce((a, r) => (a[r[k]] = (a[r[k]]||0) + 1, a), {})).sort((a,b) => b[1]-a[1]);
  function chart(id, type, entries, horiz) {
    const labels = entries.map(e => e[0]), data = entries.map(e => e[1]);
    if (charts[id]) { charts[id].data.labels = labels; charts[id].data.datasets[0].data = data; return charts[id].update(); }
    const pie = type === 'doughnut';
    charts[id] = new Chart($('#'+id), {type, data:{labels, datasets:[{data, backgroundColor:PAL, borderWidth:0}]},
      options:{indexAxis: horiz ? 'y' : 'x', plugins:{legend:{display:pie, position:'right'}},
        scales: pie ? {} : {x:{ticks:{precision:0}}, y:{ticks:{precision:0}}}}});
  }
  const syncSelects = () => Object.keys(FILT).forEach(k => $('#f-'+k).value = S[k]);

  function render() {
    const rows = filtered().sort((a, b) => { const x = a[S.sort], y = b[S.sort]; return (x > y ? 1 : x < y ? -1 : 0) * S.dir; });
    const act = rows.filter(r => !r.distrato), n = f => act.filter(f).length;
    const K = [
      ['Contratos ativos', act.length, '', {}],
      ['Enviados', n(r => r.envio === 'ENVIADO'), 'ok', {envio:'ENVIADO'}],
      ['Pendentes de envio', n(r => r.envio === 'PENDENTE DE ENVIO'), 'bad', {envio:'PENDENTE DE ENVIO'}],
      ['Vencidos', n(r => r.prazo === 'Vencido'), 'bad', {prazo:'Vencido'}],
      ['Vencem em ≤ 30 dias', n(r => r.prazo === 'Vence em até 30 dias'), 'warn', {prazo:'Vence em até 30 dias'}],
      ['Distratos', rows.filter(r => r.distrato).length, '', {}],
    ];
    $('#kpis').innerHTML = K.map((k,i) => `<div class="kpi ${k[2]}" data-i="${i}"><b>${k[1]}</b><span>${k[0]}</span></div>`).join('');
    $('#kpis').onclick = e => { const el = e.target.closest('.kpi'); if (!el) return;
      const f = K[el.dataset.i][3]; Object.keys(FILT).forEach(k => S[k] = f[k] || ''); syncSelects(); render(); };
    chart('c1', 'doughnut', countBy(act, 'cargo'));
    chart('c2', 'doughnut', countBy(act, 'envio'));
    chart('c3', 'bar', countBy(act, 'vig').sort());
    chart('c4', 'bar', countBy(act, 'setor').slice(0, 10), true);
    $('#count').textContent = `${rows.length} registro(s)`;
    $('#tb tbody').innerHTML = rows.map(r => `<tr class="${r.distrato ? 'dist' : ''}">` +
      COLS.map(([k]) => `<td>${cell(r, k)}</td>`).join('') +
      (o.admin ? `<td><button class="sm" data-a="e" data-id="${r.id}">Editar</button> <button class="sm del" data-a="d" data-id="${r.id}">Excluir</button></td>` : '') +
      '</tr>').join('');
  }

  // eventos (registrados uma única vez)
  Object.keys(FILT).forEach(k => $('#f-'+k).onchange = e => { S[k] = e.target.value; render(); });
  $('#q').oninput = e => { S.q = e.target.value; render(); };
  $('#f-dist').onchange = e => { S.dist = e.target.checked; render(); };
  $('#limpar').onclick = () => { Object.assign(S, {q:'', dist:false, cargo:'', perfil:'', setor:'', vig:'', envio:'', prazo:''});
    $('#q').value = ''; $('#f-dist').checked = false; syncSelects(); render(); };
  $('#csv').onclick = () => {
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [COLS.map(c => q(c[1])).join(';'),
      ...filtered().map(r => COLS.map(([k]) => q(k === 'inicio' || k === 'termino' ? br(r[k]) : r[k])).join(';'))].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], {type:'text/csv;charset=utf-8'}));
    a.download = `contratos_${today.toISOString().slice(0,10)}.csv`; a.click();
  };
  $('#tb thead').innerHTML = `<tr>${COLS.map(([k, l]) => `<th data-k="${k}">${l}</th>`).join('')}${o.admin ? '<th>Ações</th>' : ''}</tr>`;
  $('#tb thead').onclick = e => { const k = e.target.dataset.k; if (!k) return; S.dir = S.sort === k ? -S.dir : 1; S.sort = k; render(); };
  $('#tb tbody').onclick = e => { const b = e.target.closest('button[data-a]'); if (!b || !o.admin) return;
    const r = DATA.find(x => x.id === b.dataset.id); if (!r) return; (b.dataset.a === 'e' ? o.onEdit : o.onDelete)(r); };

  return {
    setData(rows) {
      DATA = rows.filter(r => r.inicio && r.termino).map(r => enrich({...r}));
      Object.entries(FILT).forEach(([k, label]) => {
        const vals = [...new Set(DATA.map(r => r[k]))].filter(Boolean).sort();
        $('#f-'+k).innerHTML = `<option value="">${label}</option>` + vals.map(v => `<option>${esc(v)}</option>`).join('');
      });
      syncSelects(); render();
    }
  };
}
