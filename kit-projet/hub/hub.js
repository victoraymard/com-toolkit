"use strict";
/* Hub du projet. Tout vient de /api/etat (dossier projet/). L'interface suit projet/hub.json. */
let E = null, C = null, essai = null, empreinte = "", ecritures = 0;
const V = { semaine: 0, mois: "", sous: {}, fiche: null, onglet: "apercu", confirme: null, retour: null, reponses: {} };
const ONGLETS = { semaine: "Semaine", kanban: "Kanban", calendrier: "Calendrier", idees: "Idées", veille: "Veille" };
const SOUS = { cadrage: "Cadrage", documents: "Documents", etude: "Étude marketing", registres: "Registres", journal: "Décisions", squad: "Squad", interface: "Interface" };
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

/* ---------- petits outils ---------- */
function h(tag, at, ...enfants) {
  const e = document.createElement(tag);
  for (const k in at || {}) {
    const v = at[k];
    if (v == null || v === false) continue;
    if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else if (k === "value") e.value = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of enfants.flat(3)) if (c != null && c !== false && c !== "") e.append(c.nodeType ? c : String(c));
  return e;
}
const ajouter = (e, ...x) => e.append(...x.flat(3).filter(y => y != null && y !== false));
const $ = id => document.getElementById(id);
const s = v => typeof v === "string" ? v : v == null ? "" : String(v);
const p2 = n => String(n).padStart(2, "0");
const iso = d => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
const jour = x => { const [a, m, j] = x.split("-").map(Number); return new Date(a, m - 1, j); };
const auj = () => iso(new Date());
const plus = (x, n) => { const d = jour(x); d.setDate(d.getDate() + n); return iso(d); };
const estDate = x => /^\d{4}-\d{2}-\d{2}$/.test(s(x));
const dire = (x, o) => new Intl.DateTimeFormat("fr-FR", o || { weekday: "short", day: "numeric", month: "short" }).format(jour(x));
const lundi = x => { const d = jour(x); return plus(x, -((d.getDay() + 6) % 7)); };
const poids = n => n > 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " Mo" : Math.max(1, Math.round(n / 1024)) + " Ko";
const pl = (n, un, des) => n + " " + (n > 1 ? des || un + "s" : un);
const lien = u => { try { const x = new URL(s(u)); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch (e) { return ""; } };
let minuteur;
function dis(t) { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(minuteur); minuteur = setTimeout(() => e.classList.remove("on"), 6000); }
function copier(t) {
  const ok = () => dis("Copié. Colle la phrase dans Claude Code.");
  const secours = () => { const a = h("textarea", { value: t }); document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); ok(); };
  navigator.clipboard ? navigator.clipboard.writeText(t).then(ok, secours) : secours();
}
const cmd = t => h("div", { class: "cmd" }, h("code", { text: t }), h("button", { type: "button", class: "btn small", onclick: () => copier(t) }, "Copier"));

