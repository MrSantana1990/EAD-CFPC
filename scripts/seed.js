import pg from "pg"

import bcrypt from "bcryptjs"

import dotenv from "dotenv"



dotenv.config()



if (!process.env.DATABASE_URL) {

  console.error("[seed] Defina DATABASE_URL no .env antes de executar o seed.")

  process.exit(1)

}



const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })



const coursesSeed = [

  {

    id: 1,

    level: "BASICO",

    title: "CFPC - Formação em Educação Infantil (Básico)",

    description: "Trilha básica com fundamentos e práticas introdutórias para professores iniciantes.",

    turmas: [

      { id: 1, name: "Básico 2026" },

      { id: 2, name: "Básico 2025" }

    ],

    modules: [

      {

        id: 101,

        title: "Módulo 1 – Fundamentos do Ensino Básico",

        releaseAt: "2024-01-10",

        status: "publicado",

        orderIndex: 1,

        evaluationUrl: "https://forms.gle/basico-mod1",

        minGrade: 7,

        lessons: [

          { id: 1011, title: "Introdução ao Curso Básico", type: "youtube", ref: "dQw4w9WgXcQ", duration: 600, orderIndex: 1 },

          { id: 1012, title: "Didática Infantil Básica", type: "youtube", ref: "6p_yaNFSYao", duration: 720, orderIndex: 2 },

          { id: 1013, title: "Psicologia do Desenvolvimento", type: "drive", ref: "https://drive.google.com/file/d/1abc123xyz/view", duration: 0, orderIndex: 3 }

        ],

        materials: [

          { id: 10101, type: "apostila", title: "Apostila Básico M1", url: "https://drive.google.com/file/d/apostila-basico-m1" },

          { id: 10102, type: "slides", title: "Slides Básico M1", url: "https://drive.google.com/file/d/slides-basico-m1" }

        ]

      },

      {

        id: 102,

        title: "Módulo 2 – Planejamento Pedagógico Básico",

        releaseAt: "2024-02-10",

        status: "publicado",

        orderIndex: 2,

        evaluationUrl: "https://forms.gle/basico-mod2",

        minGrade: 7,

        lessons: [

          { id: 1021, title: "Plano de Aula Básico", type: "youtube", ref: "jNQXAC9IVRw", duration: 540, orderIndex: 1 },

          { id: 1022, title: "Metodologias Lúdicas", type: "drive", ref: "https://drive.google.com/file/d/estrategias-basico", duration: 0, orderIndex: 2 }

        ],

        materials: [

          { id: 10201, type: "apostila", title: "Planejamento Básico", url: "https://drive.google.com/file/d/planejamento-basico" }

        ]

      }

    ]

  },

  {

    id: 2,

    level: "AVANCADO",

    title: "CFPC - Educação Infantil Avançada",

    description: "Conteúdos avançados para professores experientes.",

    turmas: [

      { id: 3, name: "Avançado 2026" }

    ],

    modules: [

      {

        id: 201,

        title: "Módulo 1 – Neurociência Aplicada",

        releaseAt: "2024-01-15",

        status: "publicado",

        orderIndex: 1,

        evaluationUrl: "https://forms.gle/avancado-mod1",

        minGrade: 7,

        lessons: [

          { id: 2011, title: "Bases Neurológicas da Aprendizagem", type: "youtube", ref: "dQw4w9WgXcQ", duration: 780, orderIndex: 1 },

          { id: 2012, title: "Estímulos Multissensoriais", type: "drive", ref: "https://drive.google.com/file/d/neuro-avancado", duration: 0, orderIndex: 2 }

        ],

        materials: [

          { id: 20101, type: "apostila", title: "Guia de Neurociência", url: "https://drive.google.com/file/d/apostila-avancado-neuro" }

        ]

      },

      {

        id: 202,

        title: "Módulo 2 – Avaliação e Feedback",

        releaseAt: "2024-03-01",

        status: "rascunho",

        orderIndex: 2,

        evaluationUrl: "",

        minGrade: 7,

        lessons: [],

        materials: []

      }

    ]

  },

  {

    id: 3,

    level: "EXTENSIVO",

    title: "CFPC - Programa Extensivo",

    description: "Formação completa com acompanhamento contínuo.",

    turmas: [

      { id: 4, name: "Extensivo 2026" }

    ],

    modules: [

      {

        id: 301,

        title: "Módulo 1 – Gestão de Sala de Aula",

        releaseAt: "2024-01-05",

        status: "publicado",

        orderIndex: 1,

        evaluationUrl: "https://forms.gle/extensivo-mod1",

        minGrade: 7,

        lessons: [

          { id: 3011, title: "Organização e Rotinas", type: "youtube", ref: "L_jWHffIx5E", duration: 720, orderIndex: 1 },

          { id: 3012, title: "Comunicação com Famílias", type: "drive", ref: "https://drive.google.com/file/d/comunicacao-extensivo", duration: 0, orderIndex: 2 }

        ],

        materials: [

          { id: 30101, type: "apostila", title: "Manual de Gestão", url: "https://drive.google.com/file/d/manual-extensivo" }

        ]

      }

    ]

  },

  {

    id: 4,

    level: "LIBRAS",

    title: "CFPC - Educação Infantil Bilíngue (LIBRAS)",

    description: "Formação focada em inclusão e linguagem de sinais.",

    turmas: [

      { id: 5, name: "LIBRAS 2026" }

    ],

    modules: [

      {

        id: 401,

        title: "Módulo 1 – Fundamentos de LIBRAS",

        releaseAt: "2024-02-01",

        status: "publicado",

        orderIndex: 1,

        evaluationUrl: "https://forms.gle/libras-mod1",

        minGrade: 7,

        lessons: [

          { id: 4011, title: "Introdução à LIBRAS", type: "youtube", ref: "OPf0YbXqDm0", duration: 600, orderIndex: 1 },

          { id: 4012, title: "Práticas Inclusivas", type: "drive", ref: "https://drive.google.com/file/d/praticas-libras", duration: 0, orderIndex: 2 }

        ],

        materials: [

          { id: 40101, type: "apostila", title: "Manual LIBRAS", url: "https://drive.google.com/file/d/manual-libras" }

        ]

      }

    ]

  }

]



