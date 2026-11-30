/* donnees.js – stockage des données dans le navigateur (localStorage).
   Aucune donnée de test : le site démarre vide et garde ce que tu crées, même après rechargement. */
const CLE_STOCKAGE = 'campusconnect_entreprise';

const etatParDefaut = () => ({
  entreprise: { nom: '', secteur: '', ville: '', site_web: '', description: '' },
  etudiants: [], offres: [], candidatures: [], appels: [], messages: [], publications: [],
  parametres: { profilPublic: true, notifEmail: true, notifAppels: false }
});

let etat;
try { etat = { ...etatParDefaut(), ...JSON.parse(localStorage.getItem(CLE_STOCKAGE) || '{}') }; }
catch (e) { etat = etatParDefaut(); }

let { entreprise, etudiants, offres, candidatures, appels, messages, publications, parametres } = etat;

// À appeler après chaque modification pour enregistrer
function sauver() {
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ entreprise, etudiants, offres, candidatures, appels, messages, publications, parametres }));
  } catch (e) {
    alert("Enregistrement impossible : l'espace du navigateur est plein (image trop lourde ?).");
  }
}
