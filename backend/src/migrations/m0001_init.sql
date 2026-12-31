CREATE TABLE company (
    id          int PRIMARY KEY CHECK (id = 1),
    name        text NOT NULL,
    -- The month the business year starts in. The quarters are counted from it.
    year_starts int NOT NULL CHECK (year_starts BETWEEN 1 AND 12),
    made_at     timestamptz NOT NULL
);

-- The sales team. Everybody here can sign in.
CREATE TABLE people (
    id            uuid PRIMARY KEY,
    name          text NOT NULL,
    email         text NOT NULL UNIQUE,
    password_hash text NOT NULL,
    role          text NOT NULL CHECK (role IN ('manager', 'rep')),
    title         text NOT NULL,
    -- What they agreed to sell in one quarter. A manager who does not sell has 0.
    quota_cents   bigint NOT NULL CHECK (quota_cents >= 0),
    joined_on     date NOT NULL
);

CREATE TABLE sessions (
    token_hash text PRIMARY KEY,
    person_id  uuid NOT NULL REFERENCES people ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);

-- Wrong passwords. In the database, because more than one copy of the server runs.
CREATE TABLE tries (
    id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL,
    at    timestamptz NOT NULL
);
CREATE INDEX ON tries (email, at);

-- The companies we sell to.
CREATE TABLE accounts (
    id       uuid PRIMARY KEY,
    name     text NOT NULL UNIQUE,
    trade    text NOT NULL CHECK (trade IN ('hotel', 'school', 'office', 'brewery', 'clinic')),
    city     text NOT NULL,
    country  text NOT NULL,
    size     int NOT NULL CHECK (size > 0),
    owner_id uuid NOT NULL REFERENCES people,
    made_at  timestamptz NOT NULL
);

CREATE TABLE contacts (
    id         uuid PRIMARY KEY,
    account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
    name       text NOT NULL,
    email      text NOT NULL UNIQUE,
    phone      text NOT NULL,
    job        text NOT NULL,
    -- The name of a time zone, such as "Europe/Lisbon". The browser shows the clock there.
    zone       text NOT NULL,
    tags       jsonb NOT NULL DEFAULT '[]',
    owner_id   uuid NOT NULL REFERENCES people,
    made_at    timestamptz NOT NULL
);
CREATE INDEX ON contacts (account_id);

CREATE TABLE follows (
    person_id  uuid NOT NULL REFERENCES people ON DELETE CASCADE,
    contact_id uuid NOT NULL REFERENCES contacts ON DELETE CASCADE,
    PRIMARY KEY (person_id, contact_id)
);

CREATE SEQUENCE deal_numbers START 1001;

CREATE TABLE deals (
    id         uuid PRIMARY KEY,
    number     int NOT NULL UNIQUE,
    name       text NOT NULL,
    account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
    -- The person we talk to most.
    contact_id uuid NOT NULL REFERENCES contacts,
    owner_id   uuid NOT NULL REFERENCES people,
    source     text NOT NULL CHECK (source IN ('website', 'referral', 'fair', 'partner', 'cold')),
    stage      text NOT NULL CHECK (stage IN ('lead', 'qualified', 'proposal', 'terms', 'won', 'lost')),
    -- The furthest it ever came: 0 is a lead, 3 is terms, 4 is won.
    reached    int NOT NULL CHECK (reached BETWEEN 0 AND 4),
    -- An estimate until there is a quote, then the total of the latest quote.
    cents      bigint NOT NULL CHECK (cents >= 0),
    closes_on  date NOT NULL,
    closed_at  timestamptz,
    lost_why   text,
    made_at    timestamptz NOT NULL,
    touched_at timestamptz NOT NULL,
    CHECK ((stage IN ('won', 'lost')) = (closed_at IS NOT NULL)),
    CHECK ((stage = 'lost') = (lost_why IS NOT NULL))
);
CREATE INDEX ON deals (closed_at);
CREATE INDEX ON deals (account_id);

