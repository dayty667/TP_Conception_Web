/* script.js – logique de l'espace Entreprise (HTML/CSS/JS + Supabase).
   Chaque page est une fonction qui écrit son HTML dans <main id="contenu">. */

/* ---------- Outils ---------- */
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lienSur = (u) => (/^https?:\/\//.test(u || '') ? esc(u) : '#');
const etu = (id) => etudiants.find((e) => e.id === id) || { id, prenom: 'Profil', nom: 'supprimé', email: '', filiere: '', ville: '', contrat: '', disponible: false };
const ent = (id) => entreprises.find((x) => x.id === id) || { id, nom: 'Entreprise' };
const off = (id) => offres.find((o) => o.id === id);
const nomComplet = (e) => `${e.prenom || ''} ${e.nom || ''}`.trim() || 'Étudiant';
const initiales = (e) => ((e.prenom?.[0] || '?') + (e.nom?.[0] || '')).toUpperCase();
const formatDate = (iso) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' });
const LIBELLE = { en_attente: 'En attente', analyse: "En cours d'analyse", acceptee: 'Acceptée', refusee: 'Refusée' };
const COULEURS_TYPE = { stage: '#6C47FF', alternance: '#D6336C', job: '#1E9E6F' };
const badge = (type, couleur) => `<span class="badge" style="background:${esc(couleur)}">${esc(type)}</span>`;

const mesOffres = () => (monEntreprise ? offres.filter((o) => o.entreprise_id === monEntreprise.id) : []);
const mesCandidatures = () => {
  const ids = new Set(mesOffres().map((o) => o.id));
  return candidatures.filter((c) => ids.has(c.offre_id));
};
const mesAppels = () => (monEntreprise ? appels.filter((a) => a.entreprise_id === monEntreprise.id) : []);
const initialeEntreprise = () => (monEntreprise && monEntreprise.nom ? monEntreprise.nom[0].toUpperCase() : '?');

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
  offres: 'Mes offres',
  candidatures: 'Candidatures',
  recherche: 'Recherche de profils',
  fil: "Fil d'actualité",
  profil: "Profil de l'entreprise",
  parametres: 'Paramètres du compte'
};

function naviguer(nom) {
  if (!monEntreprise && nom !== 'parametres') nom = 'profil';
  $('#titre-page').textContent = TITRES[nom];
  document.querySelectorAll('#liens button').forEach((b) => b.classList.toggle('actif', b.dataset.page === nom));
  fermerMenu();
  PAGES[nom]();
  window.scrollTo(0, 0);
}
function fermerMenu() { $('#menu-compte').hidden = true; $('#btn-compte').setAttribute('aria-expanded', 'false'); }

/* ---------- 1. Tableau de bord ---------- */
function pageTableau() {
  const mesOff = mesOffres();
  const mesCand = mesCandidatures();
  const ouvertes = mesOff.filter((o) => o.statut === 'ouverte').length;
  const nouvelles = mesCand.filter((c) => c.statut === 'en_attente').length;
  const aVenir = mesAppels().slice().sort((a, b) => a.date_appel.localeCompare(b.date_appel));

  $('#contenu').innerHTML = `
    <div class="grille">
      <div class="carte stat"><b>${ouvertes}</b>offres ouvertes</div>
      <div class="carte stat"><b>${nouvelles}</b>nouvelles candidatures</div>
      <div class="carte stat"><b>${aVenir.length}</b>appels à venir</div>
    </div>
    <h2>Prochains appels</h2>
    ${aVenir.length ? aVenir.map((a) => `<div class="ligne">
      <div><b>${esc(nomComplet(etu(a.etudiant_id)))}</b><br>
      <small>${formatDate(a.date_appel)} – <a href="${lienSur(a.lien)}" target="_blank" rel="noopener">lien visio</a></small></div>
      <span class="pastille ${a.statut}">${{ confirme: 'Confirmé', reporte: 'Report demandé' }[a.statut] || 'À confirmer'}</span>
      <button class="btn petit" onclick="confirmerAppel(${a.id})">Confirmer</button>
      <button class="btn clair petit" onclick="modalAppel(${a.etudiant_id}, ${a.id})">Reporter</button>
    </div>`).join('') : '<p class="vide">Aucun appel prévu. Planifie-en un depuis la page Recherche ou Candidatures.</p>'}`;
}

