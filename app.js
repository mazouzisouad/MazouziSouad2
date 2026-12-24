// Dates d'examen — code de l'appli.
// Sécurité : refuse d'être affichée dans le cadre (iframe) d'un autre site.
if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) { document.documentElement.innerHTML = ""; } }

(function () {
  const $ = (id) => document.getElementById(id);
  let ACCS = ["Towfiq", "Manel", "Monim", "Selim", "Walid", "Selma"];
  const PAYS = [["W", "payeW"], ["B", "payeB"], ["S", "payeS"]];
  const PAYS_B = [["S", "payeS"]];
  // Onglets par accompagnateur : filtre toutes les vues
  let accFiltre = "", modeRows = [];
  try { accFiltre = localStorage.getItem("examens_acc") || ""; } catch (e) {}
  function filtreAcc(list) {
    if (!accFiltre) return list;
    if (accFiltre === "__none") return list.filter(r => !(r.accompagnateur || "").trim());
    return list.filter(r => r.accompagnateur === accFiltre);
  }
  let accMois = "";   // mois compté sur les onglets des accompagnateurs (vide = mois en cours)
  function drawAccTabs() {
    const box = $("accTabs"); if (!box) return;
    box.replaceChildren();
    // Les chiffres comptent les examens du mois en cours (pas tout l'historique)
    const ceMois = accMois || todayStr().slice(0, 7), duMois = modeRows.filter(r => r.date.slice(0, 7) === ceMois);
    const c = new Map(); ACCS.forEach(a => c.set(a, 0)); let none = 0;
    modeRows.forEach(r => { const a = (r.accompagnateur || "").trim(); if (a && !c.has(a)) c.set(a, 0); });
    duMois.forEach(r => { const a = (r.accompagnateur || "").trim(); if (a) c.set(a, (c.get(a) || 0) + 1); else none++; });
    const names = [...c.keys()].sort((a, b) => c.get(b) - c.get(a) || (ACCS.indexOf(a) < 0 ? 99 : ACCS.indexOf(a)) - (ACCS.indexOf(b) < 0 ? 99 : ACCS.indexOf(b)));
    const mk = (val, label, n, withAv) => {
      const b = el("button", "acctab"); b.type = "button";
      if (withAv) b.append(avatar(val));
      b.append(label); if (n !== null) b.append(el("span", "n", String(n)));
      b.setAttribute("aria-pressed", String(accFiltre === val));
      b.onclick = () => { accFiltre = val; try { localStorage.setItem("examens_acc", val); } catch (e) {} rows = filtreAcc(modeRows); foldState.clear(); drawAccTabs(); render(); };
      box.append(b);
    };
    const decale = (n) => { let [y, m] = ceMois.split("-").map(Number); m += n; if (m > 12) { m = 1; y++; } if (m < 1) { m = 12; y--; } accMois = y + "-" + String(m).padStart(2, "0"); if (accMois === todayStr().slice(0, 7)) accMois = ""; drawAccTabs(); };
    const nav = el("span", "acctab-mois");
    const prev = el("button", "acctab-nav", "‹"); prev.type = "button"; prev.setAttribute("aria-label", "Mois précédent"); prev.onclick = () => decale(-1);
    const next = el("button", "acctab-nav", "›"); next.type = "button"; next.setAttribute("aria-label", "Mois suivant"); next.onclick = () => decale(1);
    const an = Number(ceMois.slice(0, 4)), nomMois = MONTHS_FULL[Number(ceMois.slice(5, 7)) - 1] + (an !== new Date().getFullYear() ? " " + an : "");
    nav.append(prev, el("b", null, nomMois), next); box.append(nav);
    mk("", "Tous", duMois.length, false);
    names.forEach(a => mk(a, a, c.get(a), true));
    if (none || accFiltre === "__none") mk("__none", "À définir", none, false);
    if (accFiltre && accFiltre !== "__none" && !c.has(accFiltre)) { accFiltre = ""; }
  }
  // Accompagnateurs classés par nombre d'examens (celui qui en fait le plus en premier)
  function accCounts() { const c = new Map(); ACCS.forEach(a => c.set(a, 0)); rows.forEach(r => { const a = (r.accompagnateur || "").trim(); if (a) c.set(a, (c.get(a) || 0) + 1); }); return c; }
  function accsSorted() { const c = accCounts(); return [...c.keys()].sort((a, b) => c.get(b) - c.get(a) || (ACCS.indexOf(a) < 0 ? 99 : ACCS.indexOf(a)) - (ACCS.indexOf(b) < 0 ? 99 : ACCS.indexOf(b))); }
  function accRank(a) { return accsSorted().indexOf(a); }
  const paysOf = (r) => r.type === "B" ? PAYS_B : PAYS;
  // Deux carnets : les examens et les « dates B » (même fonctionnement, paiement S seulement)
  let mode = "exam";
  try { if (localStorage.getItem("examens_mode") === "B") mode = "B"; } catch (e) {}
  let allRows = [];
  const inMode = (r) => mode === "B" ? r.type === "B" : r.type !== "B";
  const nom1 = () => mode === "B" ? "date B" : "examen";
  const noun = (n) => n + " " + (mode === "B" ? (n > 1 ? "dates B" : "date B") : (n > 1 ? "examens" : "examen"));
  let LIEUX = ["Gennevilliers", "Noisy", "Bobigny", "Créteil"];
  const COLORS = ["#ef4444", "#f59e0b", "#10b981", "#0ea5e9", "#8b5cf6", "#ec4899", "#14b8a6", "#64748b"];
  const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const DAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let col = null, rows = [], loaded = false, canWrite = true, view = "next";
  let editingId = null, selAcc = "", selLieu = "", delArmed = false;

  // iPad à l'horizontale : liste à gauche, fiche à droite
  const DUO = window.matchMedia("(min-width: 1000px) and (orientation: landscape)");
  const duoSeul = (garder) => { if (!DUO.matches) return; ["overlay", "centreOverlay", "ficheOverlay"].forEach(id => { if (id !== garder && $(id)) $(id).hidden = true; }); };
  const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const daysUntil = (s) => Math.round((parse(s) - parse(todayStr())) / 86400000);
  const shortDate = (s) => { const [y, m, d] = s.split("-").map(Number); return d + " " + MONTHS[m - 1] + (y !== new Date().getFullYear() ? " " + y : ""); };
  const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const TBD = "Élève à définir";
  const nameOf = (r) => (r.eleve && r.eleve.trim()) ? r.eleve : TBD;
  const noName = (r) => !(r.eleve && r.eleve.trim());
  const noAcc = (r) => !(r.accompagnateur && r.accompagnateur.trim());
  const incomplet = (r) => noName(r) || noAcc(r);
  function manque(list) {
    const a = list.filter(noName).length, b = list.filter(noAcc).length, parts = [];
    if (a) parts.push(a + " sans nom");
    if (b) parts.push(b + " sans accompagnateur");
    return parts;
  }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function colorFor(name) { const i = ACCS.indexOf(name); if (i >= 0) return COLORS[i]; let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; }
  function avatar(name) { const a = el("span", "avatar", (name || "?").charAt(0).toUpperCase()); a.style.background = colorFor(name || "?"); a.setAttribute("aria-hidden", "true"); return a; }
  function toast(text) { const t = el("div", "toast", text); t.setAttribute("role", "status"); document.body.append(t); setTimeout(() => t.remove(), 1800); }

  // ---------- objectif du mois ----------
  let OBJ = {}, goalEdit = null, objErr = "";
  function objMode() { const o = OBJ[mode === "B" ? "B" : "exam"]; return (o && typeof o === "object") ? o : {}; }
  function objectifDe(month) {
    const o = objMode();
    const passe = month < todayStr().slice(0, 7);
    const v = Number.isInteger(o[month]) ? o[month] : (!passe && Number.isInteger(o.defaut)) ? o.defaut : 0;
    return v > 0 ? v : 0;
  }
  const moisSuivant = (k) => { let [y, m] = k.split("-").map(Number); m++; if (m > 12) { m = 1; y++; } return y + "-" + String(m).padStart(2, "0"); };
  const deMois = (k) => { const nm = MONTHS_FULL[Number(k.slice(5, 7)) - 1].toLowerCase(); return (/^[aeiou]/.test(nm) ? "d'" : "de ") + nm; };
  function goalForm(month, obj, mot) {
    const f = el("form", "goal-edit");
    f.append(el("span", "goal-t", "🎯 Objectif " + deMois(month) + " :"));
    const inp = el("input"); inp.type = "number"; inp.min = "0"; inp.max = "999"; inp.inputMode = "numeric";
    inp.value = obj || ""; inp.placeholder = "ex. 20"; inp.setAttribute("aria-label", "Nombre d'" + mot + " visé");
    const ok = el("button", "goal-ok", "OK"); ok.type = "submit";
    const no = el("button", "goal-no", "Annuler"); no.type = "button";
    no.onclick = () => { goalEdit = null; render(); };
    f.append(inp, el("span", "goal-u", mot), ok, no);
    f.onsubmit = (e) => { e.preventDefault(); enregistrerObjectif(month, inp.value); };
    setTimeout(() => inp.focus(), 0);
    return f;
  }
  function editBtn(month, txt) {
    const b = el("button", "goal-btn", txt); b.type = "button";
    b.setAttribute("aria-label", "Objectif " + deMois(month));
    b.onclick = () => { goalEdit = month; render(); };
    if (!canWrite) b.hidden = true;
    return b;
  }
  function drawGoal(today) {
    const box = $("goal");
    const month = today.slice(0, 7), suiv = moisSuivant(month);
    const obj = objectifDe(month), objS = objectifDe(suiv);
    // seuls les examens qui ont déjà un nom d'élève comptent pour l'objectif
    const n = modeRows.filter(r => r.date.slice(0, 7) === month && !noName(r)).length;
    const nS = modeRows.filter(r => r.date.slice(0, 7) === suiv && !noName(r)).length;
    const mot = "élèves inscrits";
    box.replaceChildren(); box.hidden = false;
    box.className = "goal" + (obj && n >= obj ? " done" : "");
    // ce mois-ci
    if (goalEdit === month) box.append(goalForm(month, obj, mot));
    else if (!obj) {
      const top = el("div", "goal-top");
      top.append(el("span", "goal-t", "🎯 Pas d'objectif " + deMois(month) + " (" + n + " " + mot + ")"), editBtn(month, "Fixer"));
      box.append(top);
    } else {
      const pct = Math.min(100, Math.round(n * 100 / obj));
      const top = el("div", "goal-top");
      const t = el("span", "goal-t");
      t.append("🎯 Objectif " + deMois(month) + " : ", el("b", null, n + " / " + obj), " " + mot);
      top.append(t, el("span", "goal-pct", pct + " %"), editBtn(month, "✏️"));
      const bar = el("div", "goal-bar"); const fill = el("span"); fill.style.width = pct + "%"; bar.append(fill);
      bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-valuenow", String(pct)); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100");
      const reste = obj - n;
      box.append(top, bar, el("div", "goal-sub", reste > 0 ? "Encore " + reste + " pour l'atteindre" : (reste === 0 ? "Objectif atteint 🎉" : "Objectif dépassé de " + (-reste) + " 🎉")));
    }
    // mois prochain
    const nx = el("div", "goal-next");
    if (goalEdit === suiv) nx.append(goalForm(suiv, objS, mot));
    else {
      const t = el("span", "goal-t");
      if (objS) {
        const pctS = Math.min(100, Math.round(nS * 100 / objS));
        nx.classList.add("blk"); if (nS >= objS) nx.classList.add("done");
        t.append("📅 Objectif " + deMois(suiv) + " : ", el("b", null, nS + " / " + objS), " élèves déjà inscrits");
        const top = el("div", "goal-top"); top.append(t, el("span", "goal-pct", pctS + " %"), editBtn(suiv, "✏️"));
        const bar = el("div", "goal-bar"); const fill = el("span"); fill.style.width = pctS + "%"; bar.append(fill);
        bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-valuenow", String(pctS)); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "100");
        const resteS = objS - nS;
        nx.append(top, bar, el("div", "goal-sub", resteS > 0 ? "Encore " + resteS + " pour l'atteindre" : "Objectif atteint 🎉"));
      } else {
        t.append("📅 " + MONTHS_FULL[Number(suiv.slice(5, 7)) - 1] + " : " + nS + " élève" + (nS > 1 ? "s" : "") + " déjà inscrit" + (nS > 1 ? "s" : "") + ", pas encore d'objectif");
        nx.append(t, editBtn(suiv, "Fixer"));
      }
    }
    box.append(nx);
    if (objErr) box.append(el("div", "goal-warn", objErr));
  }
  async function enregistrerObjectif(month, val) {
    const v = String(val).trim() === "" ? 0 : Number(val);
    if (!Number.isInteger(v) || v < 0 || v > 999) { toast("Entrez un nombre entre 0 et 999"); return; }
    const k = mode === "B" ? "B" : "exam";
    const cur = Object.assign({}, objMode());
    // les mois d'avant gardent leur objectif actuel
    const ceMois = todayStr().slice(0, 7);
    for (let x = ceMois; x < month; x = moisSuivant(x)) { if (!Number.isInteger(cur[x])) cur[x] = objectifDe(x); }
    cur[month] = v;
    if (v) cur.defaut = v; else delete cur.defaut;
    // on ne garde que les 24 derniers mois
    Object.keys(cur).filter(x => /^\d{4}-\d{2}$/.test(x)).sort().slice(0, -24).forEach(x => delete cur[x]);
    const next = { exam: k === "exam" ? cur : (OBJ.exam || {}), B: k === "B" ? cur : (OBJ.B || {}) };
    const avant = OBJ;
    goalEdit = null; OBJ = next; render();
    try { await objRef.set(next); objErr = ""; render(); toast(v ? "Objectif " + deMois(month) + " enregistré 🎯" : "Objectif retiré"); }
    catch (err) {
      // On l'affiche en rouge sous l'objectif (pas seulement 2 secondes), sinon il « disparaît » à la prochaine connexion sans qu'on sache pourquoi
      objErr = /permission/i.test(String(err && (err.code + err.message)))
        ? "⚠️ L'objectif n'a pas été enregistré : Firebase le refuse. Publiez les règles Firebase (Firestore → Règles → Publier), puis remettez l'objectif."
        : "⚠️ L'objectif n'a pas été enregistré (pas de connexion ?). Remettez-le quand internet revient.";
      OBJ = avant; render(); toast("Objectif non enregistré");
    }
  }

  // ---------- mode « jour d'examen » ----------
  let dayCur = null;
  const DAYS_FULL = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
  const longDate = (iso) => { const d = parse(iso); return DAYS_FULL[d.getDay()] + " " + d.getDate() + " " + MONTHS_FULL[d.getMonth()].toLowerCase() + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : ""); };
  const joursExam = () => [...new Set(modeRows.map(r => r.date))].sort();
  function drawDayEntry(today) {
    const box = $("dayEntry"); box.replaceChildren();
    const prochain = joursExam().find(j => j >= today);
    if (!prochain) { box.hidden = true; return; }
    box.hidden = false;
    const n = modeRows.filter(r => r.date === prochain).length;
    const auj = prochain === today;
    const b = el("button", auj ? "" : "later"); b.type = "button";
    const t = el("span", "de-t");
    if (auj) t.append("☀️ ", el("b", null, "C'est le jour d'examen !"), " " + n + " élève" + (n > 1 ? "s" : "") + " aujourd'hui");
    else t.append("☀️ Mode jour d'examen · prochain : ", el("b", null, shortDate(prochain)));
    b.append(t, el("span", "de-go", auj ? "Ouvrir ›" : "›"));
    b.onclick = () => ouvrirJour(prochain);
    box.append(b);
  }
  function ouvrirJour(date) {
    dayCur = date; $("dayView").hidden = false; document.body.style.overflow = "hidden";
    drawDay(); $("dayView").scrollTop = 0;
  }
  function fermerJour() { $("dayView").hidden = true; document.body.style.overflow = ""; }
  function drawDay() {
    const jours = joursExam();
    if (!jours.includes(dayCur)) { const t = todayStr(); dayCur = jours.find(j => j >= t) || jours[jours.length - 1] || null; }
    const list = $("dayList"); list.replaceChildren();
    const i = jours.indexOf(dayCur);
    $("dayPrev").disabled = i <= 0; $("dayNext").disabled = i < 0 || i >= jours.length - 1;
    if (!dayCur) { $("dayDate").textContent = "Aucun examen"; $("dayProg").textContent = ""; $("dayShare").hidden = true; return; }
    const today = todayStr(), dd = daysUntil(dayCur);
    $("dayDate").replaceChildren(longDate(dayCur), el("small", null, dayCur === today ? "Aujourd'hui" : dd === 1 ? "Demain" : dd === -1 ? "Hier" : dd > 0 ? "Dans " + dd + " jours" : "Il y a " + (-dd) + " jours"));
    const items = modeRows.filter(r => r.date === dayCur).sort((a, b) => (a.lieu || "").localeCompare(b.lieu || "") || nameOf(a).localeCompare(nameOf(b)));
    $("dayShare").hidden = false;
    $("dayShare").onclick = () => partagerDate(dayCur, items);
    const nRes = items.filter(r => r.resultat).length, nPay = items.filter(r => r.payeS !== true).length;
    $("dayProg").replaceChildren(el("b", null, items.length + " élève" + (items.length > 1 ? "s" : "")), " · " + nRes + " / " + items.length + " résultat" + (items.length > 1 ? "s" : "") + " noté" + (items.length > 1 ? "s" : "") + " · " + (nPay ? nPay + " à payer" : "tout payé ✓"));
    let lieu = null;
    items.forEach(r => {
      if ((r.lieu || "") !== lieu) { lieu = r.lieu || ""; const lh = el("div", "dv-lieu", "📍 " + (lieu || "Lieu à définir")); if (lieu) { const cl = lieu, fb = el("button", "pill fichebtn", "🏢 Fiche"); fb.type = "button"; fb.onclick = () => ouvrirCentre(cl); lh.append(" ", fb); } list.append(lh); }
      const c = el("div", "dv-card" + (r.resultat === "reussi" ? " ok" : r.resultat === "echec" ? " ko" : ""));
      const nm = el("button", "dv-name" + (noName(r) ? " tbd" : ""), nameOf(r)); nm.type = "button";
      nm.title = "Modifier"; if (canWrite) nm.onclick = () => openSheet(r);
      const acc = el("div", "dv-acc");
      if (r.accompagnateur) { const ab = el("button", "acclink"); ab.type = "button"; ab.append(avatar(r.accompagnateur), r.accompagnateur); ab.onclick = () => ouvrirFiche(r.accompagnateur); acc.append(ab); } else acc.append("Accompagnateur à définir");
      if (absence(r.accompagnateur, r.date)) acc.append(el("span", "pill absp", "🙅 absent(e)"));
      const hd = el("div", "dv-head"); hd.append(nm, acc); c.append(hd);
      if (r.commentaire) c.append(el("div", "dv-com", "💬 " + r.commentaire));
      if (canWrite) {
        const res = el("div", "dv-res");
        [["reussi", "✅ Réussi", "r-ok"], ["echec", "❌ Échec", "r-ko"]].forEach(([v, txt, cls]) => {
          const b = el("button", cls, txt); b.type = "button";
          b.setAttribute("aria-pressed", r.resultat === v ? "true" : "false");
          b.onclick = () => setResultat(r, r.resultat === v ? null : v);
          res.append(b);
        });
        const pay = el("div", "dv-pay");
        paysOf(r).forEach(([lbl, f]) => {
          const b = el("button", null, (r[f] === true ? "✓ " : "") + lbl); b.type = "button";
          b.setAttribute("aria-pressed", r[f] === true ? "true" : "false");
          b.setAttribute("aria-label", "Paiement " + lbl + (r[f] === true ? " payé" : " non payé"));
          b.onclick = () => togglePay(r, f);
          pay.append(b);
        });
        c.append(res, pay);
      }
      list.append(c);
    });
  }
  $("dayClose").onclick = fermerJour;
  $("dayPrev").onclick = () => { const j = joursExam(), i = j.indexOf(dayCur); if (i > 0) { dayCur = j[i - 1]; drawDay(); } };
  $("dayNext").onclick = () => { const j = joursExam(), i = j.indexOf(dayCur); if (i >= 0 && i < j.length - 1) { dayCur = j[i + 1]; drawDay(); } };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("dayView").hidden && $("overlay").hidden) fermerJour(); });

  // ---------- chiffre sur l'icône de l'appli (pastille rouge) ----------
  // Compte les places libres à venir et/ou les résultats à saisir (examens passés des 30 derniers jours sans Réussi/Échec).
  // Se met à jour quand l'appli s'ouvre ou change (sans notification « push », iOS ne la réveille pas en arrière-plan).
  function badgeChoix() { try { return localStorage.getItem("examens_badge") || "tout"; } catch (_) { return "tout"; } }
  function badgeCompte(choix) {
    const today = todayStr(), d = new Date(); d.setDate(d.getDate() - 30);
    const ilya30 = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const ex = allRows.filter(r => r.type !== "B");
    const libres = ex.filter(r => r.date >= today && noName(r)).length;
    const resultats = ex.filter(r => r.date < today && r.date >= ilya30 && !noName(r) && !r.resultat).length;
    return choix === "libres" ? libres : choix === "resultats" ? resultats : choix === "rien" ? 0 : libres + resultats;
  }
  function majBadge() {
    if (!("setAppBadge" in navigator) || !loaded || !canWrite) return;
    const n = badgeCompte(badgeChoix());
    try { (n > 0 ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}); } catch (_) {}
  }
  function majBadgeBox() {
    const sel = $("badgeSel"); if (!sel) return;
    sel.value = badgeChoix();
    const ok = "setAppBadge" in navigator, perm = window.Notification ? Notification.permission : "denied";
    const installee = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone;
    const n = loaded ? badgeCompte(sel.value) : 0;
    $("badgeEtat").textContent = !ok || !installee ? "⚠️ Ça marche seulement dans l'appli installée sur l'écran d'accueil (bouton « Installer l'appli »), avec iOS 16.4 ou plus."
      : perm === "granted" ? "✅ Activé. Chiffre affiché en ce moment : " + n + "."
      : perm === "denied" ? "⚠️ Refusé par l'iPhone. Allez dans Réglages de l'iPhone → Notifications → Dates d'examen, et autorisez les « Pastilles »."
      : "Touchez « Activer » : l'iPhone demande l'autorisation (il faut dire « Autoriser »).";
    $("badgeBtn").hidden = !ok || !installee || perm === "granted";
  }
  $("badgeSel").onchange = () => { try { localStorage.setItem("examens_badge", $("badgeSel").value); } catch (_) {} majBadge(); majBadgeBox(); };
  $("badgeBtn").onclick = async () => {
    try { await Notification.requestPermission(); } catch (_) {}
    majBadge(); majBadgeBox();
  };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") majBadge(); });
  function render() {
    if (!loaded) return;
    majBadge();
    curKeys = [];
    updateRedoTab();
    const list = $("list");
    const today = todayStr();
    const next = rows.filter(r => r.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    const past = rows.filter(r => r.date < today).sort((a, b) => b.date.localeCompare(a.date));
    const unpaid = rows.filter(r => r.payeS !== true).length; // élèves dont le paiement S n'est pas fait
    const filtreTxt = accFiltre ? (accFiltre === "__none" ? "Sans accompagnateur · " : accFiltre + " · ") : "";
    $("summary").textContent = filtreTxt + (next.length === 0 ? (mode === "B" ? "Aucune date B à venir" : "Aucun examen à venir") : noun(next.length) + " à venir")
      + (rows.length ? (unpaid ? " · " + unpaid + " élève" + (unpaid > 1 ? "s" : "") + " à payer" : " · tout est payé 🎉") : "")
      + manque(next).map(x => " · " + x).join("");
    const dateIn = (n) => { const t = new Date(); t.setDate(t.getDate() + n); return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0"); };
    const bientot = rows.filter(r => r.date >= today && r.date <= dateIn(2) && incomplet(r));
    const ban = $("banner");
    ban.hidden = !bientot.length;
    if (bientot.length) {
      const first = bientot.reduce((m, r) => r.date < m ? r.date : m, bientot[0].date);
      const quand = first === today ? "aujourd'hui" : first === dateIn(1) ? "demain" : "dans 2 jours";
      ban.textContent = "⚠️ Examens à compléter d'ici 2 jours (le 1er : " + quand + ") : " + manque(bientot).join(", ") + ". Pensez à les remplir !";
    }
    list.replaceChildren();
    drawGoal(today); drawDayEntry(today);
    if (!$("dayView").hidden) drawDay();
    if (!$("ficheOverlay").hidden) drawFiche();
    if (norm($("search").value)) { $("goal").hidden = true; $("dayEntry").hidden = true; renderSearch(list, today); return; }
    if (view === "month") { renderMonths(list, today); return; }
    if (view === "acc") { renderAccs(list, today, false); return; }
    if (view === "lieu") { renderAccs(list, today, true); return; }
    if (view === "pay") { renderPay(list, today); return; }
    if (view === "redo") { renderRedo(list, today); return; }
    if (view === "date") { renderDates(list, today); return; }
    if (view === "cal") { renderCal(list, today); return; }
    const items = view === "next" ? next : past;
    if (!items.length) {
      const e = el("div", "empty");
      e.append(el("div", "big", view === "next" ? "🚦" : "🏁"));
      e.append(el("p", null, view === "next" ? (rows.length ? "Aucun examen à venir." : "Aucun examen pour l'instant.") + (canWrite ? " Touchez « Nouvel examen » pour en ajouter un." : "") : "Aucun examen passé."));
      list.append(e);
      return;
    }
    foldTools(list);
    const byD = new Map();
    items.forEach(r => { if (!byD.has(r.date)) byD.set(r.date, []); byD.get(r.date).push(r); });
    [...byD.keys()].forEach(d => list.append(dateBox(d, byD.get(d), today, true, true)));
  }

  // ---------- vue « Par mois » ----------
  const MONTHS_FULL = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
  function renderMonths(list, today) {
    if (!rows.length) {
      const e = el("div", "empty"); e.append(el("div", "big", "📅"), el("p", null, "Aucun examen pour l'instant."));
      list.append(e); return;
    }
    const groups = new Map();
    rows.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(r => {
      const k = r.date.slice(0, 7);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    });
    const curMonth = today.slice(0, 7);
    const keys = [...groups.keys()];
    const coming = keys.filter(k => k >= curMonth);
    const gone = keys.filter(k => k < curMonth).reverse();
    foldTools(list);
    coming.forEach((k, i) => list.append(fold(monthBox(k, groups.get(k), today, k === curMonth), "m" + k, i < 2)));
    if (gone.length) {
      const d = el("details", "past-months");
      d.append(el("summary", null, "Mois passés (" + gone.length + ")"));
      gone.forEach(k => d.append(fold(monthBox(k, groups.get(k), today, false), "m" + k, false)));
      list.append(d);
    }
  }
  function monthBox(key, items, today, isCurrent) {
    const [y, m] = key.split("-").map(Number);
    const box = el("section", "month" + (isCurrent ? " current" : ""));
    const head = el("div", "month-head");
    const title = el("h2", null, MONTHS_FULL[m - 1] + " " + y);
    if (isCurrent) title.append(el("span", "now", "Ce mois-ci"));
    const unpaid = items.filter(r => r.payeS !== true).length; // élèves dont le paiement S n'est pas fait
    const stats = el("div", "month-stats");
    stats.append(el("span", "pill", noun(items.length)));
    manque(items).forEach(x => stats.append(el("span", "pill tbdp", x)));
    const nR = items.filter(x => x.resultat === "reussi").length, nE = items.filter(x => x.resultat === "echec").length;
    if (nR) stats.append(el("span", "pill res-ok", nR + " réussi" + (nR > 1 ? "s" : "")));
    if (nE) stats.append(el("span", "pill res-ko", nE + " échec" + (nE > 1 ? "s" : "")));
    stats.append(el("span", "pill " + (unpaid ? "wait" : "ok"), unpaid ? unpaid + " élève" + (unpaid > 1 ? "s" : "") + " à payer" : "Tout payé ✓"));
    const enc = encaisse(items); if (enc) stats.append(el("span", "pill money", "💶 " + euros(enc) + " encaissés"));
    const obj = objectifDe(key);
    if (obj) { const n = items.filter(r => !noName(r)).length; stats.append(el("span", "pill goalp" + (n >= obj ? " done" : ""), "🎯 " + n + " / " + obj + (n >= obj ? " ✓" : ""))); }
    head.append(title, stats);
    box.append(head);
    box.append(accTotals(items));
    const ul = el("div", "mrows");
    items.forEach(r => ul.append(mrowEl(r, today, false)));
    box.append(ul);
    return box;
  }

  function mrowEl(r, today, byAcc, byLieu, payField) {
    const d = parse(r.date);
    const row = el("div", "mrow" + (r.date < today ? " past" : ""));
    const day = el("div", "mday");
    day.append(el("b", null, String(d.getDate())), el("span", null, byAcc ? MONTHS[d.getMonth()] : DAYS[d.getDay()]));
    const mid = el("div", "mmid");
    { const mn = el("div", "mname" + (noName(r) ? " tbd" : ""), nameOf(r)); mid.append(mn); }
    const sub = el("div", "msub");
    if (byAcc) sub.append(el("span", null, DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear()));
    else if (r.accompagnateur) { const a = el("span"); a.append(avatar(r.accompagnateur), r.accompagnateur); sub.append(a); } else sub.append(el("span", "tbd", "👤 À définir"));
    if (byLieu) { if (r.accompagnateur) { const a = el("span"); a.append(avatar(r.accompagnateur), r.accompagnateur); sub.append(a); } else sub.append(el("span", "tbd", "👤 À définir")); }
    else if (r.lieu) sub.append(el("span", null, "📍 " + r.lieu));
    mid.append(sub);
    if (byAcc && byLieu === null) { if (r.accompagnateur) { const a = el("span"); a.append(avatar(r.accompagnateur), r.accompagnateur); sub.prepend(a); } }
    const dots = el("div", "mdots");
    paysOf(r).forEach(([lbl, f]) => { const t = el("span", "mdot" + (r[f] === true ? " paid" : ""), lbl); t.title = "Paiement " + lbl + (r[f] === true ? " : payé" : " : pas payé"); dots.append(t); });
    if (payField && canWrite) {
      const b = el("button", "paynow", "✓ Payé");
      b.type = "button"; b.setAttribute("aria-label", "Marquer le paiement " + payField.slice(-1) + " payé pour " + nameOf(r));
      b.onclick = (e) => { e.stopPropagation(); togglePay(r, payField); };
      row.append(day, mid, b);
    } else {
      if (r.resultat) dots.prepend(el("span", "mres " + r.resultat, r.resultat === "reussi" ? "✓" : "✗"));
      row.append(day, mid, dots);
    }
    if (canWrite) { row.tabIndex = 0; row.onclick = () => openSheet(r); row.onkeydown = (e) => { if (e.key === "Enter") openSheet(r); }; }
    return row;
  }

  // Totaux : par accompagnateur (dans un mois) et par mois (pour un accompagnateur ou un lieu)
  function accTotals(items) {
    const line = el("div", "totals");
    line.append(el("span", "totals-lbl", "Par accompagnateur :"));
    const counts = new Map();
    items.forEach(r => { const k = (r.accompagnateur && r.accompagnateur.trim()) || ""; counts.set(k, (counts.get(k) || 0) + 1); });
    const order = [...counts.keys()].filter(Boolean).sort((a, b) => counts.get(b) - counts.get(a) || accRank(a) - accRank(b));
    order.forEach(a => { const c = el("span", "tot"); c.append(avatar(a), a + " ", el("b", null, String(counts.get(a)))); line.append(c); });
    if (counts.has("")) { const c = el("span", "tot tbd"); c.append("👤 À définir ", el("b", null, String(counts.get("")))); line.append(c); }
    return line;
  }
  function appendByMonth(ul, items, today, parLieu) {
    let cur = null;
    items.forEach(r => {
      const k = r.date.slice(0, 7);
      if (k !== cur) {
        cur = k;
        const n = items.filter(x => x.date.slice(0, 7) === k).length;
        const [y, m] = k.split("-").map(Number);
        const h = el("div", "msep");
        h.append(el("span", null, MONTHS_FULL[m - 1] + " " + y), el("b", null, noun(n)));
        ul.append(h);
      }
      ul.append(mrowEl(r, today, true, parLieu));
    });
  }

  // ---------- déplier / replier (dans tous les onglets) ----------
  const foldState = new Map(); let curKeys = [];
  const fkey = (k) => mode + "|" + view + "|" + k;
  function track(det, k, def) {
    const key = fkey(k); curKeys.push(key);
    det.open = foldState.has(key) ? foldState.get(key) : false; // fermé par défaut
    det.addEventListener("toggle", () => foldState.set(key, det.open));
    return det;
  }
  // Transforme un cadre (titre + contenu) en cadre qui se déplie / se replie
  function fold(box, k, def) {
    const det = el("details", box.className + " fold");
    const sum = el("summary");
    const head = box.firstChild;
    sum.append(head, el("span", "chev", "▾"));
    det.append(sum);
    while (box.firstChild) det.append(box.firstChild);
    return track(det, k, def);
  }
  function foldTools(list) {
    const bar = el("div", "dtools");
    const openAll = el("button", "linkbtn", "Tout déplier"); openAll.type = "button";
    openAll.onclick = () => { curKeys.forEach(k => foldState.set(k, true)); render(); };
    const closeAll = el("button", "linkbtn", "Tout replier"); closeAll.type = "button";
    closeAll.onclick = () => { curKeys.forEach(k => foldState.set(k, false)); render(); };
    const pdf = el("button", "linkbtn", "🖨️ PDF"); pdf.type = "button"; pdf.onclick = ouvrirPdf;
    const pl = el("button", "linkbtn", "📣 Places libres"); pl.type = "button"; pl.onclick = partagerPlacesLibres;
    const an = el("button", "linkbtn", "🗓️ Année"); an.type = "button"; an.onclick = () => ouvrirAnnee();
    bar.append(pl, an, pdf, openAll, closeAll);
    list.append(bar);
  }

  // ---------- l'année en un coup d'œil : un carré par jour, plus foncé quand il y a beaucoup d'examens ----------
  let anneeCur = null;
  function ouvrirAnnee(y) { anneeCur = y || new Date().getFullYear(); drawAnnee(); $("anneeOverlay").hidden = false; $("anneeOverlay").querySelector(".sheet").scrollTop = 0; }
  function fermerAnnee() { $("anneeOverlay").hidden = true; }
  function drawAnnee() {
    const y = anneeCur, today = todayStr(), pre = y + "-";
    const parJour = new Map();
    modeRows.forEach(r => { if (!r.date.startsWith(pre)) return; const j = parJour.get(r.date) || { n: 0, libres: 0 }; j.n++; if (noName(r)) j.libres++; parJour.set(r.date, j); });
    const total = [...parJour.values()].reduce((a, j) => a + j.n, 0);
    const mot = mode === "B" ? "date" + (total > 1 ? "s" : "") + " B" : "examen" + (total > 1 ? "s" : "");
    $("anneeTitre").textContent = String(y);
    $("anneeSous").textContent = total + " " + mot + " · " + parJour.size + " jour" + (parJour.size > 1 ? "s" : "") + " d'examen";
    $("anneePrev").setAttribute("aria-label", "Année " + (y - 1)); $("anneeNext").setAttribute("aria-label", "Année " + (y + 1));
    const niveau = (n) => n >= 6 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : n >= 1 ? 1 : 0;
    const box = $("anneeGrille"); box.replaceChildren();
    for (let m = 0; m < 12; m++) {
      const mois = el("div", "amois");
      const nbMois = [...parJour.entries()].filter(([k]) => +k.slice(5, 7) === m + 1).reduce((a, [, j]) => a + j.n, 0);
      const h = el("div", "amois-h"); h.append(el("b", null, MONTHS_FULL[m]), el("span", null, nbMois ? String(nbMois) : "—"));
      const g = el("div", "amois-g");
      ["L", "M", "M", "J", "V", "S", "D"].forEach(x => g.append(el("i", null, x)));
      const premier = (new Date(y, m, 1).getDay() + 6) % 7, nbJ = new Date(y, m + 1, 0).getDate();
      for (let k = 0; k < premier; k++) g.append(el("span", "vide"));
      for (let d = 1; d <= nbJ; d++) {
        const iso = pre + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0"), j = parJour.get(iso);
        const c = el(j ? "button" : "span", "aj n" + niveau(j ? j.n : 0) + (j && j.libres ? " libre" : "") + (iso === today ? " auj" : ""));
        if (j) {
          c.type = "button";
          c.setAttribute("aria-label", d + " " + MONTHS_FULL[m].toLowerCase() + " : " + j.n + " " + (j.n > 1 ? "examens" : "examen") + (j.libres ? ", " + j.libres + " place" + (j.libres > 1 ? "s" : "") + " libre" + (j.libres > 1 ? "s" : "") : ""));
          c.onclick = () => { fermerAnnee(); ouvrirJour(iso); };
        }
        g.append(c);
      }
      mois.append(h, g); box.append(mois);
    }
  }
  $("anneeClose").onclick = fermerAnnee;
  $("anneePrev").onclick = () => { anneeCur--; drawAnnee(); };
  $("anneeNext").onclick = () => { anneeCur++; drawAnnee(); };
  $("anneeOverlay").addEventListener("click", (e) => { if (e.target === $("anneeOverlay")) fermerAnnee(); });

  // ---------- envoyer le planning d'une date (WhatsApp, SMS…) ----------
  function texteDate(date, items) {
    const d = parse(date), jour = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][d.getDay()];
    const lignes = ["📅 " + (mode === "B" ? "Dates B" : "Examens") + " du " + jour + " " + d.getDate() + " " + MONTHS_LONG[d.getMonth()] + " " + d.getFullYear()];
    const parLieu = new Map();
    items.forEach(r => { const l = r.lieu || "Lieu à définir"; if (!parLieu.has(l)) parLieu.set(l, []); parLieu.get(l).push(r); });
    parLieu.forEach((list, lieu) => {
      lignes.push("", "📍 " + lieu);
      list.slice().sort((a, b) => (a.accompagnateur || "").localeCompare(b.accompagnateur || "") || nameOf(a).localeCompare(nameOf(b)))
        .forEach(r => lignes.push("• " + nameOf(r) + " — " + (r.accompagnateur || "accompagnateur à définir") + (r.commentaire ? " (" + r.commentaire + ")" : "")));
    });
    lignes.push("", items.length + " élève" + (items.length > 1 ? "s" : ""));
    return lignes.join("\n");
  }
  async function partagerDate(date, items) {
    const txt = texteDate(date, items);
    if (navigator.share) { try { await navigator.share({ text: txt }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(txt); toast("Liste copiée : collez-la dans WhatsApp ✓"); }
    catch (e) { $("shareText").value = txt; $("shareOverlay").hidden = false; $("shareText").select(); }
  }

  // ---------- message « places libres » prêt à envoyer ----------
  function textePlacesLibres() {
    const today = todayStr(), libres = allRows.filter(r => inMode(r) && r.date >= today && noName(r)).sort((a, b) => a.date.localeCompare(b.date) || (a.lieu || "").localeCompare(b.lieu || ""));
    if (!libres.length) return null;
    const par = new Map(); libres.forEach(r => { const k = r.date + "|" + (r.lieu || ""); par.set(k, (par.get(k) || 0) + 1); });
    const lignes = ["📣 Places libres " + (mode === "B" ? "(dates B) " : "") + "à l'examen :"];
    par.forEach((n, k) => {
      const [date, lieu] = k.split("|"), d = parse(date);
      lignes.push("• " + DAYS_FULL[d.getDay()].replace(/^./, c => c.toUpperCase()) + " " + d.getDate() + " " + MONTHS_LONG[d.getMonth()] + " — " + (lieu || "lieu à définir") + (n > 1 ? " (" + n + " places)" : ""));
    });
    lignes.push("", "Total : " + libres.length + " place" + (libres.length > 1 ? "s" : "") + ". Prévenez-moi si un élève est disponible 🙂");
    return lignes.join("\n");
  }
  async function partagerPlacesLibres() {
    const txt = textePlacesLibres();
    if (!txt) { toast("Aucune place libre à venir 👍"); return; }
    if (navigator.share) { try { await navigator.share({ text: txt }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(txt); toast("Places libres copiées : collez-les dans WhatsApp ✓"); }
    catch (e) { $("shareText").value = txt; $("shareOverlay").hidden = false; $("shareText").select(); }
  }

  // ---------- export PDF (impression) ----------
  function ouvrirPdf() {
    const months = [...new Set(rows.map(r => r.date.slice(0, 7)))].sort();
    const sel = $("pdfMonth"); sel.replaceChildren();
    const o0 = el("option", null, "Tous les examens à venir"); o0.value = "next"; sel.append(o0);
    months.slice().reverse().forEach(k => { const [y, m] = k.split("-").map(Number); const o = el("option", null, MONTHS_FULL[m - 1] + " " + y); o.value = k; sel.append(o); });
    const cur = todayStr().slice(0, 7); if (months.includes(cur)) sel.value = cur;
    $("pdfOverlay").hidden = false;
  }
  function imprimer() {
    const k = $("pdfMonth").value, today = todayStr();
    const items = rows.filter(r => k === "next" ? r.date >= today : r.date.slice(0, 7) === k).sort((a, b) => a.date.localeCompare(b.date) || nameOf(a).localeCompare(nameOf(b)));
    const area = $("printArea"); area.replaceChildren();
    let titre = (mode === "B" ? "Dates B" : "Dates d'examen") + " — ";
    if (k === "next") titre += "à venir"; else { const [y, m] = k.split("-").map(Number); titre += MONTHS_FULL[m - 1] + " " + y; }
    if (accFiltre) titre += " — " + (accFiltre === "__none" ? "sans accompagnateur" : accFiltre);
    area.append(el("h1", null, titre));
    const pays = mode === "B" ? PAYS_B : PAYS;
    area.append(el("p", null, items.length + " élève(s) · " + items.filter(r => r.payeS !== true).length + " à payer (S)" + (encaisse(items) ? " · " + euros(encaisse(items)) + " encaissés" : "") + " · édité le " + shortDate(today)));
    const t = el("table"), th = el("tr");
    ["Date", "Élève", "Accompagnateur", "Lieu"].concat(pays.map(([l]) => l), ["Résultat", "Commentaire"]).forEach(h => th.append(el("th", null, h)));
    t.append(th);
    items.forEach(r => {
      const tr = el("tr"), d = parse(r.date);
      tr.append(el("td", null, DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()]), el("td", null, nameOf(r)), el("td", null, r.accompagnateur || "—"), el("td", null, r.lieu || "—"));
      pays.forEach(([, f]) => tr.append(el("td", r[f] === true ? "ok" : "ko", (r[f] === true ? "✓" : "✗") + (montant(r, f) ? " " + euros(montant(r, f)) : ""))));
      tr.append(el("td", null, r.resultat === "reussi" ? "Réussi" : r.resultat === "echec" ? "Échec" : ""), el("td", null, r.commentaire || ""));
      t.append(tr);
    });
    area.append(t);
    if (!items.length) area.append(el("p", null, "Aucun examen pour cette période."));
    $("pdfOverlay").hidden = true;
    setTimeout(() => window.print(), 50);
  }

  // ---------- vue « Calendrier » ----------
  let calMonth = "", calDay = "";
  const MONTHS_LONG = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  function renderCal(list, today) {
    if (!calMonth) calMonth = today.slice(0, 7);
    const [y, m] = calMonth.split("-").map(Number);
    const by = new Map();
    rows.forEach(r => { if (r.date.slice(0, 7) === calMonth) { if (!by.has(r.date)) by.set(r.date, []); by.get(r.date).push(r); } });
    const box = el("section", "cal");
    const head = el("div", "cal-head");
    const prev = el("button", "calnav", "‹"); prev.type = "button"; prev.setAttribute("aria-label", "Mois précédent");
    const next = el("button", "calnav", "›"); next.type = "button"; next.setAttribute("aria-label", "Mois suivant");
    const shift = (n) => { const d = new Date(y, m - 1 + n, 1); calMonth = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); calDay = ""; render(); };
    prev.onclick = () => shift(-1); next.onclick = () => shift(1);
    const tt = el("div", "cal-title"); tt.append(el("b", null, MONTHS_FULL[m - 1] + " " + y));
    const nMonth = [...by.values()].reduce((n, a) => n + a.length, 0);
    tt.append(el("span", null, nMonth ? nMonth + " " + (mode === "B" ? (nMonth > 1 ? "dates B" : "date B") : (nMonth > 1 ? "examens" : "examen")) : "Aucun examen"));
    head.append(prev, tt, next);
    if (calMonth !== today.slice(0, 7)) { const t = el("button", "linkbtn cal-today", "Aujourd'hui"); t.type = "button"; t.onclick = () => { calMonth = today.slice(0, 7); calDay = ""; render(); }; head.append(t); }
    box.append(head);
    const grid = el("div", "cal-grid");
    ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].forEach(d => grid.append(el("div", "cal-dow", d)));
    const first = new Date(y, m - 1, 1), offset = (first.getDay() + 6) % 7, nb = new Date(y, m, 0).getDate();
    for (let i = 0; i < offset; i++) grid.append(el("div", "cal-cell blank"));
    for (let d = 1; d <= nb; d++) {
      const key = calMonth + "-" + String(d).padStart(2, "0");
      const items = by.get(key) || [];
      const c = el("button", "cal-cell" + (items.length ? " has" : "") + (key === today ? " today" : "") + (key === calDay ? " sel" : "") + (key < today ? " past" : ""));
      c.type = "button";
      c.append(el("span", "cal-n", String(d)));
      if (items.length) {
        c.append(el("span", "cal-count", items.length + (items.length > 1 ? " élèves" : " élève")));
        const dots = el("span", "cal-dots");
        if (items.some(r => r.payeS !== true)) dots.append(el("i", "dot ko"));
        if (items.some(incomplet)) dots.append(el("i", "dot tbd"));
        if (items.some(r => r.resultat === "echec")) dots.append(el("i", "dot ko2"));
        c.append(dots);
        c.setAttribute("aria-label", d + " " + MONTHS_LONG[m - 1] + " : " + items.length + " élève(s)");
      } else c.setAttribute("aria-label", d + " " + MONTHS_LONG[m - 1]);
      c.onclick = () => { calDay = calDay === key ? "" : key; render(); };
      grid.append(c);
    }
    box.append(grid);
    const lg = el("p", "cal-legend");
    lg.append(el("i", "dot ko"), " S pas encore payé   ", el("i", "dot tbd"), " à compléter");
    box.append(lg);
    list.append(box);
    if (calDay && calDay.slice(0, 7) === calMonth) {
      const items = (by.get(calDay) || []).slice().sort((a, b) => (a.eleve || "").localeCompare(b.eleve || ""));
      const d = parse(calDay), jour = DAYS[d.getDay()];
      const sec = el("section", "cal-day");
      const h = el("div", "cal-day-head");
      h.append(el("b", null, jour.charAt(0).toUpperCase() + jour.slice(1) + " " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear()));
      if (canWrite) {
        const add = el("button", "linkbtn", "＋ Ajouter ce jour-là"); add.type = "button";
        add.onclick = () => { openSheet(null); $("date").value = calDay; };
        h.append(add);
      }
      sec.append(h);
      if (!items.length) sec.append(el("p", "hint", "Aucun examen ce jour-là."));
      const wrapc = el("div", "dcards"); items.forEach(r => wrapc.append(card(r, r.date < today))); sec.append(wrapc);
      list.append(sec);
    } else list.append(el("p", "hint cal-hint", "Touchez un jour pour voir les élèves."));
  }

  // ---------- vue « Par date » : chaque date se déplie / se replie ----------
  function dateBox(date, items, today, def, asCards) {
    const d = parse(date);
    const det = track(el("details", "datebox" + (date < today ? " past" : "") + (asCards ? " cards" : "")), "d" + date, def);
    const sum = el("summary");
    const left = el("div", "dleft");
    const jour = DAYS[d.getDay()];
    left.append(el("b", null, jour.charAt(0).toUpperCase() + jour.slice(1) + " " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear()));
    const lieux = [...new Set(items.map(x => x.lieu).filter(Boolean))];
    if (lieux.length) left.append(el("span", "dinfo", "📍 " + lieux.join(", ")));
    const right = el("div", "dright");
    right.append(el("span", "dcount", items.length + " élève" + (items.length > 1 ? "s" : "")));
    if (date >= today) { const n = daysUntil(date); right.append(el("span", "pill nextp", n === 0 ? "Aujourd'hui" : n === 1 ? "Demain" : "J-" + n)); }
    const unpaid = items.filter(r => r.payeS !== true).length; // élèves dont le paiement S n'est pas fait
    if (unpaid) right.append(el("span", "pill res-ko", unpaid + " élève" + (unpaid > 1 ? "s" : "") + " à payer"));
    const inc = items.filter(incomplet).length;
    if (inc) right.append(el("span", "pill tbdp", inc + " à compléter"));
    const share = el("button", "sharebtn", "📤 Envoyer"); share.type = "button";
    share.setAttribute("aria-label", "Envoyer la liste des élèves de cette date");
    share.onclick = (e) => { e.preventDefault(); e.stopPropagation(); partagerDate(date, items); };
    right.append(share);
    sum.append(left, right, el("span", "chev", "▾"));
    det.append(sum);
    if (asCards) { const wrapc = el("div", "dcards"); items.forEach(r => wrapc.append(card(r, r.date < today))); det.append(wrapc); }
    else { const ul = el("div", "mrows"); items.forEach(r => ul.append(mrowEl(r, today, false))); det.append(ul); }
    return det;
  }
  function renderDates(list, today) {
    if (!rows.length) { const e = el("div", "empty"); e.append(el("div", "big", "📅"), el("p", null, "Aucune date pour l'instant.")); list.append(e); return; }
    const by = new Map();
    rows.slice().sort((a, b) => a.date.localeCompare(b.date) || (a.eleve || "").localeCompare(b.eleve || "")).forEach(r => { if (!by.has(r.date)) by.set(r.date, []); by.get(r.date).push(r); });
    const dates = [...by.keys()];
    const next = dates.filter(d => d >= today), past = dates.filter(d => d < today).reverse();
    foldTools(list);
    next.forEach((d, i) => list.append(dateBox(d, by.get(d), today, i === 0)));
    if (!next.length) list.append(el("p", "hint", "Aucune date à venir."));
    if (past.length) {
      const pd = el("details", "past-months");
      pd.append(el("summary", null, "Dates passées (" + past.length + ")"));
      past.forEach(d => pd.append(dateBox(d, by.get(d), today, false)));
      list.append(pd);
    }
  }

  // ---------- recherche d'un élève (dans les 2 carnets) ----------
  function renderSearch(list, today) {
    const q = norm($("search").value);
    const found = allRows.filter(r => norm(r.eleve).includes(q));
    if (!found.length) {
      const e = el("div", "empty"); e.append(el("div", "big", "🔍"), el("p", null, "Aucun élève trouvé pour « " + $("search").value.trim() + " »."));
      list.append(e); return;
    }
    const groups = new Map();
    found.forEach(r => { const k = norm(r.eleve); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
    [...groups.values()].sort((a, b) => a[0].eleve.localeCompare(b[0].eleve)).forEach(items => {
      items.sort((a, b) => a.date.localeCompare(b.date));
      const box = el("section", "month");
      const head = el("div", "month-head");
      head.append(el("h2", null, items[0].eleve));
      const stats = el("div", "month-stats");
      const nR = items.filter(x => x.resultat === "reussi").length, nE = items.filter(x => x.resultat === "echec").length;
      const next = items.find(x => x.date >= today);
      if (next) { const n = daysUntil(next.date); stats.append(el("span", "pill nextp", n === 0 ? "Examen aujourd'hui" : n === 1 ? "Examen demain" : "Prochain dans " + n + " j")); }
      if (nR) stats.append(el("span", "pill res-ok", nR + " réussi" + (nR > 1 ? "s" : "")));
      if (nE) stats.append(el("span", "pill res-ko", nE + " échec" + (nE > 1 ? "s" : "")));
      if (!next && !nR && !nE) stats.append(el("span", "pill", "Aucun examen à venir"));
      head.append(stats);
      box.append(head);
      const ul = el("div", "mrows search-list");
      items.forEach(r => {
        const row = mrowEl(r, today, true, null);
        const sub = row.querySelector(".msub");
        sub.prepend(el("span", "kind" + (r.type === "B" ? " b" : ""), r.type === "B" ? "Date B" : "Examen"));
        if (r.resultat) sub.append(el("span", r.resultat === "reussi" ? "okline" : "koline", r.resultat === "reussi" ? "✓ Réussi" : "✗ Échec"));
        else if (r.date >= today) { const n = daysUntil(r.date); sub.append(el("span", "nextline", n === 0 ? "Aujourd'hui" : n === 1 ? "Demain" : "Dans " + n + " jours")); }
        else sub.append(el("span", "tbd", "Résultat non noté"));
        ul.append(row);
      });
      box.append(ul);
      list.append(box);
    });
  }

  // ---------- vue « À repasser » (échecs) ----------
  const norm = (t) => (t || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
  // Un échec est « reprogrammé » si le même élève a un examen plus tard dans le même carnet.
  function relance(r) {
    if (noName(r)) return null;
    const n = norm(r.eleve);
    return rows.filter(x => x.id !== r.id && x.date > r.date && norm(x.eleve) === n).sort((a, b) => a.date.localeCompare(b.date))[0] || null;
  }
  function echecsAFaire() { return rows.filter(r => r.resultat === "echec" && !relance(r)); }
  function updateRedoTab() {
    const n = echecsAFaire().length;
    $("tabRedo").textContent = "À repasser" + (n ? " (" + n + ")" : "");
    $("tabRedo").classList.toggle("alert", n > 0);
  }
  function renderRedo(list, today) {
    const echecs = rows.filter(r => r.resultat === "echec").sort((a, b) => a.date.localeCompare(b.date));
    const todo = echecs.filter(r => !relance(r)), done = echecs.filter(r => relance(r));
    const box = el("section", "month");
    const head = el("div", "month-head");
    head.append(el("h2", null, "À repasser"), el("span", "pill " + (todo.length ? "res-ko" : "res-ok"), todo.length ? todo.length + " à reprogrammer" : "Personne à reprogrammer ✓"));
    box.append(head);
    if (!echecs.length) box.append(el("p", "hint", "Quand vous cochez « ✗ Échec » sur un examen, l'élève apparaît ici pour reprogrammer son passage."));
    const ul = el("div", "mrows redo-list");
    todo.forEach(r => {
      const row = mrowEl(r, today, true, null);
      const nb = rows.filter(x => x.resultat === "echec" && norm(x.eleve) === norm(r.eleve) && !noName(r)).length;
      if (nb > 1) row.querySelector(".msub").append(el("span", "tbd", nb + " échecs"));
      const btn = el("button", "redobtn", "📅 Reprogrammer");
      btn.type = "button"; btn.disabled = !canWrite;
      btn.onclick = (e) => { e.stopPropagation(); reprogrammer(r); };
      row.querySelector(".mdots").replaceWith(btn);
      ul.append(row);
    });
    box.append(ul);
    list.append(box);
    if (done.length) {
      const d = el("details", "past-months");
      d.append(el("summary", null, "Déjà reprogrammés (" + done.length + ")"));
      const ul2 = el("div", "mrows");
      done.slice().reverse().forEach(r => {
        const row = mrowEl(r, today, true, null);
        const nx = relance(r), dd = parse(nx.date);
        row.querySelector(".msub").append(el("span", "okline", "→ repasse le " + dd.getDate() + " " + MONTHS[dd.getMonth()] + " " + dd.getFullYear()));
        ul2.append(row);
      });
      d.append(ul2);
      list.append(d);
    }
  }
  function reprogrammer(r) {
    openSheet(null);
    $("eleve").value = r.eleve || "";
    selAcc = r.accompagnateur || ""; selLieu = r.lieu || "";
    drawChips();
    const d = parse(r.date);
    $("commentaire").value = "Repassage (échec du " + d.getDate() + " " + MONTHS[d.getMonth()] + ")";
    $("sheetTitle").textContent = "Repassage de " + nameOf(r);
    $("placesField").hidden = true;
    setTimeout(() => $("date").focus(), 50);
  }

  // ---------- vue « Paiements en attente » ----------
  function renderPay(list, today) {
    foldTools(list);
    const pays = mode === "B" ? PAYS_B : PAYS;
    let total = 0;
    pays.forEach(([lbl, f]) => {
      const items = rows.filter(r => r[f] !== true).sort((a, b) => a.date.localeCompare(b.date));
      total += items.length;
      const box = el("section", "month");
      const head = el("div", "month-head");
      const title = el("h2"); title.append(el("span", "paybadge", lbl), "Paiement " + lbl);
      const stats = el("div", "month-stats");
      stats.append(el("span", "pill " + (items.length ? "wait" : "ok"), items.length ? items.length + " en attente" : "Tout payé ✓"));
      const enc = rows.reduce((t, r) => t + (r[f] === true ? montant(r, f) : 0), 0);
      if (enc) stats.append(el("span", "pill money", "💶 " + euros(enc) + " encaissés"));
      const late = items.filter(r => r.date < today).length;
      if (late) stats.append(el("span", "pill tbdp", late + " examen" + (late > 1 ? "s" : "") + " déjà passé" + (late > 1 ? "s" : "")));
      head.append(title, stats);
      box.append(head);
      if (items.length) {
        const ul = el("div", "mrows");
        items.forEach(r => ul.append(mrowEl(r, today, true, null, f)));
        box.append(ul);
      }
      list.append(fold(box, "p" + lbl, true));
    });
    if (!rows.length) { list.replaceChildren(); const e = el("div", "empty"); e.append(el("div", "big", "💶"), el("p", null, "Aucun examen pour l'instant.")); list.append(e); }
  }

  // ---------- vue « Par accompagnateur » ----------
  // Taux de réussite : examens avec un résultat noté (réussi / échec)
  function taux(items) {
    const ok = items.filter(r => r.resultat === "reussi").length, ko = items.filter(r => r.resultat === "echec").length, n = ok + ko;
    return n ? { ok, ko, n, pct: Math.round(ok * 100 / n) } : null;
  }
  // ---------- délai moyen d'attente (entre l'ajout dans l'appli et le jour de l'examen) ----------
  function creeDate(r) {
    const c = r.creeLe; if (!c) return null;
    let d = null;
    if (typeof c.toDate === "function") d = c.toDate();
    else if (typeof c.seconds === "number") d = new Date(c.seconds * 1000);
    else if (typeof c === "string" && !isNaN(Date.parse(c))) d = new Date(c);
    if (!d || isNaN(d)) return null;
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function attente(items) {
    const j = items.map(r => { const c = creeDate(r); return c ? Math.round((parse(r.date) - parse(c)) / 86400000) : null; }).filter(x => x !== null && x >= 0 && x <= 400);
    return j.length ? { moy: Math.round(j.reduce((a, b) => a + b, 0) / j.length), n: j.length, min: Math.min(...j), max: Math.max(...j) } : null;
  }
  const jours = (n) => n + " jour" + (n > 1 ? "s" : "");
  function boxAttente(groups) {
    const lignes = groups.map(([n, items]) => [n, attente(items)]).filter(([, a]) => a).sort((a, b) => a[1].moy - b[1].moy);
    const box = el("section", "month rank attente");
    const head = el("div", "month-head");
    head.append(el("h2", null, "⏳ Délai moyen d'attente"));
    const glob = attente(rows); if (glob) head.append(el("span", "pill nextp", "Global : " + jours(glob.moy)));
    box.append(head);
    box.append(el("p", "hint", "Nombre de jours entre le moment où la date est ajoutée dans l'appli et le jour de l'examen."));
    if (!lignes.length) { box.append(el("p", "hint", "Pas encore assez d'examens pour calculer le délai.")); return box; }
    const max = Math.max(...lignes.map(([, a]) => a.moy), 1);
    lignes.forEach(([n, a], i) => {
      const line = el("div", "rankline");
      const nom = el("span", "rankname"); nom.append(el("b", null, (i === 0 ? "⚡ " : "") + "📍 "), n);
      const bar = el("span", "rankbar"); const fill = el("i", "wait"); fill.style.width = Math.max(4, Math.round(a.moy * 100 / max)) + "%"; bar.append(fill);
      line.append(nom, bar, el("span", "rankpct", jours(a.moy)), el("span", "rankn", "de " + a.min + " à " + jours(a.max) + " · " + a.n + " examen" + (a.n > 1 ? "s" : "")));
      box.append(line);
    });
    return box;
  }
  // Classement (centres ou accompagnateurs) par taux de réussite, avec une barre
  function classement(groups, parLieu) {
    const lignes = groups.map(([n, items]) => [n, taux(items)]).filter(([, t]) => t).sort((a, b) => b[1].pct - a[1].pct || b[1].n - a[1].n);
    const box = el("section", "month rank");
    const head = el("div", "month-head");
    head.append(el("h2", null, parLieu ? "🏆 Réussite par centre" : "🏆 Réussite par accompagnateur"));
    const glob = taux(rows); if (glob) head.append(el("span", "pill nextp", "Global : " + glob.pct + " % (" + glob.ok + "/" + glob.n + ")"));
    box.append(head);
    if (!lignes.length) { box.append(el("p", "hint", "Le classement apparaîtra dès que vous aurez noté des résultats (✓ Réussi / ✗ Échec).")); return box; }
    lignes.forEach(([n, t], i) => {
      const line = el("div", "rankline");
      const nom = el("span", "rankname"); nom.append(el("b", null, (i === 0 ? "🥇 " : i === 1 ? "🥈 " : i === 2 ? "🥉 " : "") + (parLieu ? "📍 " : "")), n);
      const bar = el("span", "rankbar"); const fill = el("i", t.pct >= 60 ? "ok" : t.pct >= 40 ? "mid" : "ko"); fill.style.width = t.pct + "%"; bar.append(fill);
      line.append(nom, bar, el("span", "rankpct", t.pct + " %"), el("span", "rankn", t.ok + (t.ok > 1 ? " réussis" : " réussi") + " · " + t.ko + (t.ko > 1 ? " échecs" : " échec")));
      box.append(line);
    });
    return box;
  }
  function renderAccs(list, today, parLieu) {
    if (rows.length) foldTools(list);
    if (!rows.length) {
      const e = el("div", "empty"); e.append(el("div", "big", parLieu ? "📍" : "👥"), el("p", null, "Aucun examen pour l'instant."));
      list.append(e); return;
    }
    const champ = parLieu ? "lieu" : "accompagnateur";
    const names = (parLieu ? LIEUX : accsSorted()).slice();
    rows.forEach(r => { if (r[champ] && !names.includes(r[champ])) names.push(r[champ]); });
    const groups = names.map(n => [n, rows.filter(r => r[champ] === n)]);
    const sans = rows.filter(r => !(r[champ] && r[champ].trim()));
    if (sans.length) groups.push(["", sans]);
    if (parLieu) { list.append(classement(groups.filter(([n]) => n), parLieu)); list.append(boxAttente(groups.filter(([n]) => n))); }
    groups.forEach(([name, items]) => {
      const next = items.filter(r => r.date >= today).sort((a, b) => a.date.localeCompare(b.date));
      const past = items.filter(r => r.date < today).sort((a, b) => b.date.localeCompare(a.date));
      const box = el("section", "month acc-box");
      const head = el("div", "month-head");
      const title = el("h2");
      if (name) { if (parLieu) title.append("📍 " + name); else title.append(avatar(name), name); }
      else title.append(el("span", "tbd", parLieu ? "📍 Lieu à définir" : "👤 À définir"));
      const stats = el("div", "month-stats");
      if (!parLieu && name) stats.append(el("span", "pill nextp", items.length + " au total"));
      if (!parLieu && name) { const fb = el("button", "pill fichebtn", "👤 Fiche"); fb.type = "button"; fb.onclick = (e) => { e.preventDefault(); e.stopPropagation(); ouvrirFiche(name); }; stats.append(fb); }
      if (parLieu && name) { const fb = el("button", "pill fichebtn", "🏢 Fiche centre"); fb.type = "button"; fb.onclick = (e) => { e.preventDefault(); e.stopPropagation(); ouvrirCentre(name); }; stats.append(fb); }
      stats.append(el("span", "pill", next.length ? next.length + " à venir" : "Aucun à venir"));
      const at = parLieu ? attente(items) : null; if (at) stats.append(el("span", "pill nextp", "⏳ " + jours(at.moy) + " d'attente en moyenne"));
      const tx = parLieu ? taux(items) : null; if (tx) stats.append(el("span", "pill " + (tx.pct >= 60 ? "res-ok" : tx.pct >= 40 ? "tbdp" : "res-ko"), "🎯 " + tx.pct + " % de réussite (" + tx.ok + "/" + tx.n + ")"));
      if (past.length) stats.append(el("span", "pill", past.length + " passé" + (past.length > 1 ? "s" : "")));
      head.append(title, stats);
      box.append(head);
      if (next.length) {
        const ul = el("div", "mrows");
        appendByMonth(ul, next, today, parLieu);
        box.append(ul);
      }
      if (past.length) {
        const d = el("details", "acc-past");
        d.append(el("summary", null, "Voir les examens passés (" + past.length + ")"));
        const ul = el("div", "mrows");
        appendByMonth(ul, past, today, parLieu);
        d.append(ul);
        box.append(d);
      }
      list.append(fold(box, (parLieu ? "l" : "a") + name, true));
    });
  }

  function card(r, isPast) {
    const c = el("article", "card" + (isPast ? " past" : ""));
    const d = parse(r.date);
    const top = el("div", "top");
    const day = el("div", "day");
    day.append(el("div", "m", DAYS[d.getDay()]), el("div", "n", String(d.getDate())), el("div", "m", MONTHS[d.getMonth()]));
    const who = el("div", "who");
    const nr = el("div", "name-row");
    nr.append(el("span", "name" + (noName(r) ? " tbd" : ""), nameOf(r)));
    if (!isPast && doublons(r).length) nr.append(el("span", "pill dup", "⚠️ inscrit " + (doublons(r).length + 1) + " fois"));
    if (!isPast && absence(r.accompagnateur, r.date)) { const pa = el("span", "pill absp", "🙅 " + r.accompagnateur + " absent(e)"); pa.title = absTxt(absence(r.accompagnateur, r.date)); nr.append(pa); }
    if (!isPast) {
      const n = daysUntil(r.date);
      nr.append(el("span", "count" + (n === 0 ? " today" : n <= 3 ? " hot" : ""), n === 0 ? "Aujourd'hui !" : n === 1 ? "Demain" : "J-" + n));
    }
    const tags = el("div", "tags");
    if (r.accompagnateur) { const t = el("button", "acclink"); t.type = "button"; t.title = "Voir la fiche de " + r.accompagnateur; t.append(avatar(r.accompagnateur), r.accompagnateur); t.onclick = (e) => { e.stopPropagation(); ouvrirFiche(r.accompagnateur); }; tags.append(t); } else tags.append(el("span", "tbd", "👤 Accompagnateur à définir"));
    if (r.lieu) { const lb = el("button", "lieulink", "📍 " + r.lieu); lb.type = "button"; lb.title = "Voir la fiche du centre " + r.lieu; lb.onclick = (e) => { e.stopPropagation(); ouvrirCentre(r.lieu); }; tags.append(lb); }
    if (telOk(r.telephone)) tags.append(lienTel(r.telephone, "tellink"));
    who.append(nr, tags);
    top.append(day, who);
    c.append(top);
    if (typeof r.commentaire === "string" && r.commentaire.trim()) c.append(el("div", "note", "💬 " + r.commentaire));
    const pays = el("div", "pays" + (r.type === "B" ? " one" : ""));
    paysOf(r).forEach(([lbl, field]) => {
      const paid = r[field] === true;
      const b = el("button", "pay" + (paid ? " paid" : ""));
      b.type = "button";
      const pd = r[field + "Date"];
      b.append(el("span", "lbl", lbl), el("span", "st", paid ? "✓ Payé" : "Pas payé"));
      const mt = montant(r, field);
      if (paid && (isDate(pd) || mt)) b.append(el("span", "when", [isDate(pd) ? "le " + shortDate(pd) : "", mt ? euros(mt) : ""].filter(Boolean).join(" · ")));
      else if (!paid && mt) b.append(el("span", "when", euros(mt)));
      b.setAttribute("aria-pressed", paid ? "true" : "false");
      b.disabled = !canWrite;
      b.onclick = (e) => { e.stopPropagation(); togglePay(r, field); };
      pays.append(b);
    });
    c.append(el("div", "pays-title", "Paiements"), pays);
    // Résultat de l'examen
    const res = el("div", "res");
    [["reussi", "✓ Réussi"], ["echec", "✗ Échec"]].forEach(([v, txt]) => {
      const b = el("button", "resbtn " + v + (r.resultat === v ? " on" : ""), txt);
      b.type = "button"; b.disabled = !canWrite;
      b.setAttribute("aria-pressed", r.resultat === v ? "true" : "false");
      b.onclick = (e) => { e.stopPropagation(); setResultat(r, r.resultat === v ? null : v); };
      res.append(b);
    });
    c.append(el("div", "pays-title res-title", "Résultat"), res);
    if (canWrite && verrouille(r)) c.append(el("div", "lockline", "🔒 Mois terminé : paiements et résultat modifiables, le reste est verrouillé"));
    if (canWrite && !verrouille(r)) {
      const mv = el("button", "movebtn", "⇄ Déplacer / échanger la date"); mv.type = "button";
      mv.onclick = (e) => { e.stopPropagation(); openMove(r); };
      c.append(mv);
    }
    if (canWrite) { c.tabIndex = 0; c.onclick = () => { if (!c._glisse) openSheet(r); }; c.onkeydown = (e) => { if (e.key === "Enter" && e.target === c) openSheet(r); }; }
    if (canWrite && r.date <= todayStr()) glisser(c, r);
    return c;
  }

  // Geste rapide sur une carte (examen passé ou du jour) : glisser à droite = Réussi, à gauche = Échec.
  // Glisser de nouveau dans le même sens efface le résultat. Le défilement vertical reste normal.
  function glisser(c, r) {
    const SEUIL = 90;
    let x0 = 0, y0 = 0, dx = 0, id = null, actif = false;
    c.classList.add("swipeable");
    const fin = (valider) => {
      if (actif) {
        c.style.transform = ""; c.classList.remove("swiping", "sw-ok", "sw-ko", "sw-ready");
        if (valider && Math.abs(dx) >= SEUIL) {
          const v = dx > 0 ? "reussi" : "echec";
          if (navigator.vibrate) navigator.vibrate(15);
          setResultat(r, r.resultat === v ? null : v);
        }
        c._glisse = true; setTimeout(() => { c._glisse = false; }, 350);
      }
      id = null; actif = false; dx = 0;
    };
    c.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" || e.target.closest("button, input, select, textarea, a")) return;
      x0 = e.clientX; y0 = e.clientY; dx = 0; id = e.pointerId; actif = false;
    });
    c.addEventListener("pointermove", (e) => {
      if (id !== e.pointerId) return;
      const ddx = e.clientX - x0, ddy = e.clientY - y0;
      if (!actif) {
        if (Math.abs(ddy) > 10 && Math.abs(ddy) > Math.abs(ddx)) { id = null; return; }
        if (Math.abs(ddx) < 14) return;
        actif = true; c.classList.add("swiping");
        try { c.setPointerCapture(e.pointerId); } catch (_) {}
      }
      dx = Math.max(-160, Math.min(160, ddx));
      c.style.transform = "translateX(" + dx + "px) rotate(" + (dx / 80) + "deg)";
      c.classList.toggle("sw-ok", dx > 0); c.classList.toggle("sw-ko", dx < 0);
      c.classList.toggle("sw-ready", Math.abs(dx) >= SEUIL);
    });
    c.addEventListener("pointerup", () => fin(true));
    c.addEventListener("pointercancel", () => fin(false));
  }

  async function setResultat(r, v) {
    try {
      await col.doc(r.id).update({ resultat: v ? v : firebase.firestore.FieldValue.delete() });
      if (v === "reussi") { confetti(); toast("Bravo " + nameOf(r) + " ! 🎉"); } else if (v === "echec") toast("Échec noté"); else toast("Résultat effacé");
    } catch (e) { toast("Le résultat n'a pas pu être enregistré"); }
  }
  // Montants (€) de chaque paiement
  const montant = (r, field) => { const v = r["montant" + field.slice(-1)]; return typeof v === "number" && v > 0 ? v : 0; };
  const euros = (n) => (Math.round(n * 100) / 100).toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " €";
  const encaisse = (list) => list.reduce((t, r) => t + paysOf(r).reduce((u, [, f]) => u + (r[f] === true ? montant(r, f) : 0), 0), 0);
  const busy = new Set();
  // Cocher / décocher un paiement. On n'attend pas la réponse du serveur pour pouvoir
  // recliquer tout de suite (annuler une erreur) : l'écran se met à jour immédiatement.
  function togglePay(r, field) {
    const key = r.id + field; if (busy.has(key)) return;
    busy.add(key); setTimeout(() => busy.delete(key), 350); // évite seulement le double-tap
    const cur = (allRows.find(x => x.id === r.id) || r)[field] === true;
    const nowPaid = !cur;
    col.doc(r.id).update({ [field]: nowPaid, [field + "Date"]: nowPaid ? todayStr() : null })
      .catch(() => toast("Le paiement n'a pas pu être enregistré"));
    if (nowPaid) {
      const rr = allRows.find(x => x.id === r.id) || r;
      if (paysOf(rr).every(([, f]) => f === field || rr[f] === true)) { confetti(); toast("Tout est payé pour " + nameOf(rr) + " 🎉"); }
      else toast("Paiement " + field.slice(-1) + " noté ✓");
    } else toast("Paiement " + field.slice(-1) + " annulé");
  }

  function renderChips(boxId, options, selected, onPick, withAvatar) {
    const box = $(boxId); box.replaceChildren();
    const opts = options.slice(); if (selected && !opts.includes(selected)) opts.push(selected);
    opts.forEach(o => {
      const b = el("button", "chip" + (withAvatar ? "" : " plain")); b.type = "button";
      if (withAvatar) b.append(avatar(o));
      b.append(withAvatar ? o : "📍 " + o);
      b.setAttribute("aria-pressed", o === selected ? "true" : "false");
      b.dataset.v = o;
      b.onclick = () => onPick(o);
      box.append(b);
    });
  }
  function drawChips() {
    renderChips("accChips", accsSorted(), selAcc, (v) => { selAcc = selAcc === v ? "" : v; drawChips(); }, true);
    renderChips("lieuChips", LIEUX, selLieu, (v) => { selLieu = v; drawChips(); }, false);
    if (canWrite) {
      addChip("accChips", "accs", "Nouvel accompagnateur", (v) => { selAcc = v; });
      addChip("lieuChips", "lieux", "Nouveau lieu", (v) => { selLieu = v; });
    }
    const dt = $("date").value;
    $("accChips").querySelectorAll("[data-v]").forEach(b => { if (absence(b.dataset.v, dt)) { b.classList.add("absent"); b.title = "Absent(e) ce jour-là"; b.append(el("span", "abs-ic", " 🙅")); } });
    majAbsence();
  }
  // Petit bouton « ＋ » à la fin des choix : ajoute un accompagnateur ou un lieu à la liste
  function addChip(boxId, champ, ph, onAdded) {
    const box = $(boxId);
    const b = el("button", "chip plain addchip", "＋ Ajouter"); b.type = "button";
    b.onclick = () => {
      const f = el("span", "addform");
      const inp = el("input"); inp.placeholder = ph; inp.maxLength = 40; inp.setAttribute("aria-label", ph);
      const ok = el("button", "chip plain okchip", "OK"); ok.type = "button";
      const go = async () => { const v = await ajouterListe(champ, inp.value); if (v) { onAdded(v); drawChips(); } };
      ok.onclick = go;
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } if (e.key === "Escape") drawChips(); });
      f.append(inp, ok);
      b.replaceWith(f); inp.focus();
    };
    box.append(b);
  }
  // ---------- sauvegardes ----------
  // Une sauvegarde = un document « sauvegardes/<date-heure> » contenant tous les examens et les listes (texte JSON)
  let restoreArmed = "", backups = [];
  const cleanDoc = (r) => { const o = {}; for (const k in r) { const v = r[k]; if (k === "id") continue; if (v && typeof v === "object" && typeof v.toDate === "function") o[k] = v.toDate().toISOString(); else o[k] = v; } return o; };
  async function sauvegarder(par) {
    try {
      const snap = await col.get();
      const examens = snap.docs.map(d => ({ id: d.id, data: cleanDoc(d.data()) }));
      const now = new Date(), id = now.toISOString().slice(0, 19).replace(/[:T]/g, "-");
      await fs.collection("sauvegardes").doc(id).set({ quand: now.toISOString(), par: par + ((auth.currentUser && auth.currentUser.email) ? " · " + auth.currentUser.email : ""), nb: examens.length, donnees: JSON.stringify({ examens, listes: { accs: ACCS, lieux: LIEUX } }) });
      toast("Sauvegarde faite ✓ (" + examens.length + " examens)");
      return true;
    } catch (e) { toast(/permission/i.test(e.code + " " + e.message) ? "Publiez d'abord les nouvelles règles Firebase" : "La sauvegarde a échoué"); return false; }
  }
  async function chargerSauvegardes() {
    const box = $("backupList"); box.replaceChildren(el("p", "hint", "Chargement…"));
    try {
      const snap = await fs.collection("sauvegardes").orderBy("quand", "desc").limit(20).get();
      backups = snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
      drawSauvegardes();
    } catch (e) { box.replaceChildren(el("p", "hint", /permission/i.test(e.code + " " + e.message) ? "Publiez les nouvelles règles Firebase pour voir les sauvegardes." : "Impossible de charger les sauvegardes.")); }
  }
  function drawSauvegardes() {
    const box = $("backupList"); box.replaceChildren();
    if (!backups.length) { box.append(el("p", "hint", "Aucune sauvegarde pour l'instant.")); return; }
    backups.forEach(b => {
      const d = new Date(b.quand);
      const line = el("div", "bkline");
      const info = el("div", "bkinfo");
      info.append(el("b", null, d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) + " à " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })), el("span", null, (b.nb || 0) + " examens · " + (b.par || "")));
      const btns = el("div", "bkbtns");
      const csv = el("button", null, "⬇️ Excel"); csv.type = "button"; csv.onclick = () => telecharger(b, "csv");
      const js = el("button", null, "⬇️ Complet"); js.type = "button"; js.onclick = () => telecharger(b, "json");
      const armed = restoreArmed === b.id;
      const rs = el("button", armed ? "sure" : null, armed ? "Confirmer ↩️" : "↩️ Restaurer"); rs.type = "button";
      rs.onclick = () => { if (!armed) { restoreArmed = b.id; drawSauvegardes(); } else restaurer(b); };
      btns.append(csv, js, rs);
      line.append(info, btns);
      box.append(line);
    });
    box.append(el("p", "hint", "« Restaurer » remet les examens exactement comme à cette date. Une sauvegarde de l'état actuel est faite juste avant, au cas où."));
  }
  function telecharger(b, fmt) {
    let contenu, type, nom = "examens-" + b.id.slice(0, 10);
    if (fmt === "json") { contenu = b.donnees; type = "application/json"; nom += ".json"; }
    else {
      const { examens } = JSON.parse(b.donnees);
      const cols = ["date", "eleve", "accompagnateur", "lieu", "type", "payeW", "montantW", "payeB", "montantB", "payeS", "montantS", "resultat", "commentaire", "telephone"];
      const esc = (v) => { v = v === undefined || v === null ? "" : v === true ? "oui" : v === false ? "non" : String(v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      const lignes = [cols.join(";")].concat(examens.map(e => cols.map(c => esc(c === "type" ? (e.data.type === "B" ? "Date B" : "Examen") : e.data[c])).join(";")));
      contenu = "\ufeff" + lignes.join("\r\n"); type = "text/csv;charset=utf-8"; nom += ".csv";
    }
    const url = URL.createObjectURL(new Blob([contenu], { type }));
    const a = document.createElement("a"); a.href = url; a.download = nom; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  async function restaurer(b) {
    restoreArmed = "";
    try {
      const { examens, listes } = JSON.parse(b.donnees);
      if (!(await sauvegarder("avant restauration"))) return;
      const keep = new Set(examens.map(e => e.id));
      const cur = await col.get();
      const ops = [];
      cur.docs.forEach(d => { if (!keep.has(d.id)) ops.push(["del", d.id]); });
      examens.forEach(e => { const data = Object.assign({}, e.data); delete data.creeLe; delete data.modifieLe; ops.push(["set", e.id, data]); });
      for (let i = 0; i < ops.length; i += 400) {
        const batch = fs.batch();
        ops.slice(i, i + 400).forEach(([t, id, data]) => t === "del" ? batch.delete(col.doc(id)) : batch.set(col.doc(id), data));
        await batch.commit();
      }
      if (listes && Array.isArray(listes.accs) && Array.isArray(listes.lieux) && listes.accs.length && listes.lieux.length) await saveListes(listes.accs, listes.lieux);
      toast("Examens restaurés ✓ (" + examens.length + ")");
      chargerSauvegardes();
    } catch (e) { toast("La restauration a échoué"); drawSauvegardes(); }
  }

  // ---------- listes d'accompagnateurs et de lieux (modifiables dans l'appli) ----------
  const cleanName = (t) => (t || "").replace(/\s+/g, " ").trim().slice(0, 40);
  async function saveListes(accs, lieux) {
    if (!listesRef) return false;
    try { await listesRef.set({ accs, lieux }); return true; }
    catch (e) { toast(/permission/i.test(e.code + " " + e.message) ? "Publiez d'abord les nouvelles règles Firebase" : "Enregistrement impossible"); return false; }
  }
  async function ajouterListe(champ, val) {
    const v = cleanName(val); if (!v) return null;
    const list = champ === "accs" ? ACCS : LIEUX;
    const exist = list.find(x => norm(x) === norm(v));
    if (exist) return exist;
    if (list.length >= 40) { toast("Liste pleine (40 maximum)"); return null; }
    const accs = champ === "accs" ? ACCS.concat(v) : ACCS.slice(), lieux = champ === "lieux" ? LIEUX.concat(v) : LIEUX.slice();
    if (await saveListes(accs, lieux)) { ACCS = accs; LIEUX = lieux; toast((champ === "accs" ? "Accompagnateur" : "Lieu") + " ajouté ✓"); drawAccTabs(); return v; }
    return null;
  }
  let listeArmed = "";
  async function retirerListe(champ, v) {
    const key = champ + "|" + v;
    if (listeArmed !== key) { listeArmed = key; drawListes(); return; }
    listeArmed = "";
    const accs = champ === "accs" ? ACCS.filter(x => x !== v) : ACCS.slice(), lieux = champ === "lieux" ? LIEUX.filter(x => x !== v) : LIEUX.slice();
    if (!accs.length || !lieux.length) { toast("Gardez au moins un nom dans chaque liste"); drawListes(); return; }
    if (await saveListes(accs, lieux)) { ACCS = accs; LIEUX = lieux; toast("Retiré de la liste"); drawAccTabs(); render(); }
    drawListes();
  }
  function drawListes() {
    [["accs", "listeAccs", ACCS, "Nouvel accompagnateur"], ["lieux", "listeLieux", LIEUX, "Nouveau lieu"]].forEach(([champ, id, list, ph]) => {
      const box = $(id); box.replaceChildren();
      list.forEach(v => {
        const n = rows.concat().length, used = allRows.filter(r => (champ === "accs" ? r.accompagnateur : r.lieu) === v).length;
        const line = el("div", "lline");
        const name = el("span", "lname"); if (champ === "accs") name.append(avatar(v)); name.append(champ === "lieux" ? "📍 " + v : v);
        line.append(name, el("span", "lused", used ? used + " examen" + (used > 1 ? "s" : "") : ""));
        if (champ === "lieux") { const fb = el("button", "pill fichebtn", "🏢 Fiche"); fb.type = "button"; fb.onclick = () => ouvrirCentre(v); line.append(fb); }
        const armed = listeArmed === champ + "|" + v;
        const del = el("button", "ldel" + (armed ? " sure" : ""), armed ? "Retirer ?" : "×"); del.type = "button";
        del.setAttribute("aria-label", "Retirer " + v);
        del.onclick = () => retirerListe(champ, v);
        line.append(del);
        box.append(line);
      });
      const f = el("div", "ladd");
      const inp = el("input"); inp.placeholder = ph; inp.maxLength = 40; inp.setAttribute("aria-label", ph);
      const ok = el("button", "btn main", "Ajouter"); ok.type = "button";
      const go = async () => { if (await ajouterListe(champ, inp.value)) { inp.value = ""; drawListes(); } };
      ok.onclick = go; inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
      f.append(inp, ok); box.append(f);
    });
  }
  // ---------- déplacer / échanger une date (comme sur RdvPermis) ----------
  let moveRow = null, moveLieu = "", swapArmed = "";
  function openMove(r) {
    moveRow = r; moveLieu = r.lieu || ""; swapArmed = "";
    $("overlay").hidden = true;
    const d = parse(r.date);
    $("moveTitle").textContent = "Déplacer " + nameOf(r);
    $("moveFrom").textContent = "Actuellement : " + DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear() + (r.lieu ? " · " + r.lieu : "");
    $("moveDate").value = r.date;
    $("moveMsg").textContent = "";
    drawMove();
    $("moveOverlay").hidden = false;
  }
  function closeMove() { $("moveOverlay").hidden = true; moveRow = null; }
  function shiftDate(iso, n) { const d = parse(iso); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function drawMove() {
    const r = moveRow; if (!r) return;
    renderChips("moveLieux", LIEUX, moveLieu, (v) => { moveLieu = v; drawMove(); }, false);
    // Élèves avec qui échanger : même carnet, à partir d'aujourd'hui, autre date ou autre lieu
    const today = todayStr();
    const others = allRows.filter(x => inMode(x) && x.id !== r.id && x.date >= today && (x.date !== r.date || (x.lieu || "") !== (r.lieu || "")))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.eleve || "").localeCompare(b.eleve || ""));
    const box = $("swapList"); box.replaceChildren();
    if (!others.length) box.append(el("p", "hint", "Aucun autre examen à venir pour échanger."));
    others.forEach(x => {
      const d = parse(x.date);
      const line = el("div", "swapline");
      const info = el("div", "swapinfo");
      info.append(el("b", null, nameOf(x)), el("span", null, DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + (x.lieu ? " · " + x.lieu : "") + (x.accompagnateur ? " · " + x.accompagnateur : "")));
      const armed = swapArmed === x.id;
      const b = el("button", "swapbtn" + (armed ? " sure" : ""), armed ? "Confirmer ⇄" : "⇄ Échanger"); b.type = "button";
      b.onclick = () => { if (!armed) { swapArmed = x.id; drawMove(); } else echanger(r, x); };
      line.append(info, b);
      box.append(line);
    });
  }
  async function deplacer() {
    const r = moveRow; if (!r) return;
    const nd = $("moveDate").value;
    if (!isDate(nd)) { $("moveMsg").textContent = "Choisissez une date."; return; }
    if (nd === r.date && moveLieu === (r.lieu || "")) { closeMove(); return; }
    try {
      await col.doc(r.id).update({ date: nd, lieu: moveLieu, modifieLe: firebase.firestore.FieldValue.serverTimestamp() });
      const d = parse(nd); toast(nameOf(r) + " déplacé(e) au " + d.getDate() + " " + MONTHS[d.getMonth()] + " ✓");
      closeMove();
    } catch (e) { $("moveMsg").textContent = "Le déplacement n'a pas pu être enregistré. Réessayez."; }
  }
  // Échange : les deux élèves échangent leur date et leur lieu
  async function echanger(a, b) {
    try {
      const batch = fs.batch(), ts = firebase.firestore.FieldValue.serverTimestamp();
      batch.update(col.doc(a.id), { date: b.date, lieu: b.lieu || "", modifieLe: ts });
      batch.update(col.doc(b.id), { date: a.date, lieu: a.lieu || "", modifieLe: ts });
      await batch.commit();
      toast(nameOf(a) + " ⇄ " + nameOf(b) + " : dates échangées ✓");
      closeMove();
    } catch (e) { $("moveMsg").textContent = "L'échange n'a pas pu être enregistré. Réessayez."; swapArmed = ""; drawMove(); }
  }
  $("moveCancel").onclick = closeMove;
  $("moveOverlay").addEventListener("click", (e) => { if (e.target === $("moveOverlay")) closeMove(); });
  $("moveSave").onclick = deplacer;
  $("moveMinus").onclick = () => { $("moveDate").value = shiftDate($("moveDate").value || moveRow.date, -1); };
  $("movePlus").onclick = () => { $("moveDate").value = shiftDate($("moveDate").value || moveRow.date, 1); };
  $("moveBtn").onclick = () => { if (sheetRow) openMove(sheetRow); };

  // ---------- fiche accompagnateur ----------
  let ficheNom = null;
  function ouvrirFiche(nom) { duoSeul("ficheOverlay"); ficheNom = nom; drawFiche(); $("ficheOverlay").hidden = false; $("ficheOverlay").querySelector(".sheet").scrollTop = 0; }
  function fermerFiche() { $("ficheOverlay").hidden = true; ficheNom = null; }
  function ligneFiche(r) {
    const d = parse(r.date);
    const line = el("div", "fline");
    line.append(el("span", "fdate", DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? " " + d.getFullYear() : "")),
      el("span", "fname" + (noName(r) ? " tbd" : ""), nameOf(r)), el("span", "flieu", r.lieu ? "📍 " + r.lieu : ""));
    if (canWrite) { line.tabIndex = 0; line.onclick = () => { fermerFiche(); openSheet(r); }; }
    return line;
  }
  function texteFiche(nom, next) {
    const lignes = ["📋 Planning de " + nom + (mode === "B" ? " (dates B)" : "") + " :"];
    next.forEach(r => { const d = parse(r.date); lignes.push("• " + DAYS_FULL[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + " — " + (r.lieu || "lieu à définir") + " — " + nameOf(r)); });
    if (!next.length) lignes.push("Aucun examen à venir.");
    return lignes.join("\n");
  }
  function drawFiche() {
    const nom = ficheNom; if (!nom) return;
    const box = $("ficheBody"); box.replaceChildren();
    const today = todayStr(), mois = today.slice(0, 7);
    const items = modeRows.filter(r => r.accompagnateur === nom);
    const next = items.filter(r => r.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    const past = items.filter(r => r.date < today).sort((a, b) => b.date.localeCompare(a.date));
    const t = $("ficheTitle"); t.replaceChildren(avatar(nom), " " + nom);
    const stats = el("div", "month-stats");
    stats.append(el("span", "pill nextp", items.length + " au total"), el("span", "pill", next.length + " à venir"), el("span", "pill", items.filter(r => r.date.slice(0, 7) === mois).length + " ce mois-ci"), el("span", "pill", past.length + " passé" + (past.length > 1 ? "s" : "")));
    box.append(stats);
    // centres habituels
    const cpt = {}; items.forEach(r => { if (r.lieu) cpt[r.lieu] = (cpt[r.lieu] || 0) + 1; });
    const centres = Object.entries(cpt).sort((a, b) => b[1] - a[1]);
    const fc = el("div", "field"); fc.append(el("span", null, "Centres habituels"));
    const cc = el("div", "fcentres");
    if (!centres.length) cc.append(el("p", "hint", "Pas encore de centre."));
    centres.forEach(([l, n]) => cc.append(el("span", "pill", "📍 " + l + " · " + n)));
    fc.append(cc); box.append(fc);
    // absences
    const abs = INDISPOS.filter(a => a.acc === nom && a.au >= today);
    const fa = el("div", "field"); fa.append(el("span", null, "Absences"));
    if (!abs.length) fa.append(el("p", "hint", "Aucune absence prévue."));
    abs.forEach(a => fa.append(el("div", "fabs", "🙅 " + (a.du === a.au ? dateTxtA(a.du) : dateTxtA(a.du) + " → " + dateTxtA(a.au)) + (a.motif ? " · " + a.motif : ""))));
    box.append(fa);
    // à venir
    const fn = el("div", "field"); fn.append(el("span", null, "Examens à venir (" + next.length + ")"));
    if (!next.length) fn.append(el("p", "hint", "Aucun examen à venir."));
    next.forEach(r => fn.append(ligneFiche(r)));
    box.append(fn);
    // passés
    const fp = el("div", "field"); fp.append(el("span", null, "Derniers examens passés"));
    if (!past.length) fp.append(el("p", "hint", "Aucun examen passé."));
    past.slice(0, 10).forEach(r => fp.append(ligneFiche(r)));
    if (past.length > 10) fp.append(el("p", "hint", "… et " + (past.length - 10) + " autres plus anciens."));
    box.append(fp);
    $("ficheShare").onclick = async () => {
      const txt = texteFiche(nom, next);
      if (navigator.share) { try { await navigator.share({ text: txt }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
      try { await navigator.clipboard.writeText(txt); toast("Planning copié : collez-le dans WhatsApp ✓"); }
      catch (e) { $("shareText").value = txt; $("shareOverlay").hidden = false; $("shareText").select(); }
    };
  }
  $("ficheClose").onclick = fermerFiche;
  $("ficheOverlay").addEventListener("click", (e) => { if (e.target === $("ficheOverlay")) fermerFiche(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("ficheOverlay").hidden) fermerFiche(); });

  // ---------- fiche centre d'examen (adresse, portail, parking, contact, consignes) ----------
  let CENTRES = {}, centreNom = null, centreEdit = false;
  const CHAMPS_CENTRE = [["adresse", "📍 Adresse", "Ex. : 12 rue de la République, 93000 Bobigny", 200], ["portail", "🔑 Code du portail / accès", "Ex. : 1234B, entrée par la rue arrière", 120], ["parking", "🅿️ Parking", "Ex. : se garer sur le côté, pas devant l'entrée", 200], ["contact", "📞 Contact", "Ex. : accueil 01 23 45 67 89", 120], ["consignes", "📝 Consignes", "Ex. : arriver 15 min avant, pièce d'identité originale", 400]];
  function ouvrirCentre(nom) { duoSeul("centreOverlay"); centreNom = nom; centreEdit = false; drawCentre(); $("centreOverlay").hidden = false; $("centreOverlay").querySelector(".sheet").scrollTop = 0; }
  function fermerCentre() { $("centreOverlay").hidden = true; centreNom = null; centreEdit = false; }
  function drawCentre() {
    const nom = centreNom; if (!nom) return;
    const f = (CENTRES && typeof CENTRES[nom] === "object" && CENTRES[nom]) || {};
    $("centreTitle").textContent = "🏢 " + nom;
    const box = $("centreBody"); box.replaceChildren();
    const today = todayStr(), items = allRows.filter(r => r.lieu === nom);
    const next = items.filter(r => r.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    const stats = el("div", "month-stats");
    stats.append(el("span", "pill nextp", next.length + " à venir"), el("span", "pill", items.length + " au total"));
    const ok = items.filter(r => r.resultat === "reussi").length, ko = items.filter(r => r.resultat === "echec").length;
    if (ok + ko) stats.append(el("span", "pill", "✓ " + Math.round(ok * 100 / (ok + ko)) + " % de réussite"));
    box.append(stats);
    if (centreEdit) {
      CHAMPS_CENTRE.forEach(([k, lbl, ph, max]) => {
        const lab = el("label", "field"); lab.append(el("span", null, lbl));
        const inp = el(k === "portail" || k === "contact" ? "input" : "textarea"); inp.id = "centre_" + k; inp.placeholder = ph; inp.maxLength = max; inp.value = typeof f[k] === "string" ? f[k] : ""; if (inp.tagName === "TEXTAREA") inp.rows = k === "consignes" ? 3 : 2;
        lab.append(inp); box.append(lab);
      });
      $("centreEditBtn").hidden = false; $("centreEditBtn").textContent = "💾 Enregistrer"; $("centreEditBtn").onclick = sauverCentre;
      $("centreClose").textContent = "Annuler"; $("centreClose").onclick = () => { centreEdit = false; drawCentre(); };
      return;
    }
    const vide = CHAMPS_CENTRE.every(([k]) => !(typeof f[k] === "string" && f[k].trim()));
    if (vide) box.append(el("p", "hint", "Aucune information pour ce centre. Touchez « Modifier » pour ajouter l'adresse, le code du portail, le parking…"));
    CHAMPS_CENTRE.forEach(([k, lbl]) => {
      const v = typeof f[k] === "string" ? f[k].trim() : ""; if (!v) return;
      const d = el("div", "cinfo"); d.append(el("span", "clbl", lbl), el("div", "cval", v));
      if (k === "adresse") { const a = el("a", "pill fichebtn", "🗺️ Itinéraire"); a.href = "https://maps.apple.com/?daddr=" + encodeURIComponent(v); a.target = "_blank"; a.rel = "noopener"; d.append(a); }
      if (k === "contact") { const tel = (v.match(/(?:\+33|0)[1-9](?:[ .-]?\d{2}){4}/) || [])[0]; if (tel) { const a = el("a", "pill fichebtn", "📞 Appeler"); a.href = "tel:" + tel.replace(/[ .-]/g, ""); d.append(a); } }
      box.append(d);
    });
    const fn = el("div", "field"); fn.append(el("span", null, "Prochains examens ici (" + next.length + ")"));
    if (!next.length) fn.append(el("p", "hint", "Aucun examen à venir dans ce centre."));
    next.slice(0, 8).forEach(r => { const line = ligneFiche(r); if (canWrite) line.onclick = () => { fermerCentre(); openSheet(r); }; fn.append(line); });
    if (next.length > 8) fn.append(el("p", "hint", "… et " + (next.length - 8) + " autres."));
    box.append(fn);
    $("centreEditBtn").hidden = !canWrite;
    $("centreEditBtn").textContent = "✏️ Modifier"; $("centreEditBtn").onclick = () => { centreEdit = true; drawCentre(); };
    $("centreClose").textContent = "Fermer"; $("centreClose").onclick = fermerCentre;
  }
  async function sauverCentre() {
    const nom = centreNom; if (!nom || !centresRef) return;
    const fiche = {};
    CHAMPS_CENTRE.forEach(([k, , , max]) => { const v = $("centre_" + k).value.trim().slice(0, max); if (v) fiche[k] = v; });
    const tout = Object.assign({}, CENTRES);
    if (Object.keys(fiche).length) tout[nom] = fiche; else delete tout[nom];
    if (Object.keys(tout).length > 40) { toast("Trop de centres enregistrés"); return; }
    try { await centresRef.set({ fiches: tout }); CENTRES = tout; centreEdit = false; drawCentre(); toast("Fiche du centre enregistrée ✓"); }
    catch (e) { toast("Pas enregistré : il faut publier les nouvelles règles Firebase"); }
  }
  $("centreOverlay").addEventListener("click", (e) => { if (e.target === $("centreOverlay")) fermerCentre(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("centreOverlay").hidden) fermerCentre(); });

  // ---------- liens directs (widget, Notion) : #exam=<id> ouvre la fiche, #nouveau[=AAAA-MM-JJ] ouvre un nouvel examen ----------
  let lienAttente = /^#(exam=|nouveau|dicte=)/.test(location.hash) ? location.hash : "";
  function ouvrirLien(h) {
    if (!canWrite) return false;
    const m = h.match(/^#exam=([A-Za-z0-9_-]{1,64})$/), n = h.match(/^#nouveau(?:=(\d{4}-\d{2}-\d{2}))?$/), dic = h.match(/^#dicte=(.{1,900})$/);
    if (!m && !n && !dic) return false;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    if (m) {
      const r = allRows.find(x => x.id === m[1]);
      if (!r) { toast("Cet examen n'existe plus"); return true; }
      if (mode !== (r.type === "B" ? "B" : "exam") && $(r.type === "B" ? "modeB" : "modeExam")) $(r.type === "B" ? "modeB" : "modeExam").click();
      openSheet(r);
    } else if (dic) {
      // « Dis Siri, nouvel examen » : la phrase dictée remplit la fiche, on vérifie puis on touche « Ajouter »
      let txt = ""; try { txt = decodeURIComponent(dic[1].replace(/\+/g, " ")); } catch (e) { txt = dic[1]; }
      txt = txt.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 300);
      if (mode === "B" && $("modeExam")) $("modeExam").click();
      openSheet(null);
      if (txt) { $("voiceText").value = txt; appliquerPhrase(txt); toast("Vérifiez la fiche, puis touchez « Ajouter »"); }
      return true;
    } else {
      if (mode === "B" && $("modeExam")) $("modeExam").click();
      openSheet(null); if (n[1]) $("date").value = n[1];
    }
    setTimeout(() => { const e = $("eleve"); if (e && !e.value) { try { e.focus(); } catch (x) {} } }, 250);
    return true;
  }
  window.addEventListener("hashchange", () => { if (loaded) ouvrirLien(location.hash); else lienAttente = location.hash; });

  // ---------- raccourci Siri : « Dis Siri, prochains examens » ----------
  const SIRI_URL = location.origin + location.pathname + "?siri=1";
  let siriAttente = /[?&]siri=1\b/.test(location.search);
  if (siriAttente) { try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {} }
  function prochainsSiri() {
    const today = todayStr();
    return allRows.filter(r => r.type !== "B" && r.date >= today).sort((a, b) => a.date.localeCompare(b.date) || nameOf(a).localeCompare(nameOf(b))).slice(0, 3);
  }
  function quandDit(iso) {
    const dd = Math.round((parse(iso) - parse(todayStr())) / 86400000);
    return dd === 0 ? "aujourd'hui" : dd === 1 ? "demain" : longDate(iso);
  }
  function texteSiri(list) {
    if (!list.length) return "Aucun examen de prévu pour le moment.";
    return list.map((r, i) => (i === 0 ? "Prochain examen : " : "Ensuite : ") + quandDit(r.date) + (r.lieu ? ", à " + r.lieu : "") + ", " + (noName(r) ? "place libre, élève à définir" : r.eleve.trim()) + ".").join(" ");
  }
  function lireSiri(txt) {
    try {
      if (!("speechSynthesis" in window)) return false;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(txt); u.lang = "fr-FR"; u.rate = 1;
      const v = speechSynthesis.getVoices().find(x => /^fr/i.test(x.lang)); if (v) u.voice = v;
      speechSynthesis.speak(u); return true;
    } catch (e) { return false; }
  }
  function ouvrirSiri() {
    const list = prochainsSiri(), box = $("siriBody"); box.replaceChildren();
    if (!list.length) box.append(el("p", "hint", "Aucun examen de prévu pour le moment."));
    list.forEach(r => {
      const d = el("div", "siriline");
      d.append(el("span", "siriwhen", quandDit(r.date).replace(/^./, c => c.toUpperCase())), el("span", "fname" + (noName(r) ? " tbd" : ""), nameOf(r)), el("span", "flieu", r.lieu ? "📍 " + r.lieu : "Lieu à définir"));
      if (canWrite) { d.tabIndex = 0; d.onclick = () => { fermerSiri(); openSheet(r); }; }
      box.append(d);
    });
    $("siriOverlay").hidden = false;
    lireSiri(texteSiri(list));
  }
  function fermerSiri() { $("siriOverlay").hidden = true; try { speechSynthesis.cancel(); } catch (e) {} }
  $("siriLire").onclick = () => { if (!lireSiri(texteSiri(prochainsSiri()))) toast("La lecture à voix haute n'est pas disponible ici"); };
  $("siriClose").onclick = fermerSiri;
  $("siriOverlay").addEventListener("click", (e) => { if (e.target === $("siriOverlay")) fermerSiri(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("siriOverlay").hidden) fermerSiri(); });
  $("siriLien").textContent = SIRI_URL;
  const SIRI_AJOUT = location.origin + location.pathname + "#dicte=";
  $("siriAjoutLien").textContent = SIRI_AJOUT;
  $("siriAjoutCopier").onclick = async () => { try { await navigator.clipboard.writeText(SIRI_AJOUT); toast("Lien copié ✓ : collez-le dans le raccourci"); } catch (e) { toast("Copie impossible : recopiez le lien à la main"); } };
  $("siriCopier").onclick = async () => { try { await navigator.clipboard.writeText(SIRI_URL); toast("Lien copié ✓ : collez-le dans le raccourci"); } catch (e) { toast("Copie impossible : recopiez le lien à la main"); } };
  $("siriTester").onclick = () => { $("listesOverlay").hidden = true; ouvrirSiri(); };

  // ---------- accès moniteur : examens seulement (sans paiements, sans Dates B, sans accompagnateurs) ----------
  let MONITEURS = [], moniRef = null, unsubMoniList = null, vueRef = null, unsubVue = null, vueActuelle = null, vueTimer = null, unsubVueMoni = null;
  const mailOk = (m) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m);
  // Le moniteur ne voit que la semaine à venir (7 jours). On publie 3 jours de plus, pour que sa vue
  // reste complète même si l'appli n'est pas ouverte chaque jour ; l'écran du moniteur coupe à 7 jours.
  const MONI_JOURS = 7;
  function isoPlus(n) { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function vueMoniteur() {
    const today = todayStr(), fin = isoPlus(MONI_JOURS + 3);
    return allRows.filter(r => r.type !== "B" && r.date >= today && r.date <= fin)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.lieu || "").localeCompare(b.lieu || "") || (noName(a) - noName(b)) || nameOf(a).localeCompare(nameOf(b)))
      .slice(0, 400).map(r => { const x = { d: r.date, e: (r.eleve || "").trim().slice(0, 80), l: (r.lieu || "").slice(0, 120) }; if (telOk(r.telephone) && !noName(r)) x.t = r.telephone.trim(); return x; });
  }
  function publierVueMoniteur() {
    clearTimeout(vueTimer);
    vueTimer = setTimeout(async () => {
      if (!vueRef || !loaded || !MONITEURS.length) return;
      const exams = vueMoniteur(), cle = JSON.stringify(exams);
      if (cle === vueActuelle) return;
      try { await vueRef.set({ maj: new Date().toISOString(), exams }); vueActuelle = cle; } catch (e) {}
    }, 1500);
  }
  function abonnerMoniteurs() {
    moniRef = fs.collection("reglages").doc("moniteurs");
    vueRef = fs.collection("vue_moniteur").doc("planning");
    unsubMoniList = moniRef.onSnapshot((d) => {
      const v = d.exists ? d.data() : null;
      MONITEURS = (v && Array.isArray(v.emails)) ? v.emails.filter(x => typeof x === "string") : [];
      if (!$("listesOverlay").hidden) drawMoniteurs();
      publierVueMoniteur();
    }, () => {});
    unsubVue = vueRef.onSnapshot((d) => { const v = d.exists ? d.data() : null; vueActuelle = v && Array.isArray(v.exams) ? JSON.stringify(v.exams) : null; publierVueMoniteur(); }, () => {});
  }
  function desabonnerMoniteurs() {
    [unsubMoniList, unsubVue, unsubVueMoni].forEach(f => { if (f) f(); });
    unsubMoniList = unsubVue = unsubVueMoni = null; MONITEURS = []; vueActuelle = null; clearTimeout(vueTimer);
    $("moniteur").hidden = true;
  }
  function drawMoniteurs() {
    const box = $("listeMoni"); box.replaceChildren();
    MONITEURS.forEach(m => {
      const line = el("div", "lline");
      line.append(el("span", "lname", "👨‍🏫 " + m), el("span", "lused", ""));
      const del = el("button", "ldel", "×"); del.type = "button"; del.setAttribute("aria-label", "Retirer l'accès de " + m);
      del.onclick = () => sauverMoniteurs(MONITEURS.filter(x => x !== m), "Accès retiré ✓");
      line.append(del); box.append(line);
    });
    const f = el("div", "ladd");
    const inp = el("input"); inp.type = "email"; inp.placeholder = "E-mail du moniteur"; inp.maxLength = 120; inp.setAttribute("aria-label", "E-mail du moniteur");
    const ok = el("button", "btn main", "Ajouter"); ok.type = "button";
    const go = async () => {
      const m = inp.value.trim().toLowerCase();
      if (!mailOk(m)) { toast("Entrez une adresse e-mail valide"); return; }
      const moi = ($("userMail").textContent || "").trim().toLowerCase();
      if (m === moi) { toast("C'est votre propre adresse : vous perdriez l'accès complet"); return; }
      if (MONITEURS.includes(m)) { toast("Ce moniteur a déjà accès"); return; }
      if (MONITEURS.length >= 20) { toast("20 moniteurs au maximum"); return; }
      if (await sauverMoniteurs(MONITEURS.concat(m), "Moniteur ajouté ✓")) inp.value = "";
    };
    ok.onclick = go; inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
    f.append(inp, ok); box.append(f);
  }
  async function sauverMoniteurs(liste, msg) {
    try { await moniRef.set({ emails: liste }); MONITEURS = liste; drawMoniteurs(); toast(msg); vueActuelle = null; publierVueMoniteur(); return true; }
    catch (e) { toast(/permission/i.test(String(e && (e.code + e.message))) ? "Publiez d'abord les nouvelles règles Firebase" : "Non enregistré, réessayez"); return false; }
  }
  // Connexions : chaque appareil qui se connecte est noté. Le robot envoie une notification pour chaque nouvel appareil.
  let unsubConn = null, CONNEXIONS = [], connDelArmed = "";
  function appareilId() {
    let id = "";
    try { id = localStorage.getItem("appareil_id") || ""; } catch (_) {}
    if (!/^[A-Za-z0-9]{16,32}$/.test(id)) {
      const a = new Uint8Array(12); crypto.getRandomValues(a);
      id = Array.from(a, b => "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 56]).join("") + "0000";
      try { localStorage.setItem("appareil_id", id); } catch (_) {}
    }
    return id;
  }
  function appareilNom() {
    const ua = navigator.userAgent || "";
    const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const sys = ipad ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "PC Windows" : /Macintosh/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "Appareil";
    const nav = /Edg\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "navigateur";
    const app = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone ? "appli installée" : nav;
    return (sys + " · " + app + " · n°" + appareilId().slice(0, 4).toUpperCase()).slice(0, 80);
  }
  async function noterConnexion(u) {
    if (!u || !u.uid || !fs) return;
    const cle = "connexion_notee_" + u.uid;
    let derniere = 0; try { derniere = +localStorage.getItem(cle) || 0; } catch (_) {}
    if (Date.now() - derniere < 3600000) return;           // au plus une fois par heure
    const ref = fs.collection("connexions").doc(appareilId() + "_" + u.uid.slice(0, 12));
    const now = firebase.firestore.FieldValue.serverTimestamp(), nom = appareilNom();
    try { await ref.update({ derniere: now, appareil: nom }); }
    catch (_) {
      try { await ref.set({ email: (u.email || "").toLowerCase(), appareil: nom, premiere: now, derniere: now, vu: false }); }
      catch (e) { return; }
    }
    try { localStorage.setItem(cle, String(Date.now())); } catch (_) {}
  }
  function abonnerConnexions() {
    unsubConn = fs.collection("connexions").orderBy("derniere", "desc").limit(30).onSnapshot((snap) => {
      CONNEXIONS = snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
      if (!$("listesOverlay").hidden) drawConnexions();
    }, () => {});
  }
  function desabonnerConnexions() { if (unsubConn) unsubConn(); unsubConn = null; CONNEXIONS = []; }
  function quandTs(ts) {
    const d = ts && typeof ts.toDate === "function" ? ts.toDate() : null;
    if (!d) return "à l'instant";
    return "le " + d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + " à " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }
  function drawConnexions() {
    const box = $("listeConn"); if (!box) return; box.replaceChildren();
    if (!CONNEXIONS.length) { box.append(el("p", "hint", "Aucune connexion notée pour l'instant.")); return; }
    const moi = appareilId();
    CONNEXIONS.forEach(c => {
      const line = el("div", "lline conn");
      const txt = el("span", "lname");
      const ici = c.id.startsWith(moi + "_");
      txt.append(el("b", null, (ici ? "📱 Cet appareil — " : "🔐 ") + (c.appareil || "Appareil")),
        el("small", null, (c.email || "") + " · 1re fois " + quandTs(c.premiere) + " · dernière " + quandTs(c.derniere)));
      line.append(txt);
      const del = el("button", "ldel", connDelArmed === c.id ? "Retirer ?" : "×"); del.type = "button";
      del.setAttribute("aria-label", "Retirer " + (c.appareil || "cet appareil") + " de la liste");
      del.onclick = async () => {
        if (connDelArmed !== c.id) { connDelArmed = c.id; drawConnexions(); return; }
        connDelArmed = "";
        try { await fs.collection("connexions").doc(c.id).delete(); toast("Retiré de la liste ✓"); } catch (_) { toast("Non retiré, réessayez"); }
      };
      line.append(del); box.append(line);
    });
  }
  // Ce que voit le moniteur
  function ouvrirVueMoniteur(u) {
    $("app").hidden = true; $("login").hidden = true; $("moniteur").hidden = false;
    $("moniMail").textContent = (u && u.email) || "";
    $("moniSummary").textContent = "Chargement…"; $("moniList").replaceChildren();
    unsubVueMoni = fs.collection("vue_moniteur").doc("planning").onSnapshot((d) => {
      const v = d.exists ? d.data() : null;
      drawVueMoniteur(v && Array.isArray(v.exams) ? v.exams : []);
    }, () => {
      if (unsubVueMoni) { unsubVueMoni(); unsubVueMoni = null; }
      $("moniteur").hidden = true; auth.signOut(); showLogin("Ce compte n'a pas accès aux dates d'examen.");
    });
  }
  let moniExams = [];
  const moniOpen = new Map();
  // Lien « appeler » pour un numéro de téléphone (fiche, carte, vue moniteur)
  function telOk(t) { return typeof t === "string" && /^\+?[0-9][0-9 .-]{5,19}$/.test(t.trim()); }
  function lienTel(t, cls, texte) {
    const a = el("a", cls, texte || "📞 " + t.trim()); a.href = "tel:" + t.replace(/[^0-9+]/g, "");
    a.setAttribute("aria-label", "Appeler le " + t.trim()); a.onclick = (e) => e.stopPropagation(); return a;
  }
  function moniCarte(x, today) {
    const r = { eleve: x.e, date: x.d, lieu: x.l };
    const c = el("article", "card"), d = parse(x.d);
    const top = el("div", "top"), day = el("div", "day");
    day.append(el("div", "m", DAYS[d.getDay()]), el("div", "n", String(d.getDate())), el("div", "m", MONTHS[d.getMonth()]));
    const who = el("div", "who"), nr = el("div", "name-row");
    nr.append(el("span", "name" + (noName(r) ? " tbd" : ""), noName(r) ? "🟡 Place libre · élève pas encore choisi" : r.eleve));
    const n = daysUntil(x.d);
    nr.append(el("span", "count" + (n === 0 ? " today" : n <= 3 ? " hot" : ""), n === 0 ? "Aujourd'hui !" : n === 1 ? "Demain" : "J-" + n));
    const tags = el("div", "tags");
    tags.append(x.l ? el("span", null, "📍 " + x.l) : el("span", "tbd", "📍 Lieu à définir"));
    who.append(nr, tags); top.append(day, who); c.append(top);
    if (telOk(x.t)) c.append(lienTel(x.t, "btn appel", "📞 Appeler " + (x.e.trim().split(/\s+/)[0] || "l'élève") + " · " + x.t.trim()));
    return c;
  }
  function drawVueMoniteur(exams) {
    if (exams) moniExams = exams;
    const today = todayStr(), fin = isoPlus(MONI_JOURS), tout = moniExams.filter(x => x && isDate(x.d) && x.d >= today && x.d <= fin && typeof x.e === "string");
    const q = norm($("moniSearch").value || ""); $("moniSearchClear").hidden = !q;
    const list = (q ? tout.filter(x => norm(x.e).includes(q)) : tout.slice()).sort((a, b) => a.d.localeCompare(b.d) || (!a.e.trim()) - (!b.e.trim()) || a.e.localeCompare(b.e));
    const libres = tout.filter(x => !x.e.trim()).length;
    $("moniSummary").textContent = tout.length ? tout.length + " examen" + (tout.length > 1 ? "s" : "") + " cette semaine" + (libres ? " · " + libres + " place" + (libres > 1 ? "s" : "") + " libre" + (libres > 1 ? "s" : "") : "") : "Aucun examen dans les 7 prochains jours.";
    const box = $("moniList"); box.replaceChildren();
    if (q && !list.length) { const e = el("div", "empty"); e.append(el("div", "big", "🔍"), el("p", null, "Aucun élève trouvé pour « " + $("moniSearch").value.trim() + " ».")); box.append(e); return; }
    if (!list.length) { const e = el("div", "empty"); e.append(el("div", "big", "📅"), el("p", null, "Aucun examen dans les 7 prochains jours.")); box.append(e); return; }
    const jours = new Map(); list.forEach(x => { if (!jours.has(x.d)) jours.set(x.d, []); jours.get(x.d).push(x); });
    const bar = el("div", "dtools");
    const ouvrir = (v) => { jours.forEach((_, k) => moniOpen.set(k, v)); drawVueMoniteur(); };
    const oa = el("button", "linkbtn", "Tout déplier"); oa.type = "button"; oa.onclick = () => ouvrir(true);
    const ca = el("button", "linkbtn", "Tout replier"); ca.type = "button"; ca.onclick = () => ouvrir(false);
    bar.append(oa, ca); box.append(bar);
    let premier = true;
    jours.forEach((items, k) => {
      const d = parse(k), jour = DAYS[d.getDay()];
      const det = el("details", "datebox cards");
      det.open = moniOpen.has(k) ? moniOpen.get(k) : (premier || !!q); premier = false;
      det.addEventListener("toggle", () => moniOpen.set(k, det.open));
      const sum = el("summary"), left = el("div", "dleft"), right = el("div", "dright");
      left.append(el("b", null, jour.charAt(0).toUpperCase() + jour.slice(1) + " " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear()));
      const lieux = [...new Set(items.map(x => x.l).filter(Boolean))];
      if (lieux.length) left.append(el("span", "dinfo", "📍 " + lieux.join(", ")));
      right.append(el("span", "dcount", items.length + " élève" + (items.length > 1 ? "s" : "")));
      const n = daysUntil(k);
      right.append(el("span", "pill nextp", n === 0 ? "Aujourd'hui" : n === 1 ? "Demain" : "J-" + n));
      const lib = items.filter(x => !x.e.trim()).length;
      if (lib) right.append(el("span", "pill tbdp", lib + " place" + (lib > 1 ? "s" : "") + " libre" + (lib > 1 ? "s" : "")));
      sum.append(left, right, el("span", "chev", "▾")); det.append(sum);
      const wrapc = el("div", "dcards"); items.forEach(x => wrapc.append(moniCarte(x, today))); det.append(wrapc);
      box.append(det);
    });
  }
  $("moniSearch").addEventListener("input", () => drawVueMoniteur());
  $("moniSearchClear").onclick = () => { $("moniSearch").value = ""; drawVueMoniteur(); $("moniSearch").focus(); };
  $("moniLogout").onclick = async () => { desabonnerMoniteurs(); await auth.signOut(); };

  // ---------- verrouillage des mois passés ----------
  const verrouOn = () => { try { return localStorage.getItem("verrou") !== "off"; } catch (e) { return true; } };
  const verrouille = (r) => !!r && verrouOn() && r.date < todayStr().slice(0, 7) + "-01";
  let sheetLocked = false;
  function setSheetLock(on) {
    sheetLocked = on;
    $("sheet").classList.toggle("locked", on);
    $("lockBar").hidden = !on;
    ["eleve", "telephone", "date", "commentaire", "montW", "montB", "montS"].forEach(id => { $(id).readOnly = on; });
    $("saveBtn").hidden = on;
    if (sheetRow) { $("delBtn").hidden = on; $("moveBtn").hidden = on; }
  }
  $("unlockBtn").onclick = () => { setSheetLock(false); toast("Déverrouillé pour cette modification 🔓"); };
  $("verrouChk").addEventListener("change", (e) => {
    try { localStorage.setItem("verrou", e.target.checked ? "on" : "off"); } catch (err) {}
    render();
  });

  // ---------- absences des accompagnateurs ----------
  let INDISPOS = [], absArmed = false, absDelArmed = "";
  function absence(acc, date) {
    if (!acc || !date) return null;
    return INDISPOS.find(a => a.acc === acc && a.du <= date && date <= a.au) || null;
  }
  const absPeriode = (a) => a.du === a.au ? "le " + dateTxtA(a.du) : "du " + dateTxtA(a.du) + " au " + dateTxtA(a.au);
  const dateTxtA = (iso) => { const d = parse(iso); return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()]; };
  const absTxt = (a) => a.acc + " est absent(e) " + absPeriode(a) + (a.motif ? " (" + a.motif + ")" : "");
  function majAbsence() {
    const a = absence(selAcc, $("date").value), box = $("absHint");
    box.hidden = !a; if (a) box.textContent = "🙅 " + absTxt(a);
    absArmed = false;
  }
  async function sauverAbsences(liste) {
    const t = todayStr();
    const propre = liste.filter(a => a.au >= t).sort((x, y) => x.du.localeCompare(y.du)).slice(0, 100);
    INDISPOS = propre; drawAbsences(); render();
    try { await absRef.set({ liste: propre }); return true; }
    catch (e) { toast(/permission/i.test(String(e && (e.code + e.message))) ? "Publiez les nouvelles règles Firebase pour les absences" : "Absence non enregistrée, réessayez"); return false; }
  }
  function drawAbsences() {
    const box = $("listeAbs"); if (!box) return; box.replaceChildren();
    const t = todayStr();
    const liste = INDISPOS.filter(a => a.au >= t);
    if (!liste.length) box.append(el("p", "hint", "Aucune absence prévue."));
    liste.forEach((a, i) => {
      const line = el("div", "lline");
      const name = el("span", "lname"); name.append(avatar(a.acc), a.acc);
      const key = a.acc + a.du + a.au;
      line.append(name, el("span", "lused", (a.du === a.au ? dateTxtA(a.du) : dateTxtA(a.du) + " → " + dateTxtA(a.au)) + (a.motif ? " · " + a.motif : "")));
      if (canWrite) {
        const armed = absDelArmed === key;
        const del = el("button", "ldel" + (armed ? " sure" : ""), armed ? "Retirer ?" : "×"); del.type = "button";
        del.setAttribute("aria-label", "Retirer l'absence de " + a.acc);
        del.onclick = async () => {
          if (absDelArmed !== key) { absDelArmed = key; drawAbsences(); return; }
          absDelArmed = "";
          if (await sauverAbsences(INDISPOS.filter(x => x !== a))) toast("Absence retirée");
        };
        line.append(del);
      }
      box.append(line);
    });
    if (!canWrite) return;
    const f = el("div", "absadd");
    const sel = el("select"); sel.setAttribute("aria-label", "Accompagnateur absent");
    ACCS.forEach(v => { const o = el("option", null, v); o.value = v; sel.append(o); });
    const du = el("input"); du.type = "date"; du.value = t; du.setAttribute("aria-label", "Absent à partir du");
    const au = el("input"); au.type = "date"; au.value = t; au.setAttribute("aria-label", "Absent jusqu'au");
    du.addEventListener("change", () => { if (!au.value || au.value < du.value) au.value = du.value; });
    const motif = el("input"); motif.maxLength = 40; motif.placeholder = "Motif (facultatif)"; motif.setAttribute("aria-label", "Motif");
    const ok = el("button", "btn main", "Ajouter l'absence"); ok.type = "button";
    const l1 = el("label", null); l1.append(el("span", null, "Du"), du);
    const l2 = el("label", null); l2.append(el("span", null, "Au"), au);
    ok.onclick = async () => {
      if (!sel.value || !isDate(du.value) || !isDate(au.value)) { toast("Choisissez l'accompagnateur et les dates"); return; }
      if (au.value < du.value) { toast("La date de fin est avant la date de début"); return; }
      if (au.value < t) { toast("Cette absence est déjà passée"); return; }
      const a = { acc: sel.value, du: du.value, au: au.value };
      if (motif.value.trim()) a.motif = motif.value.trim().slice(0, 40);
      if (await sauverAbsences(INDISPOS.concat([a]))) {
        const n = modeRows.concat().filter(r => r.accompagnateur === a.acc && r.date >= a.du && r.date <= a.au).length;
        toast(n ? "⚠️ " + a.acc + " a déjà " + n + " examen" + (n > 1 ? "s" : "") + " pendant cette absence" : "Absence ajoutée ✓");
      }
    };
    f.append(sel, l1, l2, motif, ok);
    box.append(f);
  }

  // ---------- alerte doublon ----------
  // Autres examens à venir du même élève (même carnet), sans résultat, en ignorant l'examen en cours d'édition
  function doublons(r, eleve, ignoreId) {
    const n = norm(eleve !== undefined ? eleve : r && r.eleve);
    if (!n) return [];
    const type = r ? (r.type === "B" ? "B" : "") : (mode === "B" ? "B" : "");
    const id = ignoreId !== undefined ? ignoreId : r && r.id, today = todayStr();
    return allRows.filter(x => x.id !== id && (x.type === "B" ? "B" : "") === type && norm(x.eleve) === n && x.date >= today && !x.resultat);
  }
  const dateTxt = (iso) => { const d = parse(iso); return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()]; };
  function majDoublon() {
    const list = doublons(null, $("eleve").value, editingId);
    const box = $("dupHint");
    box.hidden = !list.length;
    if (list.length) box.textContent = "⚠️ Déjà inscrit : " + list.map(x => dateTxt(x.date) + (x.lieu ? " à " + x.lieu : "")).join(", ");
    dupArmed = false;
  }
  let dupArmed = false;

  // ---------- ajouter à la voix (ou en tapant une phrase) ----------
  const MOIS_N = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
  const JOURS_N = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const MOTS_NOMBRES = { "premier": 1, "un": 1, "deux": 2, "trois": 3, "quatre": 4, "cinq": 5, "six": 6, "sept": 7, "huit": 8, "neuf": 9, "dix": 10, "onze": 11, "douze": 12, "treize": 13, "quatorze": 14, "quinze": 15, "seize": 16, "dix-sept": 17, "dix-huit": 18, "dix-neuf": 19, "vingt": 20, "vingt et un": 21, "vingt-et-un": 21, "vingt-deux": 22, "vingt-trois": 23, "vingt-quatre": 24, "vingt-cinq": 25, "vingt-six": 26, "vingt-sept": 27, "vingt-huit": 28, "vingt-neuf": 29, "trente": 30, "trente et un": 31, "trente-et-un": 31 };
  function lirePhrase(phrase) {
    let t = " " + norm(phrase).replace(/[,.;!?]/g, " ").replace(/\s+/g, " ") + " ";
    const res = {};
    // nombres écrits en lettres (« le douze ») -> chiffres
    Object.keys(MOTS_NOMBRES).sort((a, b) => b.length - a.length).forEach(w => { t = t.replace(new RegExp(" (le |du )" + w + " ", "g"), " $1" + MOTS_NOMBRES[w] + " "); });
    // lieu et accompagnateur : on cherche les noms connus
    LIEUX.slice().sort((a, b) => b.length - a.length).forEach(l => { const n = norm(l); if (!res.lieu && t.includes(" " + n + " ")) { res.lieu = l; t = t.replace(" " + n + " ", " "); } });
    ACCS.slice().sort((a, b) => b.length - a.length).forEach(a => { const n = norm(a); if (!res.acc && t.includes(" " + n + " ")) { res.acc = a; t = t.replace(" " + n + " ", " "); } });
    // date
    const now = new Date(); now.setHours(12, 0, 0, 0);
    let m;
    if (/ apres[- ]demain /.test(t)) { const d = new Date(now); d.setDate(d.getDate() + 2); res.date = iso(d); t = t.replace(/ apres[- ]demain /, " "); }
    else if (/ demain /.test(t)) { const d = new Date(now); d.setDate(d.getDate() + 1); res.date = iso(d); t = t.replace(/ demain /, " "); }
    else if (/ aujourd ?hui /.test(t)) { res.date = iso(now); t = t.replace(/ aujourd ?hui /, " "); }
    else if ((m = t.match(/ (\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))? /))) {
      let y = m[3] ? +m[3] : now.getFullYear(); if (y < 100) y += 2000;
      const d = new Date(y, +m[2] - 1, +m[1], 12); if (!m[3] && d < now) d.setFullYear(y + 1);
      res.date = iso(d); t = t.replace(m[0], " ");
    } else if ((m = t.match(/ (?:le |du )?(?:(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) )?(\d{1,2})(?:er)?(?: (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre))?(?: (\d{4}))? /))) {
      const jour = +m[2];
      if (jour >= 1 && jour <= 31) {
        let y = m[4] ? +m[4] : now.getFullYear(), mo = m[3] ? MOIS_N.indexOf(m[3]) : now.getMonth();
        let d = new Date(y, mo, jour, 12);
        if (!m[3] && d < now) d = new Date(y, mo + 1, jour, 12);
        else if (m[3] && !m[4] && d < now) d = new Date(y + 1, mo, jour, 12);
        res.date = iso(d); t = t.replace(m[0], " ");
      }
    } else if ((m = t.match(/ (?:le |ce )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: prochain)? /))) {
      const d = new Date(now); const k = JOURS_N.indexOf(m[1]);
      do { d.setDate(d.getDate() + 1); } while (d.getDay() !== k);
      res.date = iso(d); t = t.replace(m[0], " ");
    }
    // ce qui reste = le nom de l'élève
    const vides = new Set(["le", "la", "les", "l", "a", "au", "aux", "avec", "examen", "exam", "pour", "date", "centre", "de", "du", "des", "d", "et", "en", "sur", "chez", "passe", "passera", "eleve", "accompagnateur", "accompagne", "par", "lieu", "un", "une", "nouvel", "nouveau", "mettre", "ajoute", "ajouter", "inscrire", "prochain"]);
    const mots = t.trim().split(" ").filter(w => w && !vides.has(w));
    if (mots.length) {
      // on reprend l'écriture d'origine (accents, majuscules) quand c'est possible
      const orig = phrase.replace(/[,.;!?]/g, " ").split(/\s+/).filter(Boolean);
      const nom = mots.map(w => { const o = orig.find(x => norm(x) === w); const v = o || w; return v.charAt(0).toUpperCase() + v.slice(1); });
      res.eleve = nom.join(" ");
    }
    return res;
  }
  function appliquerPhrase(phrase) {
    const r = lirePhrase(phrase), faits = [];
    if (r.eleve) { $("eleve").value = r.eleve; faits.push("élève"); }
    if (r.acc) { selAcc = r.acc; faits.push("accompagnateur"); }
    if (r.lieu) { selLieu = r.lieu; faits.push("lieu"); }
    if (r.date) { $("date").value = r.date; faits.push("date"); }
    drawChips(); majDoublon();
    $("voiceMsg").textContent = faits.length ? "✓ Rempli : " + faits.join(", ") + ". Vérifiez puis touchez Ajouter." : "Je n'ai rien reconnu. Exemple : « Karim Benali le 12 à Bobigny avec Manel ».";
  }
  let reco = null;
  function dicter() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { $("voiceText").focus(); $("voiceMsg").textContent = "Touchez le micro 🎤 du clavier pour dicter, puis « Remplir »."; return; }
    if (reco) { reco.stop(); return; }
    reco = new SR(); reco.lang = "fr-FR"; reco.interimResults = true; reco.maxAlternatives = 1;
    $("voiceBtn").classList.add("on"); $("voiceBtn").textContent = "⏹️ Arrêter"; $("voiceMsg").textContent = "Je vous écoute…";
    let fin = "";
    reco.onresult = (e) => { let txt = ""; for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript; $("voiceText").value = txt; if (e.results[e.results.length - 1].isFinal) fin = txt; };
    reco.onerror = (e) => { $("voiceMsg").textContent = e.error === "not-allowed" ? "Micro refusé : autorisez le micro dans les réglages, ou utilisez le micro du clavier." : "Je n'ai pas bien entendu, réessayez."; };
    reco.onend = () => { reco = null; $("voiceBtn").classList.remove("on"); $("voiceBtn").textContent = "🎙️ Dicter"; const v = fin || $("voiceText").value; if (v.trim()) appliquerPhrase(v); };
    try { reco.start(); } catch (e) { reco = null; }
  }
  $("voiceBtn").onclick = dicter;
  $("voiceFill").onclick = () => appliquerPhrase($("voiceText").value);
  $("voiceText").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); appliquerPhrase($("voiceText").value); } });
  $("eleve").addEventListener("input", majDoublon);

  function openSheet(r) {
    duoSeul("overlay");
    editingId = r ? r.id : null; delArmed = false;
    $("eleve").value = r ? r.eleve : "";
    $("date").value = r ? r.date : "";
    $("commentaire").value = r && typeof r.commentaire === "string" ? r.commentaire : "";
    $("telephone").value = r && typeof r.telephone === "string" ? r.telephone : "";
    const isB = r ? r.type === "B" : mode === "B";
    ["W", "B", "S"].forEach(k => { $("mont" + k).value = r && typeof r["montant" + k] === "number" ? String(r["montant" + k]) : ""; $("mont" + k).closest("label").hidden = isB && k !== "S"; });
    selAcc = r ? (r.accompagnateur || "") : ""; selLieu = r ? (r.lieu || "") : "";
    $("sheetTitle").textContent = r ? (r.type === "B" ? "Modifier la date B" : "Modifier l'examen") : (mode === "B" ? "Nouvelle date B" : "Nouvel examen");
    $("saveBtn").textContent = r ? "Enregistrer" : "Ajouter";
    $("delBtn").hidden = !r; $("delBtn").classList.remove("sure"); $("delBtn").textContent = "Supprimer";
    $("formMsg").textContent = "";
    $("voiceBox").hidden = !!r; $("voiceText").value = ""; $("voiceMsg").textContent = ""; $("wizBtn").hidden = !!r;
    places = 1; $("placesField").hidden = !!r; $("placesN").textContent = "1";
    $("addSameBtn").hidden = !r; $("moveBtn").hidden = !r; sheetRow = r || null;
    drawChips();
    setSheetLock(verrouille(r));
    $("overlay").hidden = false;
    majDoublon();
    if (r && incomplet(r) && noName(r)) setTimeout(() => $("eleve").focus(), 50);
  }
  let places = 1, sheetRow = null;
  // Nouvel élève au même examen : reprend la date, le lieu et l'accompagnateur
  $("addSameBtn").onclick = () => {
    const src = sheetRow; if (!src) return;
    openSheet(null);
    $("date").value = src.date; selLieu = src.lieu || ""; selAcc = src.accompagnateur || "";
    drawChips();
    const d = parse(src.date);
    $("sheetTitle").textContent = "Nouvel élève le " + d.getDate() + " " + MONTHS[d.getMonth()] + (src.lieu ? " à " + src.lieu : "");
    setTimeout(() => $("eleve").focus(), 50);
  };
  $("placesMinus").onclick = () => { places = Math.max(1, places - 1); $("placesN").textContent = String(places); };
  $("placesPlus").onclick = () => { places = Math.min(10, places + 1); $("placesN").textContent = String(places); };
  function closeSheet() { $("overlay").hidden = true; editingId = null; }

  // ---------- assistant pas à pas (nouvel examen, une question à la fois) ----------
  let wiz = null;
  const WIZ_ETAPES = ["eleve", "date", "lieu", "acc", "recap"];
  function wizPref() { try { return localStorage.getItem("examens_wiz") === "1"; } catch (_) { return false; } }
  function ouvrirWiz() {
    duoSeul("wizOverlay");
    wiz = { etape: 0, eleve: "", date: "", lieu: "", acc: "" };
    drawWiz(); $("wizOverlay").hidden = false;
  }
  function fermerWiz() { $("wizOverlay").hidden = true; wiz = null; }
  function wizAller(i) { wiz.etape = i; drawWiz(); }
  function wizSuivant() {
    // dès qu'on a tout, on saute au récapitulatif
    let i = wiz.etape + 1;
    if (wiz.retour) { wiz.retour = false; i = 4; }
    wizAller(i);
  }
  function grosBtn(txt, sous, actif, onclick, cls) {
    const b = el("button", "wizbtn" + (actif ? " on" : "") + (cls ? " " + cls : "")); b.type = "button";
    b.append(el("b", null, txt)); if (sous) b.append(el("small", null, sous));
    b.onclick = onclick; return b;
  }
  function dateLongue(iso) { const d = parse(iso); return DAYS_FULL[d.getDay()] + " " + d.getDate() + " " + MONTHS_FULL[d.getMonth()].toLowerCase(); }
  function drawWiz() {
    const box = $("wizBody"); box.replaceChildren();
    const k = WIZ_ETAPES[wiz.etape], mot = mode === "B" ? "date B" : "examen";
    $("wizTitle").textContent = mode === "B" ? "Nouvelle date B" : "Nouvel examen";
    const pas = el("div", "wizpas");
    WIZ_ETAPES.forEach((_, i) => pas.append(el("span", i < wiz.etape ? "fait" : i === wiz.etape ? "ici" : "")));
    pas.append(el("small", null, k === "recap" ? "Vérification" : "Étape " + (wiz.etape + 1) + " sur 4"));
    box.append(pas);
    const q = (t) => box.append(el("h3", "wizq", t));
    const bas = el("div", "wizbas");
    const retour = el("button", "btn", wiz.etape ? "‹ Retour" : "Annuler"); retour.type = "button";
    retour.onclick = () => wiz.etape ? wizAller(wiz.etape - 1) : fermerWiz();
    if (k === "eleve") {
      q("Quel élève ?");
      const inp = el("input", "wizinp"); inp.maxLength = 80; inp.placeholder = "Prénom et nom"; inp.value = wiz.eleve; inp.autocapitalize = "words";
      inp.setAttribute("aria-label", "Prénom et nom de l'élève");
      const ok = el("button", "btn main", "Suivant ›"); ok.type = "button";
      const go = () => { const t = tel.value.trim(); if (t && !telOk(t)) { toast("Numéro de téléphone incorrect"); tel.focus(); return; } wiz.eleve = inp.value.trim().slice(0, 80); wiz.tel = t; wizSuivant(); };
      ok.onclick = go; inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } });
      const tel = el("input", "wizinp wiztel"); tel.type = "tel"; tel.inputMode = "tel"; tel.maxLength = 20; tel.placeholder = "📞 Téléphone (facultatif)"; tel.value = wiz.tel || "";
      tel.setAttribute("aria-label", "Téléphone de l'élève, facultatif");
      box.append(inp, tel, grosBtn("Je le mettrai plus tard", "La place restera « Élève à définir »", false, () => { wiz.eleve = ""; wizSuivant(); }, "doux"));
      bas.append(retour, ok); box.append(bas);
      setTimeout(() => inp.focus(), 60); return;
    }
    if (k === "date") {
      q("Quel jour ?");
      // les prochains jours où il y a déjà des examens, avec le centre
      const today = todayStr(), jours = new Map();
      modeRows.filter(r => r.date >= today).forEach(r => { const j = jours.get(r.date) || { n: 0, libres: 0, lieux: new Set() }; j.n++; if (noName(r)) j.libres++; if (r.lieu) j.lieux.add(r.lieu); jours.set(r.date, j); });
      const liste = [...jours.keys()].sort().slice(0, 6);
      const grille = el("div", "wizgrille");
      liste.forEach(dt => { const j = jours.get(dt); grille.append(grosBtn(dateLongue(dt), [...j.lieux].join(", ") + (j.libres ? " · " + j.libres + " place" + (j.libres > 1 ? "s" : "") + " libre" + (j.libres > 1 ? "s" : "") : ""), wiz.date === dt, () => { wiz.date = dt; if (j.lieux.size === 1 && !wiz.lieu) wiz.lieu = [...j.lieux][0]; wizSuivant(); })); });
      if (liste.length) box.append(grille);
      const autre = el("label", "wizautre"); autre.append(el("span", null, liste.length ? "Une autre date :" : "Choisissez la date :"));
      const inp = el("input"); inp.type = "date"; inp.value = wiz.date && !liste.includes(wiz.date) ? wiz.date : ""; inp.min = today;
      inp.onchange = () => { if (inp.value) { wiz.date = inp.value; wizSuivant(); } };
      autre.append(inp); box.append(autre);
      bas.append(retour); box.append(bas); return;
    }
    if (k === "lieu") {
      q("Quel centre d'examen ?");
      const grille = el("div", "wizgrille");
      LIEUX.forEach(l => grille.append(grosBtn("📍 " + l, "", wiz.lieu === l, () => { wiz.lieu = l; wizSuivant(); })));
      box.append(grille); bas.append(retour); box.append(bas); return;
    }
    if (k === "acc") {
      q("Quel accompagnateur ?");
      const grille = el("div", "wizgrille");
      accsSorted().forEach(a => { const abs = wiz.date && absence(a, wiz.date); grille.append(grosBtn(a + (abs ? " 🙅" : ""), abs ? "Absent(e) ce jour-là" : "", wiz.acc === a, () => { wiz.acc = a; wizSuivant(); }, abs ? "absent" : "")); });
      box.append(grille, grosBtn("Je le mettrai plus tard", "Accompagnateur à définir", false, () => { wiz.acc = ""; wizSuivant(); }, "doux"));
      bas.append(retour); box.append(bas); return;
    }
    // récapitulatif
    q("C'est bon ?");
    const ligne = (ic, lbl, val, i, vide) => { const b = el("button", "wizrecap" + (vide ? " vide" : "")); b.type = "button";
      b.append(el("span", "ic", ic), el("span", "t", null), el("span", "mod", "Modifier"));
      b.querySelector(".t").append(el("small", null, lbl), el("b", null, val));
      b.onclick = () => { wiz.retour = true; wizAller(i); }; return b; };
    box.append(ligne("👤", "Élève", (wiz.eleve || "Élève à définir") + (wiz.tel ? " · 📞 " + wiz.tel : ""), 0, !wiz.eleve),
      ligne("📅", "Date", wiz.date ? dateLongue(wiz.date) : "Pas encore choisie", 1, !wiz.date),
      ligne("📍", "Centre", wiz.lieu || "Pas encore choisi", 2, !wiz.lieu),
      ligne("🚗", "Accompagnateur", wiz.acc || "À définir", 3, !wiz.acc));
    const libre = wiz.eleve ? modeRows.find(r => noName(r) && r.date === wiz.date && (r.lieu || "") === wiz.lieu) : null;
    if (libre) box.append(el("p", "wizinfo", "✓ " + wiz.eleve + " prendra la place libre du " + dateLongue(wiz.date).toLowerCase() + " à " + wiz.lieu + "."));
    const dbl = wiz.eleve ? doublons(null, wiz.eleve, "") : [];
    if (dbl.length) box.append(el("p", "duphint", "⚠️ " + wiz.eleve + " a déjà un examen prévu le " + dbl.map(x => dateLongue(x.date).toLowerCase()).join(", ") + "."));
    const ok = el("button", "btn main", mode === "B" ? "✓ Ajouter la date B" : "✓ Ajouter l'examen"); ok.type = "button";
    ok.disabled = !wiz.date || !wiz.lieu;
    ok.onclick = () => {
      const w = wiz; fermerWiz();
      if (libre) {             // on remplit la place libre existante (on garde son accompagnateur si on n'en a pas choisi)
        openSheet(libre);
        $("eleve").value = w.eleve; if (w.tel) $("telephone").value = w.tel; if (w.acc) selAcc = w.acc;
      } else {
        openSheet(null);
        $("eleve").value = w.eleve; $("telephone").value = w.tel || ""; $("date").value = w.date; selLieu = w.lieu; selAcc = w.acc;
      }
      drawChips(); majDoublon();
      $("sheet").requestSubmit();
    };
    bas.append(retour, ok); box.append(bas);
  }
  $("wizBtn").onclick = () => { closeSheet(); ouvrirWiz(); };
  $("wizClose").onclick = fermerWiz;
  $("wizOverlay").addEventListener("click", (e) => { if (e.target === $("wizOverlay")) fermerWiz(); });
  $("wizChk").onchange = () => { try { localStorage.setItem("examens_wiz", $("wizChk").checked ? "1" : "0"); } catch (_) {} toast($("wizChk").checked ? "Le bouton ＋ ouvrira l'assistant ✓" : "Le bouton ＋ ouvrira la fiche complète ✓"); };
  $("fab").onclick = () => wizPref() ? ouvrirWiz() : openSheet(null);
  $("cancelBtn").onclick = closeSheet;
  $("overlay").addEventListener("click", (e) => { if (e.target === $("overlay")) closeSheet(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("overlay").hidden) closeSheet(); });
  $("tabNext").onclick = () => setView("next");
  $("tabPast").onclick = () => setView("past");
  $("tabMonth").onclick = () => setView("month");
  $("tabAcc").onclick = () => setView("acc");
  function setMode(m) {
    mode = m;
    try { localStorage.setItem("examens_mode", m); } catch (e) {}
    $("modeExam").setAttribute("aria-selected", String(m === "exam"));
    $("modeB").setAttribute("aria-selected", String(m === "B"));
    $("appTitle").firstChild.textContent = m === "B" ? "Dates B " : "Dates d'examen ";
    $("fabLbl").textContent = m === "B" ? "Nouvelle date B" : "Nouvel examen";
    rows = allRows.filter(inMode); modeRows = rows; rows = filtreAcc(rows); drawAccTabs();
    if (typeof foldState !== "undefined") foldState.clear();
    render();
  }
  $("modeExam").onclick = () => setMode("exam");
  $("modeB").onclick = () => setMode("B");
  setMode(mode);
  $("tabLieu").onclick = () => setView("lieu");
  $("tabPay").onclick = () => setView("pay");
  $("tabRedo").onclick = () => setView("redo");
  $("tabDate").onclick = () => setView("date");
  $("tabCal").onclick = () => setView("cal");
  $("pdfGo").onclick = imprimer;
  $("pdfCancel").onclick = () => { $("pdfOverlay").hidden = true; };
  $("shareClose").onclick = () => { $("shareOverlay").hidden = true; };
  // Installer comme une appli
  let installEvt = null;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; if (!standalone) $("installBtn").hidden = false; });
  window.addEventListener("appinstalled", () => { $("installBtn").hidden = true; toast("Appli installée ✓"); });
  if (isIOS && !standalone) $("installBtn").hidden = false;
  $("installBtn").onclick = async () => {
    if (installEvt) { installEvt.prompt(); try { await installEvt.userChoice; } catch (e) {} installEvt = null; $("installBtn").hidden = true; }
    else $("installOverlay").hidden = false;
  };
  $("installClose").onclick = () => { $("installOverlay").hidden = true; };
  $("listesBtn").onclick = () => { listeArmed = ""; absDelArmed = ""; drawListes(); drawAbsences(); drawMoniteurs(); $("wizChk").checked = wizPref(); majBadgeBox(); connDelArmed = ""; drawConnexions(); majSaisonBox(); $("verrouChk").checked = verrouOn(); restoreArmed = ""; chargerSauvegardes(); $("listesOverlay").hidden = false; };
  $("saveNowBtn").onclick = async () => { $("saveNowBtn").disabled = true; await sauvegarder("manuelle"); $("saveNowBtn").disabled = false; chargerSauvegardes(); };
  $("listesClose").onclick = () => { $("listesOverlay").hidden = true; };
  $("date").addEventListener("change", () => drawChips());
  $("date").addEventListener("input", () => drawChips());
  $("listesOverlay").addEventListener("click", (e) => { if (e.target === $("listesOverlay")) $("listesOverlay").hidden = true; });
  $("search").addEventListener("input", () => { $("searchClear").hidden = !$("search").value; render(); });
  $("searchClear").onclick = () => { $("search").value = ""; $("searchClear").hidden = true; render(); $("search").focus(); };
  function setViewClear(v) { if ($("search").value) { $("search").value = ""; $("searchClear").hidden = true; } }
  function setView(v) {
    setViewClear(v);
    foldState.clear(); // menus dépliants refermés à chaque changement d'onglet
    view = v;
    [["tabNext", "next"], ["tabPast", "past"], ["tabMonth", "month"], ["tabAcc", "acc"], ["tabLieu", "lieu"], ["tabPay", "pay"], ["tabRedo", "redo"], ["tabDate", "date"], ["tabCal", "cal"]].forEach(([id, k]) => $(id).setAttribute("aria-selected", String(v === k)));
    render();
  }

  $("delBtn").onclick = async () => {
    if (sheetLocked) return;
    if (!delArmed) { delArmed = true; $("delBtn").classList.add("sure"); $("delBtn").textContent = "Oui, supprimer"; return; }
    const id = editingId; closeSheet();
    try { await col.doc(id).delete(); toast(mode === "B" ? "Date B supprimée" : "Examen supprimé"); } catch (e) { toast("La suppression a échoué"); }
  };

  $("sheet").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!col) { $("formMsg").textContent = "Connectez-vous d'abord."; return; }
    if (sheetLocked) return;
    const data = { eleve: $("eleve").value.trim(), accompagnateur: selAcc, lieu: selLieu, date: $("date").value, commentaire: $("commentaire").value.trim() };
    const tel = $("telephone").value.trim().replace(/\s+/g, " ");
    if (tel) { if (!telOk(tel)) { $("formMsg").textContent = "Numéro de téléphone incorrect (ex. 06 12 34 56 78)."; return; } data.telephone = tel; }
    else if (editingId) data.telephone = firebase.firestore.FieldValue.delete();
    for (const k of ["W", "B", "S"]) {
      const raw = $("mont" + k).value.trim().replace(",", ".");
      if (raw === "") { if (editingId) data["montant" + k] = firebase.firestore.FieldValue.delete(); continue; }
      const v = Number(raw);
      if (!isFinite(v) || v < 0 || v > 100000) { $("formMsg").textContent = "Montant " + k + " incorrect."; return; }
      data["montant" + k] = Math.round(v * 100) / 100;
    }
    const missing = [!data.lieu && "le lieu", !data.date && "la date"].filter(Boolean);
    if (missing.length) { $("formMsg").textContent = "Il manque " + missing.join(", ") + "."; return; }
    const dup = doublons(null, data.eleve, editingId).filter(x => x.date !== data.date || true);
    if (dup.length && !dupArmed && data.date >= todayStr()) {
      dupArmed = true;
      $("formMsg").textContent = "⚠️ " + data.eleve + " est déjà inscrit(e) le " + dup.map(x => dateTxt(x.date) + (x.lieu ? " à " + x.lieu : "")).join(", ") + ". Touchez encore « " + $("saveBtn").textContent + " » pour confirmer.";
      return;
    }
    dupArmed = false;
    const ab = absence(data.accompagnateur, data.date);
    if (ab && !absArmed) {
      absArmed = true;
      $("formMsg").textContent = "🙅 " + absTxt(ab) + ". Touchez encore « " + $("saveBtn").textContent + " » pour confirmer quand même.";
      return;
    }
    absArmed = false;
    $("saveBtn").disabled = true;
    try {
      if (editingId) { await col.doc(editingId).update(Object.assign(data, { modifieLe: firebase.firestore.FieldValue.serverTimestamp() })); toast("Modifié ✓"); }
      else {
        const pf = mode === "B" ? { type: "B", payeS: false } : { payeW: false, payeB: false, payeS: false };
        const base = Object.assign(data, pf, { creeLe: firebase.firestore.FieldValue.serverTimestamp(), creePar: (auth.currentUser && auth.currentUser.email) || "" });
        if (places > 1) {
          const batch = fs.batch();
          for (let i = 0; i < places; i++) batch.set(col.doc(), i === 0 ? base : Object.assign({}, base, { eleve: "" }));
          await batch.commit();
          toast(places + " places ajoutées 🚗");
        } else { await col.add(base); toast((mode === "B" ? "Date B ajoutée" : "Examen ajouté") + (data.eleve && data.accompagnateur ? " 🚗" : ", à compléter plus tard 🚗")); }
        if (view === "past" && data.date >= todayStr()) setView("next");
      }
      closeSheet();
    } catch (err) {
      if (err && /permission/i.test(err.code + " " + err.message)) $("formMsg").textContent = "Enregistrement refusé par Firebase : publiez les dernières règles (Firestore → Règles → Publier), puis réessayez.";
      else $("formMsg").textContent = "L'enregistrement a échoué. Réessayez.";
    } finally { $("saveBtn").disabled = false; }
  });

  function confetti() {
    if (reduce) return;
    const cv = $("confetti"); cv.hidden = false;
    const ctx = cv.getContext("2d"); const W = cv.width = innerWidth, H = cv.height = innerHeight;
    const ps = Array.from({ length: 90 }, () => ({ x: W / 2, y: H * 0.6, vx: (Math.random() - .5) * 12, vy: -Math.random() * 14 - 6, r: Math.random() * 6 + 4, c: COLORS[Math.floor(Math.random() * 6)], a: Math.random() * 6 }));
    let t = 0;
    (function frame() {
      ctx.clearRect(0, 0, W, H);
      ps.forEach(p => { p.vy += .45; p.x += p.vx; p.y += p.vy; p.a += .2; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); });
      if (++t < 90) requestAnimationFrame(frame); else { ctx.clearRect(0, 0, W, H); cv.hidden = true; }
    })();
  }

  // ---------- connexion et données (Firebase) ----------
  let fs = null, auth = null, unsub = null, unsubListes = null, listesRef = null, unsubObj = null, objRef = null, unsubAbs = null, absRef = null, unsubCentres = null, centresRef = null;
  function showLogin(text) {
    $("app").hidden = true; $("login").hidden = false; $("fab").hidden = true;
    $("loginMsg").textContent = text || "";
  }
  // ---------- décoration de saison ----------
  function saison(d) {
    const m = d.getMonth() + 1;
    if (m === 12) return { ic: "🎄", fall: ["❄️", "❄️", "✨"], nom: "hiver" };
    if (m <= 2) return { ic: "❄️", fall: ["❄️", "❄️", "⛄"], nom: "hiver" };
    if (m <= 5) return { ic: "🌸", fall: ["🌸", "🌸", "🌷"], nom: "printemps" };
    if (m <= 8) return { ic: "☀️", fall: ["✨", "🌴", "✨"], nom: "été" };
    return { ic: "🍂", fall: ["🍂", "🍁", "🍂"], nom: "automne" };
  }
  const saisonOn = () => { try { return localStorage.getItem("saison") !== "off"; } catch (e) { return true; } };
  let saisonFaite = false;
  function decoSaison() {
    const sp = $("saisonIc"), s = saison(new Date());
    sp.textContent = saisonOn() ? " " + s.ic : "";
    if (!saisonOn() || saisonFaite) return;
    saisonFaite = true;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const zone = el("div", "saison-fall"); zone.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 14; i++) {
      const f = el("span", null, s.fall[i % s.fall.length]);
      f.style.left = (Math.random() * 96) + "%";
      f.style.animationDelay = (Math.random() * 2.5) + "s";
      f.style.animationDuration = (4 + Math.random() * 3) + "s";
      f.style.fontSize = (12 + Math.random() * 10) + "px";
      zone.append(f);
    }
    document.body.append(zone);
    setTimeout(() => zone.remove(), 10000);
  }
  function majSaisonBox() {
    const c = $("saisonChk"); c.checked = saisonOn();
    $("saisonNom").textContent = saison(new Date()).nom + " " + saison(new Date()).ic;
  }
  $("saisonChk").addEventListener("change", (e) => {
    try { localStorage.setItem("saison", e.target.checked ? "on" : "off"); } catch (err) {}
    saisonFaite = !e.target.checked ? true : false; decoSaison();
  });

  function showApp(user) {
    $("login").hidden = true; $("app").hidden = false; $("fab").hidden = !canWrite;
    $("userMail").textContent = user.email || "";
    decoSaison();
  }
  function startCloud() {
    const cfg = window.FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey || !window.firebase) { $("setup").hidden = false; return; }
    firebase.initializeApp(cfg);
    auth = firebase.auth(); fs = firebase.firestore();
    fs.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    auth.onAuthStateChanged((u) => {
      if (unsub) { unsub(); unsub = null; }
      if (unsubListes) { unsubListes(); unsubListes = null; }
      if (unsubObj) { unsubObj(); unsubObj = null; }
      if (unsubAbs) { unsubAbs(); unsubAbs = null; }
      desabonnerMoniteurs(); desabonnerConnexions();
      INDISPOS = [];
      OBJ = {};
      rows = []; loaded = false; col = null;
      if (!u) { fermerJour(); showLogin(""); return; }
      canWrite = true; showApp(u);
      $("summary").textContent = "Chargement…"; $("list").replaceChildren();
      col = fs.collection("dates_examen");
      listesRef = fs.collection("reglages").doc("listes");
      unsubListes = listesRef.onSnapshot((d) => {
        const v = d.exists ? d.data() : null;
        if (v && Array.isArray(v.accs) && v.accs.length) ACCS = v.accs.filter(x => typeof x === "string");
        if (v && Array.isArray(v.lieux) && v.lieux.length) LIEUX = v.lieux.filter(x => typeof x === "string");
        if (loaded) { drawAccTabs(); render(); }
        if (!$("overlay").hidden) drawChips();
        if (!$("listesOverlay").hidden) drawListes();
      }, () => {});
      absRef = fs.collection("reglages").doc("indispos");
      unsubAbs = absRef.onSnapshot((d) => {
        const v = d.exists ? d.data() : null;
        INDISPOS = (v && Array.isArray(v.liste)) ? v.liste.filter(a => a && typeof a.acc === "string" && isDate(a.du) && isDate(a.au)) : [];
        if (loaded) render();
        if (!$("overlay").hidden) drawChips();
        if (!$("listesOverlay").hidden) drawAbsences();
      }, () => {});
      abonnerMoniteurs(); abonnerConnexions(); noterConnexion(u);
      centresRef = fs.collection("reglages").doc("centres");
      unsubCentres = centresRef.onSnapshot((d) => {
        const v = d.exists ? d.data() : null;
        CENTRES = (v && v.fiches && typeof v.fiches === "object") ? v.fiches : {};
        if (!$("centreOverlay").hidden && !centreEdit) drawCentre();
      }, () => {});
      objRef = fs.collection("reglages").doc("objectifs"); objErr = "";
      unsubObj = objRef.onSnapshot((d) => {
        const v = d.exists ? d.data() : null;
        OBJ = (v && typeof v === "object") ? v : {};
        if (loaded) render();
      }, (err) => {
        if (/permission/i.test(String(err && (err.code + err.message)))) { objErr = "⚠️ Firebase refuse de lire les objectifs : publiez les règles Firebase (Firestore → Règles → Publier)."; if (loaded) render(); }
      });
      unsub = col.onSnapshot((snap) => {
        loaded = true;
        allRows = snap.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(r => typeof r.eleve === "string" && isDate(r.date));
        rows = allRows.filter(inMode); modeRows = rows; rows = filtreAcc(rows); drawAccTabs();
        render();
        if (siriAttente) { siriAttente = false; ouvrirSiri(); }
        if (lienAttente) { const h = lienAttente; lienAttente = ""; ouvrirLien(h); }
        publierVueMoniteur();
      }, (err) => {
        loaded = true;
        if (/permission/i.test((err && (err.code + " " + err.message)) || "")) {
          [unsubListes, unsubObj, unsubAbs, unsubCentres, unsubMoniList, unsubVue, unsubConn].forEach(f => { if (f) f(); }); unsubConn = null;
          unsubListes = unsubObj = unsubAbs = unsubCentres = unsubMoniList = unsubVue = null; MONITEURS = [];
          canWrite = false; ouvrirVueMoniteur(u);
        } else { $("summary").textContent = "Impossible de charger la liste. Vérifiez la connexion."; }
      });
    });
  }
  $("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const mail = $("loginEmail").value.trim(), pass = $("loginPass").value;
    if (!mail || !pass) { $("loginMsg").textContent = "Entrez votre e-mail et votre mot de passe."; return; }
    $("loginBtn").disabled = true; $("loginMsg").textContent = "";
    try { await auth.signInWithEmailAndPassword(mail, pass); $("loginPass").value = ""; }
    catch (err) {
      const c = (err && err.code) || "";
      $("loginMsg").textContent = /wrong-password|invalid-credential|user-not-found|invalid-login/.test(c) ? "E-mail ou mot de passe incorrect."
        : /too-many-requests/.test(c) ? "Trop d'essais. Réessayez dans quelques minutes."
        : /network/.test(c) ? "Pas de connexion internet."
        : /unauthorized-domain/.test(c) ? "Ce site n'est pas autorisé dans Firebase (Authentication → Paramètres → Domaines autorisés)."
        : /user-disabled/.test(c) ? "Ce compte a été désactivé." : "Connexion impossible. Réessayez.";
    } finally { $("loginBtn").disabled = false; }
  });
  $("forgotBtn").onclick = async () => {
    const mail = $("loginEmail").value.trim();
    if (!mail) { $("loginMsg").textContent = "Écrivez d'abord votre e-mail, puis touchez « Mot de passe oublié »."; return; }
    try { await auth.sendPasswordResetEmail(mail); $("loginMsg").textContent = "Un e-mail pour changer le mot de passe vient d'être envoyé."; }
    catch (err) { $("loginMsg").textContent = "Envoi impossible. Vérifiez l'adresse e-mail."; }
  };
  $("logoutBtn").onclick = async () => {
    if (unsub) { unsub(); unsub = null; }
    try { if ("clearAppBadge" in navigator) await navigator.clearAppBadge(); } catch (_) {}
    try { await auth.signOut(); } catch (_) {}
    try { await fs.terminate(); await fs.clearPersistence(); } catch (_) {}
    location.reload();
  };
  startCloud();
})();

// Installation hors connexion (service worker)
// Mise à jour automatique : dès qu'une nouvelle version est en ligne, l'appli se recharge toute seule
if ("serviceWorker" in navigator && location.protocol === "https:") {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
    const check = () => reg.update().catch(() => {});
    check();
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") check(); });
    setInterval(check, 30 * 60 * 1000);
  }).catch(() => {});
}
