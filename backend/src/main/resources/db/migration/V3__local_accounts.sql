create table if not exists kotoba_accounts (
    id uuid primary key,
    email varchar(254) not null unique,
    password_hash text,
    recovery_hash varchar(64) unique,
    created_at timestamptz not null default now(),
    check (email = lower(trim(email)))
);
create table if not exists kotoba_sessions (
    token_hash varchar(64) primary key,
    owner uuid not null references kotoba_accounts(id) on delete cascade,
    expires_at timestamptz not null,
    created_at timestamptz not null default now()
);
create index if not exists kotoba_sessions_owner on kotoba_sessions(owner);
create index if not exists kotoba_sessions_expiry on kotoba_sessions(expires_at);
create table if not exists kotoba_auth_limits (
    key_hash varchar(64) primary key,
    window_start timestamptz not null default now(),
    attempts integer not null
);
alter table kotoba_accounts enable row level security;
alter table kotoba_sessions enable row level security;
alter table kotoba_auth_limits enable row level security;
-- Only the backend's database owner may access these private tables.
-- Import existing identities once, preserving vocabulary ownership. Never claim an old email at signup.
do $$
begin
    if to_regclass('auth.users') is not null then
        insert into kotoba_accounts(id, email, password_hash)
        select id, lower(trim(email)),
            case when email_confirmed_at is not null and deleted_at is null
                 and (banned_until is null or banned_until < now())
                 and encrypted_password ~ '^\$2[aby]\$' then encrypted_password else null end
        from auth.users where email is not null and trim(email) <> ''
        on conflict do nothing;
    end if;
end $$;
