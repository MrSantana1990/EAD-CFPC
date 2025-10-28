"use client"

import { useState } from "react"

export default function Admin() {
  const [students, setStudents] = useState([
    { id: 1, name: "Maria Silva", email: "maria@email.com", status: "Ativo", progress: 75, enrolled: "15/01/2024" },
    { id: 2, name: "João Santos", email: "joao@email.com", status: "Ativo", progress: 45, enrolled: "20/01/2024" },
    { id: 3, name: "Ana Costa", email: "ana@email.com", status: "Inativo", progress: 20, enrolled: "10/01/2024" },
    { id: 4, name: "Pedro Lima", email: "pedro@email.com", status: "Ativo", progress: 90, enrolled: "05/01/2024" },
  ])

  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [selectedStudent, setSelectedStudent] = useState(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [filterStatus, setFilterStatus] = useState("Todos")

  const [newStudent, setNewStudent] = useState({
    name: "",
    email: "",
    phone: "",
    cpf: "",
  })

  const handleAddStudent = (e) => {
    e.preventDefault()
    const student = {
      id: students.length + 1,
      name: newStudent.name,
      email: newStudent.email,
      status: "Ativo",
      progress: 0,
      enrolled: new Date().toLocaleDateString("pt-BR"),
    }
    setStudents([...students, student])
    setNewStudent({ name: "", email: "", phone: "", cpf: "" })
    setShowAddModal(false)
    alert(`Aluno ${student.name} matriculado com sucesso!`)
  }

  const handleEditStudent = (e) => {
    e.preventDefault()
    setStudents(
      students.map((s) =>
        s.id === selectedStudent.id
          ? { ...s, name: selectedStudent.name, email: selectedStudent.email, status: selectedStudent.status }
          : s,
      ),
    )
    setShowEditModal(false)
    setSelectedStudent(null)
    alert("Aluno atualizado com sucesso!")
  }

  const handleRemoveStudent = (id) => {
    if (confirm("Tem certeza que deseja remover este aluno?")) {
      setStudents(students.filter((s) => s.id !== id))
      alert("Aluno removido com sucesso!")
    }
  }

  const filteredStudents = students.filter((student) => {
    const matchesSearch =
      student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.email.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = filterStatus === "Todos" || student.status === filterStatus
    return matchesSearch && matchesStatus
  })

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold text-gray-900 mb-2">Administração</h2>
        <p className="text-gray-600">Painel administrativo com acesso total ao sistema</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Total de Alunos</h3>
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <span className="text-blue-600 text-xl">👥</span>
            </div>
          </div>
          <p className="text-3xl font-bold text-gray-900">{students.length}</p>
          <p className="text-sm text-gray-600 mt-1">{students.filter((s) => s.status === "Ativo").length} ativos</p>
        </div>

        <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Progresso Médio</h3>
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <span className="text-green-600 text-xl">📊</span>
            </div>
          </div>
          <p className="text-3xl font-bold text-gray-900">
            {Math.round(students.reduce((acc, s) => acc + s.progress, 0) / students.length)}%
          </p>
          <p className="text-sm text-gray-600 mt-1">Média geral</p>
        </div>

        <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Taxa de Conclusão</h3>
            <div className="w-10 h-10 bg-[#f59e0b] bg-opacity-20 rounded-lg flex items-center justify-center">
              <span className="text-[#f59e0b] text-xl">🎓</span>
            </div>
          </div>
          <p className="text-3xl font-bold text-gray-900">
            {Math.round((students.filter((s) => s.progress === 100).length / students.length) * 100)}%
          </p>
          <p className="text-sm text-gray-600 mt-1">{students.filter((s) => s.progress === 100).length} concluídos</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold text-gray-900">Gerenciar Alunos</h3>
          <button
            onClick={() => setShowAddModal(true)}
            className="bg-[#0e7490] text-white px-4 py-2 rounded-lg font-medium hover:bg-[#0e7490]/90 transition-colors"
          >
            + Matricular Novo Aluno
          </button>
        </div>

        <div className="flex gap-4 mb-6">
          <input
            type="text"
            placeholder="Buscar por nome ou email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
          >
            <option>Todos</option>
            <option>Ativo</option>
            <option>Inativo</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 font-semibold text-gray-900">Nome</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900">Email</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900">Status</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900">Progresso</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900">Matrícula</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map((student) => (
                <tr key={student.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 px-4">{student.name}</td>
                  <td className="py-3 px-4 text-gray-600">{student.email}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-semibold ${
                        student.status === "Ativo" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {student.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div className="bg-[#0e7490] h-2 rounded-full" style={{ width: `${student.progress}%` }} />
                      </div>
                      <span className="text-sm text-gray-600">{student.progress}%</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-gray-600">{student.enrolled}</td>
                  <td className="py-3 px-4">
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          setSelectedStudent(student)
                          setShowEditModal(true)
                        }}
                        className="text-blue-600 hover:text-blue-800 font-medium"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => handleRemoveStudent(student.id)}
                        className="text-red-600 hover:text-red-800 font-medium"
                      >
                        Remover
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold text-gray-900 mb-6">Matricular Novo Aluno</h3>
            <form onSubmit={handleAddStudent} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Nome Completo</label>
                <input
                  type="text"
                  required
                  value={newStudent.name}
                  onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                <input
                  type="email"
                  required
                  value={newStudent.email}
                  onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Telefone</label>
                <input
                  type="tel"
                  value={newStudent.phone}
                  onChange={(e) => setNewStudent({ ...newStudent, phone: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">CPF</label>
                <input
                  type="text"
                  value={newStudent.cpf}
                  onChange={(e) => setNewStudent({ ...newStudent, cpf: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-[#0e7490] text-white px-4 py-2 rounded-lg font-medium hover:bg-[#0e7490]/90 transition-colors"
                >
                  Matricular
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditModal && selectedStudent && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4">
            <h3 className="text-2xl font-bold text-gray-900 mb-6">Editar Aluno</h3>
            <form onSubmit={handleEditStudent} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Nome Completo</label>
                <input
                  type="text"
                  required
                  value={selectedStudent.name}
                  onChange={(e) => setSelectedStudent({ ...selectedStudent, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                <input
                  type="email"
                  required
                  value={selectedStudent.email}
                  onChange={(e) => setSelectedStudent({ ...selectedStudent, email: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                <select
                  value={selectedStudent.status}
                  onChange={(e) => setSelectedStudent({ ...selectedStudent, status: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                >
                  <option>Ativo</option>
                  <option>Inativo</option>
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false)
                    setSelectedStudent(null)
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-[#0e7490] text-white px-4 py-2 rounded-lg font-medium hover:bg-[#0e7490]/90 transition-colors"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
