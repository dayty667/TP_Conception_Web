/* donnees.js – accès simple aux 4 tables Supabase (entreprises, etudiants, offres, candidatures). */

let utilisateur = null;
let monEntreprise = null;
let etudiantId = null;

let entreprises = [];
let etudiants = [];
let offres = [];
let candidatures = [];

// Listes reconstruites automatiquement depuis les 4 tables pour simplifier l'affichage
let favoris = [];
let suivis = [];
let notifications = [];
let appels = [];
let publications = [];
let messages = [];

function verif(res) {
  if (res.error) {
    if (res.error.message && res.error.message.includes('row-level security')) {
      throw new Error(res.error.message + "\n\n-> Ré-exécute database/schema.sql dans le SQL Editor de Supabase (les 4 lignes 'disable row level security' corrigeront ce blocage).");
    }
    throw new Error(res.error.message);
  }
  return res.data;
}

function reconstruireListes() {
  appels = [];
  publications = [];
  for (const e of entreprises) {
    for (const a of e.appels || []) appels.push({ ...a, entreprise_id: e.id });
    for (const p of e.publications || []) publications.push({ ...p, entreprise_id: e.id });
  }
  publications.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  messages = [];
  for (const c of candidatures) {
    const o = offres.find((x) => x.id === c.offre_id);
    for (const m of c.messages || []) {
      messages.push({ ...m, etudiant_id: c.etudiant_id, offre_id: c.offre_id, entreprise_id: o ? o.entreprise_id : null });
    }
  }

  const moiRow = etudiants.find((e) => e.id === etudiantId);
  favoris = moiRow && Array.isArray(moiRow.favoris) ? moiRow.favoris : [];
  suivis = moiRow && Array.isArray(moiRow.suivis) ? moiRow.suivis : [];
  notifications = moiRow && Array.isArray(moiRow.notifications) ? moiRow.notifications : [];
}

async function chargerDonnees(role) {
  const sb = obtenirSupabase();
  const [rEnt, rEtu, rOff, rCand] = await Promise.all([
    sb.from('entreprises').select('*').order('id'),
    sb.from('etudiants').select('*').order('id'),
    sb.from('offres').select('*').order('created_at', { ascending: false }),
    sb.from('candidatures').select('*').order('date_action', { ascending: false })
  ]);

  entreprises = verif(rEnt);
  etudiants = verif(rEtu);
  offres = verif(rOff);
  candidatures = verif(rCand);

  if (role === 'employeur') {
    monEntreprise = entreprises.find((e) => e.user_id === utilisateur.id) || null;
  }
  if (role === 'etudiant') {
    const moiRow = etudiants.find((e) => e.user_id === utilisateur.id) || null;
    etudiantId = moiRow ? moiRow.id : null;
  }

  reconstruireListes();
}

/* ---------- Entreprise ---------- */
async function sauverEntreprise(champs) {
  const sb = obtenirSupabase();
  if (monEntreprise) {
    const maj = verif(await sb.from('entreprises').update(champs).eq('id', monEntreprise.id).select().single());
    monEntreprise = maj;
    const i = entreprises.findIndex((e) => e.id === maj.id);
    if (i >= 0) entreprises[i] = maj; else entreprises.push(maj);
  } else {
    const cree = verif(await sb.from('entreprises').insert({ ...champs, user_id: utilisateur.id }).select().single());
    monEntreprise = cree;
    entreprises.push(cree);
  }
  reconstruireListes();
  return monEntreprise;
}

async function majEntrepriseParId(entId, champs) {
  const maj = verif(await obtenirSupabase().from('entreprises').update(champs).eq('id', entId).select().single());
  const i = entreprises.findIndex((e) => e.id === entId);
  if (i >= 0) entreprises[i] = maj;
  if (monEntreprise && monEntreprise.id === entId) monEntreprise = maj;
  reconstruireListes();
  return maj;
}

