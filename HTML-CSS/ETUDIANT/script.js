/* script.js – logique de l'espace Entreprise (HTML/CSS/JS pur).
   Chaque page est une fonction qui écrit son HTML dans <main id="contenu">. */

/* ---------- Outils ---------- */
const $ = (s) => document.querySelector(s);
// Protège contre l'injection de HTML dans les textes saisis
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const etu = (id) => etudiants.find((e) => e.id === id) || { id, prenom: 'Profil', nom: 'supprimé', email: '', filiere: '', ville: '', contrat: '', disponible: false };
const off = (id) => offres.find((o) => o.id === id);
const nomComplet = (e) => `${e.prenom} ${e.nom}`;
const initiales = (e) => e.prenom[0] + e.nom[0];
const formatDate = (iso) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' });
const LIBELLE = { en_attente: 'En attente', analyse: "En cours d'analyse", acceptee: 'Acceptée', refusee: 'Refusée' };
const COULEURS_TYPE = { stage: '#6C47FF', alternance: '#D6336C', job: '#1E9E6F' }; // couleurs par défaut
const badge = (type, couleur) => `<span class="badge" style="background:${esc(couleur)}">${esc(type)}</span>`;

window.addEventListener('error', (e) => {
  $('#contenu').innerHTML = `<p><b>Oups, une erreur est survenue :</b></p><pre style="white-space:pre-wrap">${esc(e.message)}</pre><p class="vide">Ouvre la console (F12) pour plus de détails.</p>`;
});
const initialeEntreprise = () => (entreprise.nom ? entreprise.nom[0].toUpperCase() : '?');

/* ---------- Fenêtre modale ---------- */
function ouvrirModale(html) {
  $('#boite').innerHTML = html + '<br><button class="btn-lien" onclick="fermerModale()">Fermer</button>';
  $('#modale').hidden = false;
  $('#boite').querySelector('input, textarea, button')?.focus();
}
function fermerModale() { $('#modale').hidden = true; }

/* ---------- Navigation ---------- */
const TITRES = { tableau: 'Tableau de bord', offres: 'Mes offres', candidatures: 'Candidatures', recherche: 'Recherche de profils', fil: "Fil d'actualité", profil: "Profil de l'entreprise", parametres: 'Paramètres du compte' };

function naviguer(nom) {
  $('#titre-page').textContent = TITRES[nom];
  document.querySelectorAll('#liens button').forEach((b) => b.classList.toggle('actif', b.dataset.page === nom));
  fermerMenu();
  PAGES[nom]();
  window.scrollTo(0, 0);
}
function fermerMenu() { $('#menu-compte').hidden = true; $('#btn-compte').setAttribute('aria-expanded', 'false'); }

/* ---------- 1. Tableau de bord ---------- */
function pageTableau() {
  const ouvertes = offres.filter((o) => o.statut === 'ouverte').length;
  const nouvelles = candidatures.filter((c) => c.statut === 'en_attente').length;
  const aVenir = appels.slice().sort((a, b) => a.date.localeCompare(b.date));
  $('#contenu').innerHTML = `
    <div class="grille">
      <div class="carte stat"><b>${ouvertes}</b>offres ouvertes</div>
      <div class="carte stat"><b>${nouvelles}</b>nouvelles candidatures</div>
      <div class="carte stat"><b>${aVenir.length}</b>appels à venir</div>
    </div>
    <h2>Prochains appels</h2>
    ${aVenir.length ? aVenir.map((a) => {
      const i = appels.indexOf(a);
      return `<div class="ligne">
        <div><b>${esc(nomComplet(etu(a.etudiantId)))}</b><br>
        <small>${formatDate(a.date)} – <a href="${esc(a.lien)}" target="_blank" rel="noopener">lien visio</a></small></div>
        <span class="pastille ${a.statut}">${{ confirme: 'Confirmé', reporte: 'Report demandé' }[a.statut] || 'À confirmer'}</span>
        <button class="btn petit" onclick="confirmerAppel(${i})">Confirmer</button>
        <button class="btn clair petit" onclick="modalAppel(${a.etudiantId}, ${i})">Reporter</button>
      </div>`;
    }).join('') : '<p class="vide">Aucun appel prévu. Planifie-en un depuis la page Recherche ou Candidatures.</p>'}`;
}
function confirmerAppel(i) { appels[i].statut = 'confirme'; sauver(); pageTableau(); }

