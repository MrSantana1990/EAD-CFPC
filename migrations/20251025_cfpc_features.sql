-- CFPC schema delta (idempotente)

-- Modalidade no usuário
ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS course_level VARCHAR(20);
-- BASICO | AVANCADO | EXTENSIVO | LIBRAS

-- Indexes úteis
CREATE INDEX IF NOT EXISTS idx_users_course_level ON users(course_level);
CREATE INDEX IF NOT EXISTS idx_modules_release ON modules(release_at, status);
CREATE INDEX IF NOT EXISTS idx_lessons_module ON lessons(module_id);

-- Estado do módulo e avaliação
ALTER TABLE IF EXISTS modules
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'RASCUNHO',
  ADD COLUMN IF NOT EXISTS order_index INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS evaluation_url TEXT,
  ADD COLUMN IF NOT EXISTS min_grade NUMERIC(4,2) DEFAULT 7.00;

-- Tipo/ordem/duração da aula
ALTER TABLE IF EXISTS lessons
  ADD COLUMN IF NOT EXISTS type VARCHAR(12) DEFAULT 'youtube',
  ADD COLUMN IF NOT EXISTS ref TEXT,
  ADD COLUMN IF NOT EXISTS duration_sec INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS order_index INT DEFAULT 0;

-- Revisões (quiz leve) e resultados
CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  module_id INT REFERENCES modules(id) ON DELETE CASCADE,
  title VARCHAR(120) NOT NULL,
  total_questions INT DEFAULT 5
);
CREATE INDEX IF NOT EXISTS idx_reviews_module ON reviews(module_id);

CREATE TABLE IF NOT EXISTS review_results (
  id SERIAL PRIMARY KEY,
  review_id INT REFERENCES reviews(id) ON DELETE CASCADE,
  user_id INT REFERENCES users(id),
  completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  score NUMERIC(4,2) DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_review_results_user ON review_results(user_id);

-- Avaliações (prova) e notas
CREATE TABLE IF NOT EXISTS exams (
  id SERIAL PRIMARY KEY,
  module_id INT REFERENCES modules(id) ON DELETE CASCADE,
  title VARCHAR(120) NOT NULL,
  time_limit_min INT DEFAULT 60,
  min_grade NUMERIC(4,2) DEFAULT 7.00
);
CREATE INDEX IF NOT EXISTS idx_exams_module ON exams(module_id);

CREATE TABLE IF NOT EXISTS exam_results (
  id SERIAL PRIMARY KEY,
  exam_id INT REFERENCES exams(id) ON DELETE CASCADE,
  user_id INT REFERENCES users(id),
  attempted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  grade NUMERIC(4,2),
  attempt INT DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_exam_results_user ON exam_results(user_id);

-- Financeiro: parcelamento, método, status
ALTER TABLE IF EXISTS payments
  ADD COLUMN IF NOT EXISTS parcel_index INT,
  ADD COLUMN IF NOT EXISTS parcel_total INT,
  ADD COLUMN IF NOT EXISTS method VARCHAR(20),
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'EM_ABERTO';

CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(aluno_id);
CREATE INDEX IF NOT EXISTS idx_payments_due ON payments(due_date, status);

-- Comprovantes
CREATE TABLE IF NOT EXISTS receipts (
  id SERIAL PRIMARY KEY,
  payment_id INT REFERENCES payments(id) ON DELETE CASCADE,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  file_name TEXT,
  file_url TEXT,
  status VARCHAR(20) DEFAULT 'PENDENTE',
  obs_student TEXT,
  obs_admin TEXT
);
CREATE INDEX IF NOT EXISTS idx_receipts_payment ON receipts(payment_id);

-- Progresso: completar e tempo assistido
ALTER TABLE IF EXISTS progress
  ADD COLUMN IF NOT EXISTS completed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS seconds_watched INT DEFAULT 0;

-- Certificados com código único
CREATE TABLE IF NOT EXISTS certificates (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id),
  course_id INT REFERENCES courses(id),
  issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  code VARCHAR(64) UNIQUE,
  file_url TEXT
);
CREATE INDEX IF NOT EXISTS idx_certificates_user ON certificates(user_id);
