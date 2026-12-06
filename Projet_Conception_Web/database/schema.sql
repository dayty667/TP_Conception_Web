
--CampusConnect


--1. ENTREPRISES
create table if not exists entreprises (
  id bigint generated always as identity primary key,
  user_id uuid unique not null references auth.users(id) on delete cascade,
  nom varchar(100) not null default '',
  secteur varchar(80) not null default '',
  ville varchar(80) not null default '',
  site_web varchar(255) not null default '',
  description text not null default '',
  profil_public boolean not null default true,
  notif_email boolean not null default true,
  notif_appels boolean not null default false,
  appels jsonb not null default '[]'::jsonb,
  publications jsonb not null default '[]'::jsonb
);

-- 2. ETUDIANTS
create table if not exists etudiants (
  id bigint generated always as identity primary key,
  user_id uuid unique not null references auth.users(id) on delete cascade,
  nom varchar(80) not null default '',
  prenom varchar(80) not null default '',
  email varchar(120) not null default '',
  filiere varchar(80) not null default '',
  ville varchar(80) not null default '',
  presentation text not null default '',
  competences text not null default '',
  contrat varchar(30) not null default '',
  date_debut text not null default '',
  disponible boolean not null default true,
  profil_public boolean not null default true,
  cv_visible boolean not null default true,
  notif_email boolean not null default true,
  cv jsonb,
  lettre jsonb,
  favoris jsonb not null default '[]'::jsonb,
  suivis jsonb not null default '[]'::jsonb,
  notifications jsonb not null default '[]'::jsonb
);

-- 3. OFFRES (1 entreprise -> N offres)
create table if not exists offres (
  id bigint generated always as identity primary key,
  entreprise_id bigint not null references entreprises(id) on delete cascade,
  titre varchar(120) not null,
  type varchar(30) not null,
  statut varchar(20) not null default 'ouverte',
  couleur varchar(20) not null default '#6C47FF',
  description text not null default '',
  created_at timestamptz not null default now()
);

-- 4. CANDIDATURES (relation N-N entre etudiants et offres)
create table if not exists candidatures (
  etudiant_id bigint not null references etudiants(id) on delete cascade,
  offre_id bigint not null references offres(id) on delete cascade,
  statut varchar(20) not null default 'en_attente',
  motivation text not null default '',
  messages jsonb not null default '[]'::jsonb,
  date_action timestamptz not null default now(),
  primary key (etudiant_id, offre_id)
);
