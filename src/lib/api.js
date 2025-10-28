import coursesData from "../data/courses.json"
import { isOverdue } from "./dates"

// ============ CURSOS E MÓDULOS ============
const API_BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_API_URL) || "http://localhost:3000"

const DEFAULT_COURSE_ID = (() => {
  const raw =
    (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_COURSE_ID) ||
    String(coursesData?.id || 1)
  const parsed = Number.parseInt(raw, 10)
  return Number.isNaN(parsed) ? 1 : parsed
})()

const FALLBACK_TURMA = coursesData?.turma ?? null

function getStoredToken() {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage?.getItem('authToken') || null
  } catch {
    return null
  }
}

function getSessionHeaders() {
  if (typeof window === "undefined") return {}

  const headers = {}

  try {
    const sessionId = window.localStorage?.getItem("sessionId")
    if (sessionId) {
      headers["X-Session-Id"] = sessionId
    }

    const storedUser = window.localStorage?.getItem("user")
    if (storedUser) {
      const parsedUser = JSON.parse(storedUser)
      if (parsedUser?.id) {
        headers["X-User-Id"] = String(parsedUser.id)
      }
    }

    const token = getStoredToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  } catch {
    // ignore storage errors (navegador privativo etc.)
  }

  return headers
}

async function fetchFromApi(path, options) {
  const { headers: customHeaders, ...restOptions } = options || {}
  const headers = {
    Accept: "application/json",
    ...getSessionHeaders(),
    ...(customHeaders || {}),
  }

  const isFormData = typeof FormData !== "undefined" && restOptions.body instanceof FormData

  if (restOptions.body && !headers["Content-Type"] && !isFormData) {
    headers["Content-Type"] = "application/json"
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers,
    ...restOptions,
  })

  if (!response.ok) {
    let bodyText = ""
    let parsedBody = null

    try {
      bodyText = await response.text()
    } catch {
      bodyText = ""
    }

    if (response.status === 401 && typeof window !== "undefined") {
      try {
        window.localStorage?.removeItem("authToken")
      } catch {
        // ignore
      }
    }

    if (bodyText) {
      try {
        parsedBody = JSON.parse(bodyText)
      } catch {
        parsedBody = null
      }
    }

    const messageFromBody =
      (parsedBody && (parsedBody.error || parsedBody.message)) || (bodyText && bodyText.trim()) || null
    const errorMessage = messageFromBody || `Erro na API (${response.status}): ${response.statusText}`

    const error = new Error(errorMessage)
    error.status = response.status
    if (parsedBody) {
      error.details = parsedBody
    } else if (bodyText) {
      error.rawBody = bodyText
    }

    throw error
  }

  if (response.status === 204) {
    return null
  }

  const contentType = response.headers.get("content-type")
  if (contentType && contentType.includes("application/json")) {
    return response.json()
  }

  return response.text()
}

function normalizeSingleModule(module) {
  const [normalized] = normalizeModules([module || {}])
  return normalized
}

function normalizeModules(modulos = []) {
  return modulos.map((module) => {
    let releaseAt = module.releaseAt || module.release_at || null
    if (releaseAt instanceof Date) {
      releaseAt = releaseAt.toISOString().split("T")[0]
    }

    const statusRaw = module.statusRaw || module.status_raw || String(module.status || "").toLowerCase()
    const statusLabel = statusRaw === "publicado" ? "Publicado" : "Rascunho"

    return {
      id: module.id,
      titulo: module.titulo || module.title,
      releaseAt,
      status: statusLabel,
      statusRaw,
      avaliacaoUrl: module.avaliacaoUrl || module.avaliacao_url || module.evaluationUrl || module.evaluation_url || "",
      minGrade: module.minGrade ?? module.min_grade ?? null,
      orderIndex: module.orderIndex ?? module.order_index ?? 0,
      materiais: (module.materiais || module.materials || []).map((material) => ({
        id: material.id,
        tipo: material.tipo || material.type || "apostila",
        titulo: material.titulo || material.title,
        url: material.url,
      })),
      aulas: (module.aulas || module.lessons || []).map((lesson) => ({
        id: lesson.id,
        titulo: lesson.titulo || lesson.title,
        tipo: lesson.tipo || lesson.type || "youtube",
        ref: lesson.ref,
        duracaoSeg: lesson.duracaoSeg ?? lesson.durationSec ?? lesson.duration_sec ?? 0,
        orderIndex: lesson.orderIndex ?? lesson.order_index ?? 0,
      })),
    }
  })
}

