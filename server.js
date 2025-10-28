import express from "express"
import pg from "pg"
import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import dotenv from "dotenv"
import path from "path"
import fs from "fs"
import multer from "multer"
import crypto from "crypto"

dotenv.config()

const app = express()
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
const LOG_RETENTION_HOURS = Number.parseInt(process.env.LOG_RETENTION_HOURS || "24", 10)
const DEFAULT_COURSE_ID = Number.parseInt(process.env.VITE_COURSE_ID || "1", 10)
const PAYMENT_BLOCK_ENABLED = String(process.env.PAYMENT_BLOCK_ENABLED || "false").trim().toLowerCase() === "true"
const PAYMENT_BLOCK_THRESHOLD = Number.parseInt(process.env.PAYMENT_BLOCK_THRESHOLD || "0", 10)
const PASSWORD_RESET_TOKEN_TTL_MINUTES = Number.parseInt(process.env.PASSWORD_RESET_TOKEN_TTL_MINUTES || "30", 10)
const PASSWORD_RESET_REQUEST_LIMIT = Number.parseInt(process.env.PASSWORD_RESET_REQUEST_LIMIT || "3", 10)
const PASSWORD_RESET_DEBUG = String(process.env.PASSWORD_RESET_DEBUG || "false").trim().toLowerCase() === "true"
const allowedOrigins = (process.env.CORS_ORIGIN || process.env.FRONTEND_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)

const JWT_SECRET = process.env.JWT_SECRET
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET environment variable is required")
}
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d"

app.use(express.json())

const MEDIA_DIR = path.resolve(process.env.MEDIA_DIR || "./storage/uploads")
fs.mkdirSync(MEDIA_DIR, { recursive: true })

const storage = multer.diskStorage({
  destination: (_, __, cb) => {
    cb(null, MEDIA_DIR)
  },
  filename: (_, file, cb) => {
    const timestamp = Date.now()
    const randomSuffix = Math.round(Math.random() * 1e9)
    const sanitized = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_")
    cb(null, `${timestamp}-${randomSuffix}-${sanitized}`)
  },
})

const upload = multer({
  storage,
  limits: {
    fileSize: Number.parseInt(process.env.MEDIA_MAX_FILE_SIZE || `${500 * 1024 * 1024}`, 10),
  },
})

app.use("/media", express.static(MEDIA_DIR))

app.use((req, res, next) => {
  const requestOrigin = req.headers.origin
  if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    res.header("Access-Control-Allow-Origin", requestOrigin)
  } else if (!requestOrigin && allowedOrigins.length > 0) {
    res.header("Access-Control-Allow-Origin", allowedOrigins[0])
  }
  res.header("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS")
  res.header("Access-Control-Allow-Headers", "Content-Type, Accept, Authorization, X-Session-Id, X-User-Id")

  if (req.method === "OPTIONS") {
    return res.sendStatus(200)
  }

  next()
})

function mapPaymentStatus(status) {
  switch ((status || "").toLowerCase()) {
    case "pago":
      return "Pago"
    case "atrasado":
      return "Atrasado"
    case "cancelado":
      return "Cancelado"
    default:
      return "Pendente"
  }
}

function mapReceiptStatus(status) {
  switch ((status || "").toLowerCase()) {
    case "aprovado":
      return "Aprovado"
    case "recusado":
      return "Recusado"
    default:
      return "Pendente"
  }
}

function serializeDate(dateValue) {
  if (!dateValue) return null
  try {
    return new Date(dateValue).toISOString().split("T")[0]
  } catch {
    return null
  }
}

function formatCurrencyNumber(value) {
  if (typeof value === "number") return value
  if (value === null || value === undefined) return 0
  return Number.parseFloat(value)
}

async function getOrCreateTurma(client, turmaName) {
  if (!turmaName) return null
  const trimmed = turmaName.trim()
  if (!trimmed) return null

  const existing = await client.query("SELECT id FROM turmas WHERE name = $1 LIMIT 1", [trimmed])
  if (existing.rowCount > 0) {
    return existing.rows[0].id
  }

  const inserted = await client.query(
    "INSERT INTO turmas (name, course_id) VALUES ($1, $2) RETURNING id",
    [trimmed, DEFAULT_COURSE_ID],
  )
  return inserted.rows[0].id
}

function buildPaymentsDataset(paymentsRows, receiptsRows, filterAlunoId = null) {
  const receiptsByPayment = receiptsRows.reduce((acc, receipt) => {
    const list = acc.get(receipt.payment_id) || []
    list.push({
      id: receipt.id,
      enviadoEm: receipt.uploaded_at?.toISOString?.() || serializeDate(receipt.uploaded_at),
      arquivoNome: receipt.file_name,
      arquivoUrl: receipt.file_url,
      status: mapReceiptStatus(receipt.status),
      obsAluno: receipt.obs_aluno || "",
      obsAdmin: receipt.obs_admin || "",
    })
    acc.set(receipt.payment_id, list)
    return acc
  }, new Map())

  const faturas = paymentsRows
    .filter((row) => (filterAlunoId ? row.aluno_id === filterAlunoId : true))
    .map((row) => ({
      id: row.id,
      alunoId: row.aluno_id,
      aluno: row.aluno,
      turma: row.turma,
      parcela: `${row.parcel_index}/${row.parcel_total}`,
      parcelaIndex: row.parcel_index,
      parcelaTotal: row.parcel_total,
      valor: formatCurrencyNumber(row.amount),
      vencimento: serializeDate(row.due_date),
      pagamentoEm: serializeDate(row.payment_date),
      status: mapPaymentStatus(row.status),
      metodo: row.method,
      comprovantes: receiptsByPayment.get(row.id) || [],
    }))

  const consolidadoMap = new Map()

  faturas.forEach((invoice) => {
    if (!consolidadoMap.has(invoice.alunoId)) {
      consolidadoMap.set(invoice.alunoId, {
        alunoId: invoice.alunoId,
        aluno: invoice.aluno,
        turma: invoice.turma,
        total: 0,
        pago: 0,
        aberto: 0,
        inadimplente: false,
        ultimoPagamentoEm: null,
      })
    }

    const entry = consolidadoMap.get(invoice.alunoId)
    entry.total += invoice.valor

    if (invoice.status === "Pago") {
      entry.pago += invoice.valor
      entry.ultimoPagamentoEm = invoice.pagamentoEm || entry.ultimoPagamentoEm
    } else {
      entry.aberto += invoice.valor
    }

    if (invoice.status === "Atrasado") {
      entry.inadimplente = true
    }
  })

  const consolidado = Array.from(consolidadoMap.values()).map((item) => ({
    ...item,
    ultimoPagamentoEm: item.ultimoPagamentoEm,
  }))

  return { faturas, consolidado }
}

function mapUserRow(row) {
  if (!row) return null
  return {
    id: Number(row.id),
    nome: row.name,
    email: row.email,
    perfil: row.profile,
    status: Boolean(row.status),
    turmaId: row.turma_id ? Number(row.turma_id) : null,
    turma: row.turma_nome || null,
    courseLevel: row.course_level || null,
  }
}

