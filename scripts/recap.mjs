// Récap du mois : le 1er de chaque mois vers 10h (heure de Paris), envoie une notification ntfy
// avec le bilan du mois passé (examens, résultats, objectif, montants encaissés, impayés).
// Aucune donnée d'élève (nom) n'est écrite dans les journaux ni dans la notification.
const API_KEY = 'AIzaSyBuPC4GpVpRiOMQT1dZ6P8drNwg1OTcr0c';
const PROJECT = 'exams-1101c';
const SITE = 'https://mazouzisouad.github.io/MazouziSouad2/';
const { ROBOT_EMAIL, ROBOT_PASSWORD, NTFY_TOPIC, SCHEDULE = '', EVENT = '' } = process.env;
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const deMois = (m) => (/^[aeiou]/.test(MOIS[m - 1]) ? "d'" : 'de ') + MOIS[m - 1];
const k = (y, m) => `${y}-${String(m).padStart(2, '0')}`;

function parisParts(d) {
  const f = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour };
}
// Valeur Firestore REST -> valeur JS
function val(v) {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([a, b]) => [a, val(b)]));
  return undefined;
}
const euros = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €';
const pl = (n, mot) => n + ' ' + mot + (n > 1 ? 's' : '');

async function main() {
  if (!ROBOT_EMAIL || !ROBOT_PASSWORD || !NTFY_TOPIC) throw new Error('Secrets manquants (ROBOT_EMAIL, ROBOT_PASSWORD, NTFY_TOPIC).');
  const now = new Date();
  const test = EVENT === 'workflow_dispatch';
  if (!test) {
    // Deux horaires programmés (8h et 9h UTC) : on ne garde que celui qui tombe à 10h à Paris (été / hiver).
    const offset = parisParts(now).h - now.getUTCHours();
    const voulu = SCHEDULE.startsWith('0 8') ? 2 : 1;
    if (((offset + 24) % 24) !== voulu) { console.log('Pas le bon horaire aujourd\'hui (heure d\'été / d\'hiver), rien à faire.'); return; }
  }
  const p = parisParts(now);
  const ceMois = k(p.y, p.m);
  const pm = p.m === 1 ? 12 : p.m - 1, py = p.m === 1 ? p.y - 1 : p.y;
  const moisPasse = k(py, pm);
  const today = `${ceMois}-${String(p.d).padStart(2, '0')}`;
  const sm = p.m === 12 ? 1 : p.m + 1, sy = p.m === 12 ? p.y + 1 : p.y;
  const moisSuiv = k(sy, sm);
  const cap = (x) => x[0].toUpperCase() + x.slice(1);

  const auth = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ROBOT_EMAIL, password: ROBOT_PASSWORD, returnSecureToken: true }),
  });
  if (!auth.ok) throw new Error('Connexion du robot refusée (vérifiez ROBOT_EMAIL / ROBOT_PASSWORD).');
  const { idToken } = await auth.json();
  const H = { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` };

  const q = await fetch(`${BASE}:runQuery`, { method: 'POST', headers: H, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'dates_examen' }] } }) });
  if (!q.ok) throw new Error('Lecture des examens impossible (' + q.status + ').');
  const rows = (await q.json()).filter((x) => x.document).map((x) => Object.fromEntries(Object.entries(x.document.fields || {}).map(([a, b]) => [a, val(b)])))
    .filter((r) => typeof r.date === 'string');
  let obj = {};
  const o = await fetch(`${BASE}/reglages/objectifs`, { headers: H });
  if (o.ok) { const d = await o.json(); obj = Object.fromEntries(Object.entries(d.fields || {}).map(([a, b]) => [a, val(b)])); }
  const objectif = (carnet, mois) => {
    const c = obj[carnet] || {};
    const v = Number.isInteger(c[mois]) ? c[mois] : (Number.isInteger(c.defaut) ? c.defaut : 0);
    return v > 0 ? v : 0;
  };
  const nom = (r) => typeof r.eleve === 'string' && r.eleve.trim() !== '';
  const pays = (r) => (r.type === 'B' ? ['S'] : ['W', 'B', 'S']);

  const lignes = [];
  for (const [carnet, titre] of [['exam', 'Examens'], ['B', 'Dates B']]) {
    const tous = rows.filter((r) => (carnet === 'B' ? r.type === 'B' : r.type !== 'B'));
    const mois = tous.filter((r) => r.date.slice(0, 7) === moisPasse);
    const inscrits = mois.filter(nom).length;
    if (!mois.length && !tous.some((r) => r.date.slice(0, 7) === ceMois)) continue;
    const ob = objectif(carnet, moisPasse);
    const nR = mois.filter((r) => r.resultat === 'reussi').length, nE = mois.filter((r) => r.resultat === 'echec').length;
    const enc = mois.reduce((t, r) => t + pays(r).reduce((u, x) => u + (r['paye' + x] === true && typeof r['montant' + x] === 'number' ? r['montant' + x] : 0), 0), 0);
    const impMois = mois.filter((r) => r.payeS !== true).length;
    const impTotal = tous.filter((r) => r.date < today && r.payeS !== true).length;
    let l = `${titre} : ${pl(inscrits, 'élève')} inscrit${inscrits > 1 ? 's' : ''}`;
    if (ob) l += ` · objectif ${inscrits} / ${ob}` + (inscrits >= ob ? ' ✅' : '');
    lignes.push(l);
    if (nR || nE) lignes.push(`  Résultats : ${pl(nR, 'réussi')}, ${pl(nE, 'échec')}` + ` (${Math.round(nR * 100 / (nR + nE))} % de réussite)`);
    if (enc) lignes.push(`  Encaissé : ${euros(enc)}`);
    lignes.push(impTotal ? `  À payer : ${pl(impTotal, 'élève')}` + (impMois ? ` (dont ${impMois} ${deMois(pm)})` : '') : '  Tout est payé ✓');
    const nCe = tous.filter((r) => r.date.slice(0, 7) === ceMois && nom(r)).length, obCe = objectif(carnet, ceMois);
    lignes.push(`  ${cap(MOIS[p.m - 1])} : ${nCe} déjà inscrit${nCe > 1 ? 's' : ''}` + (obCe ? ` / objectif ${obCe}` : ' (pas d\'objectif)'));
    const nSu = tous.filter((r) => r.date.slice(0, 7) === moisSuiv && nom(r)).length, obSu = objectif(carnet, moisSuiv);
    lignes.push(`  ${cap(MOIS[sm - 1])} : ${nSu} déjà inscrit${nSu > 1 ? 's' : ''}` + (obSu ? ` / objectif ${obSu}` : ' (pas d\'objectif)'));
  }
  if (!lignes.length) lignes.push('Aucun examen ce mois-là.');
  const titre = `📊 Récap du mois ${deMois(pm)} ${py}`;
  const texte = lignes.join('\n');
  console.log(`Récap ${moisPasse} : ${rows.length} examens lus.`);

  const r = await fetch('https://ntfy.sh/', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic: NTFY_TOPIC, title: titre, message: texte, tags: ['bar_chart'], click: SITE, priority: 3 }),
  });
  if (!r.ok) throw new Error('Envoi de la notification impossible (' + r.status + ').');
  console.log('Notification envoyée.');
}
main().catch((e) => { console.error(e.message); process.exit(1); });
