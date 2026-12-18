// Recopie les examens de l'appli (pas les dates B) dans les tableaux par mois de la page Notion
// « DATES EXAMENS/WALID » (bloc VOITURE), au même format que les mois remplis à la main.
// Sens unique : appli -> Notion. Lancé toutes les 15 minutes par GitHub Actions.
// - Le robot ne touche JAMAIS aux lignes écrites à la main.
// - Ses lignes à lui se reconnaissent au nom de l'élève, qui est un lien vers l'appli.
// - Un élève déjà écrit à la main dans le tableau du mois n'est pas ajouté une deuxième fois.
// - Les nouveaux examens sont ajoutés à partir du mois en cours ; les mois manquants sont créés.
// Aucun nom d'élève n'est écrit dans les journaux (seulement des nombres).
const API_KEY = 'AIzaSyBuPC4GpVpRiOMQT1dZ6P8drNwg1OTcr0c';
const PROJECT = 'exams-1101c';
const PAGE = '2b7b9006c5bf44949479627329bf2e7e';
const SITE = 'https://mazouzisouad.github.io/MazouziSouad2/';
const NV = '2022-06-28';
const { ROBOT_EMAIL, ROBOT_PASSWORD, NOTION_TOKEN } = process.env;

const MOIS = ['JANVIER', 'FEVRIER', 'MARS', 'AVRIL', 'MAI', 'JUIN', 'JUILLET', 'AOUT', 'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DECEMBRE'];
const ABREV = [['JANV', 'JAN'], ['FEV', 'FEVR'], ['MARS', 'MAR'], ['AVRIL', 'AVR'], ['MAI'], ['JUIN'], ['JUIL', 'JUILLET'], ['AOUT'], ['SEPT', 'SEP'], ['OCT'], ['NOV'], ['DEC']];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const sansAccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const normNom = (s) => sansAccent(String(s || '')).toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ');
const euros = (n) => (Math.round(n * 100) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' €';

function val(v) {
  if (!v) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  return undefined;
}

async function notion(method, path, body) {
  for (let essai = 0; essai < 5; essai++) {
    const r = await fetch('https://api.notion.com/v1/' + path, {
      method, headers: { Authorization: `Bearer ${NOTION_TOKEN}`, 'Notion-Version': NV, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 429 || r.status >= 500) { await pause(1500 * (essai + 1)); continue; }
    if (!r.ok) {
      const t = await r.text();
      if (r.status === 401) throw new Error('Clé Notion refusée (vérifiez le secret NOTION_TOKEN).');
      if (r.status === 404) throw new Error('Page Notion introuvable : ajoutez la connexion à la page DATES EXAMENS/WALID (menu ••• → Connexions).');
      throw new Error(`Notion ${r.status} : ${t.slice(0, 300)}`);
    }
    return r.json();
  }
  throw new Error('Notion ne répond pas, on réessaiera au prochain passage.');
}
async function enfants(id) {
  const out = []; let cursor;
  do {
    const res = await notion('GET', `blocks/${id}/children?page_size=100` + (cursor ? `&start_cursor=${cursor}` : ''));
    out.push(...res.results); cursor = res.has_more ? res.next_cursor : null;
  } while (cursor);
  return out;
}
const texte = (rt) => (rt || []).map((x) => x.plain_text).join('').trim();
const titreBloc = (b) => texte((b[b.type] && b[b.type].rich_text) || []);

// « DEC 2026 », « DECEMBRE 2026 », « Sept 2026 »… -> '2026-12'
function moisDuTitre(t) {
  const m = sansAccent(t).toUpperCase().match(/^([A-Z]+)\.?\s*(\d{4})\b/);
  if (!m) return null;
  for (let i = 0; i < 12; i++) if (m[1] === MOIS[i] || ABREV[i].includes(m[1])) return `${m[2]}-${String(i + 1).padStart(2, '0')}`;
  return null;
}
// cellule date « 9/12 », « 09/12 » -> nombre comparable (mois*100 + jour)
function cleDate(s) { const m = String(s).match(/(\d{1,2})\s*\/\s*(\d{1,2})/); return m ? Number(m[2]) * 100 + Number(m[1]) : null; }

function cellules(entetes, r, id) {
  const paye = (b) => (b === true ? '💸✅' : '💸❌');
  const mt = (k) => (typeof r['montant' + k] === 'number' && r['montant' + k] > 0 ? ' ' + euros(r['montant' + k]) : '');
  const [, mm, dd] = r.date.split('-');
  const nom = typeof r.eleve === 'string' && r.eleve.trim() ? r.eleve.trim() : 'Élève à définir';
  const valeurs = {
    date: `${dd}/${mm}`,
    lieu: r.lieu || '',
    code: '',
    eleves: nom,
    // Résultat, puis le commentaire de l'examen (comme les notes écrites à la main dans cette colonne)
    resultats: [r.resultat === 'reussi' ? 'Réussi ✅' : r.resultat === 'echec' ? 'Échec ❌' : '', typeof r.commentaire === 'string' ? r.commentaire.trim().replace(/\s+/g, ' ') : ''].filter(Boolean).join(' · '),
    acc: `${r.accompagnateur || 'À définir'} ${paye(r.payeS)}`,
    walid: paye(r.payeW) + mt('W'),
    brice: paye(r.payeB) + mt('B'),
  };
  return entetes.map((h) => {
    const v = (valeurs[h] || '').slice(0, 1900);
    if (h === 'eleves') return [{ type: 'text', text: { content: v, link: { url: `${SITE}#exam=${id}` } }, annotations: v !== 'Élève à définir' ? { bold: true, color: 'yellow_background' } : { italic: true, color: 'gray' } }];
    return v ? [{ type: 'text', text: { content: v } }] : [];
  });
}
function cleEntete(s) {
  const t = sansAccent(s).toLowerCase().trim();
  if (t.startsWith('date')) return 'date';
  if (t.startsWith('lieu')) return 'lieu';
  if (t.startsWith('code')) return 'code';
  if (t.startsWith('eleve')) return 'eleves';
  if (t.startsWith('resultat')) return 'resultats';
  if (t.startsWith('acc')) return 'acc';
  if (t.startsWith('walid')) return 'walid';
  if (t.startsWith('brice')) return 'brice';
  return '';
}
const idRobot = (row) => {
  for (const c of row.table_row.cells) for (const x of c) { const u = x.href || (x.text && x.text.link && x.text.link.url) || ''; const m = u.match(/#exam=([A-Za-z0-9]+)/); if (m) return m[1]; }
  return null;
};
const gras = (x) => [!!(x.annotations && x.annotations.bold), !!(x.annotations && x.annotations.italic), (x.annotations && x.annotations.color) || 'default'];
const memes = (a, b) => JSON.stringify(a.map((c) => c.map((x) => [x.plain_text ?? x.text.content, x.href ?? (x.text && x.text.link ? x.text.link.url : null), ...gras(x)]))) ===
  JSON.stringify(b.map((c) => c.map((x) => [x.text.content, x.text.link ? x.text.link.url : null, ...gras(x)])));

async function main() {
  if (!NOTION_TOKEN) { console.log('NOTION_TOKEN pas encore configuré : rien à faire.'); return; }
  if (!ROBOT_EMAIL || !ROBOT_PASSWORD) throw new Error('Secrets manquants (ROBOT_EMAIL, ROBOT_PASSWORD).');

  // 1. Les examens de l'appli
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
  const p = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
  const ceMois = p;

  // 2. La page Notion : bloc VOITURE, puis un tableau par mois
  const voiture = (await enfants(PAGE)).find((b) => b.type === 'toggle' && /^VOITURE\b/i.test(titreBloc(b)));
  if (!voiture) throw new Error('Bloc « VOITURE » introuvable dans la page Notion.');
  const blocsMois = (await enfants(voiture.id)).filter((b) => b.type === 'toggle');
  const tables = new Map(); // '2026-12' -> { toggle, table, entetes, lignes }
  for (const t of blocsMois) {
    const k = moisDuTitre(titreBloc(t));
    if (!k || tables.has(k)) continue;
    const table = (await enfants(t.id)).find((b) => b.type === 'table');
    if (!table) continue;
    const rows = (await enfants(table.id)).filter((b) => b.type === 'table_row');
    if (!rows.length) continue;
    tables.set(k, { toggle: t, table, entete: rows[0], entetes: rows[0].table_row.cells.map((c) => cleEntete(texte(c))), lignes: rows.slice(1) });
  }

  async function tableDuMois(k) {
    if (tables.has(k)) return tables.get(k);
    const [y, m] = k.split('-').map(Number);
    // on le place après le dernier mois qui le précède
    const avant = [...tables.entries()].filter(([kk]) => kk < k).sort((a, b) => a[0].localeCompare(b[0])).pop();
    const corps = { children: [{ object: 'block', type: 'toggle', toggle: { rich_text: [{ type: 'text', text: { content: `${MOIS[m - 1]} ${y}` } }] } }] };
    if (avant) corps.after = avant[1].toggle.id;
    const tg = (await notion('PATCH', `blocks/${voiture.id}/children`, corps)).results[0];
    await pause(350);
    const entetes = ['date', 'lieu', 'code', 'eleves', 'resultats', 'acc', 'walid', 'brice'];
    const noms = ['Date', 'Lieu', 'Code', 'Élèves', 'Résultats', 'Acc exam', 'Walid', 'Brice'];
    const tb = (await notion('PATCH', `blocks/${tg.id}/children`, { children: [{ object: 'block', type: 'table', table: {
      table_width: 8, has_column_header: true, has_row_header: false,
      children: [{ object: 'block', type: 'table_row', table_row: { cells: noms.map((n) => [{ type: 'text', text: { content: n } }]) } }],
    } }] })).results[0];
    await pause(350);
    const entete = (await enfants(tb.id)).find((b) => b.type === 'table_row');
    const t = { toggle: tg, table: tb, entete, entetes, lignes: [] };
    tables.set(k, t); crees++;
    return t;
  }

  let ajoutes = 0, modifies = 0, retires = 0, crees = 0, dejaMain = 0;
  const TRAIT = '──────';
  const vide = (row) => !row.table_row.cells.some((c) => texte(c).replace(/\u200b/g, ''));
  const estTrait = (row) => !vide(row) && row.table_row.cells.every((c) => /^─*$/.test(texte(c).replace(/\u200b/g, '')));
  // ligne de séparation du robot : une ligne de traits, ou une ligne vide collée sous une ligne du robot
  const seps = new Set();
  for (const t of tables.values()) {
    let precRobot = false;
    for (const row of t.lignes) {
      if (estTrait(row)) { seps.add(row.id); precRobot = true; }
      else if (vide(row)) { if (precRobot) seps.add(row.id); }
      else precRobot = !!idRobot(row);
    }
  }
  const estSep = (row) => seps.has(row.id) || estTrait(row);
  const ligneSep = (n) => ({ object: 'block', type: 'table_row', table_row: { cells: Array.from({ length: n }, (_, i) => [{ type: 'text', text: { content: TRAIT } }]) } });

  // 3. Quels examens vont dans quel mois
  const placesAvant = new Map(); // id -> mois où il est déjà écrit
  for (const [k, t] of tables) for (const row of t.lignes) { const id = idRobot(row); if (id && !placesAvant.has(id)) placesAvant.set(id, k); }
  const parMois = new Map();
  for (const [id, r] of [...exams.entries()].sort((a, b) => a[1].date.localeCompare(b[1].date) || (a[1].lieu || '').localeCompare(b[1].lieu || ''))) {
    const k = r.date.slice(0, 7);
    if (placesAvant.get(id) !== k && k < ceMois) continue; // les anciens mois ne reçoivent pas de nouvelles lignes
    if (placesAvant.get(id) !== k) {
      const t = tables.get(k), iE = t ? t.entetes.indexOf('eleves') : -1;
      if (t && typeof r.eleve === 'string' && r.eleve.trim() && iE >= 0 && t.lignes.some((row) => !idRobot(row) && !estSep(row) && normNom(texte(row.table_row.cells[iE])) === normNom(r.eleve))) { dejaMain++; continue; }
    }
    if (!parMois.has(k)) parMois.set(k, []);
    parMois.get(k).push([id, r]);
  }

  // 4. Pour chaque mois : les lignes du robot, groupées par date, avec une ligne de trait entre chaque date
  const moisATraiter = new Set([...parMois.keys(), ...[...tables.entries()].filter(([, t]) => t.lignes.some((row) => idRobot(row) || estSep(row))).map(([k]) => k)]);
  for (const k of [...moisATraiter].sort()) {
    const liste = parMois.get(k) || [];
    const t = liste.length ? await tableDuMois(k) : tables.get(k);
    const n = t.entetes.length, iD = t.entetes.indexOf('date'), iL = t.entetes.indexOf('lieu');
    // plan voulu : [{id, cells}] et 'sep'
    const plan = [];
    liste.forEach(([id, r], i) => {
      const prec = i > 0 ? liste[i - 1][1] : null;
      const cells = cellules(t.entetes, r, id);
      if (prec && prec.date === r.date) {
        if (iD >= 0) cells[iD] = [];
        if (iL >= 0 && (prec.lieu || '') === (r.lieu || '')) cells[iL] = [];
      }
      plan.push({ id, cells });
      if (i === liste.length - 1 || liste[i + 1][1].date !== r.date) plan.push('sep');
    });
    const actuelles = t.lignes.filter((row) => idRobot(row) || estSep(row));
    const memeForme = actuelles.length === plan.length && actuelles.every((row, i) => (plan[i] === 'sep' ? estSep(row) : idRobot(row) === plan[i].id));
    if (memeForme) {
      for (let i = 0; i < plan.length; i++) {
        const voulu = plan[i] === 'sep' ? ligneSep(n).table_row.cells : plan[i].cells;
        if (memes(actuelles[i].table_row.cells, voulu)) continue;
        await notion('PATCH', `blocks/${actuelles[i].id}`, { table_row: { cells: voulu } }); modifies++; await pause(350);
      }
      continue;
    }
    // sinon on réécrit le bloc du robot pour ce mois (les lignes écrites à la main ne bougent pas)
    const avantIds = new Set(actuelles.map(idRobot).filter(Boolean));
    for (const row of actuelles) { await notion('DELETE', `blocks/${row.id}`); await pause(350); }
    t.lignes = t.lignes.filter((row) => !actuelles.includes(row));
    if (!plan.length) { retires += avantIds.size; continue; }
    // position : après la dernière ligne écrite à la main dont la date est avant la première date du robot
    const cible = Number(liste[0][1].date.slice(5, 7)) * 100 + Number(liste[0][1].date.slice(8, 10));
    let apres = null, courante = null;
    for (const row of t.lignes) {
      const c = iD >= 0 ? cleDate(texte(row.table_row.cells[iD])) : null; if (c !== null) courante = c;
      if (row.table_row.cells.some((x) => texte(x)) && courante !== null && courante <= cible) apres = row;
    }
    // si la ligne suivante est une ligne vide (séparation faite à la main), on se met après
    if (apres) { const j = t.lignes.indexOf(apres) + 1; if (t.lignes[j] && !t.lignes[j].table_row.cells.some((x) => texte(x))) apres = t.lignes[j]; }
    const blocs = plan.map((x) => (x === 'sep' ? ligneSep(n) : { object: 'block', type: 'table_row', table_row: { cells: x.cells } }));
    const corps = { children: blocs, after: (apres || t.entete).id };
    const res = await notion('PATCH', `blocks/${t.table.id}/children`, corps);
    await pause(350);
    const apresIds = new Set(liste.map(([id]) => id));
    ajoutes += [...apresIds].filter((id) => !avantIds.has(id)).length;
    retires += [...avantIds].filter((id) => !apresIds.has(id)).length;
    modifies += [...apresIds].filter((id) => avantIds.has(id)).length ? 1 : 0;
    const nouvelles = res.results.filter((b) => b.type === 'table_row' && (idRobot(b) || estSep(b)));
    const pos = apres ? t.lignes.indexOf(apres) + 1 : 0;
    t.lignes.splice(pos, 0, ...nouvelles);
  }
  console.log(`Notion à jour : ${ajoutes} ajoutés, ${modifies} modifiés, ${retires} retirés, ${dejaMain} déjà écrits à la main, ${crees} mois créés.`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