function normalizeCourse(apiCourse) {
  const normalizedModules = normalizeModules(apiCourse?.modulos)
  const fallbackModules = coursesData?.modulos || []

  return {
    cursoId: apiCourse?.cursoId || coursesData.cursoId || String(DEFAULT_COURSE_ID),
    titulo: apiCourse?.titulo || coursesData.titulo,
    descricao: apiCourse?.descricao || coursesData.descricao || "",
    turma: apiCourse?.turma || FALLBACK_TURMA,
    modulos: normalizedModules.length ? normalizedModules : normalizeModules(fallbackModules),
    bloqueio: apiCourse?.bloqueio || null,
  }
}

export async function login(email, senha) {
  const payload = { email, password: senha }
  return fetchFromApi("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function requestPasswordReset(email) {
  const normalizedEmail = (email || "").trim()
  return fetchFromApi("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email: normalizedEmail }),
  })
}

export async function resetPassword(token, novaSenha) {
  return fetchFromApi("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password: novaSenha }),
  })
}

export async function getCurrentUser() {
  const result = await fetchFromApi('/auth/me')
  return result.user
}

export async function getCourse(courseId = DEFAULT_COURSE_ID) {
  try {
    const query = courseId ? `?courseId=${courseId}` : ""
    const apiCourse = await fetchFromApi(`/my/course${query}`)
    return normalizeCourse(apiCourse)
  } catch (error) {
    console.warn("[api] Falha ao carregar curso do backend, usando fallback local:", error?.message)
    return normalizeCourse(coursesData)
  }
}

export async function getModules(courseId = DEFAULT_COURSE_ID) {
  const course = await getCourse(courseId)
  return course.modulos || []
}

export async function clearSessionLogs(sessionId) {
  if (!sessionId) return

  try {
    await fetchFromApi(`/sessions/${encodeURIComponent(sessionId)}/logs`, { method: "DELETE" })
  } catch (error) {
    console.warn("[api] Falha ao limpar logs da sessão:", error?.message)
  }
}

export async function getAdminModules(courseId = DEFAULT_COURSE_ID) {
  const course = await fetchFromApi(`/courses/${courseId}`)
  return {
    cursoId: course.cursoId,
    titulo: course.titulo,
    descricao: course.descricao,
    modulos: normalizeModules(course.modulos || []),
  }
}

export async function listCourses() {
  const courses = await fetchFromApi("/courses")
  return Array.isArray(courses)
    ? courses.map((course) => ({
        id: String(course.id),
        titulo: course.title || course.titulo,
        descricao: course.description || "",
      }))
    : []
}

export async function createModule(courseId, moduleData) {
  const payload = {
    titulo: moduleData.titulo,
    releaseAt: moduleData.releaseAt,
    status: moduleData.status,
    orderIndex: moduleData.orderIndex,
    avaliacaoUrl: moduleData.avaliacaoUrl,
    minGrade: moduleData.minGrade,
  }

  const response = await fetchFromApi(`/courses/${courseId}/modules`, {
    method: "POST",
    body: JSON.stringify(payload),
  })

  return normalizeModules(response?.modules || [])
}

export async function updateModule(moduleId, moduleData) {
  const payload = {
    titulo: moduleData.titulo,
    releaseAt: moduleData.releaseAt,
    status: moduleData.status,
    orderIndex: moduleData.orderIndex,
    avaliacaoUrl: moduleData.avaliacaoUrl,
    minGrade: moduleData.minGrade,
  }

  const response = await fetchFromApi(`/modules/${moduleId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  })

  return normalizeModules(response?.modules || [])
}

export async function deleteModule(moduleId) {
  const response = await fetchFromApi(`/modules/${moduleId}`, { method: "DELETE" })
  return normalizeModules(response?.modules || [])
}

export async function createLesson(moduleId, lessonData) {
  const payload = {
    titulo: lessonData.titulo,
    tipo: lessonData.tipo,
    ref: lessonData.ref,
    duracaoSeg: lessonData.duracaoSeg,
    orderIndex: lessonData.orderIndex,
  }

  const response = await fetchFromApi(`/modules/${moduleId}/lessons`, {
    method: "POST",
    body: JSON.stringify(payload),
  })

  return normalizeSingleModule(response?.module)
}

export async function updateLesson(lessonId, lessonData) {
  const payload = {
    titulo: lessonData.titulo,
    tipo: lessonData.tipo,
    ref: lessonData.ref,
    duracaoSeg: lessonData.duracaoSeg,
    orderIndex: lessonData.orderIndex,
  }

  const response = await fetchFromApi(`/lessons/${lessonId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  })

  return normalizeSingleModule(response?.module)
}

