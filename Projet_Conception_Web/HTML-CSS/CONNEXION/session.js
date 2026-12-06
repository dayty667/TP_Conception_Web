/* session.js – gestion des comptes et de la session via Supabase Auth.
   Chargé par connexion.html, ENTREPRISE/index.html et ETUDIANT/etudiant.html. */

const PAGES_ROLE = {
  employeur: '../ENTREPRISE/index.html',
  etudiant: '../ETUDIANT/etudiant.html'
};
const PAGE_CONNEXION = '../CONNEXION/connexion.html';

const CLE_TEMP_ACTIVE = 'cc_session_temp';
const CLE_TEMP_FLAG = 'cc_temp_only';

function definirPreferenceSession(resterConnecte) {
  if (resterConnecte) {
    localStorage.removeItem(CLE_TEMP_FLAG);
    sessionStorage.removeItem(CLE_TEMP_ACTIVE);
  } else {
    localStorage.setItem(CLE_TEMP_FLAG, '1');
    sessionStorage.setItem(CLE_TEMP_ACTIVE, '1');
  }
}

async function verifierSession(roleAttendu) {
  const sb = obtenirSupabase();

  // Si l'utilisateur n'avait pas coché "Rester connecté" et a fermé l'onglet
  if (localStorage.getItem(CLE_TEMP_FLAG) && !sessionStorage.getItem(CLE_TEMP_ACTIVE)) {
    localStorage.removeItem(CLE_TEMP_FLAG);
    await sb.auth.signOut();
  }

  const { data, error } = await sb.auth.getSession();
  if (error || !data.session || !data.session.user) {
    if (roleAttendu) location.replace(PAGE_CONNEXION);
    return null;
  }

  const user = data.session.user;
  const role = user.user_metadata && user.user_metadata.role;
  if (roleAttendu && role !== roleAttendu) {
    location.replace(PAGES_ROLE[role] || PAGE_CONNEXION);
    return null;
  }

  return { user, role };
}

async function fermerSession() {
  localStorage.removeItem(CLE_TEMP_FLAG);
  sessionStorage.removeItem(CLE_TEMP_ACTIVE);
  try {
    await obtenirSupabase().auth.signOut();
  } catch (e) {
    // Ignore si déjà déconnecté ou non configuré
  }
  location.href = PAGE_CONNEXION;
}

// Formulaire "Changer le mot de passe" des pages Paramètres
async function changerMotDePasse(ev) {
  ev.preventDefault();
  const mdp = ev.target.elements.mdp.value;
  if (mdp.length < 8) {
    alert('Le mot de passe doit faire au moins 8 caractères.');
    return;
  }
  try {
    const { error } = await obtenirSupabase().auth.updateUser({ password: mdp });
    if (error) throw error;
    ev.target.reset();
    alert('Mot de passe modifié ✓');
  } catch (e) {
    alert('Erreur : ' + e.message);
  }
}
