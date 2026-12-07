import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, doc, getDocs, writeBatch } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = s => document.querySelector(s);
const cfg = window.FIREBASE_CONFIG || {};
let db, auth, dash, rows = [], editing = null;
const FIELDS = ['nome','cpf','matricula','vinc','cargo','perfil','setor','processo','inicio','termino','obs'];
const say = (t, err) => { $('#msg').textContent = t; $('#msg').className = err ? 'err' : 'muted'; };

// ---------- mascaramento LGPD (gravado na coleção pública) ----------
const PART = ['de','da','do','dos','das','e'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
const maskNome = n => { const p = String(n || '').trim().split(/\s+/).filter(Boolean);
  return p.length ? [cap(p[0]), ...p.slice(1).filter(w => !PART.includes(w.toLowerCase())).map(w => w[0].toUpperCase() + '.')].join(' ') : ''; };
const maskCpf = c => { const d = String(c || '').replace(/\D/g, ''); return d.length === 11 ? `***.${d.slice(3,6)}.${d.slice(6,9)}-**` : null; };
const maskMat = m => m ? '***' + String(m).slice(-3) : null;
const pub = r => ({ nome: maskNome(r.nome), cpf: maskCpf(r.cpf), matricula: maskMat(r.matricula), vinc: r.vinc, cargo: r.cargo,
  perfil: r.perfil, setor: r.setor, inicio: r.inicio, termino: r.termino, processo: r.processo, distrato: !!r.distrato });
const put = (b, id, rec) => { b.set(doc(db, 'contratos', id), rec); b.set(doc(db, 'contratos_publico', id), pub(rec)); };
const del = (b, id) => { b.delete(doc(db, 'contratos', id)); b.delete(doc(db, 'contratos_publico', id)); };

// ---------- login ----------
if (!cfg.apiKey || /COLE_AQUI/.test(cfg.apiKey)) {
  $('#lmsg').textContent = 'Configure site/config.js com os dados do Firebase.';
} else {
  const app = initializeApp(cfg); auth = getAuth(app); db = getFirestore(app);
  onAuthStateChanged(auth, u => { if (u && $('#app').hidden) enter(u); });
}
$('#entrar').onclick = async () => {
  $('#lmsg').textContent = '';
  try { await signInWithEmailAndPassword(auth, $('#email').value.trim(), $('#senha').value); }
  catch { $('#lmsg').textContent = 'E-mail ou senha inválidos.'; }
};
$('#senha').onkeydown = e => { if (e.key === 'Enter') $('#entrar').click(); };
$('#sair').onclick = async () => { await signOut(auth); location.reload(); };

function enter(user) {
  $('#login').hidden = true; $('#app').hidden = false;
  $('#who').textContent = 'Logado como ' + user.email;
  dash = startDashboard({
    admin: true,
    cols: ['nome','matricula','cpf','vinc','cargo','perfil','setor','inicio','termino','dias','vig','processo','envio','obs'],
    onEdit: r => openForm(r),
    onDelete: async r => {
      if (!confirm(`Excluir o contrato de ${r.nome}?`)) return;
      try { const b = writeBatch(db); del(b, r.id); await b.commit(); load(); }
      catch (e) { say('Erro ao excluir: ' + e.message, true); }
    }
  });
  load();
}

async function load() {
  try {
    const snap = await getDocs(collection(db, 'contratos'));
    rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    return say(e.code === 'permission-denied'
      ? 'Sem permissão: este e-mail não é o administrador definido em firestore.rules (ou as regras não foram publicadas).'
      : 'Erro ao carregar: ' + e.message, true);
  }
  say(rows.length ? '' : 'Nenhum registro ainda. Use "Importar planilha" ou "+ Novo contrato".');
  dash.setData(rows);
  ['cargo','perfil','setor'].forEach(k => $('#dl-' + k).innerHTML =
    [...new Set(rows.map(r => r[k]).filter(Boolean))].sort().map(v => `<option value="${v.replace(/"/g, '&quot;')}">`).join(''));
}

// ---------- cadastro / edição ----------
function openForm(r) {
  editing = r ? r.id : null;
  $('#mt').textContent = r ? 'Editar contrato' : 'Novo contrato';
  FIELDS.forEach(k => $('#m-' + k).value = r?.[k] ?? '');
  $('#m-distrato').checked = !!r?.distrato; $('#fmsg').textContent = '';
  $('#modal').hidden = false;
}
$('#novo').onclick = () => openForm(null);
$('#cancel').onclick = () => $('#modal').hidden = true;
const fmtCpf = v => { const d = String(v || '').replace(/\D/g, ''); return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : String(v || '').trim(); };

$('#form').onsubmit = async e => {
  e.preventDefault();
  const rec = Object.fromEntries(FIELDS.map(k => [k, $('#m-' + k).value.trim() || null]));
  rec.nome = rec.nome.replace(/\s+/g, ' ').toUpperCase();
  rec.cpf = rec.cpf ? fmtCpf(rec.cpf) : null;
  if (rec.cpf && rec.cpf.replace(/\D/g, '').length !== 11) return $('#fmsg').textContent = 'CPF deve ter 11 dígitos.';
  if (rec.termino < rec.inicio) return $('#fmsg').textContent = 'O término não pode ser anterior ao início.';
  rec.distrato = $('#m-distrato').checked;
  const old = rows.find(r => r.id === editing);
  rec.ord = old ? (old.ord ?? null) : Math.max(0, ...rows.map(r => r.ord || 0)) + 1;
  try {
    const b = writeBatch(db);
    put(b, editing || doc(collection(db, 'contratos')).id, rec);
    await b.commit();
  } catch (err) { return $('#fmsg').textContent = 'Erro: ' + err.message; }
  $('#modal').hidden = true; load();
};

// ---------- importação da planilha .xlsx ----------
const normH = v => String(v ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
const MAP = {'ORD.':'ord','DISTRATO':'distrato','MATRICULA':'matricula','VINC.':'vinc','NOME':'nome','CPF':'cpf','CARGO':'cargo',
  'PERFIL':'perfil','SETOR':'setor','INICIO DO CONTRATO':'inicio','TERMINO DO CONTRATO':'termino','OBSERVACAO':'obs','NO PROCESSO':'processo'};
const txt = v => v == null || v === '' ? null : String(v).replace(/\s+/g, ' ').trim();
function iso(v) {
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10);
  const m = typeof v === 'string' && v.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}
$('#imp').onclick = () => $('#file').click();
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
    const aba = wb.SheetNames.find(n => normH(n).includes('RENOVA')) || wb.SheetNames[0];
    const aoa = XLSX.utils.sheet_to_json(wb.Sheets[aba], { header: 1, raw: true, defval: null });
    const hi = aoa.findIndex(r => r.map(normH).includes('NOME') && r.map(normH).includes('CPF'));
    if (hi < 0) return say('Cabeçalho (NOME / CPF) não encontrado na planilha.', true);
    const col = {}; aoa[hi].forEach((h, j) => { const k = MAP[normH(h)]; if (k && !(k in col)) col[k] = j; });
    const novos = aoa.slice(hi + 1).map(r => {
      const g = k => r[col[k]];
      const nome = txt(g('nome')); if (!nome) return null;
      return { ord: typeof g('ord') === 'number' ? g('ord') : null, distrato: g('distrato') === true,
        matricula: txt(g('matricula')), vinc: txt(g('vinc')), nome: nome.toUpperCase(), cpf: txt(g('cpf')) && fmtCpf(g('cpf')),
        cargo: txt(g('cargo')), perfil: txt(g('perfil')), setor: txt(g('setor')),
        inicio: iso(g('inicio')), termino: iso(g('termino')), obs: txt(g('obs')), processo: txt(g('processo')) };
    }).filter(Boolean);
    const invalidos = novos.filter(r => !r.inicio || !r.termino).length;
    const validos = novos.filter(r => r.inicio && r.termino);
    if (!validos.length) return say('Nenhuma linha válida (faltam datas de início/término).', true);
    if (!confirm(`Importar ${validos.length} contratos da aba "${aba}"?\n\nIsto SUBSTITUI os ${rows.length} registros atuais.` +
        (invalidos ? `\n(${invalidos} linha(s) sem datas serão ignoradas.)` : ''))) return;
    say('Importando…');
    const antigos = rows.map(r => r.id);
    for (let i = 0; i < validos.length; i += 200) {            // 200 registros x 2 gravações < limite de 500 por lote
      const b = writeBatch(db);
      validos.slice(i, i + 200).forEach(r => put(b, doc(collection(db, 'contratos')).id, r));
      await b.commit();
    }
    for (let i = 0; i < antigos.length; i += 200) {            // só apaga o antigo depois de gravar o novo
      const b = writeBatch(db); antigos.slice(i, i + 200).forEach(id => del(b, id)); await b.commit();
    }
    await load(); say(`Importação concluída: ${validos.length} contratos.`);
  } catch (err) { say('Falha na importação: ' + err.message, true); }
};
