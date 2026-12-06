/* etudiant.js – espace ÉTUDIANT de CampusConnect (HTML/CSS/JS + Supabase).
   Chaque page est une fonction qui écrit son HTML dans <main id="contenu">. */

/* ---------- Outils ---------- */
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const formatDate = (iso) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' });
const LIBELLE = { en_attente: 'En attente', analyse: "En cours d'analyse", acceptee: 'Acceptée', refusee: 'Refusée' };
const badge = (type, couleur) => `<span class="badge" style="background:${esc(couleur)}">${esc(type)}</span>`;
const lienSur = (u) => (/^https?:\/\//.test(u || '') ? esc(u) : '#');

const off = (id) => offres.find((o) => o.id === id);
const ent = (id) => entreprises.find((x) => x.id === id) || { id, nom: 'Entreprise', secteur: '', ville: '', site_web: '', description: '' };
const moi = () => etudiants.find((e) => e.id === etudiantId) || null;
const mesCandidatures = () => candidatures.filter((c) => c.etudiant_id === etudiantId && off(c.offre_id));
const mesAppels = () => appels.filter((a) => a.etudiant_id === etudiantId);
const mesNotifs = () => notifications;
const messagesNonLus = (offreId) => messages.filter((m) => m.etudiant_id === etudiantId && m.expediteur === 'entreprise' && !m.lu && (offreId === undefined || m.offre_id === offreId)).length;
const aPostule = (oid) => mesCandidatures().some((c) => c.offre_id === oid);
const initialeEntreprise = (e) => (e && e.nom ? e.nom[0].toUpperCase() : '?');

function afficherErreur(err) {
  const msg = err && err.message ? err.message : String(err);
  $('#contenu').innerHTML = `<p><b>Oups, une erreur est survenue :</b></p><pre style="white-space:pre-wrap">${esc(msg)}</pre><p class="vide">Ouvre la console (F12) pour plus de détails.</p>`;
}
window.addEventListener('error', (e) => afficherErreur(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => afficherErreur(e.reason));

/* ---------- Fenêtre modale ---------- */
function ouvrirModale(html) {
  $('#boite').innerHTML = html + '<br><button class="btn-lien" onclick="fermerModale()">Fermer</button>';
  $('#modale').hidden = false;
  $('#boite').querySelector('input, textarea, button')?.focus();
}
function fermerModale() { $('#modale').hidden = true; }

/* ---------- Navigation ---------- */
const TITRES = {
  tableau: 'Tableau de bord',
  offres: 'Offres',
  candidatures: 'Mes candidatures',
  fil: "Fil d'actualité",
  appels: 'Mes appels',
  messages: 'Messages',
  profil: 'Mon profil',
  entreprise: "Page de l'entreprise",
  notifications: 'Notifications',
  parametres: 'Paramètres du compte'
};
let pageCourante = 'tableau';
let entrepriseCouranteId = null;

function ouvrirEntreprise(entId) {
  entrepriseCouranteId = entId;
  naviguer('entreprise');
}

function naviguer(nom) {
  if (!moi() && nom !== 'parametres') nom = 'profil';
  pageCourante = nom;
  $('#titre-page').textContent = TITRES[nom];
  document.querySelectorAll('#liens button').forEach((b) => b.classList.toggle('actif', b.dataset.page === nom));
  fermerMenu();
  rafraichir();
  window.scrollTo(0, 0);
}
function rafraichir() { PAGES[pageCourante](); majPastilles(); }
function fermerMenu() { $('#menu-compte').hidden = true; $('#btn-compte').setAttribute('aria-expanded', 'false'); }
function majPastilles() {
  const n = mesNotifs().filter((x) => !x.lu).length;
  const m = messagesNonLus();
  $('#pastille-notif').textContent = n;
  $('#pastille-notif').hidden = !n;
  $('#nb-messages').textContent = m ? ` (${m})` : '';
  const me = moi();
  $('#avatar').textContent = me && me.prenom ? me.prenom[0].toUpperCase() : '?';
}

/* ---------- 2. Tableau de bord ---------- */
function pageTableau() {
  const aVenir = mesAppels().slice().sort((a, b) => a.date_appel.localeCompare(b.date_appel));
  $('#contenu').innerHTML = `
    <div class="grille">
      <div class="carte stat"><b>${mesCandidatures().length}</b>candidatures envoyées</div>
      <div class="carte stat"><b>${mesCandidatures().filter((c) => c.statut !== 'en_attente').length}</b>réponses reçues</div>
      <div class="carte stat"><b>${aVenir.length}</b>appels à venir</div>
      <div class="carte stat"><b>${favoris.filter(off).length}</b>offres enregistrées</div>
    </div>
    <h2>Prochains appels</h2>
    ${aVenir.map(ligneAppel).join('') || '<p class="vide">Aucun appel prévu. Les appels proposés par les entreprises apparaîtront ici.</p>'}`;
}

/* ---------- 9. Appels ---------- */
function ligneAppel(a) {
  const e = ent(a.entreprise_id);
  const etat = { confirme: 'Confirmé', reporte: 'Report demandé' }[a.statut] || 'À confirmer';
  return `<div class="ligne">
    <div><b>Appel avec ${esc(e.nom)}</b><br>
    <small>${formatDate(a.date_appel)} – <a href="${lienSur(a.lien)}" target="_blank" rel="noopener">rejoindre l'appel</a></small></div>
    <span class="pastille ${a.statut}">${etat}</span>
    <button class="btn petit" onclick="repondreAppel(${a.id}, 'confirme')">Confirmer</button>
    <button class="btn clair petit" onclick="repondreAppel(${a.id}, 'reporte')">Reporter</button>
  </div>`;
}

async function repondreAppel(appelId, statut) {
  await majAppel(appelId, { statut });
  rafraichir();
}

function pageAppels() {
  const liste = mesAppels().slice().sort((a, b) => a.date_appel.localeCompare(b.date_appel));
  $('#contenu').innerHTML = `<button class="btn" onclick="modalDemandeAppel()">Demander un appel</button>
    <h2>Mes appels</h2>${liste.map(ligneAppel).join('') || '<p class="vide">Aucun appel pour le moment.</p>'}`;
}

function modalDemandeAppel(entId) {
  const dispos = entreprises.filter((e) => e.nom && e.profil_public !== false);
  if (!dispos.length) {
    alert("Aucune entreprise n'a encore créé son profil.");
    return;
  }
  const lien = 'https://meet.jit.si/CampusConnect-' + Math.random().toString(36).slice(2, 8);
  const cible = entId || dispos[0].id;
  ouvrirModale(`<h2>Demander un appel</h2>
    <form onsubmit="return validerDemandeAppel(event, '${lien}')">
      <label>Entreprise
        <select name="entreprise_id" required>
          ${dispos.map((e) => `<option value="${e.id}" ${e.id === cible ? 'selected' : ''}>${esc(e.nom)}</option>`).join('')}
        </select>
      </label>
      <label>Date et heure <input type="datetime-local" name="date" required></label>
      <button class="btn">Envoyer la demande</button>
    </form>`);
}

async function validerDemandeAppel(ev, lien) {
  ev.preventDefault();
  const f = ev.target.elements;
  await creerAppel({
    entreprise_id: Number(f.entreprise_id.value),
    etudiant_id: etudiantId,
    date_appel: f.date.value,
    lien,
    statut: 'a_confirmer'
  });
  fermerModale();
  naviguer('appels');
  return false;
}

/* ---------- 3. Profil ---------- */
const CHAMPS_PROFIL = ['prenom', 'nom', 'email', 'filiere', 'ville', 'presentation', 'competences', 'contrat', 'date_debut', 'cv'];
const lire = (fichier) => new Promise((ok) => {
  if (!fichier) return ok(null);
  if (fichier.size > 400000) {
    alert('Fichier trop lourd (400 Ko maximum).');
    return ok(null);
  }
  const l = new FileReader();
  l.onload = () => ok({ nom: fichier.name, data: l.result });
  l.readAsDataURL(fichier);
});

function pageProfil() {
  const m = moi() || { email: utilisateur ? utilisateur.email : '' };
  const pct = Math.round(CHAMPS_PROFIL.filter((c) => m[c]).length / CHAMPS_PROFIL.length * 100);
  const champ = (nom, titre, type = 'text', requis = false) => `<label>${titre} <input type="${type}" name="${nom}" value="${esc(m[nom])}" ${requis ? 'required' : ''}></label>`;
  $('#contenu').innerHTML = `
    <form class="formulaire" style="max-width:600px" onsubmit="sauverProfil(event)">
      ${moi() ? '' : '<p><b>Bienvenue sur CampusConnect !</b> Commence par créer ton profil.</p>'}
      <div class="post-tete"><span class="avatar" style="width:64px;height:64px;font-size:1.6rem">${esc((m.prenom || '?')[0].toUpperCase())}</span>
        <b>Profil complété à ${pct} %</b></div>
      <div class="jauge" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
      <div class="deux">${champ('prenom', 'Prénom', 'text', true)}${champ('nom', 'Nom', 'text', true)}</div>
      ${champ('email', 'E-mail', 'email', true)}
      <div class="deux">${champ('filiere', 'Filière')}${champ('ville', 'Ville')}</div>
      <label>Présentation <textarea name="presentation" rows="3">${esc(m.presentation)}</textarea></label>
      <label>Compétences (séparées par des virgules) <input name="competences" value="${esc(m.competences)}"></label>
      <div class="deux">
        <label>Contrat recherché <select name="contrat">${['', 'stage', 'alternance', 'job'].map((v) => `<option value="${v}" ${m.contrat === v ? 'selected' : ''}>${v || 'Choisir…'}</option>`).join('')}</select></label>
        ${champ('date_debut', 'Début souhaité', 'date')}
      </div>
      <label class="interrupteur">Je suis disponible<input type="checkbox" name="disponible" ${m.disponible !== false ? 'checked' : ''}></label><br>
      <label>CV ${m.cv && m.cv.nom ? `<small>(actuel : ${esc(m.cv.nom)})</small>` : ''}<input type="file" name="cv" accept=".pdf,.doc,.docx"></label>
      <label>Lettre de motivation ${m.lettre && m.lettre.nom ? `<small>(actuelle : ${esc(m.lettre.nom)})</small>` : ''}<input type="file" name="lettre" accept=".pdf,.doc,.docx"></label>
      <button class="btn">Enregistrer le profil</button>
    </form>`;
}

async function sauverProfil(ev) {
  ev.preventDefault();
  const f = ev.target.elements;
  const premiere = !moi();
  const cv = await lire(f.cv.files[0]);
  const lettre = await lire(f.lettre.files[0]);

  const champs = {
    prenom: f.prenom.value.trim(),
    nom: f.nom.value.trim(),
    email: f.email.value.trim(),
    filiere: f.filiere.value.trim(),
    ville: f.ville.value.trim(),
    presentation: f.presentation.value.trim(),
    competences: f.competences.value.trim(),
    contrat: f.contrat.value,
    date_debut: f.date_debut.value,
    disponible: f.disponible.checked
  };
  if (cv) champs.cv = cv;
  if (lettre) champs.lettre = lettre;

  await sauverEtudiant(champs);
  naviguer(premiere ? 'tableau' : 'profil');
}

/* ---------- 4. Offres avec filtres ---------- */
function pageOffres() {
  const visibles = entreprises.filter((e) => e.nom && e.profil_public !== false);
  const options = (cle) => [...new Set(visibles.map((e) => e[cle]).filter(Boolean))].map((v) => `<option>${esc(v)}</option>`).join('');
  $('#contenu').innerHTML = `
    <form class="filtres" oninput="listeOffres()" onsubmit="return false">
      <label>Recherche <input type="search" id="o-texte" placeholder="Métier, mot-clé, entreprise…"></label>
      <label>Type <select id="o-type"><option value="">Tous</option><option>stage</option><option>alternance</option><option>job</option></select></label>
      <label>Ville <select id="o-ville"><option value="">Toutes</option>${options('ville')}</select></label>
      <label>Secteur <select id="o-secteur"><option value="">Tous</option>${options('secteur')}</select></label>
      <label>Entreprise <select id="o-entreprise"><option value="">Toutes</option>${visibles.map((e) => `<option value="${e.id}">${esc(e.nom)}</option>`).join('')}</select></label>
      <label class="coche"><input type="checkbox" id="o-ouvertes" checked>Offres ouvertes</label>
    </form>
    <div class="grille" id="liste-offres"></div>`;
  listeOffres();
}

function listeOffres() {
  const t = $('#o-texte').value.toLowerCase();
  const type = $('#o-type').value;
  const ville = $('#o-ville').value;
  const secteur = $('#o-secteur').value;
  const entFiltre = $('#o-entreprise').value;
  const ouv = $('#o-ouvertes').checked;

  const trouvees = offres.filter((o) => {
    const e = ent(o.entreprise_id);
    return (
      e.profil_public !== false &&
      (o.titre + ' ' + o.description + ' ' + e.nom).toLowerCase().includes(t) &&
      (!type || o.type === type) &&
      (!ville || e.ville === ville) &&
      (!secteur || e.secteur === secteur) &&
      (!entFiltre || String(e.id) === entFiltre) &&
      (!ouv || o.statut === 'ouverte')
    );
  });

  $('#liste-offres').innerHTML = trouvees.map(carteOffre).join('') ||
    `<p class="vide">${offres.length ? 'Aucune offre ne correspond. Essaie de retirer un filtre.' : 'Aucune offre pour le moment. Les offres publiées par les entreprises apparaîtront ici.'}</p>`;
}

function carteOffre(o) {
  const e = ent(o.entreprise_id);
  const postule = aPostule(o.id);
  const ouverte = o.statut === 'ouverte';
  const fav = favoris.includes(o.id);
  return `<div class="carte">
    ${badge(o.type, o.couleur)} <span class="pastille ${ouverte ? 'acceptee' : 'refusee'}">${esc(o.statut)}</span>
    <h3 style="margin-top:8px">${esc(o.titre)}</h3>
    <small><a href="#" onclick="ouvrirEntreprise(${e.id}); return false">${esc(e.nom)}</a>${e.ville ? ' – ' + esc(e.ville) : ''}</small>
    <p>${esc(o.description.slice(0, 110))}${o.description.length > 110 ? '…' : ''}</p>
    <button class="btn clair petit" onclick="detailOffre(${o.id})">Voir le détail</button>
    <button class="btn petit" ${postule || !ouverte ? 'disabled' : ''} onclick="postuler(${o.id})">${postule ? 'Déjà postulé' : ouverte ? 'Postuler' : 'Clôturée'}</button>
    <button class="btn clair petit" aria-pressed="${fav}" onclick="basculerFavori(${o.id})">${fav ? '★ Enregistrée' : '☆ Enregistrer'}</button>
  </div>`;
}

function detailOffre(oid) {
  const o = off(oid);
  if (!o) return;
  const e = ent(o.entreprise_id);
  ouvrirModale(`<h2>${esc(o.titre)}</h2>${badge(o.type, o.couleur)}
    <p><b>${esc(e.nom)}</b>${e.ville ? ' – ' + esc(e.ville) : ''}${e.secteur ? ` (${esc(e.secteur)})` : ''}</p>
    <p>${esc(o.description)}</p>
    <button class="btn" ${aPostule(oid) || o.statut !== 'ouverte' ? 'disabled' : ''} onclick="postuler(${oid})">Postuler</button>
    <button class="btn clair" onclick="modalDemandeAppel(${e.id})">Demander un appel</button>`);
}

async function basculerFavori(oid) {
  await toggleFavoriDb(oid);
  if (pageCourante === 'offres') listeOffres(); else rafraichir();
}

/* ---------- 5. Candidatures ---------- */
function postuler(oid) {
  const o = off(oid);
  if (!o || o.statut !== 'ouverte') { alert('Cette offre est clôturée.'); return; }
  if (aPostule(oid)) { alert('Tu as déjà postulé à cette offre.'); return; }
  ouvrirModale(`<h2>Postuler : ${esc(o.titre)}</h2><p>Ton profil et ton CV seront joints à la candidature.</p>
    <form onsubmit="return envoyerCandidature(event, ${oid})">
      <label>Message de motivation (optionnel) <textarea name="motivation" rows="4"></textarea></label>
      <button class="btn">Envoyer ma candidature</button></form>`);
}

async function envoyerCandidature(ev, oid) {
  ev.preventDefault();
  if (!aPostule(oid)) {
    await creerCandidature(oid, ev.target.elements.motivation.value.trim());
  }
  fermerModale();
  naviguer('candidatures');
  return false;
}

let filtreStatut = 'tous';
function pageCandidatures() {
  const liste = mesCandidatures().filter((c) => filtreStatut === 'tous' || c.statut === filtreStatut);
  $('#contenu').innerHTML = `
    <div class="filtres"><label>Statut <select onchange="filtreStatut=this.value; pageCandidatures()">
      <option value="tous">Tous</option>
      ${Object.entries(LIBELLE).map(([k, v]) => `<option value="${k}" ${filtreStatut === k ? 'selected' : ''}>${v}</option>`).join('')}
    </select></label></div>
    ${liste.map((c) => {
      const o = off(c.offre_id);
      const e = ent(o.entreprise_id);
      return `<div class="ligne">
        <div><b>${esc(o.titre)}</b><br><small>${esc(e.nom)} – envoyée le ${new Date(c.date_action).toLocaleDateString('fr-FR')}</small></div>
        ${badge(o.type, o.couleur)} <span class="pastille ${c.statut}">${LIBELLE[c.statut]}</span>
        <button class="btn clair petit" onclick="detailOffre(${o.id})">Voir l'offre</button>
        <button class="btn danger petit" onclick="retirerCandidature(${o.id})">Retirer</button>
      </div>`;
    }).join('') || '<p class="vide">Aucune candidature. Postule depuis la page Offres.</p>'}`;
}

async function retirerCandidature(oid) {
  if (!confirm('Retirer cette candidature ?')) return;
  await retirerCandidatureDb(etudiantId, oid);
  rafraichir();
}

/* ---------- 6. Fil d'actualité ---------- */
function articlePub(p) {
  const e = ent(p.entreprise_id);
  const jaimes = Array.isArray(p.jaimes_ids) ? p.jaimes_ids : [];
  const comms = Array.isArray(p.commentaires) ? p.commentaires : [];
  const aime = jaimes.includes(utilisateur.id);
  const suivie = suivis.includes(e.id);
  return `<article class="carte post">
    <div class="post-tete"><span class="avatar">${esc(initialeEntreprise(e))}</span>
      <div style="flex:1"><b><a href="#" onclick="ouvrirEntreprise(${e.id}); return false">${esc(e.nom)}</a></b><br>${badge(p.type, p.couleur)}</div>
      <button class="btn ${suivie ? 'clair' : ''} petit" onclick="basculerSuivi(${e.id})">${suivie ? 'Suivie ✓' : 'Suivre'}</button>
    </div>
    <p style="color:var(--texte)">${esc(p.texte)}</p>
    ${p.image ? `<img src="${esc(p.image)}" alt="Illustration de l'annonce">` : ''}
    <div class="actions">
      <button class="btn clair petit" aria-pressed="${aime}" onclick="aimer(${p.id})">${aime ? '❤️' : '👍'} J'aime (${jaimes.length})</button>
      <button class="btn clair petit" onclick="commenter(${p.id})">💬 Commenter (${comms.length})</button>
      <button class="btn petit" onclick="ouvrirEntreprise(${e.id})">Postuler</button>
      <button class="btn clair petit" onclick="modalDemandeAppel(${e.id})">Contacter</button>
    </div>
    ${comms.map((c) => `<div class="commentaire">${esc(c)}</div>`).join('')}
  </article>`;
}

function pageFil() {
  // Les annonces des entreprises suivies apparaissent en premier
  const ordonnees = publications.slice().sort((a, b) => Number(suivis.includes(b.entreprise_id)) - Number(suivis.includes(a.entreprise_id)));
  $('#contenu').innerHTML = ordonnees.map(articlePub).join('') ||
    '<p class="vide" style="text-align:center">Aucune publication pour le moment. Les annonces des entreprises apparaîtront ici.</p>';
}

async function aimer(id) {
  const p = publications.find((x) => x.id === id);
  if (!p) return;
  const jaimes = Array.isArray(p.jaimes_ids) ? [...p.jaimes_ids] : [];
  const i = jaimes.indexOf(utilisateur.id);
  if (i >= 0) jaimes.splice(i, 1); else jaimes.push(utilisateur.id);
  await majPublicationDb(id, { jaimes_ids: jaimes });
  rafraichir();
}

async function commenter(id) {
  const texte = prompt('Votre commentaire :');
  if (!texte || !texte.trim()) return;
  const p = publications.find((x) => x.id === id);
  if (!p) return;
  const comms = Array.isArray(p.commentaires) ? [...p.commentaires] : [];
  comms.push(`${moi().prenom} : ${texte.trim()}`);
  await majPublicationDb(id, { commentaires: comms });
  rafraichir();
}

async function basculerSuivi(entId) {
  await toggleSuiviDb(entId);
  rafraichir();
}

/* ---------- 7. Page de l'entreprise ---------- */
function pageEntreprise() {
  const e = entreprises.find((x) => x.id === entrepriseCouranteId) || entreprises[0];
  if (!e || !e.nom) {
    $('#contenu').innerHTML = "<p class=\"vide\">Aucune entreprise n'a encore créé son profil.</p>";
    return;
  }
  const site = /^https?:\/\//.test(e.site_web || '') ? `<a href="${esc(e.site_web)}" target="_blank" rel="noopener">${esc(e.site_web)}</a>` : '';
  const offresEnt = offres.filter((o) => o.entreprise_id === e.id && o.statut === 'ouverte');
  const pubsEnt = publications.filter((p) => p.entreprise_id === e.id);
  const suivie = suivis.includes(e.id);

  $('#contenu').innerHTML = `
    <div class="post-tete"><span class="avatar" style="width:64px;height:64px;font-size:1.6rem">${esc(initialeEntreprise(e))}</span>
      <div><h2 style="margin:0">${esc(e.nom)}</h2><small>${esc(e.secteur || 'Secteur non précisé')}${e.ville ? ' – ' + esc(e.ville) : ''}</small></div></div>
    <p>${esc(e.description)}</p><p>${site}</p>
    <button class="btn ${suivie ? 'clair' : ''}" onclick="basculerSuivi(${e.id})">${suivie ? 'Suivie ✓' : 'Suivre'}</button>
    <button class="btn clair" onclick="modalDemandeAppel(${e.id})">Demander un appel</button>
    <h2>Offres ouvertes</h2>
    <div class="grille">${offresEnt.map(carteOffre).join('') || '<p class="vide">Aucune offre ouverte.</p>'}</div>
    <h2>Publications</h2>${pubsEnt.map(articlePub).join('') || '<p class="vide">Aucune publication.</p>'}`;
}

/* ---------- 8. Messages ---------- */
let convOffre = null;
async function pageMessages() {
  const convs = mesCandidatures();
  if (!convs.length) {
    $('#contenu').innerHTML = '<p class="vide">Aucune conversation. Les échanges avec une entreprise apparaissent après une candidature.</p>';
    return;
  }
  if (!convs.some((c) => c.offre_id === convOffre)) convOffre = convs[0].offre_id;
  const nonLusParConv = convs.map((c) => [c, messagesNonLus(c.offre_id)]);
  await marquerMessagesLusDb(etudiantId, convOffre, 'entreprise');
  majPastilles();

  const fil = messages.filter((m) => m.etudiant_id === etudiantId && m.offre_id === convOffre);
  $('#contenu').innerHTML = `
    <div class="actions">${nonLusParConv.map(([c, n]) => {
      const o = off(c.offre_id);
      const e = ent(o.entreprise_id);
      return `<button class="btn petit ${c.offre_id === convOffre ? '' : 'clair'}" onclick="convOffre=${c.offre_id}; rafraichir()">${esc(o.titre)} (${esc(e.nom)})${n && c.offre_id !== convOffre ? ` (${n} nouveau)` : ''}</button>`;
    }).join('')}</div>
    <div class="fil-messages">${fil.map((m) => `<div class="bulle ${m.expediteur === 'etudiant' ? 'moi' : ''}">${esc(m.contenu)}</div>`).join('') || '<p class="vide">Aucun message. Écris le premier !</p>'}</div>
    <form onsubmit="return envoyerMessage(event)">
      <label>Ton message <textarea name="contenu" rows="3" required></textarea></label>
      <button class="btn">Envoyer</button>
    </form>`;
}

async function envoyerMessage(ev) {
  ev.preventDefault();
  const contenu = ev.target.elements.contenu.value.trim();
  const o = off(convOffre);
  if (!contenu || !o) return false;
  await envoyerMsgDb({
    entreprise_id: o.entreprise_id,
    etudiant_id: etudiantId,
    offre_id: convOffre,
    expediteur: 'etudiant',
    contenu,
    lu: false
  });
  rafraichir();
  return false;
}

/* ---------- 10. Notifications ---------- */
const ICONES = { candidature: '📄', appel: '📞', message: '💬', publication: '📣' };
function pageNotifications() {
  const liste = mesNotifs().slice().reverse();
  $('#contenu').innerHTML = `${liste.some((n) => !n.lu) ? '<button class="btn clair" onclick="toutLire()">Tout marquer comme lu</button>' : ''}
    ${liste.map((n) => `<div class="ligne notif ${n.lu ? '' : 'nouvelle'}">
      <div>${ICONES[n.type] || '🔔'} ${esc(n.contenu)}<br><small>${formatDate(n.date)}</small></div>
      ${n.lu ? '' : `<button class="btn clair petit" onclick="marquerLue(${n.id})">Marquer comme lu</button>`}
    </div>`).join('') || '<p class="vide">Aucune notification pour le moment.</p>'}`;
}

async function marquerLue(id) {
  await marquerNotifLueDb(id);
  rafraichir();
}
async function toutLire() {
  await toutMarquerLuDb();
  rafraichir();
}

/* ---------- 11. Paramètres ---------- */
function pageParametres() {
  const m = moi() || { profil_public: true, cv_visible: true, notif_email: true };
  const interrupteur = (cle, texte) => `<label class="interrupteur">${texte}<input type="checkbox" ${m[cle] !== false ? 'checked' : ''} onchange="majParam('${cle}', this.checked)"></label>`;
  $('#contenu').innerHTML = `<div style="max-width:560px">
    <h2 style="margin-top:0">Confidentialité</h2>
    ${interrupteur('profil_public', 'Mon profil est visible par les entreprises')}${interrupteur('cv_visible', 'Mon CV est visible par les entreprises')}
    <h2>Notifications</h2>${interrupteur('notif_email', 'Recevoir un e-mail pour chaque réponse')}
    <h2>Mot de passe</h2>
    <form class="formulaire" onsubmit="changerMotDePasse(event)">
      <label>Nouveau mot de passe <input type="password" name="mdp" minlength="8" required></label>
      <button class="btn">Changer le mot de passe</button>
    </form>
    <h2>Suppression</h2>
    <button class="btn danger" onclick="supprimerCompte()">Supprimer mon profil et mes données</button></div>`;
}

async function majParam(cle, valeur) {
  if (!moi()) return alert("Enregistre d'abord ton profil.");
  await sauverEtudiant({ [cle]: valeur });
}

async function supprimerCompte() {
  if (!confirm('Supprimer ton profil, tes candidatures, appels et messages ?')) return;
  await supprimerMonProfilDb('etudiant');
}

/* ---------- Démarrage ---------- */
const PAGES = {
  tableau: pageTableau,
  offres: pageOffres,
  candidatures: pageCandidatures,
  fil: pageFil,
  appels: pageAppels,
  messages: pageMessages,
  profil: pageProfil,
  entreprise: pageEntreprise,
  notifications: pageNotifications,
  parametres: pageParametres
};

$('#liens').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) naviguer(b.dataset.page); });
$('#menu-compte').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.page) naviguer(b.dataset.page); else fermerSession();
});
$('#btn-compte').addEventListener('click', (e) => {
  e.stopPropagation();
  const menu = $('#menu-compte');
  menu.hidden = !menu.hidden;
  e.currentTarget.setAttribute('aria-expanded', String(!menu.hidden));
});
document.addEventListener('click', fermerMenu);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { fermerModale(); fermerMenu(); } });
$('#modale').addEventListener('click', (e) => { if (e.target.id === 'modale') fermerModale(); });

(async function demarrer() {
  try {
    const session = await verifierSession('etudiant');
    if (!session) return;
    utilisateur = session.user;
    await chargerDonnees('etudiant');
    majPastilles();
    naviguer(moi() ? 'tableau' : 'profil');
  } catch (e) {
    afficherErreur(e);
  }
})();