async function confirmerAppel(appelId) {
  await majAppel(appelId, { statut: 'confirme' });
  const a = appels.find((x) => x.id === appelId);
  if (a) await notifier(a.etudiant_id, 'appel', `${monEntreprise.nom} a confirmé ton appel du ${formatDate(a.date_appel)}.`);
  pageTableau();
}

function modalAppel(etudiantIdCible, appelId) {
  const existant = appelId ? appels.find((a) => a.id === appelId) : null;
  const lien = existant ? existant.lien : 'https://meet.jit.si/CampusConnect-' + Math.random().toString(36).slice(2, 8);
  ouvrirModale(`<h2>Appel avec ${esc(nomComplet(etu(etudiantIdCible)))}</h2>
    <form onsubmit="return validerAppel(event, ${etudiantIdCible}, ${appelId || 0})">
      <label>Date et heure <input type="datetime-local" name="date" value="${esc(existant ? existant.date_appel : '')}" required></label>
      <label>Lien visio <input type="url" name="lien" value="${esc(lien)}" required></label>
      <button class="btn">Proposer l'appel</button>
    </form>`);
}

async function validerAppel(ev, etudiantIdCible, appelId) {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const dateAppel = f.get('date');
  const lien = f.get('lien');
  if (appelId) {
    await majAppel(appelId, { date_appel: dateAppel, lien, statut: 'a_confirmer' });
  } else {
    await creerAppel({ entreprise_id: monEntreprise.id, etudiant_id: etudiantIdCible, date_appel: dateAppel, lien, statut: 'a_confirmer' });
  }
  await notifier(etudiantIdCible, 'appel', `${monEntreprise.nom} te propose un appel le ${formatDate(dateAppel)}.`);
  fermerModale();
  naviguer('tableau');
  return false;
}

