"use client"

import { useState, useEffect, useMemo } from "react"
import { getUsers, saveUser, deleteUser } from "../../lib/api"

const COURSE_LEVEL_OPTIONS = [
  { value: "BASICO", label: "Básico" },
  { value: "AVANCADO", label: "Avançado" },
  { value: "EXTENSIVO", label: "Extensivo" },
  { value: "LIBRAS", label: "Libras" },
]

const COURSE_LEVEL_BASE_MAP = {
  BASICO: "Básico",
  AVANCADO: "Avançado",
  EXTENSIVO: "Extensivo",
  LIBRAS: "Libras",
}

const COURSE_LEVEL_LABELS = COURSE_LEVEL_OPTIONS.reduce((acc, option) => {
  acc[option.value] = option.label
  return acc
}, {})

function normalizeBaseLabel(value) {
  if (!value) return ""
  return value
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ")
}

function parseTurmaString(turma, fallbackYear) {
  if (!turma) {
    return { base: "", ano: String(fallbackYear) }
  }

  const match = turma.match(/^(.*?)(\s(\d{4}))?$/)
  if (match) {
    const base = normalizeBaseLabel(match[1]?.trim() || "")
    const ano = match[3] || String(fallbackYear)
    return { base, ano }
  }

  return { base: normalizeBaseLabel(turma), ano: String(fallbackYear) }
}

function buildTurmaLabel(base, ano) {
  const normalizedBase = normalizeBaseLabel(base)
  const normalizedAno = ano ? String(ano).trim() : ""

  if (!normalizedBase) return ""
  return normalizedAno ? `${normalizedBase} ${normalizedAno}` : normalizedBase
}