/* ---------- Étudiant ---------- */
async function sauverEtudiant(champs) {
  const sb = obtenirSupabase();
  if (etudiantId) {
    const maj = verif(await sb.from('etudiants').update(champs).eq('id', etudiantId).select().single());
    const i = etudiants.findIndex((e) => e.id === maj.id);
    if (i >= 0) etudiants[i] = maj; else etudiants.push(maj);
    reconstruireListes();
    return maj;
  } else {
    const cree = verif(await sb.from('etudiants').insert({ ...champs, user_id: utilisateur.id }).select().single());
    etudiantId = cree.id;
    etudiants.push(cree);
    reconstruireListes();
    return cree;
  }
}

/* ---------- Offres ---------- */
async function ajouterOffre(offre) {
  const cree = verif(await obtenirSupabase().from('offres').insert(offre).select().single());
  offres.unshift(cree);
  return cree;
}

async function majOffre(id, champs) {
  const maj = verif(await obtenirSupabase().from('offres').update(champs).eq('id', id).select().single());
  const i = offres.findIndex((o) => o.id === id);
  if (i >= 0) offres[i] = maj;
  return maj;
}

async function retirerOffre(id) {
  verif(await obtenirSupabase().from('offres').delete().eq('id', id));
  offres = offres.filter((o) => o.id !== id);
  candidatures = candidatures.filter((c) => c.offre_id !== id);
  reconstruireListes();
}

/* ---------- Candidatures & Messages ---------- */
async function creerCandidature(offreId, motivation) {
  const cree = verif(await obtenirSupabase().from('candidatures').insert({
    etudiant_id: etudiantId,
    offre_id: offreId,
    statut: 'en_attente',
    motivation: motivation || ''
  }).select().single());
  candidatures.unshift(cree);
  return cree;
}

async function majStatutCandidature(eid, oid, statut) {
  const maj = verif(await obtenirSupabase().from('candidatures').update({ statut }).eq('etudiant_id', eid).eq('offre_id', oid).select().single());
  const i = candidatures.findIndex((c) => c.etudiant_id === eid && c.offre_id === oid);
  if (i >= 0) candidatures[i] = maj;
  return maj;
}

async function retirerCandidatureDb(eid, oid) {
  verif(await obtenirSupabase().from('candidatures').delete().eq('etudiant_id', eid).eq('offre_id', oid));
  candidatures = candidatures.filter((c) => !(c.etudiant_id === eid && c.offre_id === oid));
  reconstruireListes();
}

async function envoyerMsgDb(msg) {
  const cand = candidatures.find((c) => c.etudiant_id === msg.etudiant_id && c.offre_id === msg.offre_id);
  if (!cand) return;
  const liste = [...(cand.messages || []), { expediteur: msg.expediteur, contenu: msg.contenu, lu: false, date: new Date().toISOString() }];
  const maj = verif(await obtenirSupabase().from('candidatures').update({ messages: liste }).eq('etudiant_id', msg.etudiant_id).eq('offre_id', msg.offre_id).select().single());
  const i = candidatures.findIndex((c) => c.etudiant_id === msg.etudiant_id && c.offre_id === msg.offre_id);
  if (i >= 0) candidatures[i] = maj;
  reconstruireListes();
}

async function marquerMessagesLusDb(eid, oid, expediteurCible) {
  const cand = candidatures.find((c) => c.etudiant_id === eid && c.offre_id === oid);
  if (!cand || !(cand.messages || []).some((m) => m.expediteur === expediteurCible && !m.lu)) return;
  const liste = cand.messages.map((m) => (m.expediteur === expediteurCible ? { ...m, lu: true } : m));
  const maj = verif(await obtenirSupabase().from('candidatures').update({ messages: liste }).eq('etudiant_id', eid).eq('offre_id', oid).select().single());
  const i = candidatures.findIndex((c) => c.etudiant_id === eid && c.offre_id === oid);
  if (i >= 0) candidatures[i] = maj;
  reconstruireListes();
}

/* ---------- Favoris & Suivis ---------- */
async function toggleFavoriDb(oid) {
  const liste = favoris.includes(oid) ? favoris.filter((id) => id !== oid) : [...favoris, oid];
  await sauverEtudiant({ favoris: liste });
}