const users = [

  {

    id: 1,

    nome: "Admin CFPC",

    email: "admin@cfpc.org",

    perfil: "admin",

    courseLevel: "EXTENSIVO",

    status: "Ativo",

    turma: null,

    cpf: "000.000.000-00",

    telefone: "(11) 90000-0000",

    senha: "!Aspire5750",

    dataCadastro: "2024-01-01"

  },

  {

    id: 2,

    nome: "Prof. Joao Silva",

    email: "joao@cfpc.org",

    perfil: "professor",

    courseLevel: "BASICO",

    status: "Ativo",

    turma: "Básico 2026",

    cpf: "111.111.111-11",

    telefone: "(11) 91111-1111",

    senha: "prof123",

    dataCadastro: "2024-01-05"

  },

  {

    id: 3,

    nome: "Maria Santos",

    email: "maria@cfpc.org",

    perfil: "aluno",

    courseLevel: "BASICO",

    status: "Ativo",

    turma: "Básico 2026",

    cpf: "345.678.901-22",

    telefone: "(11) 96543-2109",

    senha: "aluno123",

    dataCadastro: "2024-02-01"

  },

  {

    id: 4,

    nome: "Pedro Costa",

    email: "pedro@cfpc.org",

    perfil: "aluno",

    courseLevel: "BASICO",

    status: "Ativo",

    turma: "Básico 2026",

    cpf: "456.789.012-33",

    telefone: "(11) 95432-1098",

    senha: "aluno123",

    dataCadastro: "2024-02-05"

  },

  {

    id: 5,

    nome: "Ana Oliveira",

    email: "ana@cfpc.org",

    perfil: "aluno",

    courseLevel: "AVANCADO",

    status: "Inativo",

    turma: "Avançado 2026",

    cpf: "567.890.123-44",

    telefone: "(11) 94321-0987",

    senha: "aluno123",

    dataCadastro: "2023-01-10"

  },

  {

    id: 6,

    nome: "Carlos Mendes",

    email: "carlos@cfpc.org",

    perfil: "aluno",

    courseLevel: "BASICO",

    status: "Ativo",

    turma: "Básico 2025",

    cpf: "678.901.234-55",

    telefone: "(11) 93210-9876",

    senha: "aluno123",

    dataCadastro: "2024-02-10"

  },

  {

    id: 7,

    nome: "Juliana Lima",

    email: "juliana@cfpc.org",

    perfil: "aluno",

    courseLevel: "EXTENSIVO",

    status: "Ativo",

    turma: "Extensivo 2026",

    cpf: "789.012.345-66",

    telefone: "(11) 92109-8765",

    senha: "aluno123",

    dataCadastro: "2024-02-15"

  },

  {

    id: 8,

    nome: "Prof. Fernanda Rocha",

    email: "fernanda@cfpc.org",

    perfil: "professor",

    courseLevel: "LIBRAS",

    status: "Ativo",

    turma: "LIBRAS 2026",

    cpf: "890.123.456-77",

    telefone: "(11) 91098-7654",

    senha: "prof123",

    dataCadastro: "2023-01-15"

  },

  {

    id: 9,

    nome: "Roberto Alves",

    email: "roberto@cfpc.org",

    perfil: "aluno",

    courseLevel: "AVANCADO",

    status: "Ativo",

    turma: "Avançado 2026",

    cpf: "901.234.567-88",

    telefone: "(11) 90987-6543",

    senha: "aluno123",

    dataCadastro: "2023-02-01"

  },

  {

    id: 10,

    nome: "Beatriz Souza",

    email: "beatriz@cfpc.org",

    perfil: "aluno",

    courseLevel: "LIBRAS",

    status: "Pendente",

    turma: "LIBRAS 2026",

    cpf: "012.345.678-99",

    telefone: "(11) 89876-5432",

    senha: "aluno123",

    dataCadastro: "2024-03-01"

  },

  {

    id: 11,

    nome: "Rodolfo Santana",

    email: "rodolfo@cfpc.com",

    perfil: "admin",

    courseLevel: "EXTENSIVO",

    status: "Ativo",

    turma: null,

    cpf: "123.456.789-10",

    telefone: "(11) 98888-7777",

    senha: "Rod@2025",

    dataCadastro: "2024-03-10"

  }

]



