-- =====================================================
-- AutoLog: complete database setup for an EMPTY Supabase project.
-- Run ONCE in the Supabase SQL Editor.
-- Do NOT run it if these tables already exist. It is all-or-nothing:
-- if any step fails, nothing is created.
-- Login is handled by the Express server, so Supabase Auth is not used.
-- =====================================================
BEGIN;

-- 1. users: your own login (email, password hash, role) and reset-token columns.
CREATE TABLE public.users (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email            text NOT NULL,
    password_hash    text NOT NULL,
    display_name     text,
    role             text NOT NULL DEFAULT 'user',
    reset_token_hash text,
    reset_expires_at timestamptz,
    created_at       timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT users_email_format CHECK (position('@' in email) > 1),
    CONSTRAINT users_password_hash_not_blank CHECK (length(trim(password_hash)) > 0),
    CONSTRAINT users_role_valid CHECK (role IN ('user', 'admin'))
);
-- One account per email, ignoring upper or lower case.
CREATE UNIQUE INDEX users_email_lower_key ON public.users (lower(email));

-- 2. service_types: shared lookup for the type dropdown.
CREATE TABLE public.service_types (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name       text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT service_types_name_not_blank CHECK (length(trim(name)) > 0)
);
CREATE UNIQUE INDEX service_types_name_lower_key ON public.service_types (lower(name));

-- 3. cars: owned by one user. Deleting the user deletes the cars.
CREATE TABLE public.cars (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
    name       text NOT NULL,
    make       text,
    model      text,
    year       integer,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT cars_name_not_blank CHECK (length(trim(name)) > 0),
    CONSTRAINT cars_year_valid CHECK (year IS NULL OR year BETWEEN 1886 AND 2100)
);

-- 4. maintenance: one service entry (no cost fields).
CREATE TABLE public.maintenance (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
    car_id          uuid NOT NULL REFERENCES public.cars (id) ON DELETE CASCADE,
    service_type_id uuid NOT NULL REFERENCES public.service_types (id) ON DELETE RESTRICT,
    service_date    date NOT NULL,
    odometer_km     integer NOT NULL,
    note            text,
    created_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT maintenance_odometer_valid CHECK (odometer_km >= 0)
);

-- 5. parts: optional parts used in one service.
CREATE TABLE public.parts (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
    maintenance_id uuid NOT NULL REFERENCES public.maintenance (id) ON DELETE CASCADE,
    name           text NOT NULL,
    quantity       integer NOT NULL DEFAULT 1,
    created_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT parts_name_not_blank CHECK (length(trim(name)) > 0),
    CONSTRAINT parts_quantity_valid CHECK (quantity > 0)
);

-- 6. Indexes for the history list, the filters and the owner checks.
CREATE INDEX cars_user_id_idx          ON public.cars (user_id);
CREATE INDEX maintenance_user_id_idx   ON public.maintenance (user_id);
CREATE INDEX maintenance_car_date_idx  ON public.maintenance (car_id, service_date DESC);
CREATE INDEX maintenance_type_idx      ON public.maintenance (service_type_id);
CREATE INDEX parts_user_id_idx         ON public.parts (user_id);
CREATE INDEX parts_maintenance_id_idx  ON public.parts (maintenance_id);

-- 7. Reference data for the service type dropdown.
INSERT INTO public.service_types (name) VALUES
    ('Oil'), ('Tires'), ('Brakes'), ('Battery'), ('Other');

-- 8. Lock the tables: the public Supabase key can read nothing.
-- Only your server (the database connection string) can access the data.
ALTER TABLE public.users         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cars          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parts         ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.users, public.service_types, public.cars, public.maintenance, public.parts
    FROM anon, authenticated;

COMMIT;