/* Planifier (ou reporter si idx est donné) un appel */
function modalAppel(etudiantId, idx) {
  const lien = idx !== undefined ? appels[idx].lien : 'https://meet.jit.si/CampusConnect-' + Math.random().toString(36).slice(2, 8);
  ouvrirModale(`<h2>Appel avec ${esc(nomComplet(etu(etudiantId)))}</h2>
    <form onsubmit="return validerAppel(event, ${etudiantId}, ${idx === undefined ? -1 : idx})">
      <label>Date et heure <input type="datetime-local" name="date" required></label>
      <label>Lien visio <input type="url" name="lien" value="${esc(lien)}" required></label>
      <button class="btn">Proposer l'appel</button>
    </form>`);
}
function validerAppel(ev, etudiantId, idx) {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const appel = { etudiantId, date: f.get('date'), lien: f.get('lien'), statut: 'a_confirmer' };
  if (idx >= 0) appels[idx] = appel; else appels.push(appel);
  notifier(etudiantId, 'appel', `${entreprise.nom} te propose un appel le ${formatDate(appel.date)}.`);
  sauver(); fermerModale(); naviguer('tableau');
  return false;
}

/* ---------- 5. Offres (création + gestion) ---------- */
function pageOffres() {
  $('#contenu').innerHTML = `
    <form class="carte formulaire" onsubmit="creerOffre(event)">
      <h3>Créer une offre</h3><br>
      <label>Titre <input name="titre" required></label>
      <label>Description <textarea name="description" rows="3" required></textarea></label>
      <div class="deux">
        <label>Type
          <select name="type" onchange="$('#couleur-offre').value = COULEURS_TYPE[this.value]">
            <option value="stage">Stage</option><option value="alternance">Alternance</option><option value="job">Job</option>
          </select></label>
        <label>Statut
          <select name="statut"><option value="ouverte">Ouverte</option><option value="clôturée">Clôturée</option></select></label>
        <label>Couleur du badge <input type="color" name="couleur" id="couleur-offre" value="${COULEURS_TYPE.stage}"></label>
      </div>
      <button class="btn">Publier l'offre</button>
    </form>
    <h2>Mes offres</h2>
    <div class="grille">${offres.map((o) => `
      <div class="carte">
        ${badge(o.type, o.couleur)} <span class="pastille ${o.statut === 'ouverte' ? 'acceptee' : 'refusee'}">${esc(o.statut)}</span>
        <h3 style="margin-top:8px">${esc(o.titre)}</h3>
        <p>${esc(o.description)}</p>
        <button class="btn clair petit" onclick="basculerOffre(${o.id})">${o.statut === 'ouverte' ? 'Clôturer' : 'Rouvrir'}</button>
        <button class="btn danger petit" onclick="supprimerOffre(${o.id})">Supprimer</button>
      </div>`).join('') || '<p class="vide">Aucune offre pour le moment.</p>'}</div>`;
}
function creerOffre(ev) {
  ev.preventDefault();
  const f = ev.target.elements;
  offres.push({ id: Date.now(), titre: f.titre.value, type: f.type.value, statut: f.statut.value, couleur: f.couleur.value, description: f.description.value });
  if (suivis.includes(1) && etudiants.length) notifier(etudiants[0].id, 'publication', `${entreprise.nom} a publié une nouvelle offre : ${f.titre.value}.`);
  sauver(); pageOffres();
}
function basculerOffre(id) { const o = off(id); o.statut = o.statut === 'ouverte' ? 'clôturée' : 'ouverte'; sauver(); pageOffres(); }
function supprimerOffre(id) {
  if (!confirm('Supprimer cette offre et ses candidatures ?')) return;
  offres = offres.filter((o) => o.id !== id);
  candidatures = candidatures.filter((c) => c.offreId !== id);
  sauver(); pageOffres();
}

