// Alerte de connexion : prévient (notification ntfy) quand un nouvel appareil s'est connecté à l'appli.
// L'appli note chaque appareil dans la collection « connexions » avec vu = false ; ce robot envoie la notification
// puis met vu = true. Lancé toutes les 15 minutes avec la copie Notion. Rien de personnel n'est écrit dans les journaux.
const API_KEY = 'AIzaSyBuPC4GpVpRiOMQT1dZ6P8drNwg1OTcr0c';
const PROJECT = 'exams-1101c';
const SITE = 'https://mazouzisouad.github.io/MazouziSouad2/';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
const { ROBOT_EMAIL, ROBOT_PASSWORD, NTFY_TOPIC } = process.env;

const heureParis = (iso) => {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  return d.toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
};

async function main() {
  if (!ROBOT_EMAIL || !ROBOT_PASSWORD || !NTFY_TOPIC) throw new Error('Secrets manquants (ROBOT_EMAIL, ROBOT_PASSWORD, NTFY_TOPIC).');
  const auth = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ROBOT_EMAIL, password: ROBOT_PASSWORD, returnSecureToken: true }),
  });
  if (!auth.ok) throw new Error('Connexion du robot refusée (vérifiez ROBOT_EMAIL / ROBOT_PASSWORD).');
  const { idToken } = await auth.json();
  const H = { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` };

  const q = await fetch(`${BASE}:runQuery`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'connexions' }], where: { fieldFilter: { field: { fieldPath: 'vu' }, op: 'EQUAL', value: { booleanValue: false } } }, limit: 20 } }),
  });
  if (q.status === 403) { console.log('Lecture des connexions refusée : publiez les nouvelles règles Firebase.'); return; }
  if (!q.ok) throw new Error('Lecture des connexions impossible (' + q.status + ').');
  const docs = (await q.json()).filter((x) => x.document).map((x) => x.document);
  console.log(`Nouveaux appareils : ${docs.length}`);
  if (!docs.length) return;

  const s = (f, k) => (f[k] && typeof f[k].stringValue === 'string' ? f[k].stringValue : '');
  const lignes = docs.map((d) => {
    const f = d.fields || {};
    const quand = f.premiere && f.premiere.timestampValue ? heureParis(f.premiere.timestampValue) : '';
    return `${s(f, 'appareil') || 'Appareil inconnu'} — ${s(f, 'email') || 'compte ?'}${quand ? ' — le ' + quand : ''}`;
  });
  const n = docs.length;
  const r = await fetch('https://ntfy.sh/', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      topic: NTFY_TOPIC, priority: 4, tags: ['closed_lock_with_key'], click: SITE,
      title: n > 1 ? `${n} nouveaux appareils connectés` : 'Nouvel appareil connecté',
      message: lignes.join('\n') + "\n\nSi ce n'est pas vous ou un moniteur, changez tout de suite le mot de passe.",
    }),
  });
  if (!r.ok) throw new Error('Envoi de la notification impossible (' + r.status + ').');

  for (const d of docs) {
    const p = await fetch(`https://firestore.googleapis.com/v1/${d.name}?updateMask.fieldPaths=vu`, {
      method: 'PATCH', headers: H, body: JSON.stringify({ fields: { vu: { booleanValue: true } } }),
    });
    if (!p.ok) throw new Error('Mise à jour impossible (' + p.status + ').');
  }
  console.log('Notification envoyée.');
}
main().catch((e) => { console.error(e.message); process.exit(1); });
