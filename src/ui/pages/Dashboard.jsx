"use client"

import { useState, useEffect } from "react"
import { getCourse, getStudentPayments } from "../../lib/api"
import { fetchProgress } from "../../lib/progress"
import { isReleased } from "../../lib/dates"

export default function Dashboard({ onNavigate }) {
  const [course, setCourse] = useState(null)
  const [modules, setModules] = useState([])
  const [payments, setPayments] = useState([])
  const [progress, setProgress] = useState({})

  useEffect(() => {
    async function loadData() {
      const user = JSON.parse(localStorage.getItem("user") || "{}")

      const courseData = await getCourse()
      setCourse(courseData)

      const userModules = courseData.modulos.filter(
        (m) => m.status === "Publicado" && isReleased(m.releaseAt) && courseData.turma === user.turma,
      )
      setModules(userModules)

      const userProgress = await fetchProgress(user.id, courseData.cursoId)
      setProgress(userProgress)

      const paymentData = await getStudentPayments(user.id)
      setPayments(paymentData.faturas || [])
    }
    loadData()
  }, [])

  const totalLessons = modules.reduce((acc, m) => acc + (m.aulas?.length || 0), 0)
  const completedLessons = Object.values(progress).reduce((acc, moduleProgress) => {
    return acc + Object.values(moduleProgress).filter((l) => l.concluida).length
  }, 0)
  const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0

  const completedModules = modules.filter((m) => {
    const moduleProgress = progress[m.id] || {}
    const totalAulas = m.aulas?.length || 0
    const concluidasAulas = Object.values(moduleProgress).filter((l) => l.concluida).length
    return totalAulas > 0 && concluidasAulas === totalAulas
  }).length

  const nextModule = modules.find((m) => {
    const moduleProgress = progress[m.id] || {}
    const totalAulas = m.aulas?.length || 0
    const concluidasAulas = Object.values(moduleProgress).filter((l) => l.concluida).length
    return concluidasAulas < totalAulas
  })

  const paidCount = payments.filter((p) => p.status === "Pago").length
  const pendingCount = payments.filter((p) => p.status === "Pendente" || p.status === "Atrasado").length

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-gray-900">Dashboard</h2>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Resumo do Aluno */}
        <div className="bg-white rounded-2xl shadow-soft p-6 space-y-4">
          <h3 className="text-xl font-bold text-gray-900">Resumo do Aluno</h3>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-600">Progresso do Curso</span>
                <span className="font-semibold text-[#0e7490]">{progressPercent}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div
                  className="bg-[#0e7490] h-3 rounded-full transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-gray-100">
              <p className="text-sm text-gray-600">Módulos Concluídos</p>
              <p className="text-2xl font-bold text-gray-900">
                {completedModules} / {modules.length}
              </p>
            </div>

            {nextModule && (
              <div className="pt-2 border-t border-gray-100">
                <p className="text-sm text-gray-600">Próximo Módulo</p>
                <p className="font-semibold text-gray-900">{nextModule.titulo}</p>
                <p className="text-xs text-gray-500">
                  Liberação: {new Date(nextModule.releaseAt).toLocaleDateString("pt-BR")}
                </p>
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-4">
            <button
              onClick={() => onNavigate("aluno")}
              className="flex-1 bg-[#0e7490] text-white px-4 py-2 rounded-lg font-medium hover:bg-[#0e7490]/90 transition-colors"
            >
              Ir para Aulas
            </button>
            <button
              onClick={() => onNavigate("aluno")}
              className="flex-1 bg-[#f59e0b] text-white px-4 py-2 rounded-lg font-medium hover:bg-[#f59e0b]/90 transition-colors"
            >
              Ver Pagamentos
            </button>
          </div>
        </div>

        {/* Status Financeiro */}
        <div className="bg-white rounded-2xl shadow-soft p-6 space-y-4">
          <h3 className="text-xl font-bold text-gray-900">Status Financeiro</h3>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-green-50 rounded-xl p-4">
              <p className="text-sm text-green-700 font-medium">Pagas</p>
              <p className="text-3xl font-bold text-green-900">{paidCount}</p>
            </div>
            <div className="bg-amber-50 rounded-xl p-4">
              <p className="text-sm text-amber-700 font-medium">Pendentes</p>
              <p className="text-3xl font-bold text-amber-900">{pendingCount}</p>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            {payments.slice(0, 3).map((payment) => (
              <div
                key={payment.id}
                className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0"
              >
                <div>
                  <p className="font-medium text-gray-900">{payment.parcela}</p>
                  <p className="text-xs text-gray-500">
                    Vencimento: {new Date(payment.vencimento).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    payment.status === "Pago" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {payment.status}
                </span>
              </div>
            ))}
          </div>

          <button
            onClick={() => onNavigate("aluno")}
            className="w-full bg-gray-100 text-gray-900 px-4 py-2 rounded-lg font-medium hover:bg-gray-200 transition-colors"
          >
            Detalhar
          </button>
        </div>
      </div>
    </div>
  )
}
