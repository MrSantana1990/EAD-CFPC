"use client"

import { useEffect, useMemo, useState } from "react"
import { getCourse, getStudentPayments, submitReceipt } from "../../lib/api"
import { computeModuleProgress, fetchProgress, persistProgress, updateLocalProgress } from "../../lib/progress"
import { isReleased } from "../../lib/dates"
import Player from "../components/Player"
import Tag from "../components/Tag"
import UploadField from "../components/UploadField"

const VIEW_TABS = [
  { id: "aulas", label: "Minhas Aulas" },
  { id: "pagamentos", label: "Meus Pagamentos" },
]

export default function Aluno() {
  const [view, setView] = useState("aulas")
  const [course, setCourse] = useState(null)
  const [modules, setModules] = useState([])
  const [activeModuleId, setActiveModuleId] = useState(null)
  const [activeLessonId, setActiveLessonId] = useState(null)
  const [progress, setProgress] = useState({})
  const [currentUser, setCurrentUser] = useState(null)

  const [showCongrats, setShowCongrats] = useState(false)
  const [showMedal, setShowMedal] = useState(false)
  const [completedModuleTitle, setCompletedModuleTitle] = useState("")

  const [payments, setPayments] = useState([])
  const [selectedPayment, setSelectedPayment] = useState(null)
  const [showComprovanteModal, setShowComprovanteModal] = useState(false)
  const [obsAluno, setObsAluno] = useState("")
  const [blockedInfo, setBlockedInfo] = useState(null)

  useEffect(() => {
    async function loadData() {
      let user = null
      try {
        user = JSON.parse(localStorage.getItem("user") || "null")
      } catch {
        user = null
      }
      setCurrentUser(user)

      const perfil = user?.perfil || "aluno"
      const isAluno = perfil === "aluno"
      const isStaff = perfil === "admin" || perfil === "professor"

      const courseData = await getCourse()
      setCourse(courseData)

      if (courseData?.bloqueio?.blocked && !isStaff) {
        setBlockedInfo(courseData.bloqueio)
        setView("pagamentos")
      } else {
        setBlockedInfo(null)
      }

      const availableModules = (courseData.modulos || []).filter((module) => {
        if (isStaff) return true
        if (courseData?.bloqueio?.blocked) return false
        const statusRaw = (module.statusRaw || module.status || "").toLowerCase()
        return statusRaw === "publicado" && isReleased(module.releaseAt)
      })

      setModules(availableModules)

      if (isAluno && user?.id && !courseData?.bloqueio?.blocked) {
        try {
          const userProgress = await fetchProgress(user.id, courseData.cursoId)
          setProgress(userProgress)
        } catch {
          setProgress({})
        }
      } else {
        setProgress({})
      }

      if (user?.id) {
        try {
          const paymentData = await getStudentPayments(user.id)
          setPayments(paymentData.faturas || [])
        } catch {
          setPayments([])
        }
      } else {
        setPayments([])
      }

      if (availableModules.length > 0) {
        const firstModule = availableModules[0]
        setActiveModuleId(firstModule.id)
        const firstLesson = firstModule.aulas?.[0]
        setActiveLessonId(firstLesson ? firstLesson.id : null)
      } else {
        setActiveModuleId(null)
        setActiveLessonId(null)
      }
    }

    loadData()
  }, [])

  useEffect(() => {
    if (!modules.length) {
      setActiveModuleId(null)
      setActiveLessonId(null)
      return
    }

    if (!modules.some((module) => module.id === activeModuleId)) {
      const first = modules[0]
      setActiveModuleId(first.id)
      const firstLesson = first.aulas?.[0]
      setActiveLessonId(firstLesson ? firstLesson.id : null)
      return
    }

    const module = modules.find((item) => item.id === activeModuleId)
    if (!module) return

    if (!module.aulas?.length) {
      setActiveLessonId(null)
      return
    }

    if (!module.aulas.some((lesson) => lesson.id === activeLessonId)) {
      setActiveLessonId(module.aulas[0].id)
    }
  }, [modules, activeModuleId, activeLessonId])

  const moduleStats = useMemo(() => {
    const stats = {}
    modules.forEach((module) => {
      stats[module.id] = computeModuleProgress(progress, module.id, module.aulas?.length || 0)
    })
    return stats
  }, [modules, progress])

  const summary = useMemo(() => {
    const total = modules.reduce((sum, module) => sum + (module.aulas?.length || 0), 0)
    const completed = modules.reduce(
      (sum, module) => sum + ((moduleStats[module.id] || {}).concluidas || 0),
      0,
    )
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0
    return { totalLessons: total, completedLessons: completed, overallProgress: percent }
  }, [modules, moduleStats])

  const activeModule = useMemo(
    () => modules.find((module) => module.id === activeModuleId) || null,
    [modules, activeModuleId],
  )

  const activeLesson = useMemo(() => {
    if (!activeModule?.aulas?.length) return null
    return activeModule.aulas.find((lesson) => lesson.id === activeLessonId) || activeModule.aulas[0]
  }, [activeModule, activeLessonId])

  const hasPendingPayments = useMemo(
    () => payments.some((payment) => (payment.status || "").toLowerCase() !== "pago"),
    [payments],
  )

  const certificateUnlocked =
    summary.overallProgress === 100 && !blockedInfo?.blocked && !hasPendingPayments

  const activeModuleStats = activeModule
    ? moduleStats[activeModule.id] || { concluidas: 0, total: activeModule.aulas?.length || 0, percentual: 0 }
    : { concluidas: 0, total: 0, percentual: 0 }

  const isModuleUnlocked = (index) => {
    if (index <= 0) return true
    const previous = modules[index - 1]
    if (!previous) return false
    const stats = moduleStats[previous.id]
    return Boolean(stats && stats.percentual === 100)
  }

  const handleSelectModule = (module, index) => {
    const unlocked = isModuleUnlocked(index)
    if (!unlocked) {
      window.alert("Este modulo esta bloqueado. Conclua o modulo anterior para liberar.")
      return
    }
    setActiveModuleId(module.id)
    const firstLesson = module.aulas?.[0]
    setActiveLessonId(firstLesson ? firstLesson.id : null)
    setView("aulas")
  }

  const handleSelectLesson = (lessonId) => {
    setActiveLessonId(lessonId)
    setView("aulas")
  }

  const handleTick = (payload) => {
    if (!activeModule || !activeLesson || !course || !currentUser?.id) return

    const elapsed =
      typeof payload === "number" ? Math.floor(payload) : Math.floor(payload?.elapsed ?? 0)
    const durationHint =
      typeof payload === "object" && payload && typeof payload.duration === "number"
        ? payload.duration
        : activeLesson.duracaoSeg || 0

    const concludedByTick = durationHint > 0 ? elapsed >= durationHint * 0.9 : false

    setProgress((prev) => updateLocalProgress(prev, activeModule.id, activeLesson.id, elapsed, concludedByTick))

    const shouldPersist = concludedByTick || (elapsed > 0 && elapsed % 30 === 0)
    if (shouldPersist) {
      persistProgress(
        currentUser.id,
        course.cursoId,
        activeModule.id,
        activeLesson.id,
        elapsed,
        concludedByTick,
      ).catch(() => {})
    }
  }

  const handleComplete = (payload) => {
    if (!activeModule || !activeLesson || !course || !currentUser?.id) return

    const elapsed =
      typeof payload === "number" ? Math.floor(payload) : Math.floor(payload?.elapsed ?? 0)
    const durationHint =
      typeof payload === "object" && payload && typeof payload.duration === "number" && payload.duration > 0
        ? Math.floor(payload.duration)
        : activeLesson.duracaoSeg || elapsed
    const secondsWatched = Math.max(elapsed, durationHint, activeLesson.duracaoSeg || 0)

    setProgress((prev) => updateLocalProgress(prev, activeModule.id, activeLesson.id, secondsWatched, true))

    const moduleIndex = modules.findIndex((module) => module.id === activeModule.id)
    const lessonIndex = activeModule.aulas?.findIndex((lesson) => lesson.id === activeLesson.id) ?? -1
    const isLastLesson = lessonIndex >= 0 && lessonIndex === (activeModule.aulas?.length || 1) - 1

    persistProgress(
      currentUser.id,
      course.cursoId,
      activeModule.id,
      activeLesson.id,
      secondsWatched,
      true,
    )
      .then(() => fetchProgress(currentUser.id, course.cursoId))
      .then((updated) => {
        setProgress(updated)
        if (isLastLesson) {
          setCompletedModuleTitle(activeModule.titulo)
          setShowMedal(true)
        } else {
          setShowCongrats(true)
        }
      })
      .catch(() => {
        setShowCongrats(true)
      })
  }

  const handleNextLesson = () => {
    if (!activeModule) {
      setShowCongrats(false)
      return
    }

    const moduleIndex = modules.findIndex((module) => module.id === activeModule.id)
    const lessonIndex = activeModule.aulas?.findIndex((lesson) => lesson.id === activeLesson?.id) ?? -1

    if (lessonIndex >= 0 && lessonIndex < (activeModule.aulas?.length || 0) - 1) {
      const nextLesson = activeModule.aulas[lessonIndex + 1]
      setActiveLessonId(nextLesson.id)
      setShowCongrats(false)
      return
    }

    const nextModule = modules[moduleIndex + 1]
    if (nextModule && isModuleUnlocked(moduleIndex + 1)) {
      setActiveModuleId(nextModule.id)
      const firstLesson = nextModule.aulas?.[0]
      setActiveLessonId(firstLesson ? firstLesson.id : null)
    }
    setShowCongrats(false)
  }

  const handleEnviarComprovante = (payment) => {
    setSelectedPayment(payment)
    setShowComprovanteModal(true)
    setObsAluno("")
  }

  const handleUploadComprovante = async (fileMetadata) => {
    if (!selectedPayment || !currentUser?.id) return

    await submitReceipt(currentUser.id, selectedPayment.id, {
      nome: fileMetadata.nome,
      url: fileMetadata.url,
      obsAluno,
    })

    const paymentData = await getStudentPayments(currentUser.id)
    setPayments(paymentData.faturas || [])

    window.alert("Comprovante enviado com sucesso! Aguarde a avaliacao do administrador.")
    setShowComprovanteModal(false)
    setSelectedPayment(null)
  }

  const formatCurrency = (value) => {
    if (typeof value === "number") {
      return `R$ ${value.toFixed(2).replace(".", ",")}`
    }
    return value
  }

  const moduleList = (
    <div className="space-y-2">
      {modules.map((module, index) => {
        const unlocked = isModuleUnlocked(index)
        const stats = moduleStats[module.id] || { concluidas: 0, total: module.aulas?.length || 0, percentual: 0 }
        const isActive = activeModuleId === module.id

        return (
          <button
            key={module.id}
            onClick={() => handleSelectModule(module, index)}
            disabled={!unlocked}
            className={`w-full rounded-xl border px-4 py-3 text-left transition-all ${
              !unlocked
                ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                : isActive
                  ? "border-transparent bg-[#0e7490] text-white shadow-md"
                  : "border-slate-200 bg-white text-slate-900 hover:border-[#0e7490]/40 hover:shadow"
            }`}
          >
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>{module.titulo}</span>
              {!unlocked && <span className="text-xs uppercase">Bloqueado</span>}
              {stats.percentual === 100 && unlocked && <span className="text-xs uppercase">Concluido</span>}
            </div>
            <p className={`mt-1 text-xs ${isActive ? "text-white/80" : "text-slate-500"}`}>
              {module.aulas?.length || 0} aulas
            </p>
            {unlocked && (
              <div className="mt-2 space-y-1">
                <div className={`h-2 w-full rounded-full ${isActive ? "bg-white/30" : "bg-slate-200"}`}>
                  <div
                    className={`h-2 rounded-full transition-all ${isActive ? "bg-white" : "bg-[#0e7490]"}`}
                    style={{ width: `${stats.percentual}%` }}
                  />
                </div>
                <p className={`text-xs ${isActive ? "text-white/80" : "text-slate-500"}`}>
                  {stats.concluidas}/{stats.total} aulas concluidas
                </p>
              </div>
            )}
          </button>
        )
      })}
    </div>
  )

  const renderLessons = () => {
    if (!activeModule || !activeLesson) {
      return (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500 shadow-soft">
          Selecione um modulo e uma aula para comecar.
        </div>
      )
    }

    return (
      <>
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-xl font-bold text-slate-900">{activeModule.titulo}</h3>
              <p className="text-sm text-slate-600">{activeLesson.titulo}</p>
            </div>
            <Tag variant={activeModuleStats.percentual === 100 ? "success" : "info"}>
              {activeModuleStats.concluidas}/{activeModuleStats.total} aulas
            </Tag>
          </div>

          <Player
            key={activeLesson.id}
            lesson={activeLesson}
            onComplete={handleComplete}
            onTick={handleTick}
            initialSeconds={progress[activeModule.id]?.[activeLesson.id]?.segAssistidos || 0}
          />

          <div className="space-y-2">
            <h4 className="font-semibold text-slate-900">Aulas deste modulo</h4>
            <div className="space-y-1">
              {activeModule.aulas.map((lesson, index) => {
                const lessonProgress = progress[activeModule.id]?.[lesson.id]
                const concluded = lessonProgress?.concluida
                const isActive = activeLessonId === lesson.id

                return (
                  <button
                    key={lesson.id}
                    onClick={() => handleSelectLesson(lesson.id)}
                    className={`w-full rounded-lg px-4 py-2 text-left text-sm transition ${
                      isActive
                        ? "bg-[#0e7490] text-white"
                        : concluded
                          ? "bg-green-50 text-green-900 hover:bg-green-100"
                          : "bg-slate-100 text-slate-800 hover:bg-slate-200"
                    }`}
                  >
                    <span>
                      {index + 1}. {lesson.titulo}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {activeModule.materiais?.length ? (
            <div className="space-y-3 border-t border-slate-200 pt-4">
              <h4 className="font-semibold text-slate-900">Materiais de apoio</h4>
              <div className="flex flex-wrap gap-3">
                {activeModule.materiais.map((material) => (
                  <a
                    key={material.id}
                    href={material.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 rounded-lg bg-[#0e7490] px-4 py-3 text-center text-sm font-medium text-white transition hover:bg-[#0c5f75]"
                  >
                    {material.titulo}
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {activeModule.avaliacaoUrl && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
            <h3 className="text-lg font-semibold text-slate-900">Avaliacao do modulo</h3>
            <p className="mt-1 text-sm text-slate-600">
              Conclua todas as aulas para liberar a avaliacao e registrar sua presenca.
            </p>
            {activeModuleStats.percentual === 100 ? (
              <a
                href={activeModule.avaliacaoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center justify-center rounded-lg bg-green-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-green-700"
              >
                Fazer avaliacao
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="mt-4 inline-flex items-center justify-center rounded-lg bg-slate-300 px-6 py-3 text-sm font-semibold text-slate-600"
              >
                Avaliacao bloqueada
              </button>
            )}
          </div>
        )}
      </>
    )
  }

  const renderPayments = () => (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-slate-900">Minhas faturas</h3>
        <button
          onClick={() => setView("aulas")}
          className="hidden rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 sm:inline-flex"
        >
          ← Voltar para aulas
        </button>
      </div>

      {payments.length === 0 ? (
        <div className="py-8 text-center text-slate-500">
          Nenhuma fatura disponivel no momento.
        </div>
      ) : (
        <div className="space-y-3">
          {payments.map((payment) => {
            const isLate =
              payment.status === "Atrasado" ||
              (payment.vencimento && new Date(payment.vencimento) < new Date() && payment.status !== "Pago")
            const lastReceipt = payment.comprovantes?.[payment.comprovantes.length - 1]

            return (
              <div
                key={payment.id}
                className="rounded-xl border border-slate-200 p-4 transition hover:shadow-md"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-3">
                      <h4 className="text-base font-semibold text-slate-900">{payment.parcela}</h4>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          payment.status === "Pago"
                            ? "bg-green-100 text-green-700"
                            : isLate
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {payment.status}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">
                      Valor: <span className="font-semibold text-slate-900">{formatCurrency(payment.valor)}</span>
                    </p>
                    <p className="text-sm text-slate-600">
                      Vencimento: <span className="font-semibold text-slate-900">{payment.vencimento}</span>
                    </p>
                    {payment.pagamentoEm && (
                      <p className="text-sm text-slate-600">
                        Pago em: <span className="font-semibold text-slate-900">{payment.pagamentoEm}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    {payment.status !== "Pago" && (
                      <button
                        onClick={() => handleEnviarComprovante(payment)}
                        className="rounded-lg border border-[#0e7490] px-4 py-2 text-sm font-semibold text-[#0e7490] transition hover:bg-[#0e7490] hover:text-white"
                      >
                        Enviar comprovante
                      </button>
                    )}
                    {lastReceipt && (
                      <div className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
                        Ultimo comprovante: <strong>{lastReceipt.status}</strong>
                      </div>
                    )}
                  </div>
                </div>

                {payment.comprovantes?.length ? (
                  <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                    <p className="font-semibold text-slate-700">Comprovantes enviados</p>
                    <ul className="space-y-1">
                      {payment.comprovantes.map((receipt) => (
                        <li key={receipt.id} className="flex flex-wrap items-center gap-2">
                          <span>{receipt.enviadoEm}</span>
                          <span className="h-1 w-1 rounded-full bg-slate-400" />
                          <span className="font-semibold">{receipt.status}</span>
                          <a
                            href={receipt.arquivoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#0e7490] underline"
                          >
                            Ver arquivo
                          </a>
                          {receipt.obsAluno && (
                            <span className="text-slate-500">Obs: {receipt.obsAluno}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      )}

      <button
        onClick={() => setView("aulas")}
        className="inline-flex w-full items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 sm:hidden"
      >
        ← Voltar para aulas
      </button>
    </div>
  )

  const unlockMessages = []
  if (summary.overallProgress < 100) {
    const remaining = summary.totalLessons - summary.completedLessons
    unlockMessages.push(
      `Complete as ${remaining} aula(s) restantes para concluir o curso.`,
    )
  }
  if (hasPendingPayments) {
    unlockMessages.push("Regularize os pagamentos pendentes.")
  }
  if (blockedInfo?.blocked) {
    unlockMessages.push(blockedInfo.message || "Conta bloqueada por pendencias financeiras.")
  }

  return (
    <div className="space-y-6">
      {blockedInfo?.blocked && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-800 shadow-soft">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold">Acesso temporariamente bloqueado</h2>
              <p className="text-sm">
                {blockedInfo.message || "Ha pendencias financeiras nesta conta. Regularize os pagamentos para retomar as aulas."}
              </p>
            </div>
            <button
              onClick={() => setView("pagamentos")}
              className="inline-flex items-center justify-center rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700"
            >
              Ver pagamentos
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-4">
        <aside className="space-y-4 lg:col-span-1">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
            <div className="flex items-center gap-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
              {VIEW_TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setView(tab.id)}
                  className={`flex-1 rounded-lg px-4 py-2 transition ${
                    view === tab.id ? "bg-white text-[#0e7490] shadow" : "text-slate-600"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Progresso geral</div>
              <div className="flex items-center justify-between text-sm font-semibold text-slate-700">
                <span>{summary.overallProgress}% concluido</span>
                <span>
                  {summary.completedLessons}/{summary.totalLessons} aulas
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200">
                <div
                  className="h-2 rounded-full bg-[#0e7490] transition-all"
                  style={{ width: `${summary.overallProgress}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Modulos</span>
                <span>{modules.length}</span>
              </div>
            </div>
          </div>

          {moduleList}
        </aside>

        <section className="space-y-6 lg:col-span-3">
          {view === "pagamentos" ? renderPayments() : renderLessons()}

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
            <h3 className="text-xl font-bold text-slate-900">Certificado</h3>
            {certificateUnlocked ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                  Parabens! Todas as aulas foram concluidas e nao ha pendencias financeiras.
                </div>
                <button
                  type="button"
                  className="inline-flex items-center justify-center rounded-lg bg-[#0e7490] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0c5f75]"
                >
                  Baixar certificado
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-slate-600">
                  O certificado sera liberado automaticamente quando todo o curso estiver concluido e nao houver pendencias financeiras.
                </p>
                <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  {unlockMessages.map((message, index) => (
                    <p key={index}>• {message}</p>
                  ))}
                </div>
                <button
                  type="button"
                  disabled
                  className="inline-flex cursor-not-allowed items-center justify-center rounded-lg bg-slate-300 px-6 py-3 text-sm font-semibold text-slate-600"
                >
                  Certificado bloqueado
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {showCongrats && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-5 rounded-2xl bg-white p-8 text-center shadow-xl">
            <h3 className="text-3xl font-bold text-[#0e7490]">Parabens!</h3>
            <p className="text-lg text-slate-700">A aula foi concluida com sucesso.</p>
            <p className="text-sm text-slate-600">Deseja seguir para a proxima etapa agora?</p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowCongrats(false)}
                className="flex-1 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Rever aula
              </button>
              <button
                onClick={handleNextLesson}
                className="flex-1 rounded-lg bg-[#0e7490] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0c5f75]"
              >
                Proxima aula
              </button>
            </div>
          </div>
        </div>
      )}

      {showMedal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-5 rounded-2xl bg-white p-8 text-center shadow-xl">
            <h3 className="text-3xl font-bold text-[#0e7490]">Modulo completo!</h3>
            <p className="text-lg font-semibold text-slate-800">{completedModuleTitle}</p>
            <p className="text-sm text-slate-600">
              Excelente trabalho! Todas as aulas foram concluidas. Faca a avaliacao do modulo para seguir adiante.
            </p>
            <button
              onClick={() => setShowMedal(false)}
              className="w-full rounded-lg bg-[#0e7490] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0c5f75]"
            >
              Continuar
            </button>
          </div>
        </div>
      )}

      {showComprovanteModal && selectedPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Enviar comprovante</h3>
              <button
                onClick={() => setShowComprovanteModal(false)}
                className="text-slate-400 transition hover:text-slate-600"
              >
                Fechar
              </button>
            </div>

            <div className="space-y-2 text-sm text-slate-600">
              <p>
                Parcela: <span className="font-semibold text-slate-900">{selectedPayment.parcela}</span>
              </p>
              <p>
                Valor: <span className="font-semibold text-slate-900">{formatCurrency(selectedPayment.valor)}</span>
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Observacao (opcional)</label>
              <textarea
                value={obsAluno}
                onChange={(event) => setObsAluno(event.target.value)}
                rows={3}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0e7490] focus:outline-none focus:ring-2 focus:ring-[#0e7490]/40"
                placeholder="Ex: pagamento realizado via PIX hoje as 14h."
              />
            </div>

            <UploadField
              label="Anexar comprovante (PDF, JPG, PNG)"
              accept=".pdf,.jpg,.jpeg,.png"
              onUpload={handleUploadComprovante}
            />

            <div className="rounded-lg bg-slate-100 p-3 text-xs text-slate-600">
              Assim que o comprovante for enviado, o time financeiro fara a validacao manual.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