/* ---------- 4. Candidatures ---------- */
let filtreOffre = 'tous', filtreStatut = 'tous';

function pageCandidatures() {
  const liste = candidatures.filter((c) => (filtreOffre === 'tous' || c.offreId == filtreOffre) && (filtreStatut === 'tous' || c.statut === filtreStatut));
  $('#contenu').innerHTML = `
    <div class="filtres">
      <label>Offre <select onchange="filtreOffre=this.value; pageCandidatures()">
        <option value="tous">Toutes</option>
        ${offres.map((o) => `<option value="${o.id}" ${filtreOffre == o.id ? 'selected' : ''}>${esc(o.titre)}</option>`).join('')}
      </select></label>
      <label>Statut <select onchange="filtreStatut=this.value; pageCandidatures()">
        <option value="tous">Tous</option>
        ${Object.entries(LIBELLE).map(([k, v]) => `<option value="${k}" ${filtreStatut === k ? 'selected' : ''}>${v}</option>`).join('')}
      </select></label>
    </div>
    ${liste.map((c) => {
      const e = etu(c.etudiantId), o = off(c.offreId), args = `${c.etudiantId}, ${c.offreId}`;
      return `<div class="ligne">
        <span class="avatar">${esc(initiales(e))}</span>
        <div><b>${esc(nomComplet(e))}</b><br><small>${esc(o.titre)}</small></div>
        <span class="pastille ${c.statut}">${LIBELLE[c.statut]}</span>
        <button class="btn clair petit" onclick="voirProfil(${e.id})">Voir profil</button>
        <button class="btn clair petit" onclick="changerStatut(${args}, 'analyse')">Analyser</button>
        <button class="btn petit" onclick="changerStatut(${args}, 'acceptee')">Accepter</button>
        <button class="btn danger petit" onclick="changerStatut(${args}, 'refusee')">Refuser</button>
        <button class="btn clair petit" onclick="repondre(${args})">Répondre</button>
      </div>`;
    }).join('') || (candidatures.length ? '<p class="vide">Aucune candidature ne correspond à ces filtres.</p>' : '<p class="vide">Aucune candidature pour le moment. Elles apparaîtront ici quand des étudiants postuleront à tes offres.</p>')}`;
}
function changerStatut(etudiantId, offreId, statut) {
  candidatures.find((c) => c.etudiantId === etudiantId && c.offreId === offreId).statut = statut;
  notifier(etudiantId, 'candidature', `Ta candidature « ${off(offreId).titre} » : ${LIBELLE[statut]}.`);
  sauver(); pageCandidatures();
}
function voirProfil(id) {
  const e = etu(id);
  ouvrirModale(`<h2>${esc(nomComplet(e))}</h2>
    <p>🎓 ${esc(e.filiere)}<br>📍 ${esc(e.ville)}<br>✉️ ${esc(e.email)}<br>
    ✓ Recherche : ${esc(e.contrat)}<br>${e.disponible ? '✓ Disponible' : '✗ Pas disponible'}</p>
    <button class="btn" onclick="modalAppel(${e.id})">Planifier un appel</button>`);
}
function repondre(etudiantId, offreId) {
  ouvrirModale(`<h2>Répondre à ${esc(nomComplet(etu(etudiantId)))}</h2>
    <form onsubmit="return envoyerMessage(event, ${etudiantId}, ${offreId})">
      <label>Votre message <textarea name="contenu" rows="4" required></textarea></label>
      <button class="btn">Envoyer</button>
    </form>`);
}
function envoyerMessage(ev, etudiantId, offreId) {
  ev.preventDefault();
  messages.push({ etudiantId, offreId, expediteur: 'entreprise', contenu: ev.target.elements.contenu.value, lu: false });
  notifier(etudiantId, 'message', `Nouveau message de ${entreprise.nom}.`);
  sauver();
  ouvrirModale('<h2>Message envoyé ✓</h2>');
  return false;
}