/* ---------- serveur ---------- */
async function appel(url, corps) {
  const r = await fetch(url, corps === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erreur || "Le hub ne répond pas.");
  return j;
}
async function envoyer(url, corps, relire = true) {
  ecritures++;
  try { const r = await appel(url, corps); if (relire) await charger(true); return r; }
  catch (e) { dis("Non enregistré : " + e.message); return null; }
  finally { ecritures--; const x = $("etat-fiche"); if (x) x.textContent = ecritures ? "Enregistrement…" : "Enregistré"; }
}
const ecrire = (coll, id, data, relire) => envoyer("/api/donnees", { op: "modifier", coll, id, data }, relire);
async function charger(force) {
  const e = await appel("/api/etat");
  empreinte = e.empreinte; E = e; C = essai || E.config;
  const a = document.activeElement;
  if (!force && a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  dessiner();
}
setInterval(async () => {
  if (!E || document.hidden || ecritures) return;
  try { const r = await appel("/api/empreinte"); if (r.empreinte !== empreinte) await charger(); if ($("bandeau").dataset.panne) dessiner(); }
  catch (e) { const b = $("bandeau"); b.hidden = false; b.dataset.panne = "1"; b.className = "bandeau"; b.replaceChildren(h("p", { text: "Le hub est arrêté. Relance lancer.command (Mac) ou lancer.bat (Windows) : la page reprendra seule." })); }
}, 2500);

/* ---------- lecture des fiches ---------- */
const fiches = () => E.donnees.livrables.map(d => ({ id: d.id, ...d.data }));
const fiche = id => fiches().find(f => f.id === id);
const etape = f => C.statuts.find(x => x.id === f.statut) || C.statuts[0];
const role = f => etape(f).role;
const finie = f => ["fini", "mesure"].includes(role(f));
const prevue = f => estDate(f.dateReport) ? f.dateReport : estDate(f.datePrevue) ? f.datePrevue : "";
const date = f => finie(f) && estDate(f.datePubliee) ? f.datePubliee : prevue(f);
const retard = f => !finie(f) && prevue(f) && prevue(f) < auj();
const titre = f => s(f.titre) || "Sans titre";
const fichiers = id => E.fichiers.livrables.filter(f => f.chemin.startsWith("livrables/" + id + "/"));
const deposes = id => fichiers(id).filter(f => !/^(brief|relecture|recap)\.md$/.test(f.nom));
const tri = (a, b) => ((date(a) || "9") + s(a.heure)).localeCompare((date(b) || "9") + s(b.heure));
function manques(f) {
  const r = C.regles, m = [];
  if (r.accords && ["à demander", "demandé"].includes(f.accord)) m.push("accord " + f.accord);
  if (r.preuves && ["à vérifier", "manquante"].includes(f.preuve)) m.push("preuve " + f.preuve);
  return m;
}
const proche = f => finie(f) || (prevue(f) && prevue(f) <= plus(auj(), 7)) || ["relecture", "valide"].includes(role(f));
function avance(f) {
  const l = [["date", !!prevue(f)], ["fichiers", deposes(f.id).length > 0]];
  for (const c of C.champs) if (c.suivi) l.push([c.nom.toLowerCase(), !!s(f[c.id]).trim()]);
  if (C.regles.accords) l.push(["accord", ["accordé", "non requis"].includes(f.accord || "non requis")]);
  if (C.regles.preuves) l.push(["preuve", ["utilisable", "non requise"].includes(f.preuve)]);
  return { fait: l.filter(x => x[1]).length, total: l.length, reste: l.filter(x => !x[1]).map(x => x[0]), l };
}
const jauge = f => { if (finie(f)) return null; const a = avance(f); return h("span", { class: "prog" }, h("span", { class: "meter" }, h("i", { style: `width:${Math.round(100 * a.fait / a.total)}%` })), h("span", { class: "hint", text: a.reste.length ? "Reste : " + a.reste.join(", ") : "Prêt" })); };
const pastille = f => h("span", { class: "pill role-" + role(f), text: etape(f).nom });
const vide = (t, ...x) => h("div", { class: "empty pile serre" }, h("p", { style: "margin:0", text: t }), ...x);

/* ---------- semaine, kanban, calendrier ---------- */
function tete(t, fort, prec, ici, suiv, nomIci) {
  return h("div", { class: "month" }, h("h1", null, t, " ", h("b", { text: fort })), h("div", { class: "nav" },
    h("button", { type: "button", "aria-label": "Précédent", onclick: prec }, "‹"), h("button", { type: "button", class: "today", onclick: ici }, nomIci), h("button", { type: "button", "aria-label": "Suivant", onclick: suiv }, "›")));
}
function bilan(l) {
  const v = C.vocabulaire, n = l.length, ret = l.filter(retard).length, att = l.filter(f => proche(f) && manques(f).length).length;
  return h("ul", { class: "sum" }, h("li", null, h("b", { text: n }), n > 1 ? v.des : v.un), h("li", null, h("b", { text: l.filter(finie).length }), v.fini),
    h("li", { class: ret ? "bad" : "" }, h("b", { text: ret }), "en retard"), att ? h("li", { class: "bad" }, h("b", { text: att }), "avec un point à régler") : null);
}
function ligne(f) {
  const d = date(f), q = h("span", { class: "when" });
  if (d) {
    q.append(h("span", { class: "dow", text: dire(d, { weekday: "long" }) }), h("span", { class: "day" }, jour(d).getDate(), h("small", { text: dire(d, { month: "short" }) })));
    if (!finie(f) && f.heure) q.append(h("span", { class: "hr", text: f.heure }));
    if (estDate(f.datePrevue) && f.datePrevue !== d) q.append(h("span", { class: "was", text: "prévu " + dire(f.datePrevue, { day: "numeric", month: "short" }) }));
  } else q.append(h("span", { class: "tbd", text: "Date à fixer" }));
  return h("button", { type: "button", class: "row" + (finie(f) ? " pub" : retard(f) ? " late" : d === auj() ? " today" : ""), onclick: e => ouvrir(f.id, e.currentTarget) }, q,
    h("span", { class: "what" }, h("span", { class: "t" }, f.code ? h("i", { text: f.code }) : null, titre(f)), f.resume ? h("span", { class: "ov", text: f.resume }) : null,
      h("span", { class: "meta" }, [f.format, f.public, f.axe, ...(f.canaux || [])].filter(Boolean).map(x => h("span", { text: x })), proche(f) ? manques(f).map(x => h("span", { class: "flag", text: x })) : null), jauge(f)),
    h("span", { class: "side" }, pastille(f), retard(f) ? h("span", { class: "note", text: "En retard" }) : null));
}
function aTraiter() {
  const t = auj(), out = [], J = C.regles.mesureJours;
  for (const f of fiches().sort(tri)) {
    const d = prevue(f), m = manques(f);
    if (finie(f)) {
      if (m.length) out.push([f, "bad", "À régulariser", m.join(", ")]);
      if (J && role(f) === "fini" && estDate(f.datePubliee) && plus(f.datePubliee, J) <= t) out.push([f, "info", "À mesurer", "depuis le " + dire(plus(f.datePubliee, J))]);
    } else if (d && d < t) out.push([f, "bad", "En retard", "prévu le " + dire(d) + ", étape « " + etape(f).nom + " »"]);
    else if (d && d <= plus(t, 7) && (m.length || role(f) !== "valide")) out.push([f, "warn", "Pas prêt", dire(d) + ", étape « " + etape(f).nom + " »" + (m.length ? ", " + m.join(", ") : "")]);
  }
  return out;
}
function vueSemaine() {
  const a = plus(lundi(auj()), 7 * V.semaine), b = plus(a, 6), go = n => () => { V.semaine = n; dessiner(); };
  const l = fiches().filter(f => { const d = date(f); return (d && d >= a && d <= b) || (V.semaine === 0 && retard(f)); }).sort(tri), t = aTraiter();
  return h("div", { class: "pile" }, tete(V.semaine ? "Semaine du" : "Cette semaine", dire(a, { day: "numeric", month: "short" }), go(V.semaine - 1), go(0), go(V.semaine + 1), "Cette semaine"), bilan(l),
    h("section", { class: "week" }, l.length ? l.map(ligne) : vide("Rien de prévu cette semaine-là.")),
    t.length ? h("section", { class: "todo" }, h("h2", { text: `À traiter (${t.length})` }), h("ul", null, t.map(([f, k, tag, x]) => h("li", null, h("span", { class: "tag " + k, text: tag }), h("button", { type: "button", onclick: e => ouvrir(f.id, e.currentTarget) }, f.code || titre(f)), h("span", { text: x }))))) : null);
}
function teteMois() {
  V.mois = V.mois || auj().slice(0, 7);
  const [y, m] = V.mois.split("-").map(Number), go = n => () => { const d = new Date(y, m - 1 + n, 1); V.mois = iso(d).slice(0, 7); dessiner(); };
  return tete(dire(V.mois + "-01", { month: "long" }), String(y), go(-1), () => { V.mois = ""; dessiner(); }, go(1), "Ce mois");
}
function vueKanban() {
  const t = teteMois(), sansDate = f => !date(f), l = fiches().filter(f => sansDate(f) ? !finie(f) : date(f).slice(0, 7) === V.mois);
  const k = h("div", { class: "kanban", style: "--cols:" + C.statuts.length, role: "group", "aria-label": "Par étape" }, C.statuts.map(st => {
    const x = l.filter(f => etape(f).id === st.id).sort(tri);
    const col = h("section", { class: "kcol" }, h("h2", { class: "khead" }, h("span", { class: "pill role-" + st.role, text: st.nom }), h("b", { text: x.length })), h("div", { class: "klist" }, x.length ? x.map(carte) : h("p", { class: "hint kempty", text: "Vide" })));
    col.addEventListener("dragover", e => { e.preventDefault(); col.classList.add("over"); });
    col.addEventListener("dragleave", e => { if (!col.contains(e.relatedTarget)) col.classList.remove("over"); });
    col.addEventListener("drop", e => { e.preventDefault(); col.classList.remove("over"); const id = e.dataTransfer.getData("text/plain"); if (fiche(id)) changerEtape(id, st.id); });
    return col;
  }));
  return h("div", { class: "pile" }, t, bilan(l), h("p", { class: "hint", text: "Les fiches sans date restent visibles tous les mois." }), k);
}
function carte(f) {
  const img = deposes(f.id).find(x => /\.(png|jpe?g|webp|gif|svg)$/i.test(x.nom)), d = date(f);
  const c = h("div", { class: "kcard" + (finie(f) ? " pub" : retard(f) ? " late" : ""), draggable: "true" },
    h("button", { type: "button", class: "kopen", onclick: e => ouvrir(f.id, e.currentTarget) }, img ? h("img", { class: "kcover", src: "/f/" + encodeURI(img.chemin), alt: "", loading: "lazy" }) : null, f.format ? h("span", { class: "fmt", text: f.format }) : null,
      h("span", { class: "kdate" + (retard(f) ? " late" : ""), text: (d ? dire(d) : "Date à fixer") + (retard(f) ? ", en retard" : "") }), h("span", { class: "kt" }, titre(f), f.code ? h("i", { text: f.code }) : null),
      proche(f) && manques(f).length ? h("span", { class: "meta" }, h("span", { class: "flag", text: manques(f).join(", ") })) : null, jauge(f)),
    h("select", { "aria-label": "Changer l'étape de " + titre(f), onchange: e => { const v = e.target.value; e.target.value = etape(f).id; e.target.blur(); changerEtape(f.id, v); } }, C.statuts.map(x => h("option", { value: x.id, selected: x.id === etape(f).id }, x.nom))));
  c.addEventListener("dragstart", e => { e.dataTransfer.setData("text/plain", f.id); c.classList.add("drag"); });
  c.addEventListener("dragend", () => c.classList.remove("drag"));
  return c;
}
function vueCalendrier() {
  const t = teteMois(), [y, m] = V.mois.split("-").map(Number), par = {};
  for (const f of fiches().sort(tri)) if (date(f)) (par[date(f)] = par[date(f)] || []).push(f);
  const puce = f => h("button", { type: "button", class: "chip role-" + role(f) + (retard(f) ? " late" : ""), title: titre(f) + ", " + etape(f).nom, onclick: e => ouvrir(f.id, e.currentTarget) }, f.code ? h("b", { text: f.code }) : null, titre(f));
  const sans = fiches().filter(f => !date(f) && !finie(f)), fin = iso(new Date(y, m, 0));
  let corps;
  if (matchMedia("(max-width:600px)").matches) {
    const js = Object.keys(par).filter(x => x.startsWith(V.mois)).sort();
    corps = h("div", { class: "cal-list" }, js.length ? js.map(x => h("section", { class: "cl-day" }, h("h2", { text: dire(x) }), par[x].map(puce))) : vide("Rien de daté ce mois-ci."));
  } else {
    const g = h("div", { class: "cal-b" });
    for (let x = lundi(V.mois + "-01"); x <= fin || jour(x).getDay() !== 1; x = plus(x, 1)) g.append(h("div", { class: "cell" + (x.startsWith(V.mois) ? "" : " out") + (x === auj() ? " today" : "") }, h("span", { class: "n", text: jour(x).getDate() }), (par[x] || []).map(puce)));
    corps = h("div", { class: "cal" }, h("div", { class: "cal-in" }, h("div", { class: "cal-h" }, [1, 2, 3, 4, 5, 6, 0].map(i => h("div", { text: JOURS[i].slice(0, 3) }))), g));
  }
  return h("div", { class: "pile" }, t, corps, sans.length ? h("section", { class: "week" }, h("h2", { class: "caps", text: "Sans date" }), sans.map(ligne)) : null);
}

/* ---------- idées ---------- */
function vueIdees() {
  const tout = E.donnees.idees.map(d => ({ id: d.id, le: d.creeLe, ...d.data })).sort((a, b) => s(b.le).localeCompare(s(a.le)));
  const nb = k => tout.filter(i => (i.etat || "nouvelle") === k).length, f = V.sous.idees || "nouvelle", l = tout.filter(i => (i.etat || "nouvelle") === f);
  const garder = async i => {
    const { id, le, etat, pourquoi, source, effort, livrable, ...d } = i;
    const r = await envoyer("/api/donnees", { op: "ajouter", coll: "livrables", data: { ...d, resume: i.resume || "", pertinence: pourquoi || "", notes: source ? "Source de l'idée : " + source : "" } });
    if (r) { await ecrire("idees", id, { etat: "retenue", livrable: r.id }); ouvrir(r.id); }
  };
  return h("div", { class: "pile" }, h("h1", { class: "titre", text: "Idées" }),
    h("div", { class: "apv" }, [["nouvelle", "À trier"], ["retenue", "Retenues"], ["écartée", "Écartées"]].map(([k, n]) => h("button", { type: "button", class: "puce", "aria-pressed": String(k === f), onclick: () => { V.sous.idees = k; dessiner(); } }, n + " (" + nb(k) + ")"))),
    l.length ? h("div", { class: "grille" }, l.map(i => h("article", { class: "carte" }, h("div", { class: "apv" }, [i.format, i.public, ...(i.canaux || [])].filter(Boolean).map(x => h("span", { class: "fmt", text: x }))), h("h2", { text: titre(i) }), i.resume ? h("p", { text: i.resume }) : null,
      i.pourquoi ? h("p", null, h("strong", { text: "Pourquoi maintenant. " }), i.pourquoi) : null, i.source ? h("p", { class: "hint" }, "Vient de : ", lien(i.source) ? h("a", { href: lien(i.source), target: "_blank", rel: "noopener", text: new URL(i.source).hostname }) : i.source) : null, i.effort ? h("p", { class: "hint", text: "Effort : " + i.effort }) : null,
      h("div", { class: "pied" }, f === "retenue" ? (fiche(i.livrable) ? h("button", { type: "button", class: "btn small", onclick: e => ouvrir(i.livrable, e.currentTarget) }, "Ouvrir la fiche") : h("span", { class: "hint", text: "Fiche supprimée" }))
        : [h("button", { type: "button", class: "btn primary small", onclick: () => garder(i) }, "Mettre au plan"), f === "nouvelle" ? h("button", { type: "button", class: "btn small", onclick: () => ecrire("idees", i.id, { etat: "écartée" }) }, "Écarter") : h("button", { type: "button", class: "btn small", onclick: () => ecrire("idees", i.id, { etat: "nouvelle" }) }, "Remettre à trier")]))))
      : vide(f === "nouvelle" ? "Aucune idée à trier. L'agent d'idées en propose à partir du cadrage, de l'étude marketing et de la dernière veille." : "Aucune idée ici.", f === "nouvelle" ? cmd("/idees") : null),
    f === "nouvelle" && l.length ? cmd("/idees") : null);
}

/* ---------- documents et veille ---------- */
const textes = {};
function lireDoc(ch, el) {
  const f = E.fichiers.documents.concat(E.fichiers.livrables, E.fichiers.apports).find(x => x.chemin === ch), cle = ch + empreinte;
  const poser = t => el.replaceChildren(...md(t));
  if (textes[cle] != null) return poser(textes[cle]);
  el.textContent = f ? "Chargement…" : "Document absent.";
  if (f) fetch("/f/" + encodeURI(ch)).then(r => r.ok ? r.text() : Promise.reject()).then(t => { textes[cle] = t; poser(t); }, () => { el.textContent = "Lecture impossible."; });
}
const lecteur = ch => { const d = h("div", { class: "md" }); lireDoc(ch, d); return h("article", { class: "lecture" }, d); };
function enLigne(t) {
  const out = [], re = /(`[^`]+`)|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<>)]+[^\s<>).,;:!?])|(?<![\w*])\*([^*\s][^*]*)\*(?!\w)/g;
  let i = 0, m;
  while ((m = re.exec(t))) {
    out.push(t.slice(i, m.index)); i = re.lastIndex;
    if (m[1]) out.push(h("code", { text: m[1].slice(1, -1) })); else if (m[2]) out.push(h("strong", null, enLigne(m[2])));
    else if (m[3]) out.push(lien(m[4]) ? h("a", { href: lien(m[4]), target: "_blank", rel: "noopener noreferrer", text: m[3] }) : m[3]);
    else if (m[5]) out.push(h("a", { href: m[5], target: "_blank", rel: "noopener noreferrer", text: m[5] })); else out.push(h("em", { text: m[6] }));
  }
  out.push(t.slice(i)); return out;
}
function md(src) {
  const L = s(src).replace(/\r/g, "").replace(/^---\n[\s\S]*?\n---\n/, "").replace(/<!--[\s\S]*?-->/g, "").split("\n"), out = [];
  const cel = l => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map(x => x.trim().replace(/\\\|/g, "|"));
  const item = /^(\s*)([-*]|\d+[.)])\s+(.*)$/;
  for (let i = 0; i < L.length;) {
    const l = L[i]; let m;
    if (!l.trim()) { i++; continue; }
    if (l.startsWith("```")) { const b = []; i++; while (i < L.length && !L[i].startsWith("```")) b.push(L[i++]); i++; out.push(h("pre", { text: b.join("\n") })); continue; }
    if ((m = /^(#{1,6})\s+(.*)$/.exec(l))) { out.push(h("h" + Math.min(3, m[1].length), null, enLigne(m[2]))); i++; continue; }
    if (/^\s*([-*_])\1{2,}\s*$/.test(l)) { out.push(h("hr")); i++; continue; }
    if (l.trim().startsWith("|") && /^[\s|:-]+$/.test(L[i + 1] || "") && L[i + 1].includes("-")) {
      const t = cel(l), r = []; i += 2; while (i < L.length && L[i].trim().startsWith("|")) r.push(cel(L[i++]));
      out.push(h("div", { class: "tab" }, h("table", null, h("thead", null, h("tr", null, t.map(x => h("th", null, enLigne(x))))), h("tbody", null, r.map(x => h("tr", null, x.map(y => h("td", null, enLigne(y))))))))); continue;
    }
    if (l.startsWith(">")) { const b = []; while (i < L.length && L[i].startsWith(">")) b.push(L[i++].replace(/^>\s?/, "")); out.push(h("blockquote", null, enLigne(b.join(" ")))); continue; }
    if ((m = item.exec(l))) {
      const pile = [], racine = h(/\d/.test(m[2]) ? "ol" : "ul"); pile.push([m[1].length, racine]); out.push(racine);
      while (i < L.length) {
        if ((m = item.exec(L[i]))) {
          const n = m[1].length;
          while (pile.length > 1 && n < pile[pile.length - 1][0]) pile.pop();
          if (n > pile[pile.length - 1][0] && pile[pile.length - 1][1].lastChild) { const x = h(/\d/.test(m[2]) ? "ol" : "ul"); pile[pile.length - 1][1].lastChild.append(x); pile.push([n, x]); }
          pile[pile.length - 1][1].append(h("li", null, enLigne(m[3].replace(/^\[ \]/, "☐").replace(/^\[x\]/i, "☑"))));
        } else if (/^\s+\S/.test(L[i])) pile[pile.length - 1][1].lastChild.append(" ", ...enLigne(L[i].trim())); else break;
        i++;
      }
      continue;
    }
    const b = []; while (i < L.length && L[i].trim() && !/^(#{1,6}\s|>|```|\|)/.test(L[i]) && !(b.length && item.test(L[i]))) b.push(L[i++]);
    if (!b.length) b.push(L[i++]);
    out.push(h("p", null, enLigne(b.join(" "))));
  }
  return out;
}
const numeros = () => E.fichiers.documents.filter(f => /^documents\/veille\/\d{4}-\d{2}-\d{2}\.md$/.test(f.chemin)).sort((a, b) => b.nom.localeCompare(a.nom));
function veilleDue() {
  if (!C.veille.active) return "";
  const n = numeros()[0], j = Number(C.veille.jour), t = auj(); let x = t;
  while (jour(x).getDay() !== j) x = plus(x, -1);
  const [hh, mm] = s(C.veille.heure).split(":").map(Number), now = new Date();
  if (x === t && now.getHours() * 60 + now.getMinutes() < hh * 60 + (mm || 0)) x = plus(x, -7);
  return !n || n.nom.slice(0, 10) < x ? x : "";
}
function vueVeille() {
  const l = numeros(), due = veilleDue(), v = C.veille, cur = l.find(f => f.chemin === V.sous.veille) || l[0];
  return h("div", { class: "pile" }, h("h1", { class: "titre", text: "La veille" }),
    h("p", { class: "intro", text: v.active ? `Un numéro par semaine, le ${JOURS[v.jour]} à ${v.heure} : le marché, la manière de communiquer, les outils.` : "La veille hebdomadaire est désactivée. Active-la dans Projet, puis Interface." }),
    v.active && due ? h("div", { class: "bandeau" }, h("p", { text: l.length ? `Le numéro du ${dire(due, { day: "numeric", month: "long" })} n'est pas encore paru.` : "Aucun numéro pour l'instant. Lance le premier, puis demande à Claude Code de le programmer chaque semaine." }), cmd("/veille-hebdo")) : null,
    cur ? h("div", { class: "deux" }, h("ul", { class: "menu", "aria-label": "Numéros" }, l.map(f => h("li", null, h("button", { type: "button", "aria-current": f === cur ? "true" : null, onclick: () => { V.sous.veille = f.chemin; dessiner(); } }, dire(f.nom.slice(0, 10), { day: "numeric", month: "long", year: "numeric" }))))), lecteur(cur.chemin)) : null);
}