const payments = [

  { id: 1, aluno_id: 3, parcel_index: 1, parcel_total: 12, amount: 250.0, due_date: "2025-03-10", payment_date: "2025-03-09", status: "pago", method: "PIX" },

  { id: 2, aluno_id: 3, parcel_index: 2, parcel_total: 12, amount: 250.0, due_date: "2025-04-10", payment_date: "2025-04-09", status: "pago", method: "Boleto" },

  { id: 3, aluno_id: 3, parcel_index: 3, parcel_total: 12, amount: 250.0, due_date: "2025-05-10", payment_date: null, status: "atrasado", method: null },

  { id: 4, aluno_id: 4, parcel_index: 1, parcel_total: 12, amount: 250.0, due_date: "2025-03-10", payment_date: "2025-03-10", status: "pago", method: "PIX" },

  { id: 5, aluno_id: 4, parcel_index: 2, parcel_total: 12, amount: 250.0, due_date: "2025-04-10", payment_date: null, status: "em_aberto", method: null },

  { id: 6, aluno_id: 6, parcel_index: 1, parcel_total: 12, amount: 250.0, due_date: "2025-03-10", payment_date: "2025-03-09", status: "pago", method: "PIX" },

  { id: 7, aluno_id: 6, parcel_index: 2, parcel_total: 12, amount: 250.0, due_date: "2025-04-10", payment_date: "2025-04-10", status: "pago", method: "Boleto" },

  { id: 8, aluno_id: 7, parcel_index: 1, parcel_total: 12, amount: 300.0, due_date: "2025-03-15", payment_date: "2025-03-12", status: "pago", method: "PIX" },

  { id: 9, aluno_id: 7, parcel_index: 2, parcel_total: 12, amount: 300.0, due_date: "2025-04-15", payment_date: null, status: "em_aberto", method: null },

  { id: 10, aluno_id: 9, parcel_index: 12, parcel_total: 12, amount: 250.0, due_date: "2024-12-10", payment_date: "2024-12-10", status: "pago", method: "PIX" },

  { id: 11, aluno_id: 10, parcel_index: 1, parcel_total: 12, amount: 280.0, due_date: "2025-04-10", payment_date: null, status: "em_aberto", method: null }

]