export async function deleteLesson(lessonId) {
  const response = await fetchFromApi(`/lessons/${lessonId}`, { method: "DELETE" })
  return normalizeSingleModule(response?.module)
}

export async function createMaterial(moduleId, materialData) {
  const payload = {
    titulo: materialData.titulo,
    tipo: materialData.tipo,
    url: materialData.url,
  }

  const response = await fetchFromApi(`/modules/${moduleId}/materials`, {
    method: "POST",
    body: JSON.stringify(payload),
  })

  return normalizeSingleModule(response?.module)
}

export async function updateMaterial(materialId, materialData) {
  const payload = {
    titulo: materialData.titulo,
    tipo: materialData.tipo,
    url: materialData.url,
  }

  const response = await fetchFromApi(`/materials/${materialId}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  })

  return normalizeSingleModule(response?.module)
}

export async function deleteMaterial(materialId) {
  const response = await fetchFromApi(`/materials/${materialId}`, { method: "DELETE" })
  return normalizeSingleModule(response?.module)
}

export async function uploadMaterialFile(moduleId, file) {
  const formData = new FormData()
  formData.append("file", file)

  const headers = getSessionHeaders()
  const response = await fetch(`${API_BASE_URL}/modules/${moduleId}/materials/upload`, {
    method: "POST",
    headers,
    body: formData,
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => "")
    throw new Error(`Erro no upload (${response.status}): ${detail || response.statusText}`)
  }

  return response.json()
}

// ============ USUÁRIOS ============
export async function getUsers() {
  return fetchFromApi("/users")
}

export async function saveUser(userData) {
  const payload = {
    nome: userData.nome,
    email: userData.email,
    senha: userData.senha,
    perfil: userData.perfil,
    turma: userData.turma,
    cpf: userData.cpf,
    telefone: userData.telefone,
    status: userData.status,
    courseLevel: userData.courseLevel,
  }

  if (userData.id) {
    return fetchFromApi(`/users/${userData.id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
  }

  return fetchFromApi("/users", {
    method: "POST",
    body: JSON.stringify(payload),
  })
}

export async function deleteUser(userId) {
  await fetchFromApi(`/users/${userId}`, { method: "DELETE" })
  return true
}

// ============ PAGAMENTOS ============
export async function getPayments() {
  return fetchFromApi('/payments')
}

export async function getStudentPayments(userId) {
  if (!userId) {
    return { consolidado: [], faturas: [] }
  }
  return fetchFromApi(`/students/${userId}/payments`)
}

export async function settleInvoice(invoiceId, metodo, dataPagamento) {
  return fetchFromApi(`/payments/${invoiceId}/settle`, {
    method: 'POST',
    body: JSON.stringify({ metodo, dataPagamento }),
  })
}

export async function reviewReceipt(invoiceId, receiptId, status, obsAdmin) {
  return fetchFromApi(`/receipts/${receiptId}/review`, {
    method: 'POST',
    body: JSON.stringify({ status, obsAdmin }),
  })
}

export async function submitReceipt(userId, invoiceId, receiptData) {
  return fetchFromApi(`/students/${userId}/payments/${invoiceId}/receipts`, {
    method: 'POST',
    body: JSON.stringify({
      nome: receiptData.nome,
      url: receiptData.url,
      obsAluno: receiptData.obsAluno,
    }),
  })
}

export async function getFinanceSummary(filters = {}) {
  const data = await getPayments()
  let { consolidado = [], faturas = [] } = data

  if (filters.turma) {
    consolidado = consolidado.filter((c) => c.turma === filters.turma)
    faturas = faturas.filter((f) => f.turma === filters.turma)
  }

  if (filters.status) {
    faturas = faturas.filter((f) => f.status === filters.status)
  }

  if (filters.alunoId) {
    const alunoId = Number(filters.alunoId)
    consolidado = consolidado.filter((c) => c.alunoId === alunoId)
    faturas = faturas.filter((f) => f.alunoId === alunoId)
  }

  return { consolidado, faturas }
}