/* ---------- projet : cadrage ---------- */
function vueCadrage() {
  const c = E.cadrage, q = E.questions, r = { ...c.reponses, ...V.reponses }, toutes = q.sections.flatMap(x => x.questions);
  const ok = x => s(r[x.id]).trim() || r[x.id + "_nsp"], reste = toutes.filter(x => x.requis && !ok(x));
  const garde = async (k, v) => { V.reponses[k] = v; const x = await envoyer("/api/cadrage", { reponses: { [k]: v }, etat: c.etat === "a-faire" ? "en-cours" : undefined }, false); if (x) { E.cadrage.reponses[k] = v; if (E.cadrage.etat === "a-faire") E.cadrage.etat = "en-cours"; delete V.reponses[k]; } if (k === "nom" && s(v).trim() && E.config.nom === "Nouveau projet") { const n = { ...E.config, nom: s(v).trim() }; if (await envoyer("/api/config", { config: n }, false)) { E.config = C = n; $("nom").textContent = n.nom; document.title = n.nom + " · Hub"; } } maj(); };
  const pied = h("section", { class: "carte" });
  const maj = () => {
    const rr = { ...E.cadrage.reponses, ...V.reponses }, m = toutes.filter(x => x.requis && !(s(rr[x.id]).trim() || rr[x.id + "_nsp"])), ty = rr.type;
    pied.replaceChildren(h("h2", { text: m.length || !ty ? "Avant de lancer l'agent de cadrage" : "Prêt pour l'agent de cadrage" }),
      m.length || !ty ? h("p", { text: "Il reste : " + [...(!ty ? ["le type de projet"] : []), ...m.map(x => x.nom.replace(/ \?$/, "").replace(/^./, y => y.toLowerCase()))].join(" ; ") + "." }) : h("p", { text: "L'agent lit tes réponses et tes documents, pose ses dernières questions, puis règle le projet et le hub après ton accord." }),
      h("p", { class: "hint", text: "Ouvre le dossier du projet dans Claude Code et colle cette commande :" }), cmd("/cadrage"));
  };
  const champ = x => {
    const v = s(r[x.id]), id = "q-" + x.id, nsp = !!r[x.id + "_nsp"];
    if (x.type === "choix") return h("div", { class: "q" }, h("span", { class: "lab", text: x.nom }), h("div", { class: "choix", role: "group", "aria-label": x.nom }, x.choix.map(o => h("button", { type: "button", class: "puce", "aria-pressed": String(v === o), onclick: e => { for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); garde(x.id, o); } }, o))), x.aide ? h("p", { class: "hint", text: x.aide }) : null);
    const z = h(x.type === "long" ? "textarea" : "input", { id, rows: x.type === "long" ? 3 : null, type: x.type === "long" ? null : "text", value: v, onchange: e => garde(x.id, e.target.value) });
    return h("div", { class: "q" }, h("label", { for: id, text: x.nom }), x.aide ? h("p", { class: "hint", text: x.aide }) : null, z, h("label", { class: "sais" }, h("input", { type: "checkbox", checked: nsp, onchange: e => garde(x.id + "_nsp", e.target.checked) }), "Je ne sais pas encore"));
  };
  maj();
  return h("div", { class: "pile", style: "max-width:760px" }, h("h1", { class: "titre", text: "Cadrer le projet" }),
    h("p", { class: "intro", text: c.etat === "fait" ? "Le cadrage est validé. Tu peux changer une réponse, puis relancer l'agent pour mettre le projet à jour." : "Réponds à ce que tu sais. Tes réponses s'enregistrent au fur et à mesure, sur ton ordinateur. Tu peux aussi sauter cette page et tout dire à l'agent." }),
    h("section", { class: "carte" }, h("h2", { text: "Quel type de projet ?" }), h("div", { class: "grille" }, q.types.map(t => h("button", { type: "button", class: "row", style: "display:block" + (r.type === t.id ? ";border-color:var(--accent)" : ""), "aria-pressed": String(r.type === t.id), onclick: async () => {
      await envoyer("/api/cadrage", { reponses: { type: t.id }, etat: c.etat === "a-faire" ? "en-cours" : undefined }, false);
      /* tant que rien n'est commencé, le type choisi règle aussi l'interface de départ */
      if (c.etat !== "fait" && !E.donnees.livrables.length && E.config.modele !== t.id) { const m = await appel("/api/modele", { nom: t.id }); await envoyer("/api/config", { config: { ...m.config, nom: E.config.nom } }, false); }
      await charger(true);
    } }, h("strong", { style: "color:var(--ink)", text: t.nom + (r.type === t.id ? " (choisi)" : "") }), h("br"), h("span", { class: "hint", text: t.aide }))))),
    q.sections.map(x => h("section", { class: "carte", style: "gap:22px" }, h("h2", { text: x.nom }), x.questions.map(champ))),
    h("section", { class: "carte" }, h("h2", { text: "Tes documents" }), h("p", { class: "hint", text: "Présentation, charte, anciens contenus, retours de clients. L'agent les lira." }), depot("apports"), listeFichiers(E.fichiers.apports)), pied);
}