const receipts = [

  {

    id: 1,

    payment_id: 3,

    uploaded_at: "2025-05-12T10:30:00Z",

    file_name: "comprovante_pix_maria.pdf",

    file_url: "https://files.cfpc.org/comprovantes/comprovante_pix_maria.pdf",

    status: "pendente",

    obs_aluno: "Pagamento realizado via PIX no dia 11/05",

    obs_admin: ""

  },

  {

    id: 2,

    payment_id: 5,

    uploaded_at: "2025-04-12T08:20:00Z",

    file_name: "boleto_pedro_abril.pdf",

    file_url: "https://files.cfpc.org/comprovantes/boleto_pedro_abril.pdf",

    status: "pendente",

    obs_aluno: "Envio do comprovante do boleto pago.",

    obs_admin: ""

  },

  {

    id: 3,

    payment_id: 9,

    uploaded_at: "2025-04-12T09:15:00Z",

    file_name: "pix_juliana_abril.png",

    file_url: "https://files.cfpc.org/comprovantes/pix_juliana_abril.png",

    status: "recusado",

    obs_aluno: "Comprovante de PIX realizado dia 11/04",

    obs_admin: "Comprovante ilegível, favor reenviar com melhor qualidade."

  }

]



const progressEntries = [

  { user_id: 3, lesson_id: 1011, seconds_watched: 600, completed: true },

  { user_id: 3, lesson_id: 1012, seconds_watched: 300, completed: false },

  { user_id: 4, lesson_id: 1011, seconds_watched: 600, completed: true },

  { user_id: 7, lesson_id: 3011, seconds_watched: 400, completed: false }

]