/* ---------- 6. Recherche avec filtres ---------- */
function pageRecherche() {
  const options = (cle) => [...new Set(etudiants.map((e) => e[cle]))].map((v) => `<option>${esc(v)}</option>`).join('');
  $('#contenu').innerHTML = `
    <form class="filtres" oninput="resultatsRecherche()" onsubmit="return false">
      <label>Recherche <input type="search" id="r-texte" placeholder="Nom, filière…"></label>
      <label>Filière <select id="r-filiere"><option value="">Toutes</option>${options('filiere')}</select></label>
      <label>Contrat <select id="r-contrat"><option value="">Tous</option><option>stage</option><option>alternance</option><option>job</option></select></label>
      <label>Ville <select id="r-ville"><option value="">Toutes</option>${options('ville')}</select></label>
      <label class="coche"><input type="checkbox" id="r-dispo">Disponibles</label>
    </form>
    <div class="grille" id="resultats"></div>`;
  resultatsRecherche();
}
function resultatsRecherche() {
  const texte = $('#r-texte').value.toLowerCase(), filiere = $('#r-filiere').value, contrat = $('#r-contrat').value, ville = $('#r-ville').value, dispo = $('#r-dispo').checked;
  const trouves = etudiants.filter((e) =>
    e.profilPublic !== false && (nomComplet(e) + e.filiere).toLowerCase().includes(texte) && (!filiere || e.filiere === filiere) &&
    (!contrat || e.contrat === contrat) && (!ville || e.ville === ville) && (!dispo || e.disponible));
  $('#resultats').innerHTML = trouves.map((e) => `
    <div class="carte"><h3>${esc(nomComplet(e))}</h3>
      <p>${esc(e.filiere)} – ${esc(e.ville)}<br>Recherche : ${esc(e.contrat)}</p>
      <button class="btn clair petit" onclick="voirProfil(${e.id})">Voir profil</button>
      <button class="btn petit" onclick="modalAppel(${e.id})">Planifier un appel</button>
    </div>`).join('') || (etudiants.length ? '<p class="vide">Aucun profil trouvé. Essaie de retirer un filtre.</p>' : '<p class="vide">Aucun étudiant inscrit pour le moment. Les profils apparaîtront ici quand l\'espace étudiant sera en ligne.</p>');
}

/* ---------- 7. Fil de publications ---------- */
function pageFil() {
  $('#contenu').innerHTML = `
    <form class="carte formulaire post" onsubmit="publier(event)">
      <label>Nouvelle annonce <textarea name="texte" rows="3" required placeholder="Annonce ton stage, ton alternance ou ton job…"></textarea></label>
      <div class="deux">
        <label>Type <select name="type"><option value="stage">Stage</option><option value="alternance">Alternance</option><option value="job">Job</option></select></label>
        <label>Image (optionnelle) <input type="file" name="image" accept="image/*"></label>
      </div>
      <button class="btn">Publier</button>
    </form>
    ${publications.map((p) => `
      <article class="carte post">
        <div class="post-tete"><span class="avatar">${esc(initialeEntreprise())}</span>
          <div><b>${esc(entreprise.nom || 'Mon entreprise')}</b><br>${badge(p.type, p.couleur)}</div></div>
        <p style="color:var(--texte)">${esc(p.texte)}</p>
        ${p.image ? `<img src="${esc(p.image)}" alt="Illustration de l'annonce">` : ''}
        <div class="actions">
          <button class="btn clair petit" onclick="aimer(${p.id})">👍 J'aime (${p.jaime})</button>
          <button class="btn clair petit" onclick="commenter(${p.id})">💬 Commenter (${p.commentaires.length})</button>
          <button class="btn petit" onclick="alert('Aperçu : ce bouton sera actif côté étudiant.')">Postuler</button>
          <button class="btn danger petit" onclick="supprimerPublication(${p.id})">Supprimer</button>
        </div>
        ${p.commentaires.map((c) => `<div class="commentaire">${esc(c)}</div>`).join('')}
      </article>`).join('') || '<p class="vide" style="text-align:center">Aucune publication pour le moment. Écris ta première annonce ci-dessus.</p>'}`;
}
function publier(ev) {
  ev.preventDefault();
  const f = ev.target.elements, type = f.type.value, fichier = f.image.files[0];
  const ajouter = (image) => {
    publications.unshift({ id: Date.now(), texte: f.texte.value, type, couleur: COULEURS_TYPE[type], image, jaime: 0, commentaires: [] });
    if (suivis.includes(1) && etudiants.length) notifier(etudiants[0].id, 'publication', `${entreprise.nom} a publié une annonce.`);
    sauver(); pageFil();
  };
  if (fichier) { const lecteur = new FileReader(); lecteur.onload = () => ajouter(lecteur.result); lecteur.readAsDataURL(fichier); }
  else ajouter('');
}
function supprimerPublication(id) { publications = publications.filter((p) => p.id !== id); sauver(); pageFil(); }
function aimer(id) { publications.find((p) => p.id === id).jaime++; sauver(); pageFil(); }
function commenter(id) {
  const texte = prompt('Votre commentaire :');
  if (texte) { publications.find((p) => p.id === id).commentaires.push(texte); sauver(); pageFil(); }
}