async function toggleSuiviDb(entId) {
  const liste = suivis.includes(entId) ? suivis.filter((id) => id !== entId) : [...suivis, entId];
  await sauverEtudiant({ suivis: liste });
}

/* ---------- Appels (stockés dans entreprises.appels) ---------- */
async function creerAppel(appel) {
  const e = entreprises.find((x) => x.id === appel.entreprise_id);
  if (!e) return;
  const nouveau = { id: Date.now() + Math.floor(Math.random() * 1000), etudiant_id: appel.etudiant_id, date_appel: appel.date_appel, lien: appel.lien, statut: appel.statut || 'a_confirmer' };
  await majEntrepriseParId(e.id, { appels: [...(e.appels || []), nouveau] });
}

async function majAppel(appelId, champs) {
  const e = entreprises.find((x) => (x.appels || []).some((a) => a.id === appelId));
  if (!e) return;
  const liste = e.appels.map((a) => (a.id === appelId ? { ...a, ...champs } : a));
  await majEntrepriseParId(e.id, { appels: liste });
}

/* ---------- Publications (stockées dans entreprises.publications) ---------- */
async function ajouterPublicationDb(pub) {
  const e = entreprises.find((x) => x.id === pub.entreprise_id);
  if (!e) return;
  const nouvelle = {
    id: Date.now() + Math.floor(Math.random() * 1000),
    texte: pub.texte,
    type: pub.type,
    couleur: pub.couleur,
    image: pub.image || '',
    jaimes_ids: [],
    commentaires: [],
    date: new Date().toISOString()
  };
  await majEntrepriseParId(e.id, { publications: [nouvelle, ...(e.publications || [])] });
}

async function majPublicationDb(pubId, champs) {
  const e = entreprises.find((x) => (x.publications || []).some((p) => p.id === pubId));
  if (!e) return;
  const liste = e.publications.map((p) => (p.id === pubId ? { ...p, ...champs } : p));
  await majEntrepriseParId(e.id, { publications: liste });
}

async function retirerPublicationDb(pubId) {
  const e = entreprises.find((x) => (x.publications || []).some((p) => p.id === pubId));
  if (!e) return;
  const liste = e.publications.filter((p) => p.id !== pubId);
  await majEntrepriseParId(e.id, { publications: liste });
}

/* ---------- Notifications (stockées dans etudiants.notifications) ---------- */
async function notifier(destinataireId, type, contenu) {
  const etuRow = etudiants.find((e) => e.id === destinataireId);
  if (!etuRow) return;
  const notif = { id: Date.now() + Math.floor(Math.random() * 1000), type, contenu, lu: false, date: new Date().toISOString() };
  const liste = [...(etuRow.notifications || []), notif];
  const maj = verif(await obtenirSupabase().from('etudiants').update({ notifications: liste }).eq('id', destinataireId).select().single());
  const i = etudiants.findIndex((e) => e.id === destinataireId);
  if (i >= 0) etudiants[i] = maj;
  reconstruireListes();
}

async function notifierAbonnes(entId, type, contenu) {
  const abonnes = etudiants.filter((e) => Array.isArray(e.suivis) && e.suivis.includes(entId));
  await Promise.all(abonnes.map((e) => notifier(e.id, type, contenu)));
}

async function marquerNotifLueDb(id) {
  const liste = notifications.map((n) => (n.id === id ? { ...n, lu: true } : n));
  await sauverEtudiant({ notifications: liste });
}

async function toutMarquerLuDb() {
  if (!etudiantId) return;
  const liste = notifications.map((n) => ({ ...n, lu: true }));
  await sauverEtudiant({ notifications: liste });
}

/* ---------- Suppression de profil ---------- */
async function supprimerMonProfilDb(role) {
  const sb = obtenirSupabase();
  if (role === 'employeur' && monEntreprise) {
    verif(await sb.from('entreprises').delete().eq('id', monEntreprise.id));
  }
  if (role === 'etudiant' && etudiantId) {
    verif(await sb.from('etudiants').delete().eq('id', etudiantId));
  }
  await fermerSession();
}