async function runSeed() {

  const client = await pool.connect()



  try {



    try {

      await client.query(`\n      ALTER TABLE users\n        ADD COLUMN IF NOT EXISTS cpf VARCHAR(20),\n        ADD COLUMN IF NOT EXISTS telefone VARCHAR(20),\n        ADD COLUMN IF NOT EXISTS course_level VARCHAR(20);\n    `)

    } catch (error) {

      console.warn('[seed] Não foi possível alterar tabela users:', error.message)

    }



    try {

      await client.query(`\n      ALTER TABLE payments\n        ADD COLUMN IF NOT EXISTS method VARCHAR(20),\n        ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'EM_ABERTO',\n        ADD COLUMN IF NOT EXISTS payment_date TIMESTAMP;\n    `)

    } catch (error) {

      console.warn('[seed] Não foi possível alterar tabela payments:', error.message)

    }



    try {

      await client.query(`

      CREATE TABLE IF NOT EXISTS password_reset_tokens (

        id SERIAL PRIMARY KEY,

        user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

        token_hash TEXT NOT NULL UNIQUE,

        expires_at TIMESTAMPTZ NOT NULL,

        used_at TIMESTAMPTZ,

        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

        reason TEXT

      );

    `)

    } catch (error) {

      console.warn('[seed] N�o foi poss�vel garantir password_reset_tokens:', error.message)

    }



    try {

      await client.query("TRUNCATE TABLE password_reset_tokens, receipts, payments, progress, lessons, materials, modules, turmas, courses RESTART IDENTITY CASCADE")

    } catch (error) {

      console.warn('[seed] Não foi possível truncar tabelas principais:', error.message)

    }



    for (const course of coursesSeed) {

      await client.query(

        `INSERT INTO courses (id, title, description)

         VALUES ($1, $2, $3)

         ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description`,

        [course.id, course.title, course.description],

      )



      for (const turma of course.turmas) {

        await client.query(

          `INSERT INTO turmas (id, name, course_id)

           VALUES ($1, $2, $3)

           ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, course_id = EXCLUDED.course_id`,

          [turma.id, turma.name, course.id],

        )

      }



      for (const module of course.modules) {

        await client.query(

          `INSERT INTO modules (id, course_id, title, release_at, status, order_index, evaluation_url, min_grade)

           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)

           ON CONFLICT (id) DO UPDATE SET

             course_id = EXCLUDED.course_id,

             title = EXCLUDED.title,

             release_at = EXCLUDED.release_at,

             status = EXCLUDED.status,

             order_index = EXCLUDED.order_index,

             evaluation_url = EXCLUDED.evaluation_url,

             min_grade = EXCLUDED.min_grade`,

          [module.id, course.id, module.title, module.releaseAt, module.status, module.orderIndex, module.evaluationUrl, module.minGrade],

        )



        for (const lesson of module.lessons) {

          await client.query(

            `INSERT INTO lessons (id, module_id, title, type, ref, duration_sec, order_index)

             VALUES ($1, $2, $3, $4, $5, $6, $7)

             ON CONFLICT (id) DO UPDATE SET

               module_id = EXCLUDED.module_id,

               title = EXCLUDED.title,

               type = EXCLUDED.type,

               ref = EXCLUDED.ref,

               duration_sec = EXCLUDED.duration_sec,

               order_index = EXCLUDED.order_index`,

            [lesson.id, module.id, lesson.title, lesson.type, lesson.ref, lesson.duration, lesson.orderIndex],

          )

        }



        for (const material of module.materials) {

          await client.query(

            `INSERT INTO materials (id, module_id, type, title, url)

             VALUES ($1, $2, $3, $4, $5)

             ON CONFLICT (id) DO UPDATE SET

               module_id = EXCLUDED.module_id,

               type = EXCLUDED.type,

               title = EXCLUDED.title,

               url = EXCLUDED.url`,

            [material.id, module.id, material.type, material.title, material.url],

          )

        }

      }

    }



    for (const user of users) {

      const turmaId = user.turma

        ? (await client.query("SELECT id FROM turmas WHERE name = $1 LIMIT 1", [user.turma])).rows?.[0]?.id || null

        : null

      const passwordHash = await bcrypt.hash(user.senha, 10)

      const statusBool = user.status.toLowerCase() === "ativo"



      await client.query(

        `INSERT INTO users (id, name, email, password_hash, profile, course_level, turma_id, status, cpf, telefone, created_at, updated_at)

         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())

         ON CONFLICT (id) DO UPDATE SET

            name = EXCLUDED.name,

            email = EXCLUDED.email,

            password_hash = EXCLUDED.password_hash,

            profile = EXCLUDED.profile,

            course_level = EXCLUDED.course_level,

            turma_id = EXCLUDED.turma_id,

            status = EXCLUDED.status,

            cpf = EXCLUDED.cpf,

            telefone = EXCLUDED.telefone,

            updated_at = NOW()`,

        [

          user.id,

          user.nome,

          user.email,

          passwordHash,

          user.perfil,

          user.courseLevel,

          turmaId,

          statusBool,

          user.cpf,

          user.telefone,

          user.dataCadastro ? new Date(user.dataCadastro) : new Date(),

        ],

      )

    }



    for (const payment of payments) {

      const rawStatus = (payment.status || "").toLowerCase()

      const normalizedStatus =

        rawStatus === "em_aberto"

          ? "em aberto"

          : rawStatus === "em aberto"

            ? "em aberto"

            : rawStatus || "em aberto"

      await client.query(

        `INSERT INTO payments (id, aluno_id, parcel_index, parcel_total, amount, due_date, payment_date, status, method)

         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)

         ON CONFLICT (id) DO UPDATE SET

           aluno_id = EXCLUDED.aluno_id,

           parcel_index = EXCLUDED.parcel_index,

           parcel_total = EXCLUDED.parcel_total,

           amount = EXCLUDED.amount,

           due_date = EXCLUDED.due_date,

           payment_date = EXCLUDED.payment_date,

           status = EXCLUDED.status,

           method = EXCLUDED.method`,

        [

          payment.id,

          payment.aluno_id,

          payment.parcel_index,

          payment.parcel_total,

          payment.amount,

          payment.due_date,

          payment.payment_date,

          normalizedStatus,

          payment.method,

        ],

      )

    }



    for (const receipt of receipts) {

      await client.query(

        `INSERT INTO receipts (id, payment_id, uploaded_at, file_name, file_url, status, obs_aluno, obs_admin)

         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)

         ON CONFLICT (id) DO UPDATE SET

           payment_id = EXCLUDED.payment_id,

           uploaded_at = EXCLUDED.uploaded_at,

           file_name = EXCLUDED.file_name,

           file_url = EXCLUDED.file_url,

           status = EXCLUDED.status,

           obs_aluno = EXCLUDED.obs_aluno,

           obs_admin = EXCLUDED.obs_admin`,

        [

          receipt.id,

          receipt.payment_id,

          receipt.uploaded_at ? new Date(receipt.uploaded_at) : new Date(),

          receipt.file_name,

          receipt.file_url,

          receipt.status,

          receipt.obs_aluno,

          receipt.obs_admin,

        ],

      )

    }



    try {

      await client.query("TRUNCATE TABLE progress RESTART IDENTITY CASCADE")

    } catch (error) {

      console.warn('[seed] Não foi possível truncar progress:', error.message)

    }

    for (const entry of progressEntries) {

      await client.query(

        `INSERT INTO progress (user_id, lesson_id, seconds_watched, completed, updated_at)

         VALUES ($1, $2, $3, $4, NOW())

         ON CONFLICT (user_id, lesson_id) DO UPDATE SET

           seconds_watched = EXCLUDED.seconds_watched,

           completed = EXCLUDED.completed,

           updated_at = NOW()`,

        [entry.user_id, entry.lesson_id, entry.seconds_watched, entry.completed],

      )

    }



    await client.query("SELECT setval('courses_id_seq', (SELECT MAX(id) FROM courses))")

    await client.query("SELECT setval('turmas_id_seq', (SELECT MAX(id) FROM turmas))")

    await client.query("SELECT setval('modules_id_seq', (SELECT MAX(id) FROM modules))")

    await client.query("SELECT setval('lessons_id_seq', (SELECT MAX(id) FROM lessons))")

    await client.query("SELECT setval('materials_id_seq', (SELECT MAX(id) FROM materials))")

    await client.query("SELECT setval('users_id_seq', (SELECT MAX(id) FROM users))")

    await client.query("SELECT setval('payments_id_seq', (SELECT MAX(id) FROM payments))")

    await client.query("SELECT setval('password_reset_tokens_id_seq', COALESCE((SELECT MAX(id) FROM password_reset_tokens), 1))")



    await client.query("SELECT setval('receipts_id_seq', (SELECT MAX(id) FROM receipts))")



    console.log("[seed] Banco populado com sucesso.")

  } catch (error) {

    console.error("[seed] Falha ao popular banco:", error)

    process.exitCode = 1

  } finally {

    client.release()

    await pool.end()

  }

}



runSeed()