export default function AdminUsuarios() {
  const [users, setUsers] = useState([])
  const [filteredUsers, setFilteredUsers] = useState([])
  const [searchTerm, setSearchTerm] = useState("")
  const [filterPerfil, setFilterPerfil] = useState("todos")
  const [filterTurma, setFilterTurma] = useState("todos")
  const [filterCourseLevel, setFilterCourseLevel] = useState("todos")
  const [showModal, setShowModal] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const currentYear = new Date().getFullYear()
  const [turmaBase, setTurmaBase] = useState("")
  const [turmaAno, setTurmaAno] = useState(String(currentYear))
  const [selectedCourseLevel, setSelectedCourseLevel] = useState("BASICO")
  const uniqueTurmas = useMemo(() => {
    const set = new Set()
    users.forEach((user) => {
      if (user.turma) {
        set.add(user.turma)
      }
    })
    return Array.from(set).sort()
  }, [users])

  const availableYears = useMemo(() => {
    const set = new Set([currentYear, currentYear + 1])
    users.forEach((user) => {
      const match = user.turma?.match(/(\d{4})$/)
      if (match) {
        set.add(Number(match[1]))
      }
    })
    return Array.from(set)
      .map((year) => Number(year))
      .sort((a, b) => a - b)
      .map((year) => String(year))
  }, [users, currentYear])

  const selectedBaseLabel = COURSE_LEVEL_BASE_MAP[selectedCourseLevel] || ""

  useEffect(() => {
    loadUsers()
  }, [])

  useEffect(() => {
    applyFilters()
  }, [users, searchTerm, filterPerfil, filterTurma, filterCourseLevel])

  useEffect(() => {
    if (showModal) {
      const nivel = (editingUser?.courseLevel || "BASICO").toUpperCase()
      setSelectedCourseLevel(nivel)
      const parsed = parseTurmaString(editingUser?.turma, currentYear)
      const baseFromNivel = COURSE_LEVEL_BASE_MAP[nivel] || ""
      setTurmaBase(parsed.base || baseFromNivel)
      setTurmaAno(parsed.ano || (baseFromNivel ? String(currentYear) : ""))
    }
  }, [showModal, editingUser, currentYear])

const handleCourseLevelChange = (value) => {
  const normalized = value.toUpperCase()
  setSelectedCourseLevel(normalized)
  const nextBase = COURSE_LEVEL_BASE_MAP[normalized] || ""
  setTurmaBase(nextBase)
  setTurmaAno((prev) => {
    if (nextBase) {
      return prev && prev.trim() ? prev : String(currentYear)
    }
    return ""
  })
}

  const loadUsers = async () => {
    const data = await getUsers()
    const sanitized = data.map((user) => {
      const { base, ano } = parseTurmaString(user.turma, currentYear)
      const turmaLabel = buildTurmaLabel(base, ano)
      return {
        ...user,
        turma: turmaLabel || null,
        courseLevel: (user.courseLevel || user.course_level || "").toUpperCase(),
      }
    })
    setUsers(sanitized)
  }

  const applyFilters = () => {
    let filtered = [...users]

    if (searchTerm) {
      filtered = filtered.filter(
        (u) =>
          u.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
          u.email.toLowerCase().includes(searchTerm.toLowerCase()),
      )
    }

    if (filterPerfil !== "todos") {
      filtered = filtered.filter((u) => u.perfil === filterPerfil)
    }

    if (filterTurma !== "todos") {
      filtered = filtered.filter((u) => u.turma === filterTurma)
    }

    if (filterCourseLevel !== "todos") {
      filtered = filtered.filter((u) => (u.courseLevel || "").toUpperCase() === filterCourseLevel)
    }

    setFilteredUsers(filtered)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const formData = new FormData(e.target)
    const senhaForm = formData.get("senha")
    const isEditing = Boolean(editingUser?.id)

    const sanitizedBase = normalizeBaseLabel(turmaBase)
    const sanitizedAno = (turmaAno || "").trim()
    const turmaValue = buildTurmaLabel(sanitizedBase, sanitizedAno) || null

    const userData = {
      id: editingUser?.id,
      nome: formData.get("nome"),
      email: formData.get("email"),
      senha: senhaForm ? senhaForm : isEditing ? undefined : "senha123",
      perfil: formData.get("perfil"),
      turma: turmaValue,
      cpf: formData.get("cpf"),
      telefone: formData.get("telefone"),
      dataCadastro: editingUser?.dataCadastro || new Date().toISOString().split("T")[0],
      courseLevel: selectedCourseLevel,
    }

    const savedUser = await saveUser(userData)
    await loadUsers()

    if (savedUser?.id && typeof window !== "undefined") {
      try {
        const storedRaw = window.localStorage?.getItem("user")
        if (storedRaw) {
          const storedUser = JSON.parse(storedRaw)
          if (storedUser?.id === savedUser.id) {
            const nextCourseLevel = String(
              savedUser.courseLevel || savedUser.course_level || storedUser.courseLevel || "",
            )
              .trim()
              .toUpperCase()

            const updatedUser = {
              ...storedUser,
              nome: savedUser.nome ?? storedUser.nome,
              email: savedUser.email ?? storedUser.email,
              perfil: savedUser.perfil ?? storedUser.perfil,
              turma: savedUser.turma ?? storedUser.turma ?? null,
              status: savedUser.status ?? storedUser.status,
              courseLevel: nextCourseLevel || storedUser.courseLevel || null,
            }

            window.localStorage.setItem("user", JSON.stringify(updatedUser))
            window.dispatchEvent(new CustomEvent("cfpc:user-updated", { detail: updatedUser }))
          }
        }
      } catch (error) {
        console.warn("[admin-usuarios] Falha ao sincronizar usuario logado:", error)
      }
    }

    setShowModal(false)
    setEditingUser(null)
    setTurmaBase("")
    setTurmaAno(String(currentYear))
  }

  const handleDelete = async (userId) => {
    if (confirm("Tem certeza que deseja excluir este usuário?")) {
      await deleteUser(userId)
      await loadUsers()
    }
  }

  const handleEdit = (user) => {
    setEditingUser(user)
    setShowModal(true)
    setSelectedCourseLevel((user.courseLevel || "BASICO").toUpperCase())
  }

  const handleNew = () => {
    setEditingUser(null)
    setShowModal(true)
    setTurmaBase("")
    setTurmaAno(String(currentYear))
    setSelectedCourseLevel("BASICO")
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Gestão de Usuários</h2>
          <p className="text-gray-600 mt-1">Gerencie alunos, professores e administradores</p>
        </div>
        <button
          onClick={handleNew}
          className="px-6 py-3 bg-[#0e7490] hover:bg-[#0e7490]/90 text-white rounded-lg font-medium transition-all shadow-soft"
        >
          + Novo Usuário
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-xl shadow-soft">
          <p className="text-gray-600 text-sm">Total de Usuários</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{users.length}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-soft">
          <p className="text-gray-600 text-sm">Alunos</p>
          <p className="text-3xl font-bold text-[#0e7490] mt-2">{users.filter((u) => u.perfil === "aluno").length}</p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-soft">
          <p className="text-gray-600 text-sm">Professores</p>
          <p className="text-3xl font-bold text-[#f59e0b] mt-2">
            {users.filter((u) => u.perfil === "professor").length}
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl shadow-soft">
          <p className="text-gray-600 text-sm">Administradores</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{users.filter((u) => u.perfil === "admin").length}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-6 rounded-xl shadow-soft">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Buscar</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Nome ou email..."
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Perfil</label>
            <select
              value={filterPerfil}
              onChange={(e) => setFilterPerfil(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
            >
              <option value="todos">Todos</option>
              <option value="aluno">Aluno</option>
              <option value="professor">Professor</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Turma</label>
            <select
              value={filterTurma}
              onChange={(e) => setFilterTurma(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
            >
              <option value="todos">Todas</option>
              {uniqueTurmas.map((turma) => (
                <option key={turma} value={turma}>
                  {turma}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Modalidade</label>
            <select
              value={filterCourseLevel}
              onChange={(e) => setFilterCourseLevel(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
            >
              <option value="todos">Todas</option>
              {COURSE_LEVEL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl shadow-soft overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Nome</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Email</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Perfil</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Modalidade</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Turma</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">CPF</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Telefone</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 text-sm text-gray-900">{user.nome}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{user.email}</td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${
                        user.perfil === "admin"
                          ? "bg-gray-100 text-gray-800"
                          : user.perfil === "professor"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-teal-100 text-teal-800"
                      }`}
                    >
                      {user.perfil}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">{COURSE_LEVEL_LABELS[user.courseLevel] || "-"}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{user.turma || "-"}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{user.cpf || "-"}</td>
                  <td className="px-6 py-4 text-sm text-gray-600">{user.telefone || "-"}</td>
                  <td className="px-6 py-4 text-right space-x-2">
                    <button
                      onClick={() => handleEdit(user)}
                      className="px-3 py-1 bg-[#0e7490] hover:bg-[#0e7490]/90 text-white rounded text-xs font-medium transition-all"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => handleDelete(user.id)}
                      className="px-3 py-1 bg-red-500 hover:bg-red-600 text-white rounded text-xs font-medium transition-all"
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-xl font-bold text-gray-900">{editingUser ? "Editar Usuário" : "Novo Usuário"}</h3>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Nome Completo *</label>
                  <input
                    type="text"
                    name="nome"
                    defaultValue={editingUser?.nome}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email *</label>
                  <input
                    type="email"
                    name="email"
                    defaultValue={editingUser?.email}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Senha {editingUser && "(deixe em branco para manter)"}
                  </label>
                  <input
                    type="password"
                    name="senha"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Perfil *</label>
                  <select
                    name="perfil"
                    defaultValue={editingUser?.perfil || "aluno"}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                  >
                    <option value="aluno">Aluno</option>
                    <option value="professor">Professor</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Modalidade *</label>
                  <select
                    value={selectedCourseLevel}
                    onChange={(e) => handleCourseLevelChange(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus-border-transparent"
                  >
                    {COURSE_LEVEL_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Turma</label>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <select
                      value={turmaBase}
                      onChange={(e) => {
                        const value = normalizeBaseLabel(e.target.value)
                        setTurmaBase(value)
                        if (value && !turmaAno) {
                          setTurmaAno(String(currentYear))
                        }
                        if (!value) {
                          setTurmaAno("")
                        }
                      }}
                      className="w-full sm:w-1/2 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                    >
                      <option value="">Sem turma</option>
                      {selectedBaseLabel && (
                        <option key={selectedBaseLabel} value={selectedBaseLabel}>
                          {selectedBaseLabel}
                        </option>
                      )}
                    </select>
                    <input
                      type="number"
                      min={currentYear - 1}
                      max={currentYear + 5}
                      value={turmaAno}
                      onChange={(e) => setTurmaAno(e.target.value)}
                      disabled={!turmaBase}
                      className="w-full sm:w-1/4 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent disabled:bg-gray-100"
                      placeholder="Ano"
                      list="anos-sugeridos"
                    />
                    <datalist id="anos-sugeridos">
                      {availableYears.map((year) => (
                        <option key={year} value={year} />
                      ))}
                    </datalist>
                    <button
                      type="button"
                      onClick={() => setTurmaAno(String(currentYear))}
                      className="inline-flex items-center justify-center px-4 py-2 rounded-lg border border-[#0e7490] text-[#0e7490] hover:bg-[#0e7490]/10 transition-all"
                      disabled={!turmaBase}
                    >
                      Ano atual
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-2">Ex.: Básico 2026</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">CPF</label>
                  <input
                    type="text"
                    name="cpf"
                    defaultValue={editingUser?.cpf}
                    placeholder="000.000.000-00"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Telefone</label>
                  <input
                    type="text"
                    name="telefone"
                    defaultValue={editingUser?.telefone}
                    placeholder="(00) 00000-0000"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  className="flex-1 px-6 py-3 bg-[#0e7490] hover:bg-[#0e7490]/90 text-white rounded-lg font-medium transition-all"
                >
                  Salvar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false)
                    setEditingUser(null)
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