/* ---------- 3. Profil de l'entreprise ---------- */
function pageProfil() {
  $('#contenu').innerHTML = `
    <form class="formulaire" style="max-width:560px" onsubmit="sauverProfil(event)">
      ${entreprise.nom ? '' : '<p><b>Bienvenue sur CampusConnect !</b> Commence par présenter ton entreprise.</p>'}
      <div class="post-tete" style="margin-bottom:16px"><span class="avatar" style="width:64px;height:64px;font-size:1.6rem">${esc(initialeEntreprise())}</span><small>Logo (à venir : import d'image)</small></div>
      <label>Nom <input name="nom" value="${esc(entreprise.nom)}" required></label>
      <label>Secteur <input name="secteur" value="${esc(entreprise.secteur)}"></label>
      <label>Ville <input name="ville" value="${esc(entreprise.ville)}"></label>
      <label>Site web <input type="url" name="site_web" value="${esc(entreprise.site_web)}"></label>
      <label>Description <textarea name="description" rows="3">${esc(entreprise.description)}</textarea></label>
      <button class="btn">Enregistrer le profil</button>
    </form>`;
}
function sauverProfil(ev) {
  ev.preventDefault();
  const premiereFois = !entreprise.nom;
  for (const [cle, valeur] of new FormData(ev.target)) entreprise[cle] = valeur;
  sauver();
  $('#avatar').textContent = initialeEntreprise();
  if (premiereFois) naviguer('tableau'); else pageProfil();
}

/* ---------- Paramètres du compte ---------- */
function pageParametres() {
  const interrupteur = (cle, texte) => `<label class="interrupteur">${texte}<input type="checkbox" ${parametres[cle] ? 'checked' : ''} onchange="parametres.${cle} = this.checked; sauver()"></label>`;
  $('#contenu').innerHTML = `<div style="max-width:560px">
    <h2 style="margin-top:0">Confidentialité</h2>${interrupteur('profilPublic', "Profil visible par les étudiants")}
    <h2>Notifications</h2>${interrupteur('notifEmail', 'Recevoir un e-mail pour chaque candidature')}${interrupteur('notifAppels', "Rappel avant chaque appel")}
    <h2>Mot de passe</h2>
    <form class="formulaire" onsubmit="event.preventDefault(); alert('À brancher avec la page de connexion.')">
      <label>Nouveau mot de passe <input type="password" minlength="8" required></label>
      <button class="btn">Changer le mot de passe</button>
    </form>
    <h2>Zone de test</h2>
    <button class="btn danger" onclick="if (confirm('Tout effacer ?')) { localStorage.removeItem(CLE_STOCKAGE); location.reload(); }">Effacer toutes mes données</button></div>`;
}

/* ---------- Démarrage ---------- */
const PAGES = { tableau: pageTableau, offres: pageOffres, candidatures: pageCandidatures, recherche: pageRecherche, fil: pageFil, profil: pageProfil, parametres: pageParametres };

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

$('#avatar').textContent = initialeEntreprise();
naviguer(entreprise.nom ? 'tableau' : 'profil'); // première visite : on commence par le profil