/* ---------- 5. Offres (création + gestion) ---------- */
function pageOffres() {
  const liste = mesOffres();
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
    <div class="grille">${liste.map((o) => `
      <div class="carte">
        ${badge(o.type, o.couleur)} <span class="pastille ${o.statut === 'ouverte' ? 'acceptee' : 'refusee'}">${esc(o.statut)}</span>
        <h3 style="margin-top:8px">${esc(o.titre)}</h3>
        <p>${esc(o.description)}</p>
        <button class="btn clair petit" onclick="basculerOffre(${o.id})">${o.statut === 'ouverte' ? 'Clôturer' : 'Rouvrir'}</button>
        <button class="btn danger petit" onclick="supprimerOffre(${o.id})">Supprimer</button>
      </div>`).join('') || '<p class="vide">Aucune offre pour le moment.</p>'}</div>`;
}

async function creerOffre(ev) {
  ev.preventDefault();
  const f = ev.target.elements;
  await ajouterOffre({
    entreprise_id: monEntreprise.id,
    titre: f.titre.value.trim(),
    type: f.type.value,
    statut: f.statut.value,
    couleur: f.couleur.value,
    description: f.description.value.trim()
  });
  await notifierAbonnes(monEntreprise.id, 'publication', `${monEntreprise.nom} a publié une nouvelle offre : ${f.titre.value.trim()}.`);
  pageOffres();
}

async function basculerOffre(id) {
  const o = off(id);
  if (!o) return;
  await majOffre(id, { statut: o.statut === 'ouverte' ? 'clôturée' : 'ouverte' });
  pageOffres();
}

async function supprimerOffre(id) {
  if (!confirm('Supprimer cette offre et ses candidatures ?')) return;
  await retirerOffre(id);
  pageOffres();
}

/* ---------- 4. Candidatures ---------- */
let filtreOffre = 'tous';
let filtreStatut = 'tous';

function pageCandidatures() {
  const mesOff = mesOffres();
  const toutes = mesCandidatures();
  const liste = toutes.filter((c) => (filtreOffre === 'tous' || c.offre_id == filtreOffre) && (filtreStatut === 'tous' || c.statut === filtreStatut));

  $('#contenu').innerHTML = `
    <div class="filtres">
      <label>Offre <select onchange="filtreOffre=this.value; pageCandidatures()">
        <option value="tous">Toutes</option>
        ${mesOff.map((o) => `<option value="${o.id}" ${filtreOffre == o.id ? 'selected' : ''}>${esc(o.titre)}</option>`).join('')}
      </select></label>
      <label>Statut <select onchange="filtreStatut=this.value; pageCandidatures()">
        <option value="tous">Tous</option>
        ${Object.entries(LIBELLE).map(([k, v]) => `<option value="${k}" ${filtreStatut === k ? 'selected' : ''}>${v}</option>`).join('')}
      </select></label>
    </div>
    ${liste.map((c) => {
      const e = etu(c.etudiant_id);
      const o = off(c.offre_id) || { titre: 'Offre' };
      const args = `${c.etudiant_id}, ${c.offre_id}`;
      const nonLus = messages.filter((m) => m.etudiant_id === c.etudiant_id && m.offre_id === c.offre_id && m.expediteur === 'etudiant' && !m.lu).length;
      return `<div class="ligne">
        <span class="avatar">${esc(initiales(e))}</span>
        <div><b>${esc(nomComplet(e))}</b><br><small>${esc(o.titre)}${c.motivation ? ' – « ' + esc(c.motivation.slice(0, 70)) + (c.motivation.length > 70 ? '…' : '') + ' »' : ''}</small></div>
        <span class="pastille ${c.statut}">${LIBELLE[c.statut]}</span>
        <button class="btn clair petit" onclick="voirProfil(${e.id}, ${c.offre_id})">Voir profil</button>
        <button class="btn clair petit" onclick="changerStatut(${args}, 'analyse')">Analyser</button>
        <button class="btn petit" onclick="changerStatut(${args}, 'acceptee')">Accepter</button>
        <button class="btn danger petit" onclick="changerStatut(${args}, 'refusee')">Refuser</button>
        <button class="btn clair petit" onclick="repondre(${args})">Messages${nonLus ? ` (${nonLus})` : ''}</button>
      </div>`;
    }).join('') || (toutes.length ? '<p class="vide">Aucune candidature ne correspond à ces filtres.</p>' : '<p class="vide">Aucune candidature pour le moment. Elles apparaîtront ici quand des étudiants postuleront à tes offres.</p>')}`;
}

async function changerStatut(etudiantIdCible, offreId, statut) {
  await majStatutCandidature(etudiantIdCible, offreId, statut);
  const o = off(offreId);
  await notifier(etudiantIdCible, 'candidature', `Ta candidature « ${o ? o.titre : 'Offre'} » : ${LIBELLE[statut]}.`);
  pageCandidatures();
}

function voirProfil(id, offreId) {
  const e = etu(id);
  const cand = offreId ? candidatures.find((c) => c.etudiant_id === id && c.offre_id === offreId) : null;
  const cvLien = e.cv_visible !== false && e.cv && e.cv.data
    ? `<a class="btn clair petit" href="${esc(e.cv.data)}" download="${esc(e.cv.nom || 'cv.pdf')}">📄 CV : ${esc(e.cv.nom || 'Télécharger')}</a> `
    : '';
  const lettreLien = e.cv_visible !== false && e.lettre && e.lettre.data
    ? `<a class="btn clair petit" href="${esc(e.lettre.data)}" download="${esc(e.lettre.nom || 'lettre.pdf')}">✉️ Lettre : ${esc(e.lettre.nom || 'Télécharger')}</a>`
    : '';

  ouvrirModale(`<h2>${esc(nomComplet(e))}</h2>
    <p>🎓 ${esc(e.filiere || 'Filière non précisée')}<br>📍 ${esc(e.ville || 'Ville non précisée')}<br>✉️ ${esc(e.email)}<br>
    ✓ Recherche : ${esc(e.contrat || 'non précisé')}${e.date_debut ? ` (à partir du ${esc(e.date_debut)})` : ''}<br>
    ${e.disponible ? '✓ Disponible' : '✗ Pas disponible'}</p>
    ${e.competences ? `<p><b>Compétences :</b> ${esc(e.competences)}</p>` : ''}
    ${e.presentation ? `<p>${esc(e.presentation)}</p>` : ''}
    ${cand && cand.motivation ? `<p><b>Message de motivation :</b><br>${esc(cand.motivation)}</p>` : ''}
    ${cvLien || lettreLien ? `<p>${cvLien}${lettreLien}</p>` : ''}
    <button class="btn" onclick="modalAppel(${e.id})">Planifier un appel</button>`);
}

async function repondre(etudiantIdCible, offreId) {
  await marquerMessagesLusDb(etudiantIdCible, offreId, 'etudiant');
  pageCandidatures();
  const fil = messages.filter((m) => m.etudiant_id === etudiantIdCible && m.offre_id === offreId);
  ouvrirModale(`<h2>Messages avec ${esc(nomComplet(etu(etudiantIdCible)))}</h2>
    <div class="fil-messages">${fil.map((m) => `<div class="bulle ${m.expediteur === 'entreprise' ? 'moi' : ''}">${esc(m.contenu)}</div>`).join('') || '<p class="vide">Aucun message pour le moment.</p>'}</div>
    <form onsubmit="return envoyerMessage(event, ${etudiantIdCible}, ${offreId})">
      <label>Votre message <textarea name="contenu" rows="3" required></textarea></label>
      <button class="btn">Envoyer</button>
    </form>`);
}

async function envoyerMessage(ev, etudiantIdCible, offreId) {
  ev.preventDefault();
  const contenu = ev.target.elements.contenu.value.trim();
  if (!contenu) return false;
  await envoyerMsgDb({
    entreprise_id: monEntreprise.id,
    etudiant_id: etudiantIdCible,
    offre_id: offreId,
    expediteur: 'entreprise',
    contenu,
    lu: false
  });
  await notifier(etudiantIdCible, 'message', `Nouveau message de ${monEntreprise.nom}.`);
  await repondre(etudiantIdCible, offreId);
  return false;
}

/* ---------- 6. Recherche avec filtres ---------- */
function pageRecherche() {
  const publics = etudiants.filter((e) => e.profil_public !== false);
  const options = (cle) => [...new Set(publics.map((e) => e[cle]).filter(Boolean))].map((v) => `<option>${esc(v)}</option>`).join('');
  $('#contenu').innerHTML = `
    <form class="filtres" oninput="resultatsRecherche()" onsubmit="return false">
      <label>Recherche <input type="search" id="r-texte" placeholder="Nom, filière, compétence…"></label>
      <label>Filière <select id="r-filiere"><option value="">Toutes</option>${options('filiere')}</select></label>
      <label>Contrat <select id="r-contrat"><option value="">Tous</option><option>stage</option><option>alternance</option><option>job</option></select></label>
      <label>Ville <select id="r-ville"><option value="">Toutes</option>${options('ville')}</select></label>
      <label class="coche"><input type="checkbox" id="r-dispo">Disponibles</label>
    </form>
    <div class="grille" id="resultats"></div>`;
  resultatsRecherche();
}

function resultatsRecherche() {
  const texte = $('#r-texte').value.toLowerCase();
  const filiere = $('#r-filiere').value;
  const contrat = $('#r-contrat').value;
  const ville = $('#r-ville').value;
  const dispo = $('#r-dispo').checked;

  const trouves = etudiants.filter((e) =>
    e.profil_public !== false &&
    (nomComplet(e) + ' ' + (e.filiere || '') + ' ' + (e.competences || '')).toLowerCase().includes(texte) &&
    (!filiere || e.filiere === filiere) &&
    (!contrat || e.contrat === contrat) &&
    (!ville || e.ville === ville) &&
    (!dispo || e.disponible)
  );

  $('#resultats').innerHTML = trouves.map((e) => `
    <div class="carte"><h3>${esc(nomComplet(e))}</h3>
      <p>${esc(e.filiere || 'Filière')} – ${esc(e.ville || 'Ville')}<br>Recherche : ${esc(e.contrat || 'non précisé')}</p>
      <button class="btn clair petit" onclick="voirProfil(${e.id})">Voir profil</button>
      <button class="btn petit" onclick="modalAppel(${e.id})">Planifier un appel</button>
    </div>`).join('') || (etudiants.length ? '<p class="vide">Aucun profil trouvé. Essaie de retirer un filtre.</p>' : '<p class="vide">Aucun étudiant inscrit pour le moment.</p>');
}

/* ---------- 7. Fil de publications ---------- */
function pageFil() {
  $('#contenu').innerHTML = `
    <form class="carte formulaire post" onsubmit="publier(event)">
      <label>Nouvelle annonce <textarea name="texte" rows="3" required placeholder="Annonce ton stage, ton alternance ou ton job…"></textarea></label>
      <div class="deux">
        <label>Type <select name="type"><option value="stage">Stage</option><option value="alternance">Alternance</option><option value="job">Job</option></select></label>
        <label>Image (optionnelle, max 400 Ko) <input type="file" name="image" accept="image/*"></label>
      </div>
      <button class="btn">Publier</button>
    </form>
    ${publications.map((p) => {
      const auteur = ent(p.entreprise_id);
      const jaimes = Array.isArray(p.jaimes_ids) ? p.jaimes_ids : [];
      const comms = Array.isArray(p.commentaires) ? p.commentaires : [];
      const aime = jaimes.includes(utilisateur.id);
      const estAMoi = p.entreprise_id === monEntreprise.id;
      return `
      <article class="carte post">
        <div class="post-tete"><span class="avatar">${esc((auteur.nom || '?')[0].toUpperCase())}</span>
          <div><b>${esc(auteur.nom || 'Entreprise')}</b><br>${badge(p.type, p.couleur)}</div></div>
        <p style="color:var(--texte)">${esc(p.texte)}</p>
        ${p.image ? `<img src="${esc(p.image)}" alt="Illustration de l'annonce">` : ''}
        <div class="actions">
          <button class="btn clair petit" onclick="aimer(${p.id})">${aime ? '❤️' : '👍'} J'aime (${jaimes.length})</button>
          <button class="btn clair petit" onclick="commenter(${p.id})">💬 Commenter (${comms.length})</button>
          ${estAMoi ? `<button class="btn danger petit" onclick="supprimerPublication(${p.id})">Supprimer</button>` : ''}
        </div>
        ${comms.map((c) => `<div class="commentaire">${esc(c)}</div>`).join('')}
      </article>`;
    }).join('') || '<p class="vide" style="text-align:center">Aucune publication pour le moment. Écris ta première annonce ci-dessus.</p>'}`;
}

function publier(ev) {
  ev.preventDefault();
  const f = ev.target.elements;
  const type = f.type.value;
  const texte = f.texte.value.trim();
  const fichier = f.image.files[0];

  const ajouter = async (image) => {
    await ajouterPublicationDb({
      entreprise_id: monEntreprise.id,
      texte,
      type,
      couleur: COULEURS_TYPE[type],
      image
    });
    await notifierAbonnes(monEntreprise.id, 'publication', `${monEntreprise.nom} a publié une annonce.`);
    pageFil();
  };

  if (fichier) {
    if (fichier.size > 400000) {
      alert('Image trop lourde (400 Ko maximum).');
      return;
    }
    const lecteur = new FileReader();
    lecteur.onload = () => ajouter(lecteur.result);
    lecteur.readAsDataURL(fichier);
  } else {
    ajouter('');
  }
}

async function supprimerPublication(id) {
  await retirerPublicationDb(id);
  pageFil();
}

async function aimer(id) {
  const p = publications.find((x) => x.id === id);
  if (!p) return;
  const jaimes = Array.isArray(p.jaimes_ids) ? [...p.jaimes_ids] : [];
  const i = jaimes.indexOf(utilisateur.id);
  if (i >= 0) jaimes.splice(i, 1); else jaimes.push(utilisateur.id);
  await majPublicationDb(id, { jaimes_ids: jaimes });
  pageFil();
}

async function commenter(id) {
  const texte = prompt('Votre commentaire :');
  if (!texte || !texte.trim()) return;
  const p = publications.find((x) => x.id === id);
  if (!p) return;
  const comms = Array.isArray(p.commentaires) ? [...p.commentaires] : [];
  comms.push(`${monEntreprise.nom} : ${texte.trim()}`);
  await majPublicationDb(id, { commentaires: comms });
  pageFil();
}

/* ---------- 3. Profil de l'entreprise ---------- */
function pageProfil() {
  const e = monEntreprise || {};
  $('#contenu').innerHTML = `
    <form class="formulaire" style="max-width:560px" onsubmit="sauverProfil(event)">
      ${e.nom ? '' : '<p><b>Bienvenue sur CampusConnect !</b> Commence par présenter ton entreprise.</p>'}
      <div class="post-tete" style="margin-bottom:16px"><span class="avatar" style="width:64px;height:64px;font-size:1.6rem">${esc(initialeEntreprise())}</span><small>Logo généré depuis le nom de ton entreprise</small></div>
      <label>Nom <input name="nom" value="${esc(e.nom)}" required></label>
      <label>Secteur <input name="secteur" value="${esc(e.secteur)}"></label>
      <label>Ville <input name="ville" value="${esc(e.ville)}"></label>
      <label>Site web <input type="url" name="site_web" value="${esc(e.site_web)}" placeholder="https://…"></label>
      <label>Description <textarea name="description" rows="3">${esc(e.description)}</textarea></label>
      <button class="btn">Enregistrer le profil</button>
    </form>`;
}

async function sauverProfil(ev) {
  ev.preventDefault();
  const premiereFois = !monEntreprise;
  const champs = {};
  for (const [cle, valeur] of new FormData(ev.target)) champs[cle] = valeur.trim();
  await sauverEntreprise(champs);
  $('#avatar').textContent = initialeEntreprise();
  if (premiereFois) naviguer('tableau'); else pageProfil();
}

/* ---------- Paramètres du compte ---------- */
function pageParametres() {
  const e = monEntreprise || { profil_public: true, notif_email: true, notif_appels: false };
  const interrupteur = (cle, texte) => `<label class="interrupteur">${texte}<input type="checkbox" ${e[cle] !== false ? 'checked' : ''} onchange="majParam('${cle}', this.checked)"></label>`;
  $('#contenu').innerHTML = `<div style="max-width:560px">
    <h2 style="margin-top:0">Confidentialité</h2>${interrupteur('profil_public', 'Profil visible par les étudiants')}
    <h2>Notifications</h2>${interrupteur('notif_email', 'Recevoir un e-mail pour chaque candidature')}${interrupteur('notif_appels', 'Rappel avant chaque appel')}
    <h2>Mot de passe</h2>
    <form class="formulaire" onsubmit="changerMotDePasse(event)">
      <label>Nouveau mot de passe <input type="password" name="mdp" minlength="8" required></label>
      <button class="btn">Changer le mot de passe</button>
    </form>
    <h2>Suppression</h2>
    <button class="btn danger" onclick="if (confirm('Supprimer ton profil entreprise, ses offres et ses données ?')) supprimerMonProfilDb('employeur')">Supprimer mon profil entreprise</button></div>`;
}

async function majParam(cle, valeur) {
  if (!monEntreprise) return alert("Enregistre d'abord ton profil entreprise.");
  await sauverEntreprise({ [cle]: valeur });
}

/* ---------- Démarrage ---------- */
const PAGES = {
  tableau: pageTableau,
  offres: pageOffres,
  candidatures: pageCandidatures,
  recherche: pageRecherche,
  fil: pageFil,
  profil: pageProfil,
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
    const session = await verifierSession('employeur');
    if (!session) return;
    utilisateur = session.user;
    await chargerDonnees('employeur');
    $('#avatar').textContent = initialeEntreprise();
    naviguer(monEntreprise && monEntreprise.nom ? 'tableau' : 'profil');
  } catch (e) {
    afficherErreur(e);
  }
})();