function signToken(userRow) {
  return jwt.sign(
    {
      sub: userRow.id,
      role: userRow.profile,
      courseLevel: userRow.course_level,
      turmaId: userRow.turma_id,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN },
  )
}

async function loadUserById(userId) {
  const result = await pool.query(
    `SELECT u.id,
            u.name,
            u.email,
            u.profile,
            u.status,
            u.course_level,
            u.turma_id,
            t.name AS turma_nome
       FROM users u
       LEFT JOIN turmas t ON t.id = u.turma_id
      WHERE u.id = $1
      LIMIT 1`,
    [userId],
  )

  if (result.rowCount === 0) return null
  return result.rows[0]
}

function canManageStudentResource(requestUser, targetUserId) {
  if (!requestUser) return false
  if (requestUser.perfil === "admin") return true
  if (requestUser.perfil === "professor") return true
  return requestUser.id === targetUserId
}

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Não autenticado." })
  }

  const token = authHeader.split(" ")[1]

  try {
    const payload = jwt.verify(token, JWT_SECRET)
    const userRow = await loadUserById(payload.sub)
    if (!userRow) {
      return res.status(401).json({ error: "Sessão inválida." })
    }

    req.auth = {
      tokenPayload: payload,
      token,
    }
    req.user = mapUserRow(userRow)
    next()
  } catch (error) {
    return res.status(401).json({ error: "Token inválido.", detail: error.message })
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Não autenticado." })
    }

    if (roles.length > 0 && !roles.includes(req.user.perfil)) {
      return res.status(403).json({ error: "Acesso negado." })
    }

    next()
  }
}

async function loadCourseWithModules(courseId) {
  const client = await pool.connect()

  try {
    const courseResult = await client.query('SELECT id, title, description FROM courses WHERE id = $1 LIMIT 1', [courseId])

    if (courseResult.rowCount === 0) {
      return null
    }

    const moduleResult = await client.query(
      `SELECT id, title, release_at, status, evaluation_url, order_index, min_grade
       FROM modules
       WHERE course_id = $1
       ORDER BY order_index ASC, release_at ASC, id ASC`,
      [courseId],
    )

    const moduleIds = moduleResult.rows.map((module) => module.id)
    let lessonsByModule = new Map()
    let materialsByModule = new Map()

    if (moduleIds.length > 0) {
      const lessonsResult = await client.query(
        `SELECT id, module_id, title, type, ref, duration_sec, order_index
         FROM lessons
         WHERE module_id = ANY($1::int[])
         ORDER BY module_id ASC, order_index ASC, id ASC`,
        [moduleIds],
      )

      lessonsByModule = lessonsResult.rows.reduce((acc, lesson) => {
        const list = acc.get(lesson.module_id) || []
        list.push({
          id: lesson.id,
          titulo: lesson.title,
          tipo: lesson.type,
          ref: lesson.ref,
          duracaoSeg: lesson.duration_sec ?? 0,
          orderIndex: lesson.order_index ?? 0,
        })
        acc.set(lesson.module_id, list)
        return acc
      }, new Map())

      const materialsResult = await client.query(
        `SELECT id, module_id, type, title, url
         FROM materials
         WHERE module_id = ANY($1::int[])
         ORDER BY module_id ASC, id ASC`,
        [moduleIds],
      )

      materialsByModule = materialsResult.rows.reduce((acc, material) => {
        const list = acc.get(material.module_id) || []
        list.push({
          id: material.id,
          tipo: material.type,
          titulo: material.title,
          url: material.url,
        })
        acc.set(material.module_id, list)
        return acc
      }, new Map())
    }

    const modulos = moduleResult.rows.map((module) => {
      const releaseAt = module.release_at ? new Date(module.release_at).toISOString().split('T')[0] : null
      const statusRaw = (module.status || '').toLowerCase()
      const statusLabel = statusRaw === 'publicado' ? 'Publicado' : 'Rascunho'

      const aulas = (lessonsByModule.get(module.id) || []).sort((a, b) => {
        if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex
        return a.id - b.id
      })

      const materiais = (materialsByModule.get(module.id) || []).sort((a, b) => a.id - b.id)

      return {
        id: module.id,
        titulo: module.title,
        releaseAt,
        status: statusLabel,
        statusRaw,
        avaliacaoUrl: module.evaluation_url || '',
        minGrade: module.min_grade,
        orderIndex: module.order_index ?? 0,
        materiais,
        aulas,
      }
    })

    const sortedModules = modulos.sort((a, b) => {
      if (a.orderIndex !== b.orderIndex) return a.orderIndex - b.orderIndex
      if (a.releaseAt && b.releaseAt && a.releaseAt !== b.releaseAt) {
        return new Date(a.releaseAt) - new Date(b.releaseAt)
      }
      return a.id - b.id
    })

    return {
      course: courseResult.rows[0],
      modules: sortedModules,
    }
  } finally {
    client.release()
  }
}

function filterModulesForStudent(modules) {
  const now = new Date()
  return modules
    .filter((module) => {
      const isPublished = module.statusRaw === 'publicado'
      const isReleased = !module.releaseAt || new Date(module.releaseAt) <= now
      return isPublished && isReleased
    })
    .map((module) => ({
      ...module,
    }))
}

async function resolveCourseInfoForUser(userId) {
  const result = await pool.query(
    `SELECT c.id, c.title, c.description
       FROM users u
       LEFT JOIN turmas t ON t.id = u.turma_id
       LEFT JOIN courses c ON c.id = t.course_id
      WHERE u.id = $1
      LIMIT 1`,
    [userId],
  )

  if (result.rowCount === 0 || !result.rows[0].id) {
    return null
  }

  return result.rows[0]
}

function normalizeModuleStatus(status) {
  const raw = String(status || "").trim().toLowerCase()
  if (raw === "publicado" || raw === "published") {
    return "publicado"
  }
  return "rascunho"
}

function normalizeLessonType(type) {
  const raw = String(type || "").trim().toLowerCase()
  if (["drive", "manual"].includes(raw)) {
    return raw
  }
  return "youtube"
}

function parseNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === "") {
    return fallback
  }
  const parsed = Number.parseInt(value, 10)
  return Number.isNaN(parsed) ? fallback : parsed
}

