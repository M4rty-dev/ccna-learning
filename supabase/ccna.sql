-- =====================================================================
-- CCNA 1 – účty, ukladanie pokroku, admin a ochrana (všetko naraz)
-- Spusti CELÝ tento súbor raz v Supabase → SQL Editor → Run.
-- Používa ten istý projekt ako hasičská appka, ale vlastné tabuľky a funkcie
-- s predponou ccna_ – hasičských účtov sa nič nedotkne.
-- =====================================================================

-- ====================== z schema.sql (hasičská appka) ======================
-- =====================================================================
-- Hasičská skúška – účty s menom a PINom (Supabase / PostgreSQL)
-- Spusti celý tento súbor raz v Supabase → SQL Editor → Run.
-- =====================================================================

-- pgcrypto: funkcie crypt() a gen_salt() na bezpečné hashovanie PINu (bcrypt)
create extension if not exists pgcrypto with schema extensions;

-- Tabuľka účtov: meno, hash PINu, prístupový token a pokrok (JSON)
create table if not exists public.ccna_ucty (
  id          uuid primary key default gen_random_uuid(),
  meno        text not null unique check (char_length(meno) between 2 and 40),
  pin_hash    text not null,
  token       uuid not null unique default gen_random_uuid(),
  data        jsonb,
  zle_pokusy  int  not null default 0,
  zamknute_do timestamptz,
  vytvorene   timestamptz not null default now(),
  upravene    timestamptz not null default now()
);

-- RLS zapnuté a ŽIADNE pravidlá = k tabuľke sa cez API nedostane nikto.
-- Appka môže volať len funkcie nižšie.
alter table public.ccna_ucty enable row level security;
revoke all on public.ccna_ucty from anon, authenticated;

