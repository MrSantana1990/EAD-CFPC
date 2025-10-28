const API_BASE_URL =
  (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_API_URL) || "http://localhost:3000"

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
  } catch {
    // ignore
  }

  return headers
}

async function request(path, options) {
  const { headers: customHeaders, ...rest } = options || {}

  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...getSessionHeaders(),
      ...(customHeaders || {}),
    },
    ...rest,
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => "")
    throw new Error(`Erro na API (${response.status}): ${detail || response.statusText}`)
  }

  if (response.status === 204) {
    return null
  }

  return response.json()
}

export async function fetchProgress(userId, courseId) {
  if (!userId || !courseId) return {}
  try {
    return await request(`/students/${userId}/progress?courseId=${courseId}`)
  } catch (error) {
    console.warn("[progress] Falha ao carregar progresso, retornando vazio:", error?.message)
    return {}
  }
}

export async function persistProgress(userId, courseId, moduleId, lessonId, segAssistidos, concluida) {
  if (!userId || !lessonId) return

  try {
    await request(`/students/${userId}/progress`, {
      method: "POST",
      body: JSON.stringify({
        courseId,
        moduleId,
        lessonId,
        segAssistidos,
        concluida,
      }),
    })
  } catch (error) {
    console.warn("[progress] Falha ao salvar progresso:", error?.message)
  }
}

const clone = (value) => {
  if (typeof structuredClone === "function") {
    return structuredClone(value)
  }
  if (value == null) return {}
  return JSON.parse(JSON.stringify(value))
}

export function updateLocalProgress(progressMap, moduleId, lessonId, segAssistidos, concluida) {
  const next = clone(progressMap || {})

  if (!next[moduleId]) {
    next[moduleId] = {}
  }

  next[moduleId][lessonId] = {
    segAssistidos,
    concluida,
  }

  return next
}

export function computeModuleProgress(progressMap, moduleId, totalAulas) {
  const moduleProgress = progressMap?.[moduleId] || {}
  const concluidas = Object.values(moduleProgress).filter((entry) => entry.concluida).length

  return {
    concluidas,
    total: totalAulas,
    percentual: totalAulas > 0 ? Math.round((concluidas / totalAulas) * 100) : 0,
  }
}
