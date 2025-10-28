"use client"

import { useState, useEffect } from "react"
import { getPayments, reviewReceipt, settleInvoice } from "../../lib/api"

export default function Pagamentos() {
  const [payments, setPayments] = useState({ consolidado: [], faturas: [] })
  const [viewMode, setViewMode] = useState("individual")
  const [filterStatus, setFilterStatus] = useState("todos")
  const [filterTurma, setFilterTurma] = useState("todas")
  const [searchAluno, setSearchAluno] = useState("")
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [showReceiptModal, setShowReceiptModal] = useState(false)
  const [reviewStatus, setReviewStatus] = useState("")
  const [reviewObs, setReviewObs] = useState("")

  useEffect(() => {
    loadPayments()
  }, [])

  async function loadPayments() {
    const data = await getPayments()
    setPayments(data)
  }

  const handleBaixaManual = async (invoiceId) => {
    const today = new Date().toISOString().split("T")[0]
    await settleInvoice(invoiceId, "Manual", today)
    await loadPayments()
    alert("Pagamento confirmado com sucesso!")
  }

  const handleViewReceipts = (invoice) => {
    setSelectedInvoice(invoice)
    setShowReceiptModal(true)
    setReviewStatus("")
    setReviewObs("")
  }

  const handleReviewReceipt = async (receiptId, status) => {
    if (!selectedInvoice) return

    await reviewReceipt(selectedInvoice.id, receiptId, status, reviewObs)
    await loadPayments()

    alert(`Comprovante ${status === "Aprovado" ? "aprovado" : "recusado"} com sucesso!`)
    setShowReceiptModal(false)
    setSelectedInvoice(null)
  }

  const getFilteredPayments = () => {
    return (
      payments.faturas?.filter((p) => {
        const matchStatus = filterStatus === "todos" || p.status === filterStatus
        const matchTurma = filterTurma === "todas" || p.turma === filterTurma
        const matchAluno = searchAluno === "" || p.aluno.toLowerCase().includes(searchAluno.toLowerCase())
        return matchStatus && matchTurma && matchAluno
      }) || []
    )
  }

  const getStatistics = () => {
    const faturas = payments.faturas || []
    const total = faturas.length
    const pagos = faturas.filter((p) => p.status === "Pago").length
    const pendentes = faturas.filter((p) => p.status === "Pendente").length
    const atrasados = faturas.filter((p) => p.status === "Atrasado").length

    const totalValor = faturas.reduce((acc, p) => acc + (p.valor || 0), 0)
    const valorPago = faturas.filter((p) => p.status === "Pago").reduce((acc, p) => acc + (p.valor || 0), 0)
    const valorPendente = faturas.filter((p) => p.status === "Pendente").reduce((acc, p) => acc + (p.valor || 0), 0)
    const valorAtrasado = faturas.filter((p) => p.status === "Atrasado").reduce((acc, p) => acc + (p.valor || 0), 0)

    return {
      total,
      pagos,
      pendentes,
      atrasados,
      totalValor,
      valorPago,
      valorPendente,
      valorAtrasado,
      taxaPagamento: total > 0 ? ((pagos / total) * 100).toFixed(1) : 0,
      taxaInadimplencia: total > 0 ? ((atrasados / total) * 100).toFixed(1) : 0,
    }
  }

  const stats = getStatistics()
  const turmas = [...new Set(payments.faturas?.map((p) => p.turma) || [])]
  const filteredPayments = getFilteredPayments()

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold text-gray-900">Painel Financeiro</h2>

        <div className="flex gap-2 bg-gray-100 rounded-lg p-1">
          <button
            onClick={() => setViewMode("individual")}
            className={`px-4 py-2 rounded-md font-medium transition-colors ${
              viewMode === "individual" ? "bg-white text-[#0e7490] shadow-sm" : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Individual
          </button>
          <button
            onClick={() => setViewMode("consolidado")}
            className={`px-4 py-2 rounded-md font-medium transition-colors ${
              viewMode === "consolidado" ? "bg-white text-[#0e7490] shadow-sm" : "text-gray-600 hover:text-gray-900"
            }`}
          >
            Consolidado
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100">
          <p className="text-sm text-gray-600 mb-1">Total Recebido</p>
          <p className="text-2xl font-bold text-green-600">R$ {stats.valorPago.toFixed(2).replace(".", ",")}</p>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 bg-gray-200 rounded-full h-2">
              <div className="bg-green-600 h-2 rounded-full" style={{ width: `${stats.taxaPagamento}%` }} />
            </div>
            <span className="text-xs text-gray-600">{stats.taxaPagamento}%</span>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100">
          <p className="text-sm text-gray-600 mb-1">Em Aberto</p>
          <p className="text-2xl font-bold text-amber-600">R$ {stats.valorPendente.toFixed(2).replace(".", ",")}</p>
          <p className="text-xs text-gray-500 mt-2">{stats.pendentes} parcelas pendentes</p>
        </div>

        <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100">
          <p className="text-sm text-gray-600 mb-1">Atrasados</p>
          <p className="text-2xl font-bold text-red-600">R$ {stats.valorAtrasado.toFixed(2).replace(".", ",")}</p>
          <div className="mt-2 flex items-center gap-2">
            <div className="flex-1 bg-gray-200 rounded-full h-2">
              <div className="bg-red-600 h-2 rounded-full" style={{ width: `${stats.taxaInadimplencia}%` }} />
            </div>
            <span className="text-xs text-gray-600">{stats.taxaInadimplencia}%</span>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100">
          <p className="text-sm text-gray-600 mb-1">Total do Curso</p>
          <p className="text-2xl font-bold text-gray-900">R$ {stats.totalValor.toFixed(2).replace(".", ",")}</p>
          <p className="text-xs text-gray-500 mt-2">{stats.total} parcelas totais</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-soft p-6">
        <div className="grid md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Buscar Aluno</label>
            <input
              type="text"
              placeholder="Digite o nome..."
              value={searchAluno}
              onChange={(e) => setSearchAluno(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
            >
              <option value="todos">Todos</option>
              <option value="Pago">Pago</option>
              <option value="Pendente">Pendente</option>
              <option value="Atrasado">Atrasado</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Turma</label>
            <select
              value={filterTurma}
              onChange={(e) => setFilterTurma(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
            >
              <option value="todas">Todas</option>
              {turmas.map((turma) => (
                <option key={turma} value={turma}>
                  {turma}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={() => {
                setSearchAluno("")
                setFilterStatus("todos")
                setFilterTurma("todas")
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition-colors"
            >
              Limpar Filtros
            </button>
          </div>
        </div>
      </div>

      {viewMode === "individual" && (
        <div className="bg-white rounded-xl shadow-soft p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-gray-900">Histórico de Parcelas</h3>
            <button
              onClick={() => alert("Exportar para Excel (Simulação)")}
              className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors"
            >
              📊 Exportar Excel
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Aluno</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Turma</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Parcela</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Valor</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Vencimento</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Pagamento</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Status</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Comprovantes</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.map((payment) => {
                  const hasComprovantes = payment.comprovantes && payment.comprovantes.length > 0
                  const pendingReceipts = payment.comprovantes?.filter((r) => r.status === "Pendente").length || 0

                  return (
                    <tr key={payment.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 text-sm text-gray-900">{payment.aluno}</td>
                      <td className="py-3 px-4 text-sm text-gray-600">{payment.turma}</td>
                      <td className="py-3 px-4 text-sm text-gray-600">{payment.parcela}</td>
                      <td className="py-3 px-4 text-sm font-semibold text-gray-900">
                        R$ {payment.valor.toFixed(2).replace(".", ",")}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {new Date(payment.vencimento).toLocaleDateString("pt-BR")}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {payment.pagamento ? new Date(payment.pagamento).toLocaleDateString("pt-BR") : "-"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            payment.status === "Pago"
                              ? "bg-green-100 text-green-800"
                              : payment.status === "Atrasado"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {payment.status}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {hasComprovantes ? (
                          <button
                            onClick={() => handleViewReceipts(payment)}
                            className="text-[#0e7490] hover:underline text-sm font-medium flex items-center gap-1"
                          >
                            📎 Ver ({payment.comprovantes.length})
                            {pendingReceipts > 0 && (
                              <span className="bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                                {pendingReceipts}
                              </span>
                            )}
                          </button>
                        ) : (
                          <span className="text-gray-400 text-sm">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {payment.status !== "Pago" && (
                          <button
                            onClick={() => handleBaixaManual(payment.id)}
                            className="px-3 py-1 bg-[#0e7490] text-white text-xs rounded-lg font-medium hover:bg-[#0e7490]/90 transition-colors"
                          >
                            Confirmar
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {filteredPayments.length === 0 && (
            <div className="text-center py-8 text-gray-500">Nenhuma parcela encontrada com os filtros aplicados.</div>
          )}
        </div>
      )}

      {viewMode === "consolidado" && (
        <div className="bg-white rounded-xl shadow-soft p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-gray-900">Resumo por Aluno</h3>
            <button
              onClick={() => alert("Gerar Relatório PDF (Simulação)")}
              className="px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors"
            >
              📄 Gerar PDF
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Aluno</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Turma</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Total do Curso</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Valor Pago</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Valor em Aberto</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Inadimplente?</th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Último Pagamento</th>
                </tr>
              </thead>
              <tbody>
                {(payments.consolidado || [])
                  .filter((aluno) => {
                    const matchTurma = filterTurma === "todas" || aluno.turma === filterTurma
                    const matchAluno =
                      searchAluno === "" || aluno.aluno.toLowerCase().includes(searchAluno.toLowerCase())
                    return matchTurma && matchAluno
                  })
                  .map((aluno, index) => (
                    <tr key={index} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 text-sm font-medium text-gray-900">{aluno.aluno}</td>
                      <td className="py-3 px-4 text-sm text-gray-600">{aluno.turma}</td>
                      <td className="py-3 px-4 text-sm font-semibold text-gray-900">
                        R$ {aluno.total.toFixed(2).replace(".", ",")}
                      </td>
                      <td className="py-3 px-4 text-sm font-semibold text-green-600">
                        R$ {aluno.pago.toFixed(2).replace(".", ",")}
                      </td>
                      <td className="py-3 px-4 text-sm font-semibold text-amber-600">
                        R$ {aluno.aberto.toFixed(2).replace(".", ",")}
                      </td>
                      <td className="py-3 px-4">
                        {aluno.inadimplente ? (
                          <span className="px-2 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800">
                            Sim
                          </span>
                        ) : (
                          <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                            Não
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600">
                        {aluno.ultimoPagamentoEm ? new Date(aluno.ultimoPagamentoEm).toLocaleDateString("pt-BR") : "-"}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showReceiptModal && selectedInvoice && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-gray-900">Comprovantes de Pagamento</h3>
              <button onClick={() => setShowReceiptModal(false)} className="text-gray-400 hover:text-gray-600">
                ✕
              </button>
            </div>

            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-sm text-gray-600">
                Aluno: <span className="font-semibold text-gray-900">{selectedInvoice.aluno}</span>
              </p>
              <p className="text-sm text-gray-600">
                Parcela: <span className="font-semibold text-gray-900">{selectedInvoice.parcela}</span>
              </p>
              <p className="text-sm text-gray-600">
                Valor:{" "}
                <span className="font-semibold text-gray-900">
                  R$ {selectedInvoice.valor.toFixed(2).replace(".", ",")}
                </span>
              </p>
            </div>

            <div className="space-y-3">
              {selectedInvoice.comprovantes?.map((comprovante) => (
                <div key={comprovante.id} className="border border-gray-200 rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{comprovante.arquivoNome}</p>
                      <p className="text-xs text-gray-500">
                        Enviado em: {new Date(comprovante.enviadoEm).toLocaleString("pt-BR")}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        comprovante.status === "Aprovado"
                          ? "bg-green-100 text-green-800"
                          : comprovante.status === "Recusado"
                            ? "bg-red-100 text-red-800"
                            : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {comprovante.status}
                    </span>
                  </div>

                  {comprovante.obsAluno && (
                    <div className="bg-blue-50 rounded-lg p-3">
                      <p className="text-xs font-semibold text-blue-800">Observação do aluno:</p>
                      <p className="text-sm text-blue-700">{comprovante.obsAluno}</p>
                    </div>
                  )}

                  {comprovante.status === "Pendente" && (
                    <div className="space-y-2">
                      <textarea
                        value={reviewObs}
                        onChange={(e) => setReviewObs(e.target.value)}
                        placeholder="Observação (opcional, obrigatória para recusa)"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                        rows={2}
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleReviewReceipt(comprovante.id, "Aprovado")}
                          className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
                        >
                          ✓ Aprovar e Dar Baixa
                        </button>
                        <button
                          onClick={() => {
                            if (!reviewObs.trim()) {
                              alert("Por favor, informe o motivo da recusa.")
                              return
                            }
                            handleReviewReceipt(comprovante.id, "Recusado")
                          }}
                          className="flex-1 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-700 transition-colors"
                        >
                          ✕ Recusar
                        </button>
                      </div>
                    </div>
                  )}

                  {comprovante.status !== "Pendente" && comprovante.obsAdmin && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs font-semibold text-gray-800">Observação do administrador:</p>
                      <p className="text-sm text-gray-700">{comprovante.obsAdmin}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        Analisado em: {new Date(comprovante.analisadoEm).toLocaleString("pt-BR")}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
