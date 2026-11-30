/* etudiant.js – espace ÉTUDIANT de CampusConnect.
   Même organisation que script.js (entreprise) : chaque page est une fonction qui écrit dans <main id="contenu">.
   Les données viennent de donnees.js (localStorage), partagées avec l'espace entreprise. */

/* ---------- Outils ---------- */
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const formatDate = (iso) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' });
const LIBELLE = { en_attente: 'En attente', analyse: "En cours d'analyse", acceptee: 'Acceptée', refusee: 'Refusée' };
const badge = (type, couleur) => `<span class="badge" style="background:${esc(couleur)}">${esc(type)}</span>`;
const lienSur = (u) => (/^https?:\/\//.test(u) ? esc(u) : '#'); // refuse les liens "javascript:"
const off = (id) => offres.find((o) => o.id === id);
const moi = () => etudiants.find((e) => e.id === etudiantId);
const mesCandidatures = () => candidatures.filter((c) => c.etudiantId === etudiantId && off(c.offreId));
const mesAppels = () => appels.filter((a) => a.etudiantId === etudiantId);
const mesNotifs = () => notifications.filter((n) => n.destinataire === etudiantId);
const messagesNonLus = (offreId) => messages.filter((m) => m.etudiantId === etudiantId && m.expediteur === 'entreprise' && !m.lu && (offreId === undefined || m.offreId === offreId)).length;
const aPostule = (oid) => mesCandidatures().some((c) => c.offreId === oid);
const initialeEntreprise = () => (entreprise.nom ? entreprise.nom[0].toUpperCase() : '?');

// Une erreur s'affiche dans la page au lieu d'un écran blanc
window.addEventListener('error', (e) => {
  $('#contenu').innerHTML = `<p><b>Oups, une erreur est survenue :</b></p><pre style="white-space:pre-wrap">${esc(e.message)}</pre><p class="vide">Ouvre la console (F12) pour plus de détails.</p>`;
});

/* ---------- Fenêtre modale ---------- */
function ouvrirModale(html) {
  $('#boite').innerHTML = html + '<br><button class="btn-lien" onclick="fermerModale()">Fermer</button>';
  $('#modale').hidden = false;
  $('#boite').querySelector('input, textarea, button')?.focus();
}
function fermerModale() { $('#modale').hidden = true; }

/* ---------- Navigation ---------- */
const TITRES = { tableau: 'Tableau de bord', offres: 'Offres', candidatures: 'Mes candidatures', fil: "Fil d'actualité", appels: 'Mes appels', messages: 'Messages', profil: 'Mon profil', entreprise: "Page de l'entreprise", notifications: 'Notifications', parametres: 'Paramètres du compte' };
let pageCourante = 'tableau';

function naviguer(nom) {
  if (!moi()) nom = 'profil'; // sans profil, on commence par le créer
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
  const n = mesNotifs().filter((x) => !x.lu).length, m = messagesNonLus();
  $('#pastille-notif').textContent = n; $('#pastille-notif').hidden = !n;
  $('#nb-messages').textContent = m ? ` (${m})` : '';
  $('#avatar').textContent = moi() ? moi().prenom[0].toUpperCase() : '?';
}

/* ---------- 2. Tableau de bord ---------- */
function pageTableau() {
  const aVenir = mesAppels().slice().sort((a, b) => a.date.localeCompare(b.date));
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
  const i = appels.indexOf(a), etat = { confirme: 'Confirmé', reporte: 'Report demandé' }[a.statut] || 'À confirmer';
  return `<div class="ligne">
    <div><b>Appel avec ${esc(entreprise.nom || 'une entreprise')}</b><br>
    <small>${formatDate(a.date)} – <a href="${lienSur(a.lien)}" target="_blank" rel="noopener">rejoindre l'appel</a></small></div>
    <span class="pastille ${a.statut}">${etat}</span>
    <button class="btn petit" onclick="repondreAppel(${i}, 'confirme')">Confirmer</button>
    <button class="btn clair petit" onclick="repondreAppel(${i}, 'reporte')">Reporter</button>
  </div>`;
}
function repondreAppel(i, statut) { appels[i].statut = statut; sauver(); rafraichir(); }

function pageAppels() {
  const liste = mesAppels().slice().sort((a, b) => a.date.localeCompare(b.date));
  $('#contenu').innerHTML = `<button class="btn" onclick="modalDemandeAppel()">Demander un appel</button>
    <h2>Mes appels</h2>${liste.map(ligneAppel).join('') || '<p class="vide">Aucun appel pour le moment.</p>'}`;
}
// L'étudiant propose un créneau (avant de postuler par exemple) ; l'entreprise le verra "À confirmer"
function modalDemandeAppel() {
  if (!entreprise.nom) { alert("Aucune entreprise n'a encore créé son profil."); return; }
  const lien = 'https://meet.jit.si/CampusConnect-' + Math.random().toString(36).slice(2, 8);
  ouvrirModale(`<h2>Demander un appel à ${esc(entreprise.nom)}</h2>
    <form onsubmit="return validerDemandeAppel(event, '${lien}')">
      <label>Date et heure <input type="datetime-local" name="date" required></label>
      <button class="btn">Envoyer la demande</button></form>`);
}
function validerDemandeAppel(ev, lien) {
  ev.preventDefault();
  appels.push({ etudiantId, date: ev.target.elements.date.value, lien, statut: 'a_confirmer' });
  sauver(); fermerModale(); naviguer('appels');
  return false;
}

/* ---------- 3. Profil ---------- */
const CHAMPS_PROFIL = ['prenom', 'nom', 'email', 'filiere', 'ville', 'presentation', 'competences', 'contrat', 'dateDebut', 'cv'];
// Lit un fichier (CV, lettre) : on garde le nom + le contenu, limité à 400 Ko
const lire = (fichier) => new Promise((ok) => {
  if (!fichier) return ok(null);
  if (fichier.size > 400000) { alert('Fichier trop lourd (400 Ko maximum).'); return ok(null); }
  const l = new FileReader(); l.onload = () => ok({ nom: fichier.name, data: l.result }); l.readAsDataURL(fichier);
});

function pageProfil() {
  const m = moi() || {};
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
        ${champ('dateDebut', 'Début souhaité', 'date')}
      </div>
      <label class="interrupteur">Je suis disponible<input type="checkbox" name="disponible" ${m.disponible !== false ? 'checked' : ''}></label><br>
      <label>CV ${m.cv ? `<small>(actuel : ${esc(m.cv.nom)})</small>` : ''}<input type="file" name="cv" accept=".pdf,.doc,.docx"></label>
      <label>Lettre de motivation ${m.lettre ? `<small>(actuelle : ${esc(m.lettre.nom)})</small>` : ''}<input type="file" name="lettre" accept=".pdf,.doc,.docx"></label>
      <button class="btn">Enregistrer le profil</button>
    </form>`;
}
async function sauverProfil(ev) {
  ev.preventDefault();
  const f = ev.target.elements, premiere = !moi();
  const cv = await lire(f.cv.files[0]), lettre = await lire(f.lettre.files[0]);
  let m = moi();
  if (!m) { m = { id: Date.now(), profilPublic: true, cvVisible: true, notifEmail: true, aimes: [] }; etudiants.push(m); etudiantId = m.id; }
  for (const c of ['prenom', 'nom', 'email', 'filiere', 'ville', 'presentation', 'competences', 'contrat', 'dateDebut']) m[c] = f[c].value;
  m.disponible = f.disponible.checked;
  if (cv) m.cv = cv;
  if (lettre) m.lettre = lettre;
  sauver();
  naviguer(premiere ? 'tableau' : 'profil');
}

/* ---------- 4. Offres avec filtres ---------- */
function pageOffres() {
  const uniques = (valeur) => (valeur ? `<option>${esc(valeur)}</option>` : '');
  $('#contenu').innerHTML = `
    <form class="filtres" oninput="listeOffres()" onsubmit="return false">
      <label>Recherche <input type="search" id="o-texte" placeholder="Métier, mot-clé, entreprise…"></label>
      <label>Type <select id="o-type"><option value="">Tous</option><option>stage</option><option>alternance</option><option>job</option></select></label>
      <label>Ville <select id="o-ville"><option value="">Toutes</option>${uniques(entreprise.ville)}</select></label>
      <label>Secteur <select id="o-secteur"><option value="">Tous</option>${uniques(entreprise.secteur)}</select></label>
      <label class="coche"><input type="checkbox" id="o-ouvertes" checked>Offres ouvertes</label>
    </form>
    <div class="grille" id="liste-offres"></div>`;
  listeOffres();
}
function listeOffres() {
  const t = $('#o-texte').value.toLowerCase(), type = $('#o-type').value, ville = $('#o-ville').value, secteur = $('#o-secteur').value, ouv = $('#o-ouvertes').checked;
  const trouvees = offres.filter((o) => (o.titre + o.description + entreprise.nom).toLowerCase().includes(t) && (!type || o.type === type)
    && (!ville || entreprise.ville === ville) && (!secteur || entreprise.secteur === secteur) && (!ouv || o.statut === 'ouverte'));
  $('#liste-offres').innerHTML = trouvees.map(carteOffre).join('')
    || `<p class="vide">${offres.length ? 'Aucune offre ne correspond. Essaie de retirer un filtre.' : 'Aucune offre pour le moment. Les offres publiées par les entreprises apparaîtront ici.'}</p>`;
}
function carteOffre(o) {
  const postule = aPostule(o.id), ouverte = o.statut === 'ouverte', fav = favoris.includes(o.id);
  return `<div class="carte">
    ${badge(o.type, o.couleur)} <span class="pastille ${ouverte ? 'acceptee' : 'refusee'}">${esc(o.statut)}</span>
    <h3 style="margin-top:8px">${esc(o.titre)}</h3>
    <small><a href="#" onclick="naviguer('entreprise'); return false">${esc(entreprise.nom)}</a> – ${esc(entreprise.ville)}</small>
    <p>${esc(o.description.slice(0, 110))}${o.description.length > 110 ? '…' : ''}</p>
    <button class="btn clair petit" onclick="detailOffre(${o.id})">Voir le détail</button>
    <button class="btn petit" ${postule || !ouverte ? 'disabled' : ''} onclick="postuler(${o.id})">${postule ? 'Déjà postulé' : ouverte ? 'Postuler' : 'Clôturée'}</button>
    <button class="btn clair petit" aria-pressed="${fav}" onclick="basculerFavori(${o.id})">${fav ? '★ Enregistrée' : '☆ Enregistrer'}</button>
  </div>`;
}
function detailOffre(oid) {
  const o = off(oid);
  ouvrirModale(`<h2>${esc(o.titre)}</h2>${badge(o.type, o.couleur)}
    <p><b>${esc(entreprise.nom)}</b> – ${esc(entreprise.ville)} (${esc(entreprise.secteur)})</p>
    <p>${esc(o.description)}</p>
    <button class="btn" ${aPostule(oid) || o.statut !== 'ouverte' ? 'disabled' : ''} onclick="postuler(${oid})">Postuler</button>
    <button class="btn clair" onclick="modalDemandeAppel()">Demander un appel</button>`);
}
function basculerFavori(oid) {
  const i = favoris.indexOf(oid);
  if (i >= 0) favoris.splice(i, 1); else favoris.push(oid);
  sauver();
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
function envoyerCandidature(ev, oid) {
  ev.preventDefault();
  if (!aPostule(oid)) {
    candidatures.push({ etudiantId, offreId: oid, statut: 'en_attente', motivation: ev.target.elements.motivation.value, date: new Date().toISOString() });
    sauver();
  }
  fermerModale(); naviguer('candidatures');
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
    ${liste.map((c) => { const o = off(c.offreId); return `<div class="ligne">
      <div><b>${esc(o.titre)}</b><br><small>${esc(entreprise.nom)} – envoyée le ${new Date(c.date).toLocaleDateString('fr-FR')}</small></div>
      ${badge(o.type, o.couleur)} <span class="pastille ${c.statut}">${LIBELLE[c.statut]}</span>
      <button class="btn clair petit" onclick="detailOffre(${o.id})">Voir l'offre</button>
      <button class="btn danger petit" onclick="retirerCandidature(${o.id})">Retirer</button>
    </div>`; }).join('') || '<p class="vide">Aucune candidature. Postule depuis la page Offres.</p>'}`;
}
function retirerCandidature(oid) {
  if (!confirm('Retirer cette candidature ?')) return;
  candidatures = candidatures.filter((c) => !(c.etudiantId === etudiantId && c.offreId === oid));
  sauver(); rafraichir();
}

/* ---------- 6. Fil d'actualité ---------- */
function articlePub(p) {
  const aime = (moi().aimes || []).includes(p.id);
  return `<article class="carte post">
    <div class="post-tete"><span class="avatar">${esc(initialeEntreprise())}</span>
      <div><b>${esc(entreprise.nom)}</b><br>${badge(p.type, p.couleur)}</div></div>
    <p style="color:var(--texte)">${esc(p.texte)}</p>
    ${p.image ? `<img src="${esc(p.image)}" alt="Illustration de l'annonce">` : ''}
    <div class="actions">
      <button class="btn clair petit" aria-pressed="${aime}" onclick="aimer(${p.id})">${aime ? '❤️' : '👍'} J'aime (${p.jaime})</button>
      <button class="btn clair petit" onclick="commenter(${p.id})">💬 Commenter (${p.commentaires.length})</button>
      <button class="btn petit" onclick="naviguer('offres')">Postuler</button>
      <button class="btn clair petit" onclick="modalDemandeAppel()">Contacter</button>
    </div>
    ${p.commentaires.map((c) => `<div class="commentaire">${esc(c)}</div>`).join('')}
  </article>`;
}
function pageFil() {
  $('#contenu').innerHTML = entreprise.nom
    ? `<div class="post"><button class="btn ${suivis.includes(1) ? 'clair' : ''}" onclick="basculerSuivi()">${suivis.includes(1) ? 'Entreprise suivie ✓' : 'Suivre ' + esc(entreprise.nom)}</button></div>`
      + (publications.map(articlePub).join('') || '<p class="vide" style="text-align:center">Aucune publication pour le moment.</p>')
    : '<p class="vide">Aucune publication pour le moment. Les annonces des entreprises apparaîtront ici.</p>';
}
function aimer(id) {
  const m = moi(), p = publications.find((x) => x.id === id);
  m.aimes = m.aimes || [];
  const i = m.aimes.indexOf(id);
  if (i >= 0) { m.aimes.splice(i, 1); p.jaime--; } else { m.aimes.push(id); p.jaime++; }
  sauver(); rafraichir();
}
function commenter(id) {
  const texte = prompt('Votre commentaire :');
  if (texte) { publications.find((p) => p.id === id).commentaires.push(`${moi().prenom} : ${texte}`); sauver(); rafraichir(); }
}
function basculerSuivi() {
  const i = suivis.indexOf(1); // une seule entreprise pour l'instant : l'id 1
  if (i >= 0) suivis.splice(i, 1); else suivis.push(1);
  sauver(); rafraichir();
}

/* ---------- 7. Page de l'entreprise ---------- */
function pageEntreprise() {
  if (!entreprise.nom) { $('#contenu').innerHTML = "<p class=\"vide\">Aucune entreprise n'a encore créé son profil.</p>"; return; }
  const site = /^https?:\/\//.test(entreprise.site_web) ? `<a href="${esc(entreprise.site_web)}" target="_blank" rel="noopener">${esc(entreprise.site_web)}</a>` : '';
  $('#contenu').innerHTML = `
    <div class="post-tete"><span class="avatar" style="width:64px;height:64px;font-size:1.6rem">${esc(initialeEntreprise())}</span>
      <div><h2 style="margin:0">${esc(entreprise.nom)}</h2><small>${esc(entreprise.secteur)} – ${esc(entreprise.ville)}</small></div></div>
    <p>${esc(entreprise.description)}</p><p>${site}</p>
    <button class="btn" onclick="basculerSuivi()">${suivis.includes(1) ? 'Suivie ✓' : 'Suivre'}</button>
    <h2>Offres ouvertes</h2>
    <div class="grille">${offres.filter((o) => o.statut === 'ouverte').map(carteOffre).join('') || '<p class="vide">Aucune offre ouverte.</p>'}</div>
    <h2>Publications</h2>${publications.map(articlePub).join('') || '<p class="vide">Aucune publication.</p>'}`;
}

/* ---------- 8. Messages ---------- */
let convOffre = null;
function pageMessages() {
  const convs = mesCandidatures();
  if (!convs.length) { $('#contenu').innerHTML = '<p class="vide">Aucune conversation. Les échanges avec une entreprise apparaissent après une candidature.</p>'; return; }
  if (!convs.some((c) => c.offreId === convOffre)) convOffre = convs[0].offreId;
  const nonLusParConv = convs.map((c) => [c, messagesNonLus(c.offreId)]); // compté AVANT de marquer comme lu
  messages.forEach((m) => { if (m.etudiantId === etudiantId && m.offreId === convOffre && m.expediteur === 'entreprise') m.lu = true; });
  sauver();
  const fil = messages.filter((m) => m.etudiantId === etudiantId && m.offreId === convOffre);
  $('#contenu').innerHTML = `
    <div class="actions">${nonLusParConv.map(([c, n]) => `<button class="btn petit ${c.offreId === convOffre ? '' : 'clair'}" onclick="convOffre=${c.offreId}; rafraichir()">${esc(off(c.offreId).titre)}${n && c.offreId !== convOffre ? ` (${n} nouveau)` : ''}</button>`).join('')}</div>
    <div class="fil-messages">${fil.map((m) => `<div class="bulle ${m.expediteur === 'etudiant' ? 'moi' : ''}">${esc(m.contenu)}</div>`).join('') || '<p class="vide">Aucun message. Écris le premier !</p>'}</div>
    <form onsubmit="return envoyerMessage(event)">
      <label>Ton message <textarea name="contenu" rows="3" required></textarea></label>
      <button class="btn">Envoyer</button>
    </form>`;
}
function envoyerMessage(ev) {
  ev.preventDefault();
  messages.push({ etudiantId, offreId: convOffre, expediteur: 'etudiant', contenu: ev.target.elements.contenu.value, lu: true });
  sauver(); rafraichir();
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
function marquerLue(id) { notifications.find((n) => n.id === id).lu = true; sauver(); rafraichir(); }
function toutLire() { mesNotifs().forEach((n) => { n.lu = true; }); sauver(); rafraichir(); }

/* ---------- 11. Paramètres ---------- */
function pageParametres() {
  const m = moi();
  const interrupteur = (cle, texte) => `<label class="interrupteur">${texte}<input type="checkbox" ${m[cle] !== false ? 'checked' : ''} onchange="moi().${cle} = this.checked; sauver()"></label>`;
  $('#contenu').innerHTML = `<div style="max-width:560px">
    <h2 style="margin-top:0">Confidentialité</h2>
    ${interrupteur('profilPublic', 'Mon profil est visible par les entreprises')}${interrupteur('cvVisible', 'Mon CV est visible par les entreprises')}
    <h2>Notifications</h2>${interrupteur('notifEmail', 'Recevoir un e-mail pour chaque réponse')}
    <h2>Mot de passe</h2>
    <form class="formulaire" onsubmit="event.preventDefault(); alert('À brancher avec la page de connexion.')">
      <label>Nouveau mot de passe <input type="password" minlength="8" required></label>
      <button class="btn">Changer le mot de passe</button>
    </form>
    <h2>Zone de test</h2>
    <button class="btn danger" onclick="supprimerCompte()">Supprimer mon compte</button>
    <button class="btn danger" onclick="toutEffacer()">Effacer toutes les données du site</button></div>`;
}
function supprimerCompte() {
  if (!confirm('Supprimer ton compte, tes candidatures, appels et messages ?')) return;
  etudiants = etudiants.filter((e) => e.id !== etudiantId);
  candidatures = candidatures.filter((c) => c.etudiantId !== etudiantId);
  appels = appels.filter((a) => a.etudiantId !== etudiantId);
  messages = messages.filter((m) => m.etudiantId !== etudiantId);
  notifications = notifications.filter((n) => n.destinataire !== etudiantId);
  etudiantId = null; favoris = []; suivis = [];
  sauver(); location.reload();
}
function toutEffacer() {
  if (confirm("Tout effacer, y compris l'espace entreprise ?")) { localStorage.removeItem(CLE_STOCKAGE); location.reload(); }
}

/* ---------- Démarrage ---------- */
const PAGES = { tableau: pageTableau, offres: pageOffres, candidatures: pageCandidatures, fil: pageFil, appels: pageAppels, messages: pageMessages, profil: pageProfil, entreprise: pageEntreprise, notifications: pageNotifications, parametres: pageParametres };

$('#liens').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) naviguer(b.dataset.page); });
$('#menu-compte').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.page) naviguer(b.dataset.page); else { fermerMenu(); alert('Déconnexion : la page de connexion arrive à la prochaine étape.'); }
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

naviguer(moi() ? 'tableau' : 'profil'); // première visite : création du profil
