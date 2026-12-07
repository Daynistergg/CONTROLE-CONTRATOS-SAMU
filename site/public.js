import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const cfg = window.FIREBASE_CONFIG || {}, meta = document.querySelector('#meta');
const dash = startDashboard({cols: ['nome','matricula','cpf','vinc','cargo','perfil','setor','inicio','termino','dias','vig','processo','envio']});

if (!cfg.apiKey || /COLE_AQUI/.test(cfg.apiKey)) {
  meta.textContent = 'Configure site/config.js com os dados do Firebase.';
} else {
  try {
    const db = getFirestore(initializeApp(cfg));
    const snap = await getDocs(collection(db, 'contratos_publico'));   // coleção já mascarada
    dash.setData(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  } catch (e) { meta.textContent = 'Erro ao carregar dados: ' + e.message; }
}