/* ---------- projet : documents, registres, journal, squad, interface ---------- */
function vueDocuments() {
  const l = E.fichiers.documents.filter(f => f.nom.endsWith(".md") && !f.chemin.startsWith("documents/veille/") && f.chemin !== "documents/etude-marketing.md");
  const cur = l.find(f => f.chemin === V.sous.doc) || l.find(f => f.nom === "contexte.md") || l[0];
  return h("div", { class: "pile" }, h("h1", { class: "titre", text: "Documents" }), cur ? h("div", { class: "deux" }, h("ul", { class: "menu" }, l.map(f => h("li", null, h("button", { type: "button", "aria-current": f === cur ? "true" : null, onclick: () => { V.sous.doc = f.chemin; dessiner(); } }, f.nom.replace(/\.md$/, "").replace(/-/g, " "))))), lecteur(cur.chemin)) : vide("La fiche de contexte sera écrite par l'agent de cadrage.", cmd("/cadrage")));
}
function vueEtude() {
  const f = E.fichiers.documents.find(x => x.chemin === "documents/etude-marketing.md");
  return h("div", { class: "pile" }, h("h1", { class: "titre", text: "Étude marketing" }), f ? [h("p", { class: "hint", text: "Mise à jour le " + dire(f.le, { day: "numeric", month: "long", year: "numeric" }) + "." }), lecteur(f.chemin), cmd("/etude")] : vide("L'agent d'étude analyse ton domaine et s'adapte à l'état du projet : idée, lancement, développement ou relance. Il cite ses sources.", cmd("/etude")));
}
const REG = {
  accords: { nom: "Accords", aide: "Qui a autorisé quoi : photo, citation, nom, marque.", col: [["qui", "Personne ou structure"], ["quoi", "Ce qui est autorisé"], ["canaux", "Canaux"], ["date", "Date", "date"], ["ou", "Où est la preuve écrite"], ["statut", "Statut", ["à demander", "demandé", "accordé", "refusé"]]] },
  preuves: { nom: "Preuves", aide: "Facultatif. Les affirmations que tu veux pouvoir justifier.", col: [["titre", "Affirmation, mot pour mot"], ["source", "Source"], ["conditions", "Conditions"], ["date", "Date", "date"], ["statut", "Statut", ["à vérifier", "utilisable", "à retirer"]]] },
  mesures: { nom: "Mesures", aide: "Une ligne par relevé. Une case inconnue reste vide.", col: [["sujet", "Contenu ou compte"], ["canal", "Canal"], ["date", "Date du relevé", "date"], ["chiffres", "Chiffres"], ["source", "Source"], ["constat", "Ce qu'on en retient"]] },
  decisions: { nom: "Décisions", aide: "Ce qui a été tranché, et pourquoi.", col: [["date", "Date", "date"], ["sujet", "Sujet"], ["decision", "Décision"], ["pourquoi", "Pourquoi"], ["par", "Décidé par"]] },
  passations: { nom: "Passations", aide: "Ce qu'une nouvelle conversation doit savoir pour reprendre.", col: [["date", "Date", "date"], ["sujet", "Sujet"], ["fait", "Fait"], ["reste", "Reste à faire"], ["fichiers", "Fichiers"]] }
};
function registre(k) {
  const g = REG[k], l = E.donnees[k];
  const cel = (d, [id, nom, t]) => h("td", null, Array.isArray(t) ? h("select", { "aria-label": nom, onchange: e => ecrire(k, d.id, { [id]: e.target.value }, false) }, [...new Set([s(d.data[id]), ...t])].map(o => h("option", { value: o, selected: o === s(d.data[id]) }, o || "—")))
    : t === "date" ? h("input", { type: "date", "aria-label": nom, value: s(d.data[id]), onchange: e => ecrire(k, d.id, { [id]: e.target.value }, false) }) : h("textarea", { rows: 2, style: "min-height:44px", "aria-label": nom, value: s(d.data[id]), onchange: e => ecrire(k, d.id, { [id]: e.target.value }, false) }));
  return h("section", { class: "pile serre" }, h("p", { class: "hint", text: g.aide }), l.length ? h("div", { class: "tab" }, h("table", null, h("thead", null, h("tr", null, g.col.map(c => h("th", { text: c[1] })), h("th"))), h("tbody", null, l.map(d => h("tr", null, g.col.map(c => cel(d, c)), h("td", null, surete("Retirer", () => envoyer("/api/donnees", { op: "supprimer", coll: k, id: d.id })))))))) : vide("Rien pour l'instant."),
    h("button", { type: "button", class: "btn", style: "align-self:flex-start", onclick: () => envoyer("/api/donnees", { op: "ajouter", coll: k, id: k.slice(0, -1), data: g.col.some(c => c[0] === "date") ? { date: auj() } : {} }) }, "Ajouter une ligne"));
}
function surete(nom, f) { return h("button", { type: "button", class: "btn small danger", onclick: e => { const b = e.currentTarget; if (b.dataset.ok) return f(); b.dataset.ok = 1; b.textContent = "Confirmer"; setTimeout(() => { delete b.dataset.ok; b.textContent = nom; }, 4000); } }, nom); }
function vueRegistres(ks, t) {
  const cur = ks.includes(V.sous["r" + t]) ? V.sous["r" + t] : ks[0];
  return h("div", { class: "pile" }, h("h1", { class: "titre", text: t }), h("div", { class: "apv" }, ks.map(k => h("button", { type: "button", class: "puce", "aria-pressed": String(k === cur), onclick: () => { V.sous["r" + t] = k; dessiner(); } }, REG[k].nom + " (" + E.donnees[k].length + ")"))), registre(cur));
}
function vueSquad() {
  const l = [["Cadrage", "Comprend le projet, pose les questions qui manquent, règle le projet et le hub.", "/cadrage"], ["Étude marketing", "Analyse le domaine, le marché et les publics selon l'état du projet. Cite ses sources.", "/etude"],
    ["Idées de contenu", "Propose des sujets et des types de contenu à partir du cadrage, de l'étude et de la veille.", "/idees"], ["Veille", "Publie un numéro par semaine : marché, manière de communiquer, outils.", "/veille-hebdo"],
    ["Stratège", "Choisit quoi faire, pour qui et quand. Tient le plan.", "/planifier"], ["Producteur", "Écrit le brief, puis fabrique le livrable.", "/produire CODE"], ["Relecteur", "Relit dans une conversation séparée. Ne relit jamais son propre travail.", "/relire CODE"],
    ["Analyste", "Relève les chiffres et en tire une décision.", "/mesurer CODE"], ["Greffier", "Note tes décisions au bon endroit, après ton accord.", "/noter"]];
  return h("div", { class: "pile" }, h("h1", { class: "titre", text: "La squad" }), h("p", { class: "intro" }, "Ouvre ce dossier dans Claude Code et colle une commande. Rien n'est publié par un agent : ", h("strong", { text: s(E.cadrage.reponses && E.cadrage.reponses.valideur) || "la personne qui valide" }), " garde la décision."),
    h("div", { class: "grille" }, l.map(([n, d, c]) => h("article", { class: "carte" }, h("h2", { text: n }), h("p", { text: d }), h("div", { class: "pied", style: "display:block" }, cmd(c))))));
}
const copie = x => JSON.parse(JSON.stringify(x));
function vueInterface() {
  const p = E.proposition, c = copie(C), garde = async () => { if (essai) return dis("Termine d'abord l'essai."); await envoyer("/api/config", { config: c }); };
  const txt = (o, k, nom) => h("label", { class: "f" }, nom, h("input", { type: "text", value: s(o[k]), onchange: e => { o[k] = e.target.value.trim() || o[k]; garde(); } }));
  const bas = (o, k, nom) => h("label", { class: "inline" }, h("input", { type: "checkbox", checked: !!o[k], onchange: e => { o[k] = e.target.checked; garde(); } }), nom);
  const liste = k => h("label", { class: "f wide" }, c.noms[k] + " : un choix par ligne", h("textarea", { rows: 4, value: (c.listes[k] || []).join("\n"), onchange: e => { c.listes[k] = [...new Set(e.target.value.split("\n").map(x => x.trim()).filter(Boolean))]; garde(); } }));
  const modele = async n => { const r = await appel("/api/modele", { nom: n }); essai = { ...r.config, nom: E.config.nom }; C = essai; dessiner(); };
  return h("div", { class: "pile", style: "max-width:900px" }, h("h1", { class: "titre", text: "Interface du hub" }),
    p && !essai ? h("section", { class: "carte", style: "border:2px solid var(--accent)" }, h("h2", { text: "Une interface t'est proposée pour ce projet" }), h("ul", { style: "margin:0;padding-left:20px" }, (p.raisons || []).map(x => h("li", { text: x }))), h("div", { class: "pied" }, h("button", { type: "button", class: "btn", onclick: () => { essai = p.config; essai._prop = true; C = essai; location.hash = "#" + C.accueil; dessiner(); } }, "Essayer"), h("button", { type: "button", class: "btn primary", onclick: () => choisir("adopter") }, "Adopter"), h("button", { type: "button", class: "btn", onclick: () => choisir("refuser") }, "Garder l'actuelle"))) : null,
    h("section", { class: "carte" }, h("h2", { text: "Partir d'un modèle" }), h("p", { class: "hint", text: "Tu peux l'essayer avant de l'adopter. Tes fiches ne sont pas modifiées." }), h("div", { class: "pied" }, h("button", { type: "button", class: "btn", onclick: () => modele("communication") }, "Communication"), h("button", { type: "button", class: "btn", onclick: () => modele("simple") }, "Projet simple"))),
    h("section", { class: "carte" }, h("h2", { text: "Apparence" }), h("div", { class: "grid" }, txt(c, "nom", "Nom du projet"), h("label", { class: "f" }, "Couleur", h("input", { type: "color", value: c.couleur, onchange: e => { c.couleur = e.target.value; garde(); } })), h("label", { class: "f" }, "Fond", h("select", { onchange: e => { c.theme = e.target.value; garde(); } }, [["auto", "Selon l'ordinateur"], ["clair", "Clair"], ["sombre", "Sombre"]].map(([v, n]) => h("option", { value: v, selected: c.theme === v }, n)))))),
    h("section", { class: "carte" }, h("h2", { text: "Onglets" }), h("div", { class: "inline", style: "gap:18px" }, Object.keys(ONGLETS).map(k => h("label", { class: "inline" }, h("input", { type: "checkbox", checked: c.onglets.includes(k), onchange: e => { const x = Object.keys(ONGLETS).filter(y => y === k ? e.target.checked : c.onglets.includes(y)); if (!x.length) { e.target.checked = true; return dis("Garde au moins un onglet."); } c.onglets = x; if (!x.includes(c.accueil)) c.accueil = x[0]; garde(); } }), ONGLETS[k]))),
      h("label", { class: "f", style: "max-width:260px" }, "Page d'ouverture", h("select", { onchange: e => { c.accueil = e.target.value; garde(); } }, c.onglets.map(k => h("option", { value: k, selected: k === c.accueil }, ONGLETS[k]))))),
    h("section", { class: "carte" }, h("h2", { text: "Vocabulaire" }), h("div", { class: "grid" }, txt(c.vocabulaire, "un", "Un"), txt(c.vocabulaire, "des", "Des"), txt(c.vocabulaire, "nouveau", "Bouton d'ajout"), txt(c.vocabulaire, "fini", "Terminé se dit")), h("h3", { text: "Étapes" }), h("div", { class: "grid" }, c.statuts.map((x, i) => txt(x, "nom", "Étape " + (i + 1)))), h("p", { class: "hint", text: "Pour ajouter ou retirer une étape, demande-le à l'agent de cadrage." })),
    h("section", { class: "carte" }, h("h2", { text: "Choix proposés dans les fiches" }), h("div", { class: "grid" }, Object.keys(c.listes).map(liste))),
    h("section", { class: "carte" }, h("h2", { text: "Suivi" }), bas(c.regles, "preuves", "Suivre la preuve de chaque affirmation (facultatif)"), bas(c.regles, "accords", "Suivre les accords des personnes citées ou photographiées"), h("label", { class: "inline" }, "Mesurer", h("input", { type: "number", min: 0, max: 90, style: "width:80px", value: c.regles.mesureJours, onchange: e => { c.regles.mesureJours = Math.max(0, Number(e.target.value) || 0); garde(); } }), "jours après la sortie (0 : ne pas mesurer)")),
    h("section", { class: "carte" }, h("h2", { text: "Veille" }), bas(c.veille, "active", "Un numéro par semaine"), h("div", { class: "grid" }, h("label", { class: "f" }, "Jour", h("select", { onchange: e => { c.veille.jour = Number(e.target.value); garde(); } }, JOURS.map((x, i) => h("option", { value: i, selected: i === Number(c.veille.jour) }, x)))), h("label", { class: "f" }, "Heure", h("input", { type: "time", value: c.veille.heure, onchange: e => { c.veille.heure = e.target.value || "08:00"; garde(); } }))), h("p", { class: "hint", text: "Ce réglage sert de repère au hub. La programmation se fait dans Claude Code : relance /veille-hebdo après un changement de jour." })));
}
async function choisir(choix) {
  const modele = essai && !essai._prop, x = essai && copie(essai); if (x) delete x._prop;
  if (modele) { if (choix === "adopter" && !(await envoyer("/api/config", { config: x }, false))) return; }
  else if (!(choix === "refuser" && essai) && !(await envoyer("/api/proposition", { choix }, false))) return;
  essai = null; location.hash = "#projet/interface"; await charger(true);
  if (choix === "adopter") dis("Interface adoptée.");
}