function validateLessonReference(type, ref) {
  const trimmed = String(ref || "").trim()
  if (!trimmed) {
    return { ok: false, message: "Informe a referência da aula." }
  }

  if (type === "youtube") {
    const idPattern = /^[a-zA-Z0-9_-]{11}$/
    if (idPattern.test(trimmed)) {
      return { ok: true }
    }

    try {
      const url = new URL(trimmed)
      if (url.hostname.includes("youtube.com") || url.hostname.includes("youtu.be")) {
        return { ok: true }
      }
    } catch {
      // ignore parse error
    }

    return { ok: false, message: "Informe um link ou ID válido do YouTube." }
  }

  if (type === "drive") {
    const drivePattern = /^[a-zA-Z0-9_-]{10,}$/
    if (drivePattern.test(trimmed)) {
      return { ok: true }
    }

    try {
      const url = new URL(trimmed)
      if (url.hostname.includes("drive.google.com") && (url.pathname.includes("/d/") || url.searchParams.get("id"))) {
        return { ok: true }
      }
    } catch {
      // ignore
    }

    return { ok: false, message: "Informe um link de compartilhamento ou ID válido do Google Drive." }
  }

  if (type === "manual") {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/media/")) {
      return { ok: true }
    }
    return { ok: false, message: "Use o link gerado pelo upload ou uma URL pública (http/https)." }
  }

  return { ok: true }
}

function validateMaterialUrl(url) {
  const trimmed = String(url || "").trim()
  if (!trimmed) {
    return { ok: false, message: "Informe o link do material ou envie um arquivo." }
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/media/")) {
    return { ok: true }
  }

  return { ok: false, message: "Use uma URL válida (http/https) ou o link gerado pelo upload." }
}

async function getCourseIdForModule(moduleId) {
  const result = await pool.query("SELECT course_id FROM modules WHERE id = $1", [moduleId])
  if (result.rowCount === 0) {
    return null
  }
  return result.rows[0].course_id
}

async function loadModuleForResponse(moduleId) {
  const courseId = await getCourseIdForModule(moduleId)
  if (!courseId) {
    return null
  }

  const courseData = await loadCourseWithModules(courseId)
  const moduleData = courseData?.modules?.find((module) => module.id === Number(moduleId))
  return moduleData || null
}

async function checkPaymentBlock(userId) {
  const threshold = Number.isFinite(PAYMENT_BLOCK_THRESHOLD) && PAYMENT_BLOCK_THRESHOLD > 0 ? PAYMENT_BLOCK_THRESHOLD : 0

  if (!PAYMENT_BLOCK_ENABLED || threshold <= 0) {
    return {
      blocked: false,
      overdue: 0,
      threshold,
      message: null,
    }
  }

  const result = await pool.query(
    `SELECT COUNT(*)::int AS overdue
       FROM payments
      WHERE aluno_id = $1
        AND (LOWER(status) = 'atrasado' OR (LOWER(status) = 'pendente' AND due_date < CURRENT_DATE))`,
    [userId],
  )

  const overdue = result.rows?.[0]?.overdue || 0
  const blocked = overdue >= threshold
  const message = blocked
    ? `Limite de ${threshold} faturas em atraso atingido. Regularize os pagamentos para liberar as aulas.`
    : null

  return {
    blocked,
    overdue,
    threshold,
    message,
  }
}

async function ensureNavigationLogTable() {
  const ddl = `
    CREATE TABLE IF NOT EXISTS navigation_logs (
      id SERIAL PRIMARY KEY,
      session_id TEXT,
      user_id INT REFERENCES users(id) ON DELETE SET NULL,
      method VARCHAR(10) NOT NULL,
      path TEXT NOT NULL,
      status SMALLINT NOT NULL,
      payload JSONB,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_navigation_logs_session ON navigation_logs(session_id);
    CREATE INDEX IF NOT EXISTS idx_navigation_logs_created_at ON navigation_logs(created_at);
  `

  try {
    await pool.query(ddl)
  } catch (error) {
    console.error("[logs] Não foi possível garantir a tabela navigation_logs:", error.message)
  }
}

function sanitizePayload(body) {
  if (!body || Object.keys(body).length === 0) {
    return null
  }

  try {
    const json = JSON.stringify(body)
    if (json.length > 2000) {
      return { truncated: true }
    }
    return body
  } catch {
    return null
  }
}

function scheduleLogCleanup() {
  const hours = Number.isFinite(LOG_RETENTION_HOURS) && LOG_RETENTION_HOURS > 0 ? LOG_RETENTION_HOURS : 24
  const intervalMs = 60 * 60 * 1000 // uma vez por hora

  setInterval(async () => {
    const threshold = hours
    try {
      await pool.query(`DELETE FROM navigation_logs WHERE created_at < NOW() - INTERVAL '${threshold} hours'`)
    } catch (error) {
      console.error("[logs] Falha ao limpar registros antigos:", error.message)
    }
  }, intervalMs).unref()
}

function getResetTokenTtlMinutes() {
  const ttl = Number.isFinite(PASSWORD_RESET_TOKEN_TTL_MINUTES) ? PASSWORD_RESET_TOKEN_TTL_MINUTES : 30
  return ttl > 0 ? ttl : 30
}

function getResetRequestLimit() {
  const limit = Number.isFinite(PASSWORD_RESET_REQUEST_LIMIT) ? PASSWORD_RESET_REQUEST_LIMIT : 3
  return limit > 0 ? limit : 3
}

function hashResetToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex")
}

function generateResetTokenValue() {
  return crypto.randomBytes(32).toString("hex")
}

async function ensurePasswordResetTable() {
  const ddl = `
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      reason TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_password_reset_user ON password_reset_tokens(user_id);
    CREATE INDEX IF NOT EXISTS idx_password_reset_expires ON password_reset_tokens(expires_at);
  `

  try {
    await pool.query(ddl)
  } catch (error) {
    console.error("[auth] NÃ£o foi possÃ­vel garantir a tabela de reset de senha:", error.message)
  }
}