CREATE TABLE deal_people (
    deal_id    uuid NOT NULL REFERENCES deals ON DELETE CASCADE,
    contact_id uuid NOT NULL REFERENCES contacts ON DELETE CASCADE,
    part       text NOT NULL CHECK (part IN ('signer', 'champion', 'reviewer', 'user')),
    PRIMARY KEY (deal_id, contact_id)
);

-- A quote has versions. Only the latest one can be changed or signed.
CREATE TABLE quotes (
    id           uuid PRIMARY KEY,
    deal_id      uuid NOT NULL REFERENCES deals ON DELETE CASCADE,
    version      int NOT NULL CHECK (version > 0),
    state        text NOT NULL CHECK (state IN ('draft', 'waiting', 'sent', 'signed', 'done', 'old')),
    discount_bp  int NOT NULL DEFAULT 0 CHECK (discount_bp BETWEEN 0 AND 3000),
    terms        text NOT NULL,
    valid_until  date NOT NULL,
    -- What is new in this version.
    note         text NOT NULL,
    -- The secret part of the link the customer signs with.
    token        text NOT NULL UNIQUE,
    made_at      timestamptz NOT NULL,
    approved_by  uuid REFERENCES people,
    approved_at  timestamptz,
    sent_at      timestamptz,
    seen         int NOT NULL DEFAULT 0,
    seen_at      timestamptz,
    signed_name  text,
    signed_at    timestamptz,
    UNIQUE (deal_id, version),
    CHECK ((signed_name IS NULL) = (signed_at IS NULL)),
    CHECK (state NOT IN ('signed', 'done') OR signed_at IS NOT NULL)
);

CREATE TABLE quote_lines (
    id         uuid PRIMARY KEY,
    quote_id   uuid NOT NULL REFERENCES quotes ON DELETE CASCADE,
    place      int NOT NULL,
    name       text NOT NULL,
    detail     text NOT NULL,
    qty        int NOT NULL CHECK (qty > 0),
    unit_cents bigint NOT NULL CHECK (unit_cents >= 0)
);
CREATE INDEX ON quote_lines (quote_id);

-- Everything that happened with a customer. Warmth and all timelines are made from it.
CREATE TABLE doings (
    id         uuid PRIMARY KEY,
    at         timestamptz NOT NULL,
    kind       text NOT NULL CHECK (kind IN ('call', 'meeting', 'note', 'sent', 'got', 'move', 'quote', 'won', 'lost')),
    account_id uuid NOT NULL REFERENCES accounts ON DELETE CASCADE,
    contact_id uuid REFERENCES contacts ON DELETE CASCADE,
    deal_id    uuid REFERENCES deals ON DELETE CASCADE,
    -- Who of us did it. Empty when the customer did.
    person_id  uuid REFERENCES people,
    text       text NOT NULL
);
CREATE INDEX ON doings (contact_id, at);
CREATE INDEX ON doings (deal_id, at);

CREATE TABLE threads (
    id         uuid PRIMARY KEY,
    subject    text NOT NULL,
    contact_id uuid NOT NULL REFERENCES contacts ON DELETE CASCADE,
    deal_id    uuid REFERENCES deals ON DELETE SET NULL,
    owner_id   uuid NOT NULL REFERENCES people,
    touched_at timestamptz NOT NULL,
    unread     boolean NOT NULL DEFAULT false,
    starred    boolean NOT NULL DEFAULT false,
    archived   boolean NOT NULL DEFAULT false,
    -- Out of sight until this day.
    sleeps_on  date,
    -- Only in the sample: what this customer answers when somebody writes to them.
    later      text
);
CREATE INDEX ON threads (contact_id);

CREATE TABLE messages (
    id        uuid PRIMARY KEY,
    thread_id uuid NOT NULL REFERENCES threads ON DELETE CASCADE,
    at        timestamptz NOT NULL,
    -- Who of us wrote it. Empty when the customer did.
    person_id uuid REFERENCES people,
    text      text NOT NULL
);
CREATE INDEX ON messages (thread_id, at);

