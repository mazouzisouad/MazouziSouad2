// Rappel deux jours avant : prévient (notification ntfy) s'il y a dans 2 jours des examens sans nom d'élève ou sans accompagnateur.
// Résultat oublié : prévient aussi si un examen passé (7 derniers jours) avec un élève n'a pas encore de résultat.
// Lancé chaque jour vers 10h (heure de Paris) par GitHub Actions. Aucune donnée d'élève n'est écrite dans les journaux.
const API_KEY = 'AIzaSyBuPC4GpVpRiOMQT1dZ6P8drNwg1OTcr0c';
const PROJECT = 'exams-1101c';
const SITE = 'https://mazouzisouad.github.io/MazouziSouad2/';
const { ROBOT_EMAIL, ROBOT_PASSWORD, NTFY_TOPIC, SCHEDULE = '', EVENT = '', MODE = '' } = process.env;

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

function parisParts(d) {
  const f = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour };
}

async function main() {
  if (!ROBOT_EMAIL || !ROBOT_PASSWORD || !NTFY_TOPIC) throw new Error('Secrets manquants (ROBOT_EMAIL, ROBOT_PASSWORD, NTFY_TOPIC).');
  const now = new Date();
  // Lancement manuel = test ; lancement par le réveil externe (cron-job.org, MODE=auto) = vrai rappel, à l'heure exacte
  const auto = MODE === 'auto';
  const test = EVENT === 'workflow_dispatch' && !auto;
  // Deux horaires programmés (8h et 9h UTC) : on ne garde que celui qui tombe à 10h à Paris (été / hiver).
  if (!test && !auto) {
    const offset = parisParts(now).h - now.getUTCHours();
    const voulu = SCHEDULE.startsWith('0 8') ? 2 : 1;
    if (((offset + 24) % 24) !== voulu) { console.log('Pas le bon horaire aujourd\'hui (heure d\'été / d\'hiver), rien à faire.'); return; }
  }
  const t = parisParts(new Date(now.getTime() + 2 * 24 * 3600 * 1000));
  const cible = `${t.y}-${String(t.m).padStart(2, '0')}-${String(t.d).padStart(2, '0')}`;

  const auth = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ROBOT_EMAIL, password: ROBOT_PASSWORD, returnSecureToken: true }),
  });
  if (!auth.ok) throw new Error('Connexion du robot refusée (vérifiez ROBOT_EMAIL / ROBOT_PASSWORD).');
  const { idToken } = await auth.json();

  const q = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'dates_examen' }], where: { fieldFilter: { field: { fieldPath: 'date' }, op: 'EQUAL', value: { stringValue: cible } } } } }),
  });
  if (!q.ok) throw new Error('Lecture des examens impossible (' + q.status + ').');
  const docs = (await q.json()).filter((x) => x.document).map((x) => x.document.fields || {});
  const vide = (f, k) => !(f[k] && f[k].stringValue && f[k].stringValue.trim());
  const sansNom = docs.filter((f) => vide(f, 'eleve') || vide(f, 'accompagnateur'));
  const nNom = docs.filter((f) => vide(f, 'eleve')).length, nAcc = docs.filter((f) => vide(f, 'accompagnateur')).length;
  console.log(`Examens dans 2 jours : ${docs.length}, à compléter : ${sansNom.length}`);

  // Résultats oubliés : examens d'hier à il y a 7 jours, avec un élève, sans Réussi / Échec
  const jourISO = (ms) => { const x = parisParts(new Date(ms)); return `${x.y}-${String(x.m).padStart(2, '0')}-${String(x.d).padStart(2, '0')}`; };
  const debut = jourISO(now.getTime() - 7 * 24 * 3600 * 1000), aujourdhui = jourISO(now.getTime());
  const q2 = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents:runQuery`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'dates_examen' }], where: { compositeFilter: { op: 'AND', filters: [
      { fieldFilter: { field: { fieldPath: 'date' }, op: 'GREATER_THAN_OR_EQUAL', value: { stringValue: debut } } },
      { fieldFilter: { field: { fieldPath: 'date' }, op: 'LESS_THAN', value: { stringValue: aujourdhui } } },
    ] } } } }),
  });
  if (!q2.ok) throw new Error('Lecture des examens passés impossible (' + q2.status + ').');
  const oublis = (await q2.json()).filter((x) => x.document).map((x) => x.document.fields || {})
    .filter((f) => !vide(f, 'eleve') && !(f.resultat && f.resultat.stringValue));
  console.log(`Examens des 7 derniers jours sans résultat : ${oublis.length}`);
  if (oublis.length) {
    const parJour = {};
    oublis.forEach((f) => { const d = f.date.stringValue; parJour[d] = (parJour[d] || 0) + 1; });
    const liste = Object.entries(parJour).sort().map(([d, n]) => {
      const [y, m, j] = d.split('-').map(Number); const dd = new Date(Date.UTC(y, m - 1, j, 12));
      return `${JOURS[dd.getUTCDay()]} ${j} ${MOIS[m - 1]} (${n})`;
    }).join(', ');
    const nb = oublis.length;
    const r2 = await fetch('https://ntfy.sh/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: NTFY_TOPIC, title: `Résultat à saisir (${nb} élève${nb > 1 ? 's' : ''})`,
        message: `Pas encore de Réussi / Échec pour : ${liste}. Touchez pour les saisir.`, tags: ['memo'], click: SITE, priority: 3 }),
    });
    if (!r2.ok) throw new Error('Envoi de la notification impossible (' + r2.status + ').');
    console.log('Notification « résultat à saisir » envoyée.');
  }

  const jour = new Date(Date.UTC(t.y, t.m - 1, t.d, 12));
  const quand = `${JOURS[jour.getUTCDay()]} ${t.d} ${MOIS[t.m - 1]}`;
  let titre, texte;
  if (sansNom.length) {
    const lieux = {};
    sansNom.forEach((f) => { const l = (f.lieu && f.lieu.stringValue) || 'lieu ?'; lieux[l] = (lieux[l] || 0) + 1; });
    const manque = [nNom && `${nNom} sans nom d'élève`, nAcc && `${nAcc} sans accompagnateur`].filter(Boolean).join(', ');
    const nB = sansNom.filter((f) => f.type && f.type.stringValue === 'B').length;
    const dont = nB ? ` (dont ${nB} date${nB > 1 ? 's' : ''} B)` : '';
    titre = `Examens dans 2 jours à compléter (${sansNom.length})`;
    texte = `Dans 2 jours (${quand}) : ${manque}${dont}. Lieux : `
      + Object.entries(lieux).map(([l, n]) => `${n} à ${l}`).join(', ') + '. Touchez pour compléter.';
  } else if (test) {
    titre = 'Rappel des examens : test réussi ✅';
    texte = `Tout fonctionne. Dans 2 jours (${quand}) : ${docs.length} examen(s), rien à compléter.`;
  } else { console.log('Rien à signaler.'); return; }

  // Envoi en JSON : accents et emojis passent correctement dans le titre.
  const r = await fetch('https://ntfy.sh/', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic: NTFY_TOPIC, title: titre, message: texte, tags: ['calendar'], click: SITE, priority: sansNom.length ? 4 : 3 }),
  });
  if (!r.ok) throw new Error('Envoi de la notification impossible (' + r.status + ').');
  console.log('Notification envoyée.');
}
main().catch((e) => { console.error(e.message); process.exit(1); });