app.use((req, res, next) => {
  if (req.path.startsWith("/health")) {
    return next()
  }

  const sessionId = req.header("x-session-id") || req.header("x-request-id") || null
  const rawUserId = req.header("x-user-id")
  const userId = rawUserId && !Number.isNaN(Number.parseInt(rawUserId, 10)) ? Number.parseInt(rawUserId, 10) : null
  const payload = sanitizePayload(req.body)
  const startAt = Date.now()

  res.on("finish", () => {
    // Evitar log recursivo da limpeza de sessão
    if (req.method === "DELETE" && req.path.startsWith("/sessions/") && req.path.endsWith("/logs")) {
      return
    }

    const duration = Date.now() - startAt
    const payloadData = sanitizePayload(req.body)
    const payload = payloadData ? { body: payloadData, durationMs: duration } : { durationMs: duration }

    pool
      .query(
        `INSERT INTO navigation_logs (session_id, user_id, method, path, status, payload)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          sessionId,
          userId,
          req.method,
          req.path,
          res.statusCode,
          Object.keys(payload).length ? payload : null,
        ],
      )
      .catch((error) => {
        console.error("[logs] Falha ao registrar navegação:", error.message)
      })
  })

  next()
})

app.post("/auth/login", async (req, res) => {
  const { email, password } = req.body || {}

  if (!email || !password) {
    return res.status(400).json({ error: "Email e senha são obrigatórios." })
  }

  try {
    const result = await pool.query(
      `SELECT u.id,
              u.name,
              u.email,
              u.password_hash,
              u.profile,
              u.status,
              u.course_level,
              u.turma_id,
              t.name AS turma_nome
         FROM users u
         LEFT JOIN turmas t ON t.id = u.turma_id
        WHERE LOWER(u.email) = LOWER($1)
        LIMIT 1`,
      [email],
    )

    if (result.rowCount === 0) {
      return res.status(401).json({ error: "Credenciais inválidas." })
    }

    const userRow = result.rows[0]
    const match = await bcrypt.compare(password, userRow.password_hash || "")
    if (!match) {
      return res.status(401).json({ error: "Credenciais inválidas." })
    }

    const token = signToken(userRow)

    res.json({
      token,
      user: mapUserRow(userRow),
    })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível autenticar.", detail: error.message })
  }
})

app.post("/auth/forgot-password", async (req, res) => {
  const emailRaw = req.body?.email
  const email = typeof emailRaw === "string" ? emailRaw.trim().toLowerCase() : ""

  if (!email) {
    return res.status(400).json({ error: "Informe um email vÃ¡lido." })
  }

  const genericMessage = "Se o email estiver cadastrado, enviamos instruÃ§Ãµes para redefinir a senha."

  try {
    const userResult = await pool.query("SELECT id, email FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1", [email])

    if (userResult.rowCount === 0) {
      return res.json({ message: genericMessage })
    }

    const userId = userResult.rows[0].id
    const limit = getResetRequestLimit()

    const rateResult = await pool.query(
      `SELECT COUNT(*)::int AS total
         FROM password_reset_tokens
        WHERE user_id = $1
          AND created_at >= NOW() - INTERVAL '1 hour'
          AND (used_at IS NULL OR expires_at > NOW())`,
      [userId],
    )

    if ((rateResult.rows?.[0]?.total ?? 0) >= limit) {
      return res.json({
        message:
          "Se o email estiver cadastrado, jÃ¡ enviamos as instruÃ§Ãµes recentemente. Verifique sua caixa de entrada ou aguarde alguns minutos.",
        rateLimited: true,
      })
    }

    await pool.query(
      `UPDATE password_reset_tokens
          SET used_at = NOW()
        WHERE user_id = $1
          AND used_at IS NULL
          AND expires_at < NOW()`,
      [userId],
    )

    const rawToken = generateResetTokenValue()
    const tokenHash = hashResetToken(rawToken)
    const ttlMinutes = getResetTokenTtlMinutes()
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000)

    await pool.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [userId, tokenHash, expiresAt],
    )

    if (PASSWORD_RESET_DEBUG) {
      console.info(`[auth] Token de reset gerado para ${email}: ${rawToken} (expira em ${ttlMinutes} min)`)
    }

    const payload = {
      message: genericMessage,
      expiresInMinutes: ttlMinutes,
    }

    if (PASSWORD_RESET_DEBUG) {
      payload.debugToken = rawToken
    }

    return res.json(payload)
  } catch (error) {
    console.error("[auth] Falha ao gerar reset de senha:", error)
    return res
      .status(500)
      .json({ error: "NÃ£o foi possÃ­vel processar a solicitaÃ§Ã£o agora. Tente novamente em instantes." })
  }
})

app.post("/auth/reset-password", async (req, res) => {
  const tokenRaw = req.body?.token
  const passwordRaw = req.body?.password

  const token = typeof tokenRaw === "string" ? tokenRaw.trim() : ""
  const newPassword = typeof passwordRaw === "string" ? passwordRaw.trim() : ""

  if (!token) {
    return res.status(400).json({ error: "Informe o cÃ³digo recebido para redefinir a senha." })
  }

  if (!newPassword || newPassword.length < 6) {
    return res
      .status(400)
      .json({ error: "A nova senha deve ter pelo menos 6 caracteres.", code: "weak_password" })
  }

  try {
    const tokenHash = hashResetToken(token)
    const tokenResult = await pool.query(
      `SELECT pr.id, pr.user_id, pr.expires_at, pr.used_at
         FROM password_reset_tokens pr
        WHERE pr.token_hash = $1
        LIMIT 1`,
      [tokenHash],
    )

    if (tokenResult.rowCount === 0) {
      return res
        .status(400)
        .json({ error: "NÃ£o encontramos este pedido de redefiniÃ§Ã£o. Solicite um novo link.", code: "not_found" })
    }

    const tokenRow = tokenResult.rows[0]
    if (tokenRow.used_at) {
      return res
        .status(400)
        .json({ error: "Este link jÃ¡ foi utilizado. Solicite uma nova redefiniÃ§Ã£o.", code: "already_used" })
    }

    if (new Date(tokenRow.expires_at).getTime() < Date.now()) {
      return res
        .status(400)
        .json({ error: "Este link expirou. Solicite uma nova redefiniÃ§Ã£o.", code: "expired" })
    }

    const passwordHash = await bcrypt.hash(newPassword, 10)
    const client = await pool.connect()

    try {
      await client.query("BEGIN")
      await client.query(
        `UPDATE users
            SET password_hash = $1,
                updated_at = NOW()
          WHERE id = $2`,
        [passwordHash, tokenRow.user_id],
      )
      await client.query("UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1", [tokenRow.id])
      await client.query("COMMIT")
    } catch (error) {
      await client.query("ROLLBACK")
      throw error
    } finally {
      client.release()
    }

    return res.json({ message: "Senha redefinida com sucesso. VocÃª jÃ¡ pode entrar com a nova credencial." })
  } catch (error) {
    console.error("[auth] Falha ao redefinir senha:", error)
    return res
      .status(500)
      .json({ error: "NÃ£o conseguimos redefinir a senha agora. Tente novamente mais tarde." })
  }
})


app.get("/auth/me", authenticate, async (req, res) => {
  res.json({ user: req.user })
})


app.get("/students/:userId/progress", authenticate, async (req, res) => {
  const userId = Number.parseInt(req.params.userId, 10)
  const courseId = Number.parseInt(req.query.courseId ?? DEFAULT_COURSE_ID, 10)

  if (Number.isNaN(userId) || Number.isNaN(courseId)) {
    return res.status(400).json({ error: "Parâmetros inválidos." })
  }

  if (!canManageStudentResource(req.user, userId)) {
    return res.status(403).json({ error: "Acesso negado ao progresso do aluno." })
  }

  try {
    const result = await pool.query(
      `SELECT p.lesson_id,
              p.seconds_watched,
              p.completed,
              l.module_id
         FROM progress p
         JOIN lessons l ON l.id = p.lesson_id
         JOIN modules m ON m.id = l.module_id
        WHERE p.user_id = $1
          AND m.course_id = $2`,
      [userId, courseId],
    )

    const progressMap = {}

    for (const row of result.rows) {
      if (!progressMap[row.module_id]) {
        progressMap[row.module_id] = {}
      }

      progressMap[row.module_id][row.lesson_id] = {
        segAssistidos: row.seconds_watched,
        concluida: row.completed,
      }
    }

    res.json(progressMap)
  } catch (error) {
    res.status(500).json({ error: "Falha ao obter progresso do aluno.", detail: error.message })
  }
})

app.post("/students/:userId/progress", authenticate, async (req, res) => {
  const userId = Number.parseInt(req.params.userId, 10)
  const { lessonId, segAssistidos = 0, concluida = false } = req.body || {}

  if (Number.isNaN(userId) || Number.isNaN(Number.parseInt(lessonId, 10))) {
    return res.status(400).json({ error: "Identificadores inválidos." })
  }

  if (!canManageStudentResource(req.user, userId)) {
    return res.status(403).json({ error: "Acesso negado ao progresso do aluno." })
  }

  try {
    await pool.query(
      `INSERT INTO progress (user_id, lesson_id, seconds_watched, completed, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id, lesson_id)
       DO UPDATE SET seconds_watched = $3,
                    completed = $4,
                    updated_at = NOW()`,
      [userId, Number.parseInt(lessonId, 10), Math.max(0, Math.round(segAssistidos)), concluida],
    )

    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível salvar o progresso.", detail: error.message })
  }
})

app.get("/students/:userId/payments", authenticate, async (req, res) => {
  const userId = Number.parseInt(req.params.userId, 10)

  if (Number.isNaN(userId)) {
    return res.status(400).json({ error: "Parâmetros inválidos." })
  }

  if (!canManageStudentResource(req.user, userId)) {
    return res.status(403).json({ error: "Acesso negado aos pagamentos do aluno." })
  }

  try {
    const paymentsRows = await pool.query(
      `SELECT p.id,
              p.aluno_id,
              p.parcel_index,
              p.parcel_total,
              p.amount,
              p.due_date,
              p.payment_date,
              p.status,
              p.method,
              u.name AS aluno,
              t.name AS turma
         FROM payments p
         JOIN users u ON u.id = p.aluno_id
         LEFT JOIN turmas t ON t.id = u.turma_id
        WHERE p.aluno_id = $1
        ORDER BY p.due_date ASC`,
      [userId],
    )

    const receiptsRows = await pool.query(
      `SELECT id, payment_id, uploaded_at, file_name, file_url, status, obs_aluno, obs_admin
         FROM receipts
        WHERE payment_id = ANY($1::int[])`,
      [paymentsRows.rows.map((row) => row.id)],
    )

    const dataset = buildPaymentsDataset(paymentsRows.rows, receiptsRows.rows, userId)

    res.json(dataset)
  } catch (error) {
    res.status(500).json({ error: "Falha ao carregar pagamentos do aluno.", detail: error.message })
  }
})

app.get("/payments", authenticate, authorize("admin"), async (req, res) => {
  try {
    const paymentsRows = await pool.query(
      `SELECT p.id,
              p.aluno_id,
              p.parcel_index,
              p.parcel_total,
              p.amount,
              p.due_date,
              p.payment_date,
              p.status,
              p.method,
              u.name AS aluno,
              t.name AS turma
         FROM payments p
         JOIN users u ON u.id = p.aluno_id
         LEFT JOIN turmas t ON t.id = u.turma_id
        ORDER BY p.due_date ASC`,
    )

    const receiptsRows = await pool.query(
      `SELECT id, payment_id, uploaded_at, file_name, file_url, status, obs_aluno, obs_admin
         FROM receipts`,
    )

    const dataset = buildPaymentsDataset(paymentsRows.rows, receiptsRows.rows)
    res.json(dataset)
  } catch (error) {
    res.status(500).json({ error: "Falha ao carregar pagamentos.", detail: error.message })
  }
})

app.post("/students/:userId/payments/:paymentId/receipts", authenticate, async (req, res) => {
  const userId = Number.parseInt(req.params.userId, 10)
  const paymentId = Number.parseInt(req.params.paymentId, 10)
  const { nome, url, obsAluno = "" } = req.body || {}

  if (Number.isNaN(userId) || Number.isNaN(paymentId) || !nome || !url) {
    return res.status(400).json({ error: "Dados inválidos para envio de comprovante." })
  }

  if (!canManageStudentResource(req.user, userId)) {
    return res.status(403).json({ error: "Acesso negado ao envio de comprovantes." })
  }

  if (req.user.perfil !== 'aluno' && req.user.perfil !== 'admin') {
    return res.status(403).json({ error: "Somente alunos podem enviar comprovantes." })
  }

  try {
    const paymentOwner = await pool.query('SELECT aluno_id FROM payments WHERE id = $1 LIMIT 1', [paymentId])

    if (paymentOwner.rowCount === 0) {
      return res.status(404).json({ error: "Pagamento não encontrado." })
    }

    if (paymentOwner.rows[0].aluno_id !== userId && req.user.perfil !== 'admin') {
      return res.status(403).json({ error: "Comprovante não pode ser enviado para este pagamento." })
    }

    await pool.query(
      `INSERT INTO receipts (payment_id, file_name, file_url, status, obs_aluno)
       VALUES ($1, $2, $3, 'pendente', $4)`,
      [paymentId, nome, url, obsAluno],
    )

    res.status(201).json({ success: true })
  } catch (error) {
    res.status(500).json({ error: "Falha ao registrar comprovante.", detail: error.message })
  }
})


app.post("/payments/:paymentId/settle", authenticate, authorize("admin"), async (req, res) => {
  const paymentId = Number.parseInt(req.params.paymentId, 10)
  const { metodo, dataPagamento } = req.body || {}

  if (Number.isNaN(paymentId) || !metodo || !dataPagamento) {
    return res.status(400).json({ error: "Dados inválidos para baixa manual." })
  }

  try {
    await pool.query(
      `UPDATE payments
          SET status = 'pago',
              method = $2,
              payment_date = $3
        WHERE id = $1`,
      [paymentId, metodo, dataPagamento],
    )

    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: "Falha ao dar baixa na fatura.", detail: error.message })
  }
})

app.post("/receipts/:receiptId/review", authenticate, authorize("admin"), async (req, res) => {
  const receiptId = Number.parseInt(req.params.receiptId, 10)
  const { status, obsAdmin = "" } = req.body || {}

  if (Number.isNaN(receiptId) || !status) {
    return res.status(400).json({ error: "Dados inválidos para análise de comprovante." })
  }

  const normalizedStatus = status.toLowerCase()

  const client = await pool.connect()

  try {
    await client.query("BEGIN")
    const receiptResult = await client.query("SELECT payment_id FROM receipts WHERE id = $1 FOR UPDATE", [receiptId])

    if (receiptResult.rowCount === 0) {
      await client.query("ROLLBACK")
      return res.status(404).json({ error: "Comprovante não encontrado." })
    }

    const paymentId = receiptResult.rows[0].payment_id

    await client.query(
      `UPDATE receipts
          SET status = $2,
              obs_admin = $3
        WHERE id = $1`,
      [receiptId, normalizedStatus, obsAdmin],
    )

    if (normalizedStatus === "aprovado") {
      await client.query(
        `UPDATE payments
            SET status = 'pago',
                method = COALESCE(method, 'Comprovante'),
                payment_date = COALESCE(payment_date, CURRENT_DATE)
          WHERE id = $1`,
        [paymentId],
      )
    }

    await client.query("COMMIT")
    res.json({ success: true })
  } catch (error) {
    await client.query("ROLLBACK")
    res.status(500).json({ error: "Falha ao revisar comprovante.", detail: error.message })
  } finally {
    client.release()
  }
})

app.get("/users", authenticate, authorize("admin"), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id,
              u.name,
              u.email,
              u.profile,
              u.status,
              u.course_level,
              u.cpf,
              u.telefone,
              u.turma_id,
              t.name AS turma,
              to_char(u.created_at, 'YYYY-MM-DD') AS data_cadastro
         FROM users u
         LEFT JOIN turmas t ON t.id = u.turma_id
        ORDER BY u.id`,
    )
    res.json(
      result.rows.map((row) => ({
        id: row.id,
        nome: row.name,
        email: row.email,
        perfil: row.profile,
        status: row.status ? "Ativo" : "Inativo",
        turma: row.turma,
        turmaId: row.turma_id,
        cpf: row.cpf,
        courseLevel: row.course_level,
        telefone: row.telefone,
        dataCadastro: row.data_cadastro,
      })),
    )
  } catch (error) {
    // Send 500 when the query fails to help diagnose database issues
    res.status(500).json({ error: "Failed to fetch users", detail: error.message })
  }
})

app.post("/users", authenticate, authorize("admin"), async (req, res) => {
  const {
    nome,
    email,
    senha = "123456",
    perfil,
    turma,
    cpf,
    telefone,
    status = "Ativo",
    courseLevel = null,
  } = req.body || {}

  if (!nome || !email || !perfil) {
    return res.status(400).json({ error: "Nome, email e perfil são obrigatórios." })
  }

  const client = await pool.connect()

  try {
    const turmaId = await getOrCreateTurma(client, turma)
    const passwordHash = await bcrypt.hash(senha, 10)
    const isActive = String(status).toLowerCase() === "ativo"
    const normalizedCourseLevel = courseLevel ? String(courseLevel).toUpperCase() : null

    const inserted = await client.query(
      `INSERT INTO users (name, email, password_hash, profile, turma_id, status, cpf, telefone, course_level, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
       RETURNING id`,
      [nome, email, passwordHash, perfil, turmaId, isActive, cpf || null, telefone || null, normalizedCourseLevel],
    )

    const newUserId = inserted.rows[0].id
    const result = await client.query(
      `SELECT u.id,
              u.name,
              u.email,
              u.profile,
              u.status,
              u.course_level,
              u.cpf,
              u.telefone,
              t.name AS turma,
              to_char(u.created_at, 'YYYY-MM-DD') AS data_cadastro
         FROM users u
         LEFT JOIN turmas t ON t.id = u.turma_id
        WHERE u.id = $1`,
      [newUserId],
    )

    const row = result.rows[0]
    res.status(201).json({
      id: row.id,
      nome: row.name,
      email: row.email,
      perfil: row.profile,
      status: row.status ? "Ativo" : "Inativo",
      turma: row.turma,
      courseLevel: row.course_level,
      cpf: row.cpf,
      telefone: row.telefone,
      dataCadastro: row.data_cadastro,
    })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível criar o usuário.", detail: error.message })
  } finally {
    client.release()
  }
})

app.put("/users/:id", authenticate, authorize("admin"), async (req, res) => {
  const userId = Number.parseInt(req.params.id, 10)
  const { nome, email, senha, perfil, turma, cpf, telefone, status, courseLevel } = req.body || {}

  if (Number.isNaN(userId)) {
    return res.status(400).json({ error: "Identificador inválido." })
  }

  const client = await pool.connect()

  try {
    const turmaId = await getOrCreateTurma(client, turma)
    const isActive = status ? String(status).toLowerCase() === "ativo" : undefined
    let passwordHash = null

    if (senha) {
      passwordHash = await bcrypt.hash(senha, 10)
    }

    await client.query(
      `UPDATE users
          SET name = COALESCE($2, name),
              email = COALESCE($3, email),
              profile = COALESCE($4, profile),
              turma_id = COALESCE($5, turma_id),
              status = COALESCE($6, status),
              cpf = COALESCE($7, cpf),
              telefone = COALESCE($8, telefone),
              password_hash = COALESCE($9, password_hash),
              course_level = COALESCE($10, course_level),
              updated_at = NOW()
        WHERE id = $1`,
      [
        userId,
        nome || null,
        email || null,
        perfil || null,
        turmaId,
        typeof isActive === "boolean" ? isActive : null,
        cpf || null,
        telefone || null,
        passwordHash,
        courseLevel ? String(courseLevel).toUpperCase() : null,
      ],
    )

    const result = await client.query(
      `SELECT u.id,
              u.name,
              u.email,
              u.profile,
              u.status,
              u.course_level,
              u.cpf,
              u.telefone,
              t.name AS turma,
              to_char(u.created_at, 'YYYY-MM-DD') AS data_cadastro
         FROM users u
         LEFT JOIN turmas t ON t.id = u.turma_id
        WHERE u.id = $1`,
      [userId],
    )

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Usuário não encontrado." })
    }

    const row = result.rows[0]
    res.json({
      id: row.id,
      nome: row.name,
      email: row.email,
      perfil: row.profile,
      status: row.status ? "Ativo" : "Inativo",
      turma: row.turma,
      courseLevel: row.course_level,
      cpf: row.cpf,
      telefone: row.telefone,
      dataCadastro: row.data_cadastro,
    })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível atualizar o usuário.", detail: error.message })
  } finally {
    client.release()
  }
})

