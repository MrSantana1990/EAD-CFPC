"use client"

import { useState, useEffect } from "react"
import { getPayments, reviewReceipt, settleInvoice } from "../../lib/api"
import { formatDate } from "../../lib/dates"

const formatCurrency = (value) => (Number(value) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })

export default function AdminFinanceiro() {
  const [payments, setPayments] = useState({ consolidado: [], faturas: [] })
  const [filterTurma, setFilterTurma] = useState("todos")
  const [filterStatus, setFilterStatus] = useState("todos")
  const [filterAluno, setFilterAluno] = useState("todos")
  const [showReceiptModal, setShowReceiptModal] = useState(false)
  const [selectedReceipt, setSelectedReceipt] = useState(null)
  const [showSettleModal, setShowSettleModal] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState(null)

  useEffect(() => {
    loadPayments()
  }, [])

  const loadPayments = async () => {
    const data = await getPayments()
    setPayments(data)
  }

  const handleApproveReceipt = async (invoiceId, receiptId) => {
    const obs = prompt("Observação (opcional):")
    if (obs !== null) {
      await reviewReceipt(invoiceId, receiptId, "Aprovado", obs)
      await loadPayments()
      setShowReceiptModal(false)
      setSelectedReceipt(null)
    }
  }

  const handleRejectReceipt = async (invoiceId, receiptId) => {
    const motivo = prompt("Motivo da recusa (obrigatório):")
    if (motivo && motivo.trim()) {
      await reviewReceipt(invoiceId, receiptId, "Recusado", motivo)
      await loadPayments()
      setShowReceiptModal(false)
      setSelectedReceipt(null)
    } else if (motivo !== null) {
      alert("O motivo da recusa é obrigatório!")
    }
  }

  const handleSettleInvoice = async (e) => {
    e.preventDefault()
    const formData = new FormData(e.target)
    const metodo = formData.get("metodo")
    const dataPagamento = formData.get("dataPagamento")

    await settleInvoice(selectedInvoice.id, metodo, dataPagamento)
    await loadPayments()
    setShowSettleModal(false)
    setSelectedInvoice(null)
  }

  const openReceiptModal = (invoice, receipt) => {
    setSelectedReceipt({ invoice, receipt })
    setShowReceiptModal(true)
  }

  const openSettleModal = (invoice) => {
    setSelectedInvoice(invoice)
    setShowSettleModal(true)
  }

  // Filtrar dados
  const filteredConsolidado = payments.consolidado.filter((c) => {
    if (filterTurma !== "todos" && c.turma !== filterTurma) return false
    if (filterAluno !== "todos" && String(c.alunoId) !== filterAluno) return false
    return true
  })

  const filteredFaturas = payments.faturas.filter((f) => {
    if (filterStatus !== "todos" && f.status !== filterStatus) return false
    if (filterAluno !== "todos" && String(f.alunoId) !== filterAluno) return false
    return true
  })

  // Calcular estatísticas
  const consolidadoList = Array.isArray(payments?.consolidado) ? payments.consolidado : []
  const faturasList = Array.isArray(payments?.faturas) ? payments.faturas : []

  const stats = {
    totalRecebido: consolidadoList.reduce((sum, c) => sum + (Number(c.pago) || 0), 0),
    totalAberto: consolidadoList.reduce((sum, c) => sum + (Number(c.aberto) || 0), 0),
    totalAtrasado: faturasList.filter((f) => f.status === "Atrasado").reduce((sum, f) => sum + (Number(f.valor) || 0), 0),
    inadimplentes: consolidadoList.filter((c) => c.inadimplente).length,
    comprovantes: faturasList.reduce(
      (sum, f) => sum + (f.comprovantes?.filter((c) => c.status === "Pendente").length || 0),
      0,
    ),
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Gestão Financeira</h2>
          <p className="text-gray-600 mt-1">Controle de pagamentos, comprovantes e inadimplência</p>
        </div>
        <div className="flex gap-2">
          <button className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-all">
            📊 Exportar Excel
          </button>
          <button className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-all">
            📄 Gerar PDF
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white p-6 rounded-xl shadow-soft">
          <p className="text-gray-600 text-sm">Total Recebido</p>
          <p className="text-2xl font-bold text-green-600 mt-2">
            R$ {formatCurrency(stats.totalRecebido)}
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-soft">
          <p className="text-gray-600 text-sm">Em Aberto</p>
          <p className="text-2xl font-bold text-blue-600 mt-2">
            R$ {formatCurrency(stats.totalAberto)}
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-soft">
          <p className="text-gray-600 text-sm">Atrasado</p>
          <p className="text-2xl font-bold text-red-600 mt-2">
            R$ {formatCurrency(stats.totalAtrasado)}
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-soft">
          <p className="text-gray-600 text-sm">Inadimplentes</p>
          <p className="text-2xl font-bold text-orange-600 mt-2">{stats.inadimplentes}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-soft">
          <p className="text-gray-600 text-sm">Comprovantes Pendentes</p>
          <p className="text-2xl font-bold text-[#f59e0b] mt-2">{stats.comprovantes}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-6 rounded-xl shadow-soft">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Turma</label>
            <select
              value={filterTurma}
              onChange={(e) => setFilterTurma(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
            >
              <option value="todos">Todas</option>
              <option value="2026">2026</option>
              <option value="2025">2025</option>
            </select>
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
              <option value="Em aberto">Em aberto</option>
              <option value="Atrasado">Atrasado</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Aluno</label>
            <select
              value={filterAluno}
              onChange={(e) => setFilterAluno(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
            >
              <option value="todos">Todos</option>
              {payments.consolidado.map((c) => (
                <option key={c.alunoId} value={c.alunoId}>
                  {c.aluno}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Consolidado Table */}
      <div className="bg-white rounded-xl shadow-soft overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-bold text-gray-900">Visão Consolidada por Aluno</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Aluno</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Turma</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">Total Curso</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">Pago</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">Em Aberto</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-900">Inadimplente?</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Último Pagamento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredConsolidado.map((c) => (
                <tr key={c.alunoId} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 text-sm font-medium text-gray-900">{c.aluno}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{c.turma}</td>
                  <td className="px-6 py-4 text-sm text-right text-gray-900">
                    R$ {formatCurrency(c.total)}
                  </td>
                  <td className="px-6 py-4 text-sm text-right text-green-600 font-medium">
                    R$ {formatCurrency(c.pago)}
                  </td>
                  <td className="px-6 py-4 text-sm text-right text-blue-600 font-medium">
                    R$ {formatCurrency(c.aberto)}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span
                      className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${
                        c.inadimplente ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"
                      }`}
                    >
                      {c.inadimplente ? "Sim" : "Não"}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">{formatDate(c.ultimoPagamento)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Faturas Table */}
      <div className="bg-white rounded-xl shadow-soft overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-bold text-gray-900">Faturas e Comprovantes</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Aluno</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Parcela</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">Valor</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Vencimento</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Pagamento</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Status</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Método</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-900">Comprovantes</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredFaturas.map((f) => {
                const aluno = payments.consolidado.find((c) => c.alunoId === f.alunoId)
                const pendingReceipts = f.comprovantes?.filter((c) => c.status === "Pendente") || []

                return (
                  <tr key={f.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 text-sm text-gray-900">{aluno?.aluno || "-"}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{f.parcela}</td>
                    <td className="px-6 py-4 text-sm text-right text-gray-900">
                      R$ {formatCurrency(f.valor)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">{formatDate(f.vencimento)}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{formatDate(f.pagamento)}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${
                          f.status === "Pago"
                            ? "bg-green-100 text-green-800"
                            : f.status === "Atrasado"
                              ? "bg-red-100 text-red-800"
                              : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {f.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">{f.metodo || "-"}</td>
                    <td className="px-6 py-4 text-center">
                      {f.comprovantes && f.comprovantes.length > 0 ? (
                        <div className="space-y-1">
                          {f.comprovantes.map((receipt) => (
                            <button
                              key={receipt.id}
                              onClick={() => openReceiptModal(f, receipt)}
                              className={`block w-full px-3 py-1 rounded text-xs font-medium transition-all ${
                                receipt.status === "Pendente"
                                  ? "bg-yellow-100 text-yellow-800 hover:bg-yellow-200"
                                  : receipt.status === "Aprovado"
                                    ? "bg-green-100 text-green-800"
                                    : "bg-red-100 text-red-800"
                              }`}
                            >
                              {receipt.status}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400 text-xs">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {f.status !== "Pago" && (
                        <button
                          onClick={() => openSettleModal(f)}
                          className="px-3 py-1 bg-[#0e7490] hover:bg-[#0e7490]/90 text-white rounded text-xs font-medium transition-all"
                        >
                          Dar Baixa
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Receipt Modal */}
      {showReceiptModal && selectedReceipt && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-xl font-bold text-gray-900">Análise de Comprovante</h3>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium text-gray-700">Aluno:</span>
                  <p className="text-gray-900">
                    {payments.consolidado.find((c) => c.alunoId === selectedReceipt.invoice.alunoId)?.aluno}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-gray-700">Parcela:</span>
                  <p className="text-gray-900">{selectedReceipt.invoice.parcela}</p>
                </div>
                <div>
                  <span className="font-medium text-gray-700">Valor:</span>
                  <p className="text-gray-900">
                    R${" "}{formatCurrency(selectedReceipt.invoice.valor)}
                  </p>
                </div>
                <div>
                  <span className="font-medium text-gray-700">Vencimento:</span>
                  <p className="text-gray-900">{formatDate(selectedReceipt.invoice.vencimento)}</p>
                </div>
              </div>
              <div className="border-t pt-4">
                <p className="font-medium text-gray-700 mb-2">Comprovante:</p>
                <div className="bg-gray-50 p-4 rounded-lg space-y-2">
                  <p className="text-sm">
                    <span className="font-medium">Arquivo:</span> {selectedReceipt.receipt.arquivoNome}
                  </p>
                  <p className="text-sm">
                    <span className="font-medium">Enviado em:</span> {formatDate(selectedReceipt.receipt.enviadoEm)}
                  </p>
                  <p className="text-sm">
                    <span className="font-medium">Observação do aluno:</span>{" "}
                    {selectedReceipt.receipt.obsAluno || "Nenhuma"}
                  </p>
                  <p className="text-sm">
                    <span className="font-medium">Status:</span>{" "}
                    <span
                      className={`font-bold ${
                        selectedReceipt.receipt.status === "Pendente"
                          ? "text-yellow-600"
                          : selectedReceipt.receipt.status === "Aprovado"
                            ? "text-green-600"
                            : "text-red-600"
                      }`}
                    >
                      {selectedReceipt.receipt.status}
                    </span>
                  </p>
                  {selectedReceipt.receipt.obsAdmin && (
                    <p className="text-sm">
                      <span className="font-medium">Observação do admin:</span> {selectedReceipt.receipt.obsAdmin}
                    </p>
                  )}
                </div>
              </div>
              {selectedReceipt.receipt.status === "Pendente" && (
                <div className="flex gap-3 pt-4">
                  <button
                    onClick={() => handleApproveReceipt(selectedReceipt.invoice.id, selectedReceipt.receipt.id)}
                    className="flex-1 px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-all"
                  >
                    ✓ Aprovar
                  </button>
                  <button
                    onClick={() => handleRejectReceipt(selectedReceipt.invoice.id, selectedReceipt.receipt.id)}
                    className="flex-1 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition-all"
                  >
                    ✗ Recusar
                  </button>
                </div>
              )}
              <button
                onClick={() => {
                  setShowReceiptModal(false)
                  setSelectedReceipt(null)
                }}
                className="w-full px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settle Invoice Modal */}
      {showSettleModal && selectedInvoice && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-xl font-bold text-gray-900">Dar Baixa Manual</h3>
            </div>
            <form onSubmit={handleSettleInvoice} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Método de Pagamento *</label>
                <select
                  name="metodo"
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                >
                  <option value="">Selecione...</option>
                  <option value="PIX">PIX</option>
                  <option value="Boleto">Boleto</option>
                  <option value="Cartão">Cartão</option>
                  <option value="Dinheiro">Dinheiro</option>
                  <option value="Transferência">Transferência</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Data do Pagamento *</label>
                <input
                  type="date"
                  name="dataPagamento"
                  required
                  defaultValue={new Date().toISOString().split("T")[0]}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 px-6 py-3 bg-[#0e7490] hover:bg-[#0e7490]/90 text-white rounded-lg font-medium transition-all"
                >
                  Confirmar Baixa
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSettleModal(false)
                    setSelectedInvoice(null)
                  }}
                  className="flex-1 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all"
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
