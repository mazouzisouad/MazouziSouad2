// Sauvegarde hebdomadaire : copie tous les examens dans « sauvegardes/<date> » (base Firebase privée)
// et ne garde que les 12 dernières. Aucune donnée d'élève n'est écrite dans les journaux GitHub.
const API_KEY = 'AIzaSyBuPC4GpVpRiOMQT1dZ6P8drNwg1OTcr0c';
const BASE = 'https://firestore.googleapis.com/v1/projects/exams-1101c/databases/(default)/documents';
const { ROBOT_EMAIL, ROBOT_PASSWORD } = process.env;
const GARDER = 12;

// Valeur Firestore (format REST) -> valeur JS
function val(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(val);
  if ('mapValue' in v) return obj(v.mapValue.fields || {});
  return null;
}
const obj = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, val(v)]));

async function main() {
  if (!ROBOT_EMAIL || !ROBOT_PASSWORD) throw new Error('Secrets manquants (ROBOT_EMAIL, ROBOT_PASSWORD).');
  const a = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ROBOT_EMAIL, password: ROBOT_PASSWORD, returnSecureToken: true }),
  });
  if (!a.ok) throw new Error('Connexion du robot refusée.');
  const H = { Authorization: `Bearer ${(await a.json()).idToken}`, 'Content-Type': 'application/json' };

  // 1. Tous les examens
  const examens = []; let page = '';
  do {
    const r = await fetch(`${BASE}/dates_examen?pageSize=300${page ? '&pageToken=' + page : ''}`, { headers: H });
    if (!r.ok) throw new Error('Lecture des examens impossible (' + r.status + ').');
    const j = await r.json();
    (j.documents || []).forEach((d) => examens.push({ id: d.name.split('/').pop(), data: obj(d.fields || {}) }));
    page = j.nextPageToken || '';
  } while (page);
  const l = await fetch(`${BASE}/reglages/listes`, { headers: H });
  const listes = l.ok ? obj((await l.json()).fields || {}) : null;

  // 2. Écrire la sauvegarde
  const now = new Date(), id = now.toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const doc = { fields: {
    quand: { stringValue: now.toISOString() }, par: { stringValue: 'automatique (chaque dimanche)' },
    nb: { integerValue: String(examens.length) }, donnees: { stringValue: JSON.stringify({ examens, listes }) },
  } };
  const w = await fetch(`${BASE}/sauvegardes?documentId=${id}`, { method: 'POST', headers: H, body: JSON.stringify(doc) });
  if (!w.ok) throw new Error('Écriture de la sauvegarde impossible (' + w.status + ') : les règles Firebase sont-elles à jour ?');
  console.log(`Sauvegarde faite : ${examens.length} examens.`);

  // 3. Ne garder que les 12 dernières sauvegardes automatiques
  const s = await fetch(`${BASE}/sauvegardes?pageSize=300&mask.fieldPaths=quand&mask.fieldPaths=par`, { headers: H });
  if (s.ok) {
    const auto = ((await s.json()).documents || []).map((d) => ({ name: d.name, ...obj(d.fields || {}) }))
      .filter((d) => (d.par || '').startsWith('automatique')).sort((x, y) => (y.quand || '').localeCompare(x.quand || ''));
    for (const d of auto.slice(GARDER)) await fetch(`https://firestore.googleapis.com/v1/${d.name}`, { method: 'DELETE', headers: H });
    console.log(`Anciennes sauvegardes supprimées : ${Math.max(0, auto.length - GARDER)}.`);
  }
}
main().catch((e) => { console.error(e.message); process.exit(1); });