app.delete("/users/:id", authenticate, authorize("admin"), async (req, res) => {
  const userId = Number.parseInt(req.params.id, 10)

  if (Number.isNaN(userId)) {
    return res.status(400).json({ error: "Identificador inválido." })
  }

  try {
    const result = await pool.query("DELETE FROM users WHERE id = $1", [userId])
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Usuário não encontrado." })
    }
    res.json({ success: true })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível remover o usuário.", detail: error.message })
  }
})

app.post("/courses/:courseId/modules", authenticate, authorize("admin"), async (req, res) => {
  const courseId = Number.parseInt(req.params.courseId, 10)
  const body = req.body || {}
  const titulo = body.titulo || body.title
  const releaseAt = body.releaseAt || body.release_at || null
  const status = normalizeModuleStatus(body.status)
  const orderIndex = parseNumber(body.orderIndex ?? body.order_index, 0)
  const avaliacaoUrl = body.avaliacaoUrl || body.avaliacao_url || null
  const rawMinGrade = body.minGrade === undefined ? body.min_grade : body.minGrade
  const minGrade =
    rawMinGrade === undefined || rawMinGrade === null || rawMinGrade === ""
      ? null
      : Number.parseFloat(rawMinGrade)

  if (Number.isNaN(courseId) || !titulo) {
    return res.status(400).json({ error: "Dados inválidos para criação de módulo." })
  }

  try {
    await pool.query(
      `INSERT INTO modules (course_id, title, release_at, status, order_index, evaluation_url, min_grade)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`
      ,
      [courseId, titulo, releaseAt || null, status, orderIndex, avaliacaoUrl, Number.isNaN(minGrade) ? null : minGrade],
    )

    const courseData = await loadCourseWithModules(courseId)
    res.status(201).json({ modules: courseData?.modules || [] })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível criar o módulo.", detail: error.message })
  }
})

