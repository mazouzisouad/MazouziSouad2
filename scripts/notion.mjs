// Recopie les examens de l'appli (pas les dates B) dans le tableau Notion « Dates d'examen (appli) »
// de la page DATES EXAMENS/WALID. Sens unique : appli -> Notion. Lancé toutes les 15 minutes par GitHub Actions.
// Aucun nom d'élève n'est écrit dans les journaux (seulement des nombres).
const API_KEY = 'AIzaSyBuPC4GpVpRiOMQT1dZ6P8drNwg1OTcr0c';
const PROJECT = 'exams-1101c';
const NOTION_DB = '439439bafe9381769c7edf1add80b79a';
const NV = '2022-06-28';
const { ROBOT_EMAIL, ROBOT_PASSWORD, NOTION_TOKEN } = process.env;

const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

function val(v) {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  return undefined;
}
const euros = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €';
// petite empreinte pour savoir si un examen a changé depuis la dernière copie
function empreinte(s) { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); }

async function notion(method, path, body) {
  for (let essai = 0; essai < 4; essai++) {
    const r = await fetch('https://api.notion.com/v1/' + path, {
      method, headers: { Authorization: `Bearer ${NOTION_TOKEN}`, 'Notion-Version': NV, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 429 || r.status >= 500) { await pause(1500 * (essai + 1)); continue; }
    if (!r.ok) {
      const t = await r.text();
      if (r.status === 401) throw new Error('Clé Notion refusée (vérifiez le secret NOTION_TOKEN).');
      if (r.status === 404) throw new Error('Tableau Notion introuvable : la connexion n\'a pas accès à la page DATES EXAMENS/WALID (menu ••• → Connexions).');
      throw new Error(`Notion ${r.status} : ${t.slice(0, 300)}`);
    }
    return r.json();
  }
  throw new Error('Notion ne répond pas, on réessaiera au prochain passage.');
}

function proprietes(r, id) {
  const nom = typeof r.eleve === 'string' && r.eleve.trim() ? r.eleve.trim() : 'Élève à définir';
  const [y, m] = r.date.split('-').map(Number);
  const sel = (v) => (v ? { select: { name: String(v).slice(0, 100).replace(/,/g, ' ') } } : { select: null });
  const paye = (b) => ({ select: { name: b === true ? '💸✅' : '💸❌' } });
  const txt = (s) => ({ rich_text: s ? [{ text: { content: String(s).slice(0, 1900) } }] : [] });
  const montants = ['W', 'B', 'S'].filter((k) => typeof r['montant' + k] === 'number' && r['montant' + k] > 0).map((k) => `${k} ${euros(r['montant' + k])}`).join(' · ');
  const base = {
    'Élèves': { title: [{ text: { content: nom.slice(0, 200) } }] },
    Date: { date: { start: r.date } },
    Lieu: sel(r.lieu),
    'Acc exam': sel(r.accompagnateur),
    'Résultats': sel(r.resultat === 'reussi' ? 'Réussi' : r.resultat === 'echec' ? 'Échec' : null),
    Walid: paye(r.payeW), Brice: paye(r.payeB), S: paye(r.payeS),
    Montants: txt(montants),
    Commentaire: txt(r.commentaire),
    Mois: txt(`${y}-${String(m).padStart(2, '0')} · ${MOIS[m - 1]} ${y}`),
  };
  const h = empreinte(JSON.stringify(base));
  base['ID appli'] = txt(`${id}·${h}`);
  return { props: base, h };
}

async function main() {
  if (!NOTION_TOKEN) { console.log('NOTION_TOKEN pas encore configuré : rien à faire.'); return; }
  if (!ROBOT_EMAIL || !ROBOT_PASSWORD) throw new Error('Secrets manquants (ROBOT_EMAIL, ROBOT_PASSWORD).');

  const auth = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ROBOT_EMAIL, password: ROBOT_PASSWORD, returnSecureToken: true }),
  });
  if (!auth.ok) throw new Error('Connexion du robot refusée (vérifiez ROBOT_EMAIL / ROBOT_PASSWORD).');
  const { idToken } = await auth.json();
  const q = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'dates_examen' }] } }),
  });
  if (!q.ok) throw new Error('Lecture des examens impossible (' + q.status + ').');
  const exams = new Map();
  for (const x of await q.json()) {
    if (!x.document) continue;
    const r = Object.fromEntries(Object.entries(x.document.fields || {}).map(([a, b]) => [a, val(b)]));
    if (r.type === 'B' || typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) continue;
    exams.set(x.document.name.split('/').pop(), r);
  }

  // Ce qui est déjà dans Notion
  const deja = new Map();
  let cursor;
  do {
    const res = await notion('POST', `databases/${NOTION_DB}/query`, cursor ? { start_cursor: cursor, page_size: 100 } : { page_size: 100 });
    for (const p of res.results) {
      const t = (p.properties['ID appli'] && p.properties['ID appli'].rich_text || []).map((x) => x.plain_text).join('');
      const [id, h] = t.split('·');
      if (id) deja.set(id, { page: p.id, h });
    }
    cursor = res.has_more ? res.next_cursor : null;
  } while (cursor);

  let crees = 0, modifies = 0, retires = 0;
  for (const [id, r] of exams) {
    const { props, h } = proprietes(r, id);
    const d = deja.get(id);
    if (!d) { await notion('POST', 'pages', { parent: { database_id: NOTION_DB }, properties: props }); crees++; await pause(350); }
    else if (d.h !== h) { await notion('PATCH', `pages/${d.page}`, { properties: props }); modifies++; await pause(350); }
  }
  for (const [id, d] of deja) {
    if (!exams.has(id)) { await notion('PATCH', `pages/${d.page}`, { archived: true }); retires++; await pause(350); }
  }
  console.log(`Notion à jour : ${exams.size} examens, ${crees} ajoutés, ${modifies} modifiés, ${retires} retirés.`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