-- ---------------------------------------------------------------------
-- Registrácia: vytvorí účet a vráti token
-- ---------------------------------------------------------------------
create or replace function public.ccna_registracia(p_meno text, p_pin text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  m text := lower(trim(p_meno));
  t uuid;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN musí mať presne 4 číslice';
  end if;
  if char_length(m) < 2 or char_length(m) > 40 then
    raise exception 'Meno musí mať 2 až 40 znakov';
  end if;
  if exists (select 1 from ccna_ucty where meno = m) then
    raise exception 'Toto meno je už obsadené, zvoľ iné';
  end if;
  insert into ccna_ucty (meno, pin_hash)
  values (m, crypt(p_pin, gen_salt('bf')))
  returning token into t;
  return json_build_object('token', t, 'meno', m);
end;
$$;

-- ---------------------------------------------------------------------
-- Prihlásenie: overí PIN, po 5 zlých pokusoch zamkne účet na 15 minút.
-- Pri chybe vracia {"error": ...} (nie výnimku), aby sa počítadlo
-- zlých pokusov uložilo – výnimka by zmenu vrátila späť.
-- ---------------------------------------------------------------------
create or replace function public.ccna_prihlasenie(p_meno text, p_pin text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  m text := lower(trim(p_meno));
  r ccna_ucty%rowtype;
begin
  select * into r from ccna_ucty where meno = m;
  if not found then
    return json_build_object('error', 'Nesprávne meno alebo PIN');
  end if;
  if r.zamknute_do is not null and r.zamknute_do > now() then
    return json_build_object('error', 'Príliš veľa zlých pokusov. Skús to znova o 15 minút.');
  end if;
  if r.pin_hash = crypt(coalesce(p_pin, ''), r.pin_hash) then
    update ccna_ucty set zle_pokusy = 0, zamknute_do = null where id = r.id;
    return json_build_object('token', r.token, 'meno', r.meno, 'data', r.data, 'upravene', r.upravene);
  end if;
  update ccna_ucty
     set zle_pokusy  = r.zle_pokusy + 1,
         zamknute_do = case when r.zle_pokusy + 1 >= 5 then now() + interval '15 minutes' else null end
   where id = r.id;
  return json_build_object('error', 'Nesprávne meno alebo PIN');
end;
$$;

-- ---------------------------------------------------------------------
-- Načítanie pokroku podľa tokenu
-- ---------------------------------------------------------------------
create or replace function public.ccna_nacitaj(p_token uuid)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r ccna_ucty%rowtype;
begin
  select * into r from ccna_ucty where token = p_token;
  if not found then
    raise exception 'Neplatné prihlásenie, prihlás sa znova';
  end if;
  return json_build_object('meno', r.meno, 'data', r.data, 'upravene', r.upravene);
end;
$$;

-- ---------------------------------------------------------------------
-- Uloženie pokroku podľa tokenu (max. ~1 MB)
-- ---------------------------------------------------------------------
create or replace function public.ccna_uloz(p_token uuid, p_data jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  ts timestamptz;
begin
  if pg_column_size(p_data) > 1000000 then
    raise exception 'Údaje sú príliš veľké';
  end if;
  update ccna_ucty set data = p_data, upravene = now()
   where token = p_token
  returning upravene into ts;
  if ts is null then
    raise exception 'Neplatné prihlásenie, prihlás sa znova';
  end if;
  return ts;
end;
$$;

-- Funkcie smie volať appka (rola anon); nikto iný ich nepotrebuje
revoke all on function public.ccna_registracia(text, text) from public;
revoke all on function public.ccna_prihlasenie(text, text) from public;
revoke all on function public.ccna_nacitaj(uuid)           from public;
revoke all on function public.ccna_uloz(uuid, jsonb)       from public;
grant execute on function public.ccna_registracia(text, text) to anon, authenticated;
grant execute on function public.ccna_prihlasenie(text, text) to anon, authenticated;
grant execute on function public.ccna_nacitaj(uuid)           to anon, authenticated;
grant execute on function public.ccna_uloz(uuid, jsonb)       to anon, authenticated;


-- ====================== z admin.sql (hasičská appka) ======================
-- =====================================================================
-- Hasičská skúška – admin panel a ukladanie bez účtu (verzia 1.9)
-- Spusti celý tento súbor raz v Supabase → SQL Editor → Run.
-- Dá sa spustiť aj opakovane, nič existujúce nezmaže.
-- =====================================================================

-- 1) Účty dostanú príznak admin (predvolene false = bežný používateľ)
alter table public.ccna_ucty add column if not exists admin boolean not null default false;

-- 2) Pokrok zo zariadení bez účtu. id = náhodné UUID, ktoré si vygeneruje
--    prehliadač a uloží v sebe. Slúži zároveň ako tajný kľúč ccna_zariadenia.
create table if not exists public.ccna_zariadenia (
  id        uuid primary key,
  popis     text,
  data      jsonb,
  vytvorene timestamptz not null default now(),
  upravene  timestamptz not null default now()
);
alter table public.ccna_zariadenia enable row level security;
revoke all on public.ccna_zariadenia from anon, authenticated;

-- ---------------------------------------------------------------------
-- Prihlásenie (nová verzia): vracia aj príznak admin.
-- Admin účet sa po 5 zlých PINoch zamkne na 24 hodín (bežný na 15 min),
-- lebo 4-miestny PIN sa inak dá časom uhádnuť.
-- ---------------------------------------------------------------------
create or replace function public.ccna_prihlasenie(p_meno text, p_pin text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  m text := lower(trim(p_meno));
  r ccna_ucty%rowtype;
begin
  select * into r from ccna_ucty where meno = m;
  if not found then
    return json_build_object('error', 'Nesprávne meno alebo PIN');
  end if;
  if r.zamknute_do is not null and r.zamknute_do > now() then
    return json_build_object('error', 'Príliš veľa zlých pokusov. Účet je dočasne zamknutý.');
  end if;
  if r.pin_hash = crypt(coalesce(p_pin, ''), r.pin_hash) then
    update ccna_ucty set zle_pokusy = 0, zamknute_do = null where id = r.id;
    return json_build_object('token', r.token, 'meno', r.meno, 'data', r.data,
                             'upravene', r.upravene, 'admin', r.admin);
  end if;
  update ccna_ucty
     set zle_pokusy  = r.zle_pokusy + 1,
         zamknute_do = case when r.zle_pokusy + 1 >= 5
                            then now() + case when r.admin then interval '24 hours'
                                              else interval '15 minutes' end
                            else null end
   where id = r.id;
  return json_build_object('error', 'Nesprávne meno alebo PIN');
end;
$$;

-- Načítanie (nová verzia): vracia aj príznak admin
create or replace function public.ccna_nacitaj(p_token uuid)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r ccna_ucty%rowtype;
begin
  select * into r from ccna_ucty where token = p_token;
  if not found then
    raise exception 'Neplatné prihlásenie, prihlás sa znova';
  end if;
  return json_build_object('meno', r.meno, 'data', r.data, 'upravene', r.upravene, 'admin', r.admin);
end;
$$;

-- ---------------------------------------------------------------------
-- Uloženie pokroku ccna_zariadenia bez účtu (vytvorí alebo prepíše riadok)
-- ---------------------------------------------------------------------
create or replace function public.ccna_uloz_zariadenie(p_id uuid, p_popis text, p_data jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  ts timestamptz;
begin
  if p_id is null then
    raise exception 'Chýba ID ccna_zariadenia';
  end if;
  if pg_column_size(p_data) > 1000000 then
    raise exception 'Údaje sú príliš veľké';
  end if;
  insert into ccna_zariadenia (id, popis, data)
  values (p_id, left(p_popis, 60), p_data)
  on conflict (id) do update
     set popis = excluded.popis, data = excluded.data, upravene = now()
  returning upravene into ts;
  return ts;
end;
$$;

-- Po prihlásení sa pokrok presunie do účtu, riadok ccna_zariadenia sa zmaže
create or replace function public.ccna_zmaz_zariadenie(p_id uuid)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  delete from ccna_zariadenia where id = p_id;
$$;

-- ---------------------------------------------------------------------
-- Pomocná kontrola: patrí token admin účtu? (appka ju volať nesmie)
-- ---------------------------------------------------------------------
create or replace function public.ccna_je_admin(p_token uuid)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select exists (select 1 from ccna_ucty where token = p_token and admin);
$$;

-- ---------------------------------------------------------------------
-- Admin: prehľad všetkých účtov a zariadení.
-- Nevracia PIN ani tokeny. Z testov vynechá zoznam odpovedí (items),
-- aby prehľad bol malý.
-- ---------------------------------------------------------------------
create or replace function public.ccna_admin_prehlad(p_token uuid)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  res json;
begin
  if not ccna_je_admin(p_token) then
    raise exception 'Nemáš oprávnenie administrátora';
  end if;
  select coalesce(json_agg(x order by x.upravene desc), '[]'::json) into res from (
    select 'ucet'::text as typ, u.id, u.meno, u.admin, u.vytvorene, u.upravene,
           (u.zamknute_do is not null and u.zamknute_do > now()) as zamknute,
           jsonb_build_object(
             'st',   u.data->'st',
             'tp',   u.data->'tp',
             'days', u.data->'days',
             'ex',   (select coalesce(jsonb_agg(e - 'items'), '[]'::jsonb)
                        from jsonb_array_elements(
                          case when jsonb_typeof(u.data->'ex') = 'array' then u.data->'ex' else '[]'::jsonb end) e)
           ) as d
      from ccna_ucty u
    union all
    select 'zariadenie', z.id, z.popis, false, z.vytvorene, z.upravene, false,
           jsonb_build_object(
             'st',   z.data->'st',
             'tp',   z.data->'tp',
             'days', z.data->'days',
             'ex',   (select coalesce(jsonb_agg(e - 'items'), '[]'::jsonb)
                        from jsonb_array_elements(
                          case when jsonb_typeof(z.data->'ex') = 'array' then z.data->'ex' else '[]'::jsonb end) e)
           )
      from ccna_zariadenia z
  ) x;
  return res;
end;
$$;

-- Admin: nastaví používateľovi nový PIN a odomkne účet
create or replace function public.ccna_admin_pin(p_token uuid, p_id uuid, p_pin text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not ccna_je_admin(p_token) then
    raise exception 'Nemáš oprávnenie administrátora';
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN musí mať presne 4 číslice';
  end if;
  update ccna_ucty set pin_hash = crypt(p_pin, gen_salt('bf')), zle_pokusy = 0, zamknute_do = null
   where id = p_id;
  if not found then
    raise exception 'Účet neexistuje';
  end if;
end;
$$;

-- Admin: zmaže účet alebo zariadenie (svoj vlastný účet zmazať nedovolí)
create or replace function public.ccna_admin_zmaz(p_token uuid, p_typ text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not ccna_je_admin(p_token) then
    raise exception 'Nemáš oprávnenie administrátora';
  end if;
  if p_typ = 'ucet' then
    if exists (select 1 from ccna_ucty where id = p_id and token = p_token) then
      raise exception 'Svoj vlastný účet zmazať nemôžeš';
    end if;
    delete from ccna_ucty where id = p_id;
  elsif p_typ = 'zariadenie' then
    delete from ccna_zariadenia where id = p_id;
  else
    raise exception 'Neznámy typ';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Oprávnenia: appka (rola anon) smie volať len tieto funkcie
-- ---------------------------------------------------------------------
revoke all on function public.ccna_je_admin(uuid)                      from public, anon, authenticated;
revoke all on function public.ccna_uloz_zariadenie(uuid, text, jsonb)  from public;
revoke all on function public.ccna_zmaz_zariadenie(uuid)               from public;
revoke all on function public.ccna_admin_prehlad(uuid)                 from public;
revoke all on function public.ccna_admin_pin(uuid, uuid, text)         from public;
revoke all on function public.ccna_admin_zmaz(uuid, text, uuid)        from public;
grant execute on function public.ccna_uloz_zariadenie(uuid, text, jsonb) to anon, authenticated;
grant execute on function public.ccna_zmaz_zariadenie(uuid)              to anon, authenticated;
grant execute on function public.ccna_admin_prehlad(uuid)                to anon, authenticated;
grant execute on function public.ccna_admin_pin(uuid, uuid, text)        to anon, authenticated;
grant execute on function public.ccna_admin_zmaz(uuid, text, uuid)       to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3) Spravenie admina. Najprv sa v appke zaregistruj ako „Admin“,
--    potom spusti tento riadok (mená sa ukladajú malými písmenami):
-- ---------------------------------------------------------------------
update public.ccna_ucty set admin = true where meno = 'admin';


-- ====================== z bezpecnost.sql (hasičská appka) ======================
-- =====================================================================
-- Hasičská skúška – bezpečnostné vylepšenia (verzia 2.0)
-- Spusti celý tento súbor raz v Supabase → SQL Editor → Run.
-- Predpokladá, že už bežal schema.sql aj admin.sql. Dá sa spustiť opakovane.
-- =====================================================================

-- Indexy na rýchle počítanie nových záznamov (ochrana proti zaplneniu)
create index if not exists ccna_ucty_vytvorene_idx       on public.ccna_ucty (vytvorene);
create index if not exists ccna_zariadenia_vytvorene_idx on public.ccna_zariadenia (vytvorene);
create index if not exists ccna_zariadenia_upravene_idx  on public.ccna_zariadenia (upravene);

-- ---------------------------------------------------------------------
-- Limity na jednom mieste. Bežné používanie sa k nim ani nepriblíži:
--   pokrok jedného človeka má zvyčajne 20 – 150 kB.
-- ---------------------------------------------------------------------
create or replace function public.ccna_limit_cfg(k text)
returns bigint
language sql
immutable
as $$
  select case k
    when 'max_data'      then 300000      -- max. veľkosť pokroku jedného záznamu (bajty)
    when 'reg_hodina'    then 40          -- nové účty za hodinu (celkovo)
    when 'reg_den'       then 150         -- nové účty za 24 hodín
    when 'dev_hodina'    then 80          -- nové ccna_zariadenia bez účtu za hodinu
    when 'dev_den'       then 300         -- nové ccna_zariadenia za 24 hodín
    when 'max_db'        then 150000000   -- nad 350 MB sa nové záznamy nevytvárajú
  end;
$$;

-- Veľkosť oboch tabuliek spolu (aj s indexmi)
create or replace function public.ccna_velkost_db()
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select pg_total_relation_size('public.ccna_ucty') + pg_total_relation_size('public.ccna_zariadenia');
$$;

-- ---------------------------------------------------------------------
-- Registrácia: pribudli limity počtu nových účtov a veľkosti databázy
-- ---------------------------------------------------------------------
create or replace function public.ccna_registracia(p_meno text, p_pin text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  m text := lower(trim(p_meno));
  t uuid;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN musí mať presne 4 číslice';
  end if;
  if char_length(m) < 2 or char_length(m) > 40 then
    raise exception 'Meno musí mať 2 až 40 znakov';
  end if;
  if (select count(*) from ccna_ucty where vytvorene > now() - interval '1 hour') >= ccna_limit_cfg('reg_hodina')
     or (select count(*) from ccna_ucty where vytvorene > now() - interval '24 hours') >= ccna_limit_cfg('reg_den')
     or ccna_velkost_db() > ccna_limit_cfg('max_db') then
    raise exception 'Registrácia je teraz dočasne obmedzená, skús to o chvíľu';
  end if;
  if exists (select 1 from ccna_ucty where meno = m) then
    raise exception 'Toto meno je už obsadené, zvoľ iné';
  end if;
  insert into ccna_ucty (meno, pin_hash)
  values (m, crypt(p_pin, gen_salt('bf')))
  returning token into t;
  return json_build_object('token', t, 'meno', m, 'admin', false);
end;
$$;

-- ---------------------------------------------------------------------
-- Prihlásenie: bežný účet sa po 5 zlých PINoch zamkne na 15 min.
-- Admin sa zamyká postupne dlhšie: 15 min, 30 min, 1 h, 2 h … max. 24 h.
-- ---------------------------------------------------------------------
create or replace function public.ccna_prihlasenie(p_meno text, p_pin text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  m text := lower(trim(p_meno));
  r ccna_ucty%rowtype;
  n int;
begin
  select * into r from ccna_ucty where meno = m;
  if not found then
    return json_build_object('error', 'Nesprávne meno alebo PIN');
  end if;
  if r.zamknute_do is not null and r.zamknute_do > now() then
    return json_build_object('error', 'Príliš veľa zlých pokusov. Účet je dočasne zamknutý.');
  end if;
  if r.pin_hash = crypt(coalesce(p_pin, ''), r.pin_hash) then
    update ccna_ucty set zle_pokusy = 0, zamknute_do = null where id = r.id;
    return json_build_object('token', r.token, 'meno', r.meno, 'data', r.data,
                             'upravene', r.upravene, 'admin', r.admin);
  end if;
  n := r.zle_pokusy + 1;
  update ccna_ucty
     set zle_pokusy  = n,
         zamknute_do = case
           when n < 5 then null
           when r.admin then now() + least(interval '15 minutes' * power(2, least(n - 5, 7)), interval '24 hours')
           else now() + interval '15 minutes'
         end
   where id = r.id;
  return json_build_object('error', 'Nesprávne meno alebo PIN');
end;
$$;

-- ---------------------------------------------------------------------
-- Uloženie pokroku účtu: nižší limit veľkosti (300 kB)
-- ---------------------------------------------------------------------
create or replace function public.ccna_uloz(p_token uuid, p_data jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  ts timestamptz;
begin
  if pg_column_size(p_data) > ccna_limit_cfg('max_data') then
    raise exception 'Údaje sú príliš veľké';
  end if;
  update ccna_ucty set data = p_data, upravene = now()
   where token = p_token
  returning upravene into ts;
  if ts is null then
    raise exception 'Neplatné prihlásenie, prihlás sa znova';
  end if;
  return ts;
end;
$$;

-- ---------------------------------------------------------------------
-- Uloženie ccna_zariadenia bez účtu: existujúce zariadenie sa uloží vždy,
-- nové len v rámci limitov. Zariadenia neaktívne 120 dní sa zmažú.
-- ---------------------------------------------------------------------
create or replace function public.ccna_uloz_zariadenie(p_id uuid, p_popis text, p_data jsonb)
returns timestamptz
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  ts timestamptz;
begin
  if p_id is null then
    raise exception 'Chýba ID ccna_zariadenia';
  end if;
  if pg_column_size(p_data) > ccna_limit_cfg('max_data') then
    raise exception 'Údaje sú príliš veľké';
  end if;
  update ccna_zariadenia set popis = left(p_popis, 60), data = p_data, upravene = now()
   where id = p_id
  returning upravene into ts;
  if ts is not null then
    return ts;
  end if;
  -- nové zariadenie
  delete from ccna_zariadenia where upravene < now() - interval '120 days';
  if (select count(*) from ccna_zariadenia where vytvorene > now() - interval '1 hour') >= ccna_limit_cfg('dev_hodina')
     or (select count(*) from ccna_zariadenia where vytvorene > now() - interval '24 hours') >= ccna_limit_cfg('dev_den')
     or ccna_velkost_db() > ccna_limit_cfg('max_db') then
    raise exception 'Ukladanie je teraz dočasne obmedzené';
  end if;
  insert into ccna_zariadenia (id, popis, data)
  values (p_id, left(p_popis, 60), p_data)
  on conflict (id) do update set popis = excluded.popis, data = excluded.data, upravene = now()
  returning upravene into ts;
  return ts;
end;
$$;

-- ---------------------------------------------------------------------
-- Zmena PINu používateľom: overí starý PIN, nastaví nový a vydá nový
-- token – ostatné ccna_zariadenia sa odhlásia. Zlé staré PINy sa počítajú
-- do rovnakého zámku ako pri prihlásení.
-- ---------------------------------------------------------------------
create or replace function public.ccna_zmen_pin(p_token uuid, p_stary text, p_novy text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r ccna_ucty%rowtype;
  t uuid;
begin
  select * into r from ccna_ucty where token = p_token;
  if not found then
    return json_build_object('error', 'Neplatné prihlásenie, prihlás sa znova');
  end if;
  if r.zamknute_do is not null and r.zamknute_do > now() then
    return json_build_object('error', 'Príliš veľa zlých pokusov. Skús to neskôr.');
  end if;
  if p_novy is null or p_novy !~ '^[0-9]{4}$' then
    return json_build_object('error', 'Nový PIN musí mať presne 4 číslice');
  end if;
  if r.pin_hash <> crypt(coalesce(p_stary, ''), r.pin_hash) then
    update ccna_ucty
       set zle_pokusy  = r.zle_pokusy + 1,
           zamknute_do = case when r.zle_pokusy + 1 >= 5 then now() + interval '15 minutes' else null end
     where id = r.id;
    return json_build_object('error', 'Súčasný PIN nie je správny');
  end if;
  t := gen_random_uuid();
  update ccna_ucty set pin_hash = crypt(p_novy, gen_salt('bf')), token = t, zle_pokusy = 0, zamknute_do = null
   where id = r.id;
  return json_build_object('token', t);
end;
$$;

-- Odhlásenie zo všetkých ostatných zariadení: vydá nový token
create or replace function public.ccna_odhlas_vsade(p_token uuid)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  t uuid := gen_random_uuid();
begin
  update ccna_ucty set token = t where token = p_token;
  if not found then
    raise exception 'Neplatné prihlásenie, prihlás sa znova';
  end if;
  return json_build_object('token', t);
end;
$$;

-- ---------------------------------------------------------------------
-- Admin nastaví nový PIN: odomkne účet a odhlási používateľa všade
-- ---------------------------------------------------------------------
create or replace function public.ccna_admin_pin(p_token uuid, p_id uuid, p_pin text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not ccna_je_admin(p_token) then
    raise exception 'Nemáš oprávnenie administrátora';
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN musí mať presne 4 číslice';
  end if;
  update ccna_ucty set pin_hash = crypt(p_pin, gen_salt('bf')), token = gen_random_uuid(),
                  zle_pokusy = 0, zamknute_do = null
   where id = p_id and token <> p_token;
  if not found then
    raise exception 'Účet neexistuje alebo je to tvoj vlastný (ten si zmeň v časti Môj účet)';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- Oprávnenia
-- ---------------------------------------------------------------------
revoke all on function public.ccna_limit_cfg(text)                 from public, anon, authenticated;
revoke all on function public.ccna_velkost_db()                    from public, anon, authenticated;
revoke all on function public.ccna_zmen_pin(uuid, text, text)      from public;
revoke all on function public.ccna_odhlas_vsade(uuid)              from public;
grant execute on function public.ccna_zmen_pin(uuid, text, text)   to anon, authenticated;
grant execute on function public.ccna_odhlas_vsade(uuid)           to anon, authenticated;
grant execute on function public.ccna_registracia(text, text)      to anon, authenticated;
grant execute on function public.ccna_prihlasenie(text, text)      to anon, authenticated;
grant execute on function public.ccna_uloz(uuid, jsonb)            to anon, authenticated;
grant execute on function public.ccna_uloz_zariadenie(uuid, text, jsonb) to anon, authenticated;
grant execute on function public.ccna_admin_pin(uuid, uuid, text)  to anon, authenticated;
