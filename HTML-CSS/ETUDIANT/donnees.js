/* donnees.js – stockage des données dans le navigateur (localStorage). */
const CLE_STOCKAGE = 'campusconnect_entreprise';

const etatParDefaut = () => ({
  entreprise: { nom: '', secteur: '', ville: '', site_web: '', description: '' },
  etudiants: [], offres: [], candidatures: [], appels: [], messages: [], publications: [],
  parametres: { profilPublic: true, notifEmail: true, notifAppels: false },
  etudiantId: null, favoris: [], suivis: [], notifications: [],
  comptes: [], // { id, role: 'etudiant' | 'entreprise', email, motDePasse, profilId }
  session: null // { compteId, role, email }
});

let etat;
try { etat = { ...etatParDefaut(), ...JSON.parse(localStorage.getItem(CLE_STOCKAGE) || '{}') }; }
catch (e) { etat = etatParDefaut(); }

let {
  entreprise, etudiants, offres, candidatures, appels, messages,
  publications, parametres, etudiantId, favoris, suivis, notifications,
  comptes, session
} = etat;

function sauver() {
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify({
      entreprise, etudiants, offres, candidatures, appels, messages,
      publications, parametres, etudiantId, favoris, suivis, notifications,
      comptes, session
    }));
  } catch (e) {
    alert("Enregistrement impossible : l'espace du navigateur est plein (image trop lourde ?).");
  }
}

function notifier(destinataire, type, contenu) {
  notifications.push({
    id: Date.now() + Math.floor(Math.random() * 1000),
    destinataire, type, contenu, lu: false, date: new Date().toISOString()
  });
}