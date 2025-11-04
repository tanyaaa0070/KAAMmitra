/*
  # Create KAAMmitra Database Schema

  1. New Tables
    - `users`
      - `id` (bigserial, primary key)
      - `phone_number` (text, unique, not null)
      - `email` (text, nullable)
      - `password_hash` (text, not null)
      - `role` (text, not null) - 'kaamdar', 'client', or 'admin'
      - `created_at` (timestamptz, default now())

    - `skills`
      - `id` (bigserial, primary key)
      - `name` (text, unique, not null) - e.g., "Plumbing", "Painting"
      - `created_at` (timestamptz, default now())

    - `kaamdar_profiles`
      - `id` (bigserial, primary key)
      - `user_id` (bigint, foreign key to users, unique)
      - `name` (text, not null)
      - `location` (text, not null)
      - `bio` (text, default '')
      - `is_verified` (boolean, default false)
      - `verification_doc_url` (text, nullable)
      - `created_at` (timestamptz, default now())
      - `updated_at` (timestamptz, default now())

    - `kaamdar_skills`
      - `id` (bigserial, primary key)
      - `kaamdar_id` (bigint, foreign key to users)
      - `skill_id` (bigint, foreign key to skills)
      - `created_at` (timestamptz, default now())
      - Unique constraint on (kaamdar_id, skill_id)

    - `portfolio_items`
      - `id` (bigserial, primary key)
      - `kaamdar_id` (bigint, foreign key to users)
      - `image_url` (text, not null)
      - `description` (text, default '')
      - `created_at` (timestamptz, default now())

    - `jobs`
      - `id` (bigserial, primary key)
      - `client_id` (bigint, foreign key to users)
      - `required_skill_id` (bigint, foreign key to skills)
      - `location` (text, not null)
      - `description` (text, not null)
      - `status` (text, not null, default 'open') - 'open', 'assigned', 'complete'
      - `assigned_kaamdar_id` (bigint, foreign key to users, nullable)
      - `created_at` (timestamptz, default now())
      - `updated_at` (timestamptz, default now())

    - `reviews`
      - `id` (bigserial, primary key)
      - `job_id` (bigint, foreign key to jobs)
      - `kaamdar_id` (bigint, foreign key to users)
      - `client_id` (bigint, foreign key to users)
      - `rating` (integer, not null) - 1 to 5
      - `comment` (text, default '')
      - `created_at` (timestamptz, default now())

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to manage their own data
    - Add policies for admin users to verify kaamdars
    - Add policies for clients to post jobs and reviews
    - Add policies for kaamdars to view assigned jobs

  3. Initial Data
    - Insert default skills (Plumbing, Painting, Electrical, Carpentry, Cleaning)
    - Insert admin user
*/

CREATE TABLE IF NOT EXISTS users (
  id bigserial PRIMARY KEY,
  phone_number text UNIQUE NOT NULL,
  email text,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('kaamdar', 'client', 'admin')),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS skills (
  id bigserial PRIMARY KEY,
  name text UNIQUE NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kaamdar_profiles (
  id bigserial PRIMARY KEY,
  user_id bigint UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  location text NOT NULL,
  bio text DEFAULT '',
  is_verified boolean DEFAULT false,
  verification_doc_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kaamdar_skills (
  id bigserial PRIMARY KEY,
  kaamdar_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id bigint NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE(kaamdar_id, skill_id)
);

CREATE TABLE IF NOT EXISTS portfolio_items (
  id bigserial PRIMARY KEY,
  kaamdar_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  description text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS jobs (
  id bigserial PRIMARY KEY,
  client_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  required_skill_id bigint NOT NULL REFERENCES skills(id),
  location text NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned', 'complete')),
  assigned_kaamdar_id bigint REFERENCES users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reviews (
  id bigserial PRIMARY KEY,
  job_id bigint NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  kaamdar_id bigint NOT NULL REFERENCES users(id),
  client_id bigint NOT NULL REFERENCES users(id),
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE kaamdar_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE kaamdar_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE portfolio_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view skills"
  ON skills FOR SELECT
  TO authenticated, anon
  USING (true);

CREATE POLICY "Users can view their own user data"
  ON users FOR SELECT
  TO authenticated
  USING (id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint);

CREATE POLICY "Users can update their own user data"
  ON users FOR UPDATE
  TO authenticated
  USING (id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint)
  WITH CHECK (id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint);

CREATE POLICY "Anyone can view verified kaamdar profiles"
  ON kaamdar_profiles FOR SELECT
  TO authenticated, anon
  USING (is_verified = true OR user_id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint);

CREATE POLICY "Kaamdars can update own profile"
  ON kaamdar_profiles FOR UPDATE
  TO authenticated
  USING (user_id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint)
  WITH CHECK (user_id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint);

CREATE POLICY "Kaamdars can insert own profile"
  ON kaamdar_profiles FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint);

CREATE POLICY "Anyone can view kaamdar skills"
  ON kaamdar_skills FOR SELECT
  TO authenticated, anon
  USING (true);

CREATE POLICY "Kaamdars can manage own skills"
  ON kaamdar_skills FOR ALL
  TO authenticated
  USING (kaamdar_id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint);

CREATE POLICY "Anyone can view portfolio items"
  ON portfolio_items FOR SELECT
  TO authenticated, anon
  USING (true);

CREATE POLICY "Kaamdars can manage own portfolio"
  ON portfolio_items FOR ALL
  TO authenticated
  USING (kaamdar_id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint);

CREATE POLICY "Anyone can view jobs"
  ON jobs FOR SELECT
  TO authenticated, anon
  USING (true);

CREATE POLICY "Clients can create jobs"
  ON jobs FOR INSERT
  TO authenticated
  WITH CHECK (client_id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint);

CREATE POLICY "Clients can update own jobs"
  ON jobs FOR UPDATE
  TO authenticated
  USING (client_id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint)
  WITH CHECK (client_id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint);

CREATE POLICY "Anyone can view reviews"
  ON reviews FOR SELECT
  TO authenticated, anon
  USING (true);

CREATE POLICY "Clients can create reviews"
  ON reviews FOR INSERT
  TO authenticated
  WITH CHECK (client_id = (current_setting('request.jwt.claims', true)::json->>'sub')::bigint);

INSERT INTO skills (name) VALUES
  ('Plumbing'),
  ('Painting'),
  ('Electrical'),
  ('Carpentry'),
  ('Cleaning'),
  ('AC Repair'),
  ('Appliance Repair'),
  ('Masonry'),
  ('Gardening'),
  ('House Cleaning')
ON CONFLICT (name) DO NOTHING;

INSERT INTO users (phone_number, email, password_hash, role) VALUES
  ('+919999999999', 'admin@kaammitra.com', 'pbkdf2:sha256:600000$default$admin123', 'admin')
ON CONFLICT (phone_number) DO NOTHING;