/* ---------- fichiers ---------- */
function listeFichiers(l) {
  if (!l.length) return null;
  return h("ul", { class: "files" }, l.map(f => { const img = /\.(png|jpe?g|webp|gif|svg)$/i.test(f.nom), u = "/f/" + encodeURI(f.chemin).replace(/[?#]/g, encodeURIComponent); return h("li", { class: "file" }, h("div", { class: "thumb" }, img ? h("img", { src: u, alt: "", loading: "lazy" }) : f.nom.split(".").pop().slice(0, 4)), h("div", { style: "min-width:0" }, h("div", { class: "fname", text: f.nom }), h("div", { class: "fsub", text: poids(f.taille) + ", " + dire(f.le) })),
    h("div", { class: "fact" }, h("button", { type: "button", class: "btn small", onclick: () => apercu(f, u) }, "Voir"), h("a", { class: "btn small", href: u, download: f.nom }, "Télécharger"), surete("Retirer", () => envoyer("/api/retirer", { chemin: f.chemin }).then(() => V.fiche && dessinerFiche())))); }));
}
function apercu(f, u) {
  const x = f.nom.split(".").pop().toLowerCase(), b = h("div", { class: "pv-b" }), fermer = () => { pv.remove(); document.removeEventListener("keydown", touche, true); }, touche = e => { if (e.key === "Escape") { e.stopPropagation(); fermer(); } };
  if (/^(png|jpe?g|webp|gif|svg)$/.test(x)) b.append(h("img", { src: u, alt: f.nom })); else if (/^(mp4|webm|mov|m4v)$/.test(x)) b.append(h("video", { src: u, controls: true })); else if (/^(mp3|wav|m4a)$/.test(x)) b.append(h("audio", { src: u, controls: true }));
  else if (x === "pdf") b.append(h("iframe", { src: u, title: f.nom })); else if (x === "md") { b.style.alignItems = "flex-start"; b.append(lecteur(f.chemin)); } else if (/^(txt|csv|json|srt)$/.test(x)) { const p = h("pre", { text: "Chargement…" }); b.append(p); fetch(u).then(r => r.text()).then(t => p.textContent = t); }
  else b.append(h("p", { class: "pv-m", text: "Pas d'aperçu pour ce type de fichier. Télécharge-le pour l'ouvrir." }));
  const pv = h("div", { class: "pv", role: "dialog", "aria-modal": "true", "aria-label": f.nom }, h("div", { class: "pv-h" }, h("span", { class: "pv-t", text: f.nom }), h("button", { type: "button", class: "btn small", onclick: fermer }, "Fermer")), b);
  document.body.append(pv); document.addEventListener("keydown", touche, true); pv.querySelector("button").focus();
}
function depot(dossier, apres) {
  const inp = h("input", { type: "file", multiple: true, hidden: true }), msg = h("span", { text: "Glisse des fichiers ici, ou" });
  const envoi = async l => { for (const f of [...l]) { msg.textContent = "Envoi de " + f.name + "…"; try { const r = await fetch(`/api/depot?dossier=${encodeURIComponent(dossier)}&nom=${encodeURIComponent(f.name)}`, { method: "POST", body: f }); if (!r.ok) throw new Error((await r.json()).erreur); } catch (e) { dis(f.name + " n'a pas été ajouté : " + e.message); } } msg.textContent = "Glisse des fichiers ici, ou"; await charger(true); if (apres) apres(); };
  inp.addEventListener("change", () => envoi(inp.files));
  const z = h("div", { class: "drop" }, msg, h("button", { type: "button", class: "btn small", onclick: () => inp.click() }, "Choisir des fichiers"), inp);
  z.addEventListener("dragover", e => { e.preventDefault(); z.classList.add("over"); }); z.addEventListener("dragleave", () => z.classList.remove("over"));
  z.addEventListener("drop", e => { e.preventDefault(); z.classList.remove("over"); envoi(e.dataTransfer.files); });
  return z;
}

/* ---------- fiche ---------- */
function ouvrir(id, source) { V.fiche = id; V.onglet = "apercu"; V.confirme = null; V.retour = source || null; dessinerFiche(); $("veil").classList.add("on"); $("fiche").classList.add("on"); const x = $("fermer"); if (x) x.focus(); }
function fermer() { if (document.activeElement) document.activeElement.blur(); V.fiche = null; $("fiche").classList.remove("on"); $("veil").classList.remove("on"); dessiner(); if (V.retour && V.retour.isConnected) V.retour.focus(); }
async function changerEtape(id, vers) {
  const f = fiche(id), st = C.statuts.find(x => x.id === vers); if (!f || etape(f).id === vers) return;
  const sort = ["fini", "mesure"].includes(st.role), avant = finie(f);
  if ((sort && !avant) || (!sort && avant) || (st.role === "valide" && manques(f).length)) { if (V.fiche !== id) ouvrir(id); V.confirme = { vers, sort: sort && !avant, retour: !sort && avant }; V.onglet = "apercu"; return dessinerFiche(); }
  await ecrire("livrables", id, { statut: vers }); if (V.fiche === id) dessinerFiche();
}
function confirmation(f) {
  const c = V.confirme, st = C.statuts.find(x => x.id === c.vers), m = manques(f), d = h("input", { type: "date", value: estDate(f.datePubliee) ? f.datePubliee : auj(), "aria-label": C.vocabulaire.dateFin });
  const go = async () => { const p = { statut: c.vers }; if (c.sort) p.datePubliee = d.value || auj(); if (c.retour) p.datePubliee = null; V.confirme = null; await ecrire("livrables", f.id, p); dessinerFiche(); };
  return h("div", { class: "confirm" + (m.length ? " warn" : "") }, h("strong", { text: `Passer à « ${st.nom} » ?` }), m.length && !c.retour ? h("p", { text: "À régler : " + m.join(", ") + ". Tu peux continuer quand même." }) : null, c.retour ? h("p", { text: "La date de sortie sera effacée." }) : null, c.sort ? h("label", { class: "f" }, C.vocabulaire.dateFin, d) : null,
    h("div", { class: "row-b" }, h("button", { type: "button", class: "btn primary small", onclick: go }, "Confirmer"), h("button", { type: "button", class: "btn small", onclick: () => { V.confirme = null; dessinerFiche(); } }, "Annuler")));
}
function dessinerFiche() {
  const f = fiche(V.fiche), box = $("fiche"); if (!V.fiche) return; if (!f) return fermer();
  const maj = p => ecrire("livrables", f.id, p, false).then(() => { Object.assign(f, p); });
  const ch = (id, nom, type, large) => { const at = { value: s(f[id]), onchange: async e => { await maj({ [id]: e.target.value }); if (id === "titre") box.querySelector(".ds-title").textContent = titre(f); } }; return h("label", { class: "f" + (large ? " wide" : "") }, nom, type === "long" ? h("textarea", { rows: 4, ...at }) : h("input", { type, ...at })); };
  const sel = (id, nom, opts) => h("label", { class: "f" }, nom, h("select", { onchange: e => maj({ [id]: e.target.value }) }, [...new Set(["", s(f[id]), ...opts])].map(o => h("option", { value: o, selected: o === s(f[id]) }, o || "—"))));
  const T = { apercu: "Aperçu", fiche: "Fiche", contenu: "Contenu", fichiers: `Fichiers (${fichiers(f.id).length})` }, a = avance(f), corps = h("div", { class: "dbody" });
  if (V.confirme) ajouter(corps, confirmation(f));
  if (V.onglet === "apercu") {
    ajouter(corps, h("section", { class: "sec" }, h("h3", { text: "Étape" }), h("div", { class: "steps" }, C.statuts.map((x, i) => h("button", { type: "button", class: x.id === etape(f).id ? "cur" : i < C.statuts.indexOf(etape(f)) ? "done" : "", "aria-pressed": String(x.id === etape(f).id), onclick: () => changerEtape(f.id, x.id) }, x.nom)))),
      f.resume ? h("p", { style: "margin:0", text: f.resume }) : null, f.pertinence ? h("p", { style: "margin:0" }, h("strong", { text: "Pourquoi. " }), f.pertinence) : null,
      finie(f) ? null : h("section", { class: "sec" }, h("h3", { text: "Avant de terminer" }), h("div", { class: "cks" }, a.l.map(([n, ok]) => h("button", { type: "button", class: "ck " + (ok ? "ok" : "todo"), onclick: () => { V.onglet = n === "fichiers" ? "fichiers" : ["date", "accord", "preuve"].includes(n) ? "fiche" : "contenu"; dessinerFiche(); } }, h("span", { class: "m", text: ok ? "✓" : "○" }), h("span", { text: n.replace(/^./, x => x.toUpperCase()) }), h("span", { class: "d", text: ok ? "Fait" : "À faire" }))))),
      fichiers(f.id).some(x => x.nom === "relecture.md") ? h("section", { class: "sec" }, h("h3", { text: "Relecture" }), lecteur("livrables/" + f.id + "/relecture.md")) : null,
      h("section", { class: "sec" }, h("h3", { text: "Demander à la squad" }), ["idee", "preparation", "production"].includes(role(f)) ? cmd("/produire " + f.id) : role(f) === "relecture" ? cmd("/relire " + f.id) : finie(f) && C.regles.mesureJours ? cmd("/mesurer " + f.id) : cmd("/produire " + f.id)));
  } else if (V.onglet === "fiche") {
    const re = h("input", { type: "text", value: s(f.raisonReport), onchange: e => maj({ raisonReport: e.target.value }) });
    ajouter(corps, h("div", { class: "grid" }, ch("titre", "Titre", "text", true), ch("code", "Code", "text"), sel("format", C.noms.format, C.listes.format), sel("public", C.noms.public, C.listes.public), C.listes.axe.length || f.axe ? sel("axe", C.noms.axe, C.listes.axe) : null),
      C.listes.canaux.length ? h("div", { class: "sec" }, h("h3", { text: C.noms.canaux }), h("div", { class: "apv" }, C.listes.canaux.map(x => h("button", { type: "button", class: "puce", "aria-pressed": String((f.canaux || []).includes(x)), onclick: async () => { const l = f.canaux || []; await maj({ canaux: l.includes(x) ? l.filter(y => y !== x) : [...l, x] }); dessinerFiche(); } }, x)))) : null,
      h("div", { class: "grid" }, h("label", { class: "f" }, "Date prévue", h("input", { type: "date", value: s(f.datePrevue), onchange: async e => { await maj({ datePrevue: e.target.value }); box.querySelector(".dsum .hint").textContent = date(f) ? dire(date(f)) : "Date à fixer"; } })), ch("heure", "Heure", "time"), h("label", { class: "f" }, "Reporté au", h("input", { type: "date", value: s(f.dateReport), onchange: async e => { await maj({ dateReport: e.target.value, reports: [...(f.reports || []), { le: auj(), de: prevue(f), vers: e.target.value || f.datePrevue }] }); dessinerFiche(); } })), f.dateReport ? h("label", { class: "f wide" }, "Raison du report", re) : null, finie(f) ? ch("datePubliee", C.vocabulaire.dateFin, "date") : null, finie(f) ? ch("lien", "Lien", "url", true) : null),
      (f.reports || []).length ? h("ul", { class: "hist" }, f.reports.map(r => h("li", { text: `Le ${dire(r.le)} : ${estDate(r.de) ? dire(r.de) : "sans date"} → ${estDate(r.vers) ? dire(r.vers) : "sans date"}` }))) : null,
      C.regles.accords ? h("div", { class: "grid" }, sel("accord", "Accord", ["non requis", "à demander", "demandé", "accordé"]), ch("accordNote", "De qui, pour quoi", "text")) : null,
      C.regles.preuves ? h("div", { class: "grid" }, sel("preuve", "Preuve (facultatif)", ["non requise", "à vérifier", "manquante", "utilisable"]), ch("preuveNote", "Source", "text")) : null,
      h("div", { class: "grid" }, ch("resume", "De quoi ça parle", "long", true), ch("pertinence", "Pourquoi c'est utile", "long", true), ch("notes", "Notes", "long", true)), h("div", null, surete("Supprimer la fiche", async () => { await envoyer("/api/donnees", { op: "supprimer", coll: "livrables", id: f.id }); fermer(); }), h("p", { class: "hint", text: "La fiche va dans projet/_corbeille. Ses fichiers restent en place." })));
  } else if (V.onglet === "contenu") ajouter(corps, h("div", { class: "grid" }, C.champs.map(c => ch(c.id, c.nom, c.type === "long" ? "long" : c.type === "lien" ? "url" : "text", true))));
  else ajouter(corps, depot("livrables/" + f.id, dessinerFiche), listeFichiers(fichiers(f.id)) || h("p", { class: "hint", text: "Aucun fichier. Ceux que les agents créent dans projet/livrables/" + f.id + "/ apparaissent ici." }));
  box.replaceChildren(h("div", { class: "dhead" }, h("button", { type: "button", class: "btn small", id: "fermer", onclick: fermer }, "Fermer"), h("span", { class: "saved", id: "etat-fiche", text: "Enregistré" })),
    h("div", { class: "dsum" }, h("div", { class: "dsum-top" }, pastille(f), f.code ? h("span", { class: "fmt", text: f.code }) : null, h("span", { class: "hint", text: date(f) ? dire(date(f)) : "Date à fixer" })), h("div", { class: "ds-title", text: titre(f) })),
    h("div", { class: "dtabs", role: "tablist" }, Object.entries(T).map(([k, n]) => h("button", { type: "button", role: "tab", "aria-selected": String(k === V.onglet), onclick: () => { V.onglet = k; dessinerFiche(); } }, n))), corps);
}

/* ---------- page ---------- */
function couleurs() {
  const r = document.documentElement, [a, b, c] = [1, 3, 5].map(i => { const v = parseInt(C.couleur.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), l = .2126 * a + .7152 * b + .0722 * c;
  r.style.setProperty("--accent", C.couleur); r.style.setProperty("--on-accent", l > .18 ? "#141413" : "#FFFFFF");
  if (C.theme === "auto") r.removeAttribute("data-theme"); else r.dataset.theme = C.theme === "sombre" ? "dark" : "light";
}
function dessiner() {
  if (!E) return;
  couleurs();
  const fait = E.cadrage.etat === "fait"; let [v, sous] = location.hash.slice(1).split("/");
  if (v !== "projet" && !C.onglets.includes(v)) { v = !fait && !E.donnees.livrables.length && !essai ? "projet" : C.accueil; sous = "cadrage"; }
  if (v === "projet" && !SOUS[sous]) sous = fait ? "documents" : "cadrage";
  document.title = C.nom + " · Hub"; $("nom").textContent = C.nom; $("nouveau").textContent = "+ " + C.vocabulaire.nouveau; $("nouveau").hidden = !!essai;
  const nIdees = E.donnees.idees.filter(d => (d.data.etat || "nouvelle") === "nouvelle").length;
  $("onglets").replaceChildren(...[...C.onglets, "projet"].map(k => h("a", { href: "#" + k, "aria-current": k === v ? "page" : null }, ONGLETS[k] || "Projet", k === "idees" && nIdees ? h("span", { class: "n", text: nIdees }) : null)));
  const b = $("bandeau"); b.hidden = true; delete b.dataset.panne; b.className = "bandeau";
  if (essai) { b.hidden = false; b.replaceChildren(h("p", { text: "Tu essaies une interface. Rien n'est encore enregistré." }), h("button", { type: "button", class: "btn primary small", onclick: () => choisir("adopter") }, "Adopter"), h("button", { type: "button", class: "btn small", onclick: () => choisir("refuser") }, "Revenir à l'actuelle")); }
  else if (E.proposition && !(v === "projet" && sous === "interface")) { b.hidden = false; b.replaceChildren(h("p", { text: "Une interface adaptée à ton projet t'est proposée." }), h("a", { class: "btn small", href: "#projet/interface" }, "La regarder")); }
  $("wrap").classList.toggle("wide", v === "kanban");
  const vues = { semaine: vueSemaine, kanban: vueKanban, calendrier: vueCalendrier, idees: vueIdees, veille: vueVeille };
  const psous = { cadrage: vueCadrage, documents: vueDocuments, etude: vueEtude, registres: () => vueRegistres(["accords", "preuves", "mesures"].filter(k => (k !== "accords" || C.regles.accords) && (k !== "preuves" || C.regles.preuves)), "Registres"), journal: () => vueRegistres(["decisions", "passations"], "Décisions et passations"), squad: vueSquad, interface: vueInterface };
  const y = scrollY, vue = $("vue");
  vue.replaceChildren(v === "projet" ? h("div", { class: "pile" }, h("nav", { class: "tabs subnav", style: "align-self:flex-start;max-width:100%;overflow-x:auto", "aria-label": "Projet" }, Object.entries(SOUS).map(([k, n]) => h("a", { href: "#projet/" + k, style: "white-space:nowrap", "aria-current": k === sous ? "page" : null }, n))), psous[sous]()) : vues[v]());
  for (const x of document.querySelectorAll(".tabs a[aria-current]")) x.parentNode.scrollLeft = x.offsetLeft - x.parentNode.offsetLeft - 40;
  scrollTo(0, y);
}
$("nouveau").addEventListener("click", async e => { const b = e.currentTarget, r = await envoyer("/api/donnees", { op: "ajouter", coll: "livrables", id: "f-" + Date.now().toString(36), data: { titre: C.vocabulaire.nouveau } }); if (r) { ouvrir(r.id, b); V.onglet = "fiche"; dessinerFiche(); } });
$("veil").addEventListener("click", fermer);
document.addEventListener("keydown", e => {
  if (!V.fiche) return;
  if (e.key === "Escape") return fermer();
  if (e.key !== "Tab") return;
  const l = [...$("fiche").querySelectorAll("button,input,select,textarea,a[href]")].filter(x => x.offsetParent && !x.disabled), a = l[0], z = l[l.length - 1];
  if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
});
addEventListener("hashchange", () => { dessiner(); scrollTo(0, 0); });
charger(true).catch(e => { $("vue").replaceChildren(vide("Le hub ne peut pas lire le projet : " + e.message)); });