CREATE TABLE events (
    id         uuid PRIMARY KEY,
    title      text NOT NULL,
    kind       text NOT NULL CHECK (kind IN ('call', 'video', 'visit', 'team', 'focus')),
    starts_at  timestamptz NOT NULL,
    ends_at    timestamptz NOT NULL,
    place      text NOT NULL,
    -- Empty when the whole team is meant.
    owner_id   uuid REFERENCES people ON DELETE CASCADE,
    contact_id uuid REFERENCES contacts ON DELETE CASCADE,
    deal_id    uuid REFERENCES deals ON DELETE SET NULL,
    CHECK (ends_at > starts_at)
);
CREATE INDEX ON events (starts_at);

CREATE TABLE tasks (
    id         uuid PRIMARY KEY,
    text       text NOT NULL,
    due_on     date NOT NULL,
    owner_id   uuid NOT NULL REFERENCES people ON DELETE CASCADE,
    contact_id uuid REFERENCES contacts ON DELETE CASCADE,
    deal_id    uuid REFERENCES deals ON DELETE CASCADE,
    done_at    timestamptz,
    made_at    timestamptz NOT NULL
);
CREATE INDEX ON tasks (owner_id, due_on);

-- A row of mails, calls and tasks that goes on by itself until the person answers.
CREATE TABLE sequences (
    id       uuid PRIMARY KEY,
    name     text NOT NULL UNIQUE,
    owner_id uuid NOT NULL REFERENCES people,
    state    text NOT NULL CHECK (state IN ('active', 'paused')),
    made_at  timestamptz NOT NULL
);

CREATE TABLE sequence_steps (
    id          uuid PRIMARY KEY,
    sequence_id uuid NOT NULL REFERENCES sequences ON DELETE CASCADE,
    place       int NOT NULL,
    -- Working days after somebody was added. The first step is on day 0.
    day         int NOT NULL CHECK (day BETWEEN 0 AND 90),
    kind        text NOT NULL CHECK (kind IN ('email', 'call', 'task')),
    -- The subject of a mail. With a second one, half of the people get that.
    title       text NOT NULL,
    title_b     text,
    text        text NOT NULL,
    UNIQUE (sequence_id, place)
);

CREATE TABLE enrolments (
    id          uuid PRIMARY KEY,
    sequence_id uuid NOT NULL REFERENCES sequences ON DELETE CASCADE,
    contact_id  uuid NOT NULL REFERENCES contacts ON DELETE CASCADE,
    started_on  date NOT NULL,
    -- How many steps are done.
    done        int NOT NULL DEFAULT 0,
    state       text NOT NULL CHECK (state IN ('running', 'answered', 'booked', 'left', 'finished')),
    changed_at  timestamptz NOT NULL,
    UNIQUE (sequence_id, contact_id)
);

-- One step that was done for one person.
CREATE TABLE sendings (
    id           uuid PRIMARY KEY,
    step_id      uuid NOT NULL REFERENCES sequence_steps ON DELETE CASCADE,
    enrolment_id uuid NOT NULL REFERENCES enrolments ON DELETE CASCADE,
    variant_b    boolean NOT NULL DEFAULT false,
    at           timestamptz NOT NULL,
    opened_at    timestamptz,
    answered_at  timestamptz,
    UNIQUE (step_id, enrolment_id)
);

-- What somebody promises for a quarter, in their own number.
CREATE TABLE promises (
    person_id uuid NOT NULL REFERENCES people ON DELETE CASCADE,
    starts_on date NOT NULL,
    cents     bigint NOT NULL CHECK (cents >= 0),
    note      text NOT NULL,
    at        timestamptz NOT NULL,
    PRIMARY KEY (person_id, starts_on)
);

CREATE TABLE notices (
    id        uuid PRIMARY KEY,
    person_id uuid NOT NULL REFERENCES people ON DELETE CASCADE,
    at        timestamptz NOT NULL,
    title     text NOT NULL,
    text      text NOT NULL,
    link      text NOT NULL,
    read_at   timestamptz
);
CREATE INDEX ON notices (person_id, at);