app.put("/modules/:moduleId", authenticate, authorize("admin"), async (req, res) => {
  const moduleId = Number.parseInt(req.params.moduleId, 10)
  const body = req.body || {}
  const titulo = body.titulo || body.title
  const releaseAt = body.releaseAt || body.release_at || null
  const status = normalizeModuleStatus(body.status)
  const orderIndex = parseNumber(body.orderIndex ?? body.order_index, 0)
  const avaliacaoUrl = body.avaliacaoUrl || body.avaliacao_url || null
  const rawMinGrade = body.minGrade === undefined ? body.min_grade : body.minGrade
  const minGrade =
    rawMinGrade === undefined || rawMinGrade === null || rawMinGrade === ""
      ? null
      : Number.parseFloat(rawMinGrade)

  if (Number.isNaN(moduleId) || !titulo) {
    return res.status(400).json({ error: "Dados inválidos para atualização de módulo." })
  }

  try {
    const courseId = await getCourseIdForModule(moduleId)
    if (!courseId) {
      return res.status(404).json({ error: "Módulo não encontrado." })
    }

    await pool.query(
      `UPDATE modules
          SET title = $2,
              release_at = $3,
              status = $4,
              order_index = $5,
              evaluation_url = $6,
              min_grade = $7
        WHERE id = $1`,
      [
        moduleId,
        titulo,
        releaseAt || null,
        status,
        orderIndex,
        avaliacaoUrl,
        Number.isNaN(minGrade) ? null : minGrade,
      ],
    )

    const courseData = await loadCourseWithModules(courseId)
    res.json({ modules: courseData?.modules || [] })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível atualizar o módulo.", detail: error.message })
  }
})

