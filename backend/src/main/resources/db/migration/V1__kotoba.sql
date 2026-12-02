create table kotoba_vocabulary (
    id uuid primary key,
    owner uuid not null,
    term varchar(200) not null,
    reading varchar(200) not null,
    meaning varchar(1000) not null,
    example varchar(2000) not null,
    translation varchar(2000) not null,
    created_at timestamptz not null,
    unique (owner, term),
    unique (owner, id)
);

create table kotoba_review_attempts (
    id uuid primary key,
    owner uuid not null,
    word_id uuid not null,
    remembered boolean not null,
    reviewed_at timestamptz not null default clock_timestamp(),
    foreign key (owner, word_id) references kotoba_vocabulary(owner, id)
);
create index kotoba_review_owner_time on kotoba_review_attempts(owner, reviewed_at, id);
alter table kotoba_vocabulary enable row level security;
alter table kotoba_review_attempts enable row level security;
