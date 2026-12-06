/* supabase-config.js – Configuration de la connexion à Supabase.
   Remplace les deux valeurs ci-dessous par celles de ton projet Supabase :
   Supabase -> Project Settings (icône engrenage) -> API */

const SUPABASE_URL = 'https://mfophiigywrvoeuejhsm.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1dISUuQSTCWGU3qPnzrHNQ_jqWhDgX-';

let _clientSupabase = null;

function supabaseEstConfigure() {
  return (
    SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('VOTRE-PROJET') &&
    SUPABASE_ANON_KEY.length > 20 &&
    !SUPABASE_ANON_KEY.includes('VOTRE_CLE')
  );
}

function obtenirSupabase() {
  if (_clientSupabase) return _clientSupabase;
  if (!window.supabase || !window.supabase.createClient) {
    throw new Error("La librairie Supabase n'a pas pu être chargée. Vérifie ta connexion internet.");
  }
  if (!supabaseEstConfigure()) {
    throw new Error("Supabase n'est pas encore configuré : renseigne SUPABASE_URL et SUPABASE_ANON_KEY dans HTML-CSS/supabase-config.js.");
  }
  _clientSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return _clientSupabase;
}