app.delete("/modules/:moduleId", authenticate, authorize("admin"), async (req, res) => {
  const moduleId = Number.parseInt(req.params.moduleId, 10)

  if (Number.isNaN(moduleId)) {
    return res.status(400).json({ error: "Identificador inválido." })
  }

  try {
    const courseId = await getCourseIdForModule(moduleId)
    if (!courseId) {
      return res.status(404).json({ error: "Módulo não encontrado." })
    }

    await pool.query("DELETE FROM modules WHERE id = $1", [moduleId])
    const courseData = await loadCourseWithModules(courseId)
    res.json({ modules: courseData?.modules || [] })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível remover o módulo.", detail: error.message })
  }
})

app.post("/modules/:moduleId/lessons", authenticate, authorize("admin"), async (req, res) => {
  const moduleId = Number.parseInt(req.params.moduleId, 10)
  const body = req.body || {}
  const titulo = body.titulo || body.title
  const tipo = normalizeLessonType(body.tipo || body.type)
  const ref = body.ref || body.reference || ""
  const duracaoSeg = parseNumber(body.duracaoSeg ?? body.durationSec, 0)
  const orderIndex = parseNumber(body.orderIndex ?? body.order_index, 0)

  if (Number.isNaN(moduleId) || !titulo) {
    return res.status(400).json({ error: "Dados inválidos para criação da aula." })
  }

  const validation = validateLessonReference(tipo, ref)
  if (!validation.ok) {
    return res.status(400).json({ error: validation.message })
  }

  try {
    const courseId = await getCourseIdForModule(moduleId)
    if (!courseId) {
      return res.status(404).json({ error: "Módulo não encontrado." })
    }

    await pool.query(
      `INSERT INTO lessons (module_id, title, type, ref, duration_sec, order_index)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [moduleId, titulo, tipo, ref, duracaoSeg, orderIndex],
    )

    const moduleData = await loadModuleForResponse(moduleId)
    res.status(201).json({ module: moduleData })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível criar a aula.", detail: error.message })
  }
})

app.put("/lessons/:lessonId", authenticate, authorize("admin"), async (req, res) => {
  const lessonId = Number.parseInt(req.params.lessonId, 10)
  const body = req.body || {}
  const titulo = body.titulo || body.title
  const tipo = normalizeLessonType(body.tipo || body.type)
  const ref = body.ref || body.reference || ""
  const duracaoSeg = parseNumber(body.duracaoSeg ?? body.durationSec, 0)
  const orderIndex = parseNumber(body.orderIndex ?? body.order_index, 0)

  if (Number.isNaN(lessonId) || !titulo) {
    return res.status(400).json({ error: "Dados inválidos para atualização da aula." })
  }

  const validation = validateLessonReference(tipo, ref)
  if (!validation.ok) {
    return res.status(400).json({ error: validation.message })
  }

  try {
    const result = await pool.query("SELECT module_id FROM lessons WHERE id = $1", [lessonId])
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Aula não encontrada." })
    }
    const moduleId = result.rows[0].module_id

    await pool.query(
      `UPDATE lessons
          SET title = $2,
              type = $3,
              ref = $4,
              duration_sec = $5,
              order_index = $6
        WHERE id = $1`,
      [lessonId, titulo, tipo, ref, duracaoSeg, orderIndex],
    )

    const moduleData = await loadModuleForResponse(moduleId)
    res.json({ module: moduleData })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível atualizar a aula.", detail: error.message })
  }
})

app.delete("/lessons/:lessonId", authenticate, authorize("admin"), async (req, res) => {
  const lessonId = Number.parseInt(req.params.lessonId, 10)

  if (Number.isNaN(lessonId)) {
    return res.status(400).json({ error: "Identificador inválido." })
  }

  try {
    const result = await pool.query("SELECT module_id FROM lessons WHERE id = $1", [lessonId])
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Aula não encontrada." })
    }

    const moduleId = result.rows[0].module_id
    await pool.query("DELETE FROM lessons WHERE id = $1", [lessonId])
    const moduleData = await loadModuleForResponse(moduleId)
    res.json({ module: moduleData })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível remover a aula.", detail: error.message })
  }
})

app.post("/modules/:moduleId/materials", authenticate, authorize("admin"), async (req, res) => {
  const moduleId = Number.parseInt(req.params.moduleId, 10)
  const body = req.body || {}
  const titulo = body.titulo || body.title
  const tipo = body.tipo || body.type || "apostila"
  const url = body.url || body.link

  if (Number.isNaN(moduleId) || !titulo || !url) {
    return res.status(400).json({ error: "Dados inválidos para criação do material." })
  }

  const validation = validateMaterialUrl(url)
  if (!validation.ok) {
    return res.status(400).json({ error: validation.message })
  }

  try {
    const courseId = await getCourseIdForModule(moduleId)
    if (!courseId) {
      return res.status(404).json({ error: "Módulo não encontrado." })
    }

    await pool.query(
      `INSERT INTO materials (module_id, type, title, url)
       VALUES ($1, $2, $3, $4)`
      ,
      [moduleId, tipo, titulo, url],
    )

    const moduleData = await loadModuleForResponse(moduleId)
    res.status(201).json({ module: moduleData })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível criar o material.", detail: error.message })
  }
})

app.post(
  "/modules/:moduleId/materials/upload",
  authenticate,
  authorize("admin"),
  upload.single("file"),
  async (req, res) => {
    const moduleId = Number.parseInt(req.params.moduleId, 10)

    if (Number.isNaN(moduleId)) {
      return res.status(400).json({ error: "Identificador inválido." })
    }

    if (!req.file) {
      return res.status(400).json({ error: "Arquivo não enviado." })
    }

    try {
      const courseId = await getCourseIdForModule(moduleId)
      if (!courseId) {
        return res.status(404).json({ error: "Módulo não encontrado." })
      }

      const fileUrl = `/media/${req.file.filename}`
      res.status(201).json({ url: fileUrl, nomeArquivo: req.file.originalname })
    } catch (error) {
      res.status(500).json({ error: "Não foi possível processar o upload.", detail: error.message })
    }
  },
)

app.put("/materials/:materialId", authenticate, authorize("admin"), async (req, res) => {
  const materialId = Number.parseInt(req.params.materialId, 10)
  const body = req.body || {}
  const titulo = body.titulo || body.title
  const tipo = body.tipo || body.type || "apostila"
  const url = body.url || body.link

  if (Number.isNaN(materialId) || !titulo || !url) {
    return res.status(400).json({ error: "Dados inválidos para atualização do material." })
  }

  const validation = validateMaterialUrl(url)
  if (!validation.ok) {
    return res.status(400).json({ error: validation.message })
  }

  try {
    const result = await pool.query("SELECT module_id FROM materials WHERE id = $1", [materialId])
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Material não encontrado." })
    }

    const moduleId = result.rows[0].module_id

    await pool.query(
      `UPDATE materials
          SET type = $2,
              title = $3,
              url = $4
        WHERE id = $1`,
      [materialId, tipo, titulo, url],
    )

    const moduleData = await loadModuleForResponse(moduleId)
    res.json({ module: moduleData })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível atualizar o material.", detail: error.message })
  }
})

app.delete("/materials/:materialId", authenticate, authorize("admin"), async (req, res) => {
  const materialId = Number.parseInt(req.params.materialId, 10)

  if (Number.isNaN(materialId)) {
    return res.status(400).json({ error: "Identificador inválido." })
  }

  try {
    const result = await pool.query("SELECT module_id FROM materials WHERE id = $1", [materialId])
    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Material não encontrado." })
    }

    const moduleId = result.rows[0].module_id
    await pool.query("DELETE FROM materials WHERE id = $1", [materialId])
    const moduleData = await loadModuleForResponse(moduleId)
    res.json({ module: moduleData })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível remover o material.", detail: error.message })
  }
})

app.get("/my/course", authenticate, authorize("aluno", "professor", "admin"), async (req, res) => {
  try {
    const requestingUser = req.user

    if (!requestingUser) {
      return res.status(401).json({ error: "Não autenticado." })
    }

    if (requestingUser.perfil === "aluno") {
      const courseInfo = await resolveCourseInfoForUser(requestingUser.id)
      if (!courseInfo) {
        return res.status(404).json({ error: "Curso não encontrado para o aluno." })
      }

      const courseData = await loadCourseWithModules(courseInfo.id)
      if (!courseData) {
        return res.status(404).json({ error: "Curso não encontrado." })
      }

      const filteredModules = filterModulesForStudent(courseData.modules)
      const bloqueio = await checkPaymentBlock(requestingUser.id)

      return res.json({
        cursoId: String(courseData.course.id),
        titulo: courseData.course.title,
        descricao: courseData.course.description,
        modulos: bloqueio.blocked ? [] : filteredModules,
        bloqueio,
      })
    }

    const courseIdParam = req.query.courseId ? Number.parseInt(req.query.courseId, 10) : DEFAULT_COURSE_ID
    const courseId = Number.isNaN(courseIdParam) ? DEFAULT_COURSE_ID : courseIdParam

    const courseData = await loadCourseWithModules(courseId)
    if (!courseData) {
      return res.status(404).json({ error: "Curso não encontrado." })
    }

    res.json({
      cursoId: String(courseData.course.id),
      titulo: courseData.course.title,
      descricao: courseData.course.description,
      modulos: courseData.modules,
    })
  } catch (error) {
    res.status(500).json({ error: "Falha ao carregar curso do usuário.", detail: error.message })
  }
})


app.get("/courses/:id", authenticate, authorize("admin", "professor"), async (req, res) => {
  const courseId = Number.parseInt(req.params.id, 10)

  if (Number.isNaN(courseId)) {
    return res.status(400).json({ error: "O identificador do curso precisa ser numérico." })
  }

  try {
    const courseData = await loadCourseWithModules(courseId)

    if (!courseData) {
      return res.status(404).json({ error: `Curso ${courseId} não encontrado.` })
    }

    res.json({
      cursoId: String(courseData.course.id),
      titulo: courseData.course.title,
      descricao: courseData.course.description,
      modulos: courseData.modules,
    })
  } catch (error) {
    res.status(500).json({ error: "Não foi possível carregar o curso.", detail: error.message })
  }
})

app.get("/courses", authenticate, authorize("admin", "professor"), async (_req, res) => {
  try {
    const courses = await pool.query(
      `SELECT id, title, description FROM courses ORDER BY id ASC`,
    )
    res.json(courses.rows)
  } catch (error) {
    res.status(500).json({ error: "Não foi possível listar os cursos.", detail: error.message })
  }
})


app.delete("/sessions/:sessionId/logs", authenticate, authorize("admin"), async (req, res) => {
  const sessionId = req.params.sessionId

  if (!sessionId) {
    return res.status(400).json({ error: "SessionId obrigatório." })
  }

  try {
    const result = await pool.query("DELETE FROM navigation_logs WHERE session_id = $1", [sessionId])
    res.json({ removed: result.rowCount })
  } catch (error) {
    res.status(500).json({ error: "Falha ao limpar logs da sessão.", detail: error.message })
  }
})

ensurePasswordResetTable().catch((error) => {
  console.error("[auth] Inicializacao de reset incompleta:", error.message)
})

ensureNavigationLogTable()
  .catch((error) => {
    console.error("[logs] Inicialização incompleta:", error.message)
  })
  .finally(() => {
    scheduleLogCleanup()
  })

app.listen(3000, () => {
  console.log("API rodando na porta 3000")
})



