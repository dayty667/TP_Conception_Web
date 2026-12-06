/* connexion.js – page de connexion / création de compte avec Supabase Auth. */
const $ = (s) => document.querySelector(s);

let role = 'employeur';
let mode = 'connexion';

function afficher() {
  document.querySelectorAll('[data-role]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.role === role));
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  const inscription = mode === 'inscription';
  $('#groupe-confirmation').hidden = !inscription;
  $('#confirmation').required = inscription;
  $('#mdp').autocomplete = inscription ? 'new-password' : 'current-password';
  $('#bouton').textContent = inscription ? 'Créer mon compte' : 'Se connecter';
  message('');
}

function message(texte, type = 'erreur') {
  $('#message').textContent = texte;
  $('#message').className = 'message ' + type;
}

function traduireErreurAuth(err) {
  const m = (err && err.message ? err.message : '').toLowerCase();
  if (m.includes('invalid login credentials')) return 'E-mail ou mot de passe incorrect.';
  if (m.includes('user already registered')) return 'Un compte existe déjà avec cette adresse e-mail.';
  if (m.includes('email not confirmed')) return "Confirme d'abord ton adresse e-mail avant de te connecter.";
  if (m.includes('password should be at least')) return 'Le mot de passe doit contenir au moins 6 caractères (8 recommandés).';
  if (m.includes('rate limit')) return 'Trop de tentatives. Patiente un instant avant de réessayer.';
  return err.message || 'Une erreur est survenue.';
}

async function valider(ev) {
  ev.preventDefault();
  if (!supabaseEstConfigure()) {
    return message("Configure d'abord Supabase dans HTML-CSS/supabase-config.js.");
  }

  const email = $('#email').value.trim().toLowerCase();
  const mdp = $('#mdp').value;
  const rester = $('#rester').checked;
  const bouton = $('#bouton');

  bouton.disabled = true;
  message('');

  try {
    const sb = obtenirSupabase();

    if (mode === 'inscription') {
      if (mdp.length < 8) {
        bouton.disabled = false;
        return message('Le mot de passe doit faire au moins 8 caractères.');
      }
      if (mdp !== $('#confirmation').value) {
        bouton.disabled = false;
        return message('Les deux mots de passe sont différents.');
      }

      const { data, error } = await sb.auth.signUp({
        email,
        password: mdp,
        options: { data: { role } }
      });

      if (error) {
        bouton.disabled = false;
        return message(traduireErreurAuth(error));
      }

      if (data.user && !data.session) {
        bouton.disabled = false;
        return message("Compte créé ! Vérifie ta boîte mail pour confirmer ton inscription.", 'ok');
      }

      definirPreferenceSession(rester);
      location.href = PAGES_ROLE[role];
    } else {
      const { data, error } = await sb.auth.signInWithPassword({ email, password: mdp });
      if (error) {
        bouton.disabled = false;
        return message(traduireErreurAuth(error));
      }

      const roleDuCompte = data.user.user_metadata && data.user.user_metadata.role;
      if (roleDuCompte && roleDuCompte !== role) {
        await sb.auth.signOut();
        bouton.disabled = false;
        const libelle = roleDuCompte === 'employeur' ? 'Employeur' : "En recherche d'emploi";
        return message(`Ce compte est enregistré dans l'espace « ${libelle} ». Sélectionne le bon onglet en haut.`);
      }

      definirPreferenceSession(rester);
      location.href = PAGES_ROLE[roleDuCompte || role];
    }
  } catch (e) {
    bouton.disabled = false;
    message(e.message);
  }
}

document.querySelector('main').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-role], button[data-mode]');
  if (!b) return;
  if (b.dataset.role) role = b.dataset.role;
  else mode = b.dataset.mode;
  afficher();
});
$('#formulaire').addEventListener('submit', valider);
$('#voir').addEventListener('change', (e) => {
  $('#mdp').type = $('#confirmation').type = e.target.checked ? 'text' : 'password';
});

afficher();

(async function init() {
  if (!supabaseEstConfigure()) {
    $('#config-alerte').hidden = false;
    return;
  }
  try {
    const session = await verifierSession();
    if (session && PAGES_ROLE[session.role]) {
      location.replace(PAGES_ROLE[session.role]);
    }
  } catch (e) {
    message(e.message);
  }
})();
