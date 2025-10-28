"use client"

import { useEffect, useMemo, useState } from "react"
import {
  getAdminModules,
  listCourses,
  createModule,
  updateModule,
  deleteModule,
  createLesson,
  updateLesson,
  deleteLesson,
  createMaterial,
  updateMaterial,
  deleteMaterial,
  uploadMaterialFile,
} from "../../lib/api"
import { isReleased, formatDate } from "../../lib/dates"

const LESSON_TYPES = [
  { value: "youtube", label: "YouTube" },
  { value: "drive", label: "Google Drive" },
  { value: "manual", label: "Arquivo / Manual" },
]

const MATERIAL_TYPES = ["Apostila", "Slides", "Link", "Vídeo", "PDF", "Outros"]

const defaultModuleForm = (overrides = {}) => ({
  id: null,
  titulo: "",
  releaseAt: "",
  status: "Rascunho",
  avaliacaoUrl: "",
  minGrade: "",
  orderIndex: 0,
  ...overrides,
})

const defaultLessonForm = (module) => ({
  id: null,
  titulo: "",
  tipo: "youtube",
  ref: "",
  durationMinutes: "",
  orderIndex: module?.aulas?.length ? module.aulas.length + 1 : 0,
})

const defaultMaterialForm = () => ({
  id: null,
  titulo: "",
  tipo: "Apostila",
  url: "",
})

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/

const isValidUrl = (value) => {
  try {
    const url = new URL(value)
    return Boolean(url.protocol === "http:" || url.protocol === "https:")
  } catch {
    return false
  }
}

function validateLessonForm(form) {
  const ref = (form.ref || "").trim()
  if (!ref) {
    return "Informe a referência da aula."
  }

  if (form.tipo === "youtube") {
    if (YOUTUBE_ID_REGEX.test(ref)) return null
    if (!isValidUrl(ref) || (!ref.includes("youtube.com") && !ref.includes("youtu.be"))) {
      return "Use um link ou ID válido do YouTube."
    }
  }

  if (form.tipo === "drive") {
    if (ref.includes("drive.google.com")) return null
    if (/^[a-zA-Z0-9_-]{10,}$/.test(ref)) return null
    return "Informe o link de compartilhamento ou o ID do arquivo no Google Drive."
  }

  if (form.tipo === "manual") {
    if (ref.startsWith("/media/") || isValidUrl(ref)) return null
    return "Use o link gerado pelo upload ou uma URL pública (http/https)."
  }

  return null
}

function validateMaterialForm(form) {
  const url = (form.url || "").trim()
  if (!url) {
    return "Informe o link do material ou envie um arquivo."
  }
  if (url.startsWith("/media/") || isValidUrl(url)) {
    return null
  }
  return "Use uma URL válida (http/https) ou o link gerado pelo upload."
}

function sanitizeLessonReferenceForType(tipo, ref) {
  const message = validateLessonForm({ tipo, ref })
  return message ? "" : ref
}

export default function AdminCursos() {
  const [modules, setModules] = useState([])
  const [courseInfo, setCourseInfo] = useState({ cursoId: null, titulo: "" })
  const [courses, setCourses] = useState([])
  const [selectedCourseId, setSelectedCourseId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [showModuleModal, setShowModuleModal] = useState(false)
  const [moduleForm, setModuleForm] = useState(defaultModuleForm())

  const [lessonModal, setLessonModal] = useState({ open: false, module: null })
  const [lessonForm, setLessonForm] = useState(defaultLessonForm())
  const [uploadingLesson, setUploadingLesson] = useState(false)

  const [materialModal, setMaterialModal] = useState({ open: false, module: null })
  const [materialForm, setMaterialForm] = useState(defaultMaterialForm())
  const [uploadingMaterial, setUploadingMaterial] = useState(false)

  useEffect(() => {
    loadCourses()
  }, [])

  useEffect(() => {
    if (selectedCourseId) {
      loadModules(selectedCourseId)
    }
  }, [selectedCourseId])

  const loadCourses = async () => {
    try {
      const data = await listCourses()
      setCourses(data)
      if (data.length) {
        setSelectedCourseId((prev) => prev || data[0].id)
      }
    } catch (err) {
      setError(err.message || "Falha ao carregar cursos.")
    }
  }

  const loadModules = async (courseIdParam) => {
    const targetCourseId = courseIdParam || selectedCourseId || courses[0]?.id
    if (!targetCourseId) return

    try {
      setLoading(true)
      setError("")
      const data = await getAdminModules(targetCourseId)
      setModules(data.modulos)
      setCourseInfo({ cursoId: String(targetCourseId), titulo: data.titulo, descricao: data.descricao })
    } catch (err) {
      setError(err.message || "Falha ao carregar módulos.")
    } finally {
      setLoading(false)
    }
  }

  const stats = useMemo(() => ({
    total: modules.length,
    publicados: modules.filter((m) => m.status === "Publicado").length,
    rascunhos: modules.filter((m) => m.status !== "Publicado").length,
    liberados: modules.filter((m) => m.status === "Publicado" && isReleased(m.releaseAt)).length,
  }), [modules])

  const closeModuleModal = () => {
    setShowModuleModal(false)
    setModuleForm(defaultModuleForm())
  }

  const openModuleModal = (module = null) => {
    if (module) {
      setModuleForm(
        defaultModuleForm({
          id: module.id,
          titulo: module.titulo,
          releaseAt: module.releaseAt || "",
          status: module.status || "Rascunho",
          avaliacaoUrl: module.avaliacaoUrl || "",
          minGrade: module.minGrade ?? "",
          orderIndex: module.orderIndex ?? 0,
        }),
      )
    } else {
      setModuleForm(
        defaultModuleForm({
          orderIndex: modules.length ? modules[modules.length - 1].orderIndex + 1 : 0,
          status: "Rascunho",
        }),
      )
    }
    setShowModuleModal(true)
  }

  const handleModuleField = (field, value) => {
    setModuleForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleModuleSubmit = async (event) => {
    event.preventDefault()
  try {
      const status = String(moduleForm.status || "").toUpperCase().trim()
      const payload = {
        ...moduleForm,
        status: status === "PUBLICADO" || status === "PUBLICADA" ? "Publicado" : "Rascunho",
        minGrade: moduleForm.minGrade === "" ? null : Number(moduleForm.minGrade),
        orderIndex: Number(moduleForm.orderIndex || 0),
      }

      let updatedModules = []
      if (moduleForm.id) {
        updatedModules = await updateModule(moduleForm.id, payload)
      } else {
        const courseId = selectedCourseId || courseInfo.cursoId || "1"
        updatedModules = await createModule(courseId, payload)
      }

      setModules(updatedModules)
      closeModuleModal()
    } catch (err) {
      alert(err.message || "Não foi possível salvar o módulo.")
    }
  }

  const handleDeleteModule = async (moduleId) => {
    if (!confirm("Tem certeza que deseja excluir este módulo?")) return
    try {
      const updatedModules = await deleteModule(moduleId)
      setModules(updatedModules)
    } catch (err) {
      alert(err.message || "Não foi possível remover o módulo.")
    }
  }

  const replaceModuleInState = (updatedModule) => {
    if (!updatedModule) return
    setModules((prev) => prev.map((module) => (module.id === updatedModule.id ? updatedModule : module)))
  }

  const openLessonModal = (module, lesson = null) => {
    setLessonModal({ open: true, module })
    if (lesson) {
      setLessonForm({
        id: lesson.id,
        titulo: lesson.titulo,
        tipo: lesson.tipo || "youtube",
        ref: lesson.ref || "",
        durationMinutes: lesson.duracaoSeg ? Math.round(Number(lesson.duracaoSeg) / 60) : "",
        orderIndex: lesson.orderIndex ?? 0,
      })
    } else {
      setLessonForm(defaultLessonForm(module))
    }
  }

  const closeLessonModal = () => {
    setLessonModal({ open: false, module: null })
    setLessonForm(defaultLessonForm())
    setUploadingLesson(false)
  }

  const handleLessonSubmit = async (event) => {
    event.preventDefault()
    if (!lessonModal.module) return

    const durationMinutes = Number(lessonForm.durationMinutes || 0)
    const duracaoSeg = durationMinutes > 0 ? Math.round(durationMinutes * 60) : 0

    const payload = {
      titulo: lessonForm.titulo,
      tipo: lessonForm.tipo,
      ref: lessonForm.ref,
      duracaoSeg,
      orderIndex: Number(lessonForm.orderIndex || 0),
    }

    const validationMessage = validateLessonForm(payload)
    if (validationMessage) {
      alert(validationMessage)
      return
    }

    try {
      const updatedModule = lessonForm.id
        ? await updateLesson(lessonForm.id, payload)
        : await createLesson(lessonModal.module.id, payload)

      replaceModuleInState(updatedModule)
      closeLessonModal()
    } catch (err) {
      alert(err.message || "Não foi possível salvar a aula.")
    }
  }

  const handleDeleteLesson = async (lessonId) => {
    if (!confirm("Deseja remover esta aula?")) return
    try {
      const updatedModule = await deleteLesson(lessonId)
      replaceModuleInState(updatedModule)
    } catch (err) {
      alert(err.message || "Não foi possível remover a aula.")
    }
  }

  const openMaterialModal = (module, material = null) => {
    setMaterialModal({ open: true, module })
    if (material) {
      setMaterialForm({
        id: material.id,
        titulo: material.titulo,
        tipo: material.tipo || "Apostila",
        url: material.url || "",
      })
    } else {
      setMaterialForm(defaultMaterialForm())
    }
  }

  const closeMaterialModal = () => {
    setMaterialModal({ open: false, module: null })
    setMaterialForm(defaultMaterialForm())
    setUploadingMaterial(false)
  }

  const handleMaterialSubmit = async (event) => {
    event.preventDefault()
    if (!materialModal.module) return

    const payload = {
      titulo: materialForm.titulo,
      tipo: materialForm.tipo,
      url: materialForm.url,
    }

    const validationMessage = validateMaterialForm(payload)
    if (validationMessage) {
      alert(validationMessage)
      return
    }

    try {
      const updatedModule = materialForm.id
        ? await updateMaterial(materialForm.id, payload)
        : await createMaterial(materialModal.module.id, payload)

      replaceModuleInState(updatedModule)
      closeMaterialModal()
    } catch (err) {
      alert(err.message || "Não foi possível salvar o material.")
    }
  }

  const handleDeleteMaterial = async (materialId) => {
    if (!confirm("Deseja remover este material?")) return
    try {
      const updatedModule = await deleteMaterial(materialId)
      replaceModuleInState(updatedModule)
    } catch (err) {
      alert(err.message || "Não foi possível remover o material.")
    }
  }

  const handleMaterialUpload = async (file) => {
    if (!materialModal.module || !file) return
    try {
      setUploadingMaterial(true)
      const result = await uploadMaterialFile(materialModal.module.id, file)
      setMaterialForm((prev) => ({ ...prev, url: result.url }))
    } catch (err) {
      alert(err.message || "Erro no upload do arquivo.")
    } finally {
      setUploadingMaterial(false)
    }
  }

  const handleLessonUpload = async (file) => {
    if (!lessonModal.module || !file) return
    try {
      setUploadingLesson(true)
      const result = await uploadMaterialFile(lessonModal.module.id, file)
      setLessonForm((prev) => ({ ...prev, ref: result.url }))
    } catch (err) {
      alert(err.message || "Erro no upload do vídeo.")
    } finally {
      setUploadingLesson(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-gray-900">Gestão de Cursos e Módulos</h2>
          <div className="flex items-center gap-3 text-sm text-gray-700">
            <span>Curso:</span>
            <select
              value={selectedCourseId || ""}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.titulo}
                </option>
              ))}
            </select>
          </div>
          {courseInfo.descricao && <p className="text-xs text-gray-500">{courseInfo.descricao}</p>}
        </div>
        <button
          onClick={() => openModuleModal(null)}
          className="px-6 py-3 bg-[#0e7490] hover:bg-[#0e7490]/90 text-white rounded-lg font-medium transition-all shadow-soft"
        >
          + Novo Módulo
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard title="Total de Módulos" value={stats.total} />
        <StatCard title="Publicados" value={stats.publicados} color="text-green-600" />
        <StatCard title="Rascunhos" value={stats.rascunhos} color="text-gray-500" />
        <StatCard title="Liberados" value={stats.liberados} color="text-[#0e7490]" />
      </div>

      {loading && <p className="text-sm text-gray-500">Carregando módulos...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && !modules.length && <p className="text-sm text-gray-500">Nenhum módulo cadastrado até o momento.</p>}

      <div className="space-y-4">
        {modules.map((module) => (
          <div key={module.id} className="bg-white rounded-xl shadow-soft p-6 space-y-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-3">
                  <h3 className="text-lg font-bold text-gray-900">{module.titulo}</h3>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      module.status === "Publicado" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"
                    }`}
                  >
                    {module.status}
                  </span>
                  {module.status === "Publicado" && (
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${
                        isReleased(module.releaseAt) ? "bg-blue-100 text-blue-800" : "bg-yellow-100 text-yellow-800"
                      }`}
                    >
                      {isReleased(module.releaseAt) ? "Liberado" : "Agendado"}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm text-gray-600">
                  <div>
                    <span className="font-medium">Liberação:</span> {formatDate(module.releaseAt)}
                  </div>
                  <div>
                    <span className="font-medium">Ordem:</span> {module.orderIndex}
                  </div>
                  <div>
                    <span className="font-medium">Aulas:</span> {module.aulas?.length || 0}
                  </div>
                  <div>
                    <span className="font-medium">Materiais:</span> {module.materiais?.length || 0}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => openModuleModal(module)}
                  className="px-4 py-2 bg-[#0e7490] hover:bg-[#0e7490]/90 text-white rounded-lg text-sm font-medium transition-all"
                >
                  Editar
                </button>
                <button
                  onClick={() => handleDeleteModule(module.id)}
                  className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-medium transition-all"
                >
                  Excluir
                </button>
              </div>
            </div>

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-gray-900">Aulas</h4>
                <button
                  onClick={() => openLessonModal(module)}
                  className="text-xs font-medium text-[#0e7490] hover:text-[#0c5f75]"
                >
                  + Nova aula
                </button>
              </div>
              <div className="space-y-2">
                {(module.aulas || []).length === 0 && <p className="text-xs text-gray-500">Nenhuma aula cadastrada.</p>}
                {module.aulas?.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex flex-col gap-2 rounded-lg border border-gray-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-gray-900">
                        {lesson.orderIndex}. {lesson.titulo}
                      </p>
                      <p className="text-xs text-gray-500">
                        Tipo: <span className="capitalize">{lesson.tipo}</span> • Ref: {lesson.ref || "-"}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => openLessonModal(module, lesson)}
                        className="px-3 py-1 text-xs rounded bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => handleDeleteLesson(lesson.id)}
                        className="px-3 py-1 text-xs rounded bg-red-500 hover:bg-red-600 text-white font-medium"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-gray-900">Materiais</h4>
                <button
                  onClick={() => openMaterialModal(module)}
                  className="text-xs font-medium text-[#0e7490] hover:text-[#0c5f75]"
                >
                  + Novo material
                </button>
              </div>
              <div className="space-y-2">
                {(module.materiais || []).length === 0 && <p className="text-xs text-gray-500">Nenhum material cadastrado.</p>}
                {module.materiais?.map((material) => (
                  <div
                    key={material.id}
                    className="flex flex-col gap-2 rounded-lg border border-gray-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-gray-900">{material.titulo}</p>
                      <a
                        href={material.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-[#0e7490] hover:text-[#0c5f75] break-all"
                      >
                        {material.url}
                      </a>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => openMaterialModal(module, material)}
                        className="px-3 py-1 text-xs rounded bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => handleDeleteMaterial(material.id)}
                        className="px-3 py-1 text-xs rounded bg-red-500 hover:bg-red-600 text-white font-medium"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        ))}
      </div>

      {showModuleModal && (
        <Modal onClose={closeModuleModal} title={moduleForm.id ? "Editar módulo" : "Novo módulo"}>
          <form onSubmit={handleModuleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Título *</label>
              <input
                type="text"
                value={moduleForm.titulo}
                onChange={(e) => handleModuleField("titulo", e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Data de liberação *</label>
                <input
                  type="date"
                  value={moduleForm.releaseAt}
                  onChange={(e) => handleModuleField("releaseAt", e.target.value)}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Status *</label>
                <select
                  value={moduleForm.status}
                  onChange={(e) => handleModuleField("status", e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                >
                  <option value="Rascunho">Rascunho</option>
                  <option value="Publicado">Publicado</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Ordem *</label>
                <input
                  type="number"
                  value={moduleForm.orderIndex}
                  onChange={(e) => handleModuleField("orderIndex", e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Nota mínima</label>
                <input
                  type="number"
                  step="0.1"
                  value={moduleForm.minGrade}
                  onChange={(e) => handleModuleField("minGrade", e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Link da avaliação</label>
              <input
                type="url"
                value={moduleForm.avaliacaoUrl}
                onChange={(e) => handleModuleField("avaliacaoUrl", e.target.value)}
                placeholder="https://forms.gle/..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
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
                onClick={closeModuleModal}
                className="flex-1 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all"
              >
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}

      {lessonModal.open && (
        <Modal onClose={closeLessonModal} title={lessonForm.id ? "Editar aula" : "Nova aula"}>
          <form onSubmit={handleLessonSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Título *</label>
              <input
                type="text"
                value={lessonForm.titulo}
                onChange={(e) => setLessonForm((prev) => ({ ...prev, titulo: e.target.value }))}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Tipo *</label>
                <select
                  value={lessonForm.tipo}
                  onChange={(e) => {
                    const value = e.target.value
                    setLessonForm((prev) => ({
                      ...prev,
                      tipo: value,
                      ref: sanitizeLessonReferenceForType(value, prev.ref),
                    }))
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                >
                  {LESSON_TYPES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Ordem</label>
                <input
                  type="number"
                  value={lessonForm.orderIndex}
                  onChange={(e) => setLessonForm((prev) => ({ ...prev, orderIndex: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Referência (URL ou ID) *</label>
              <input
                type="text"
                value={lessonForm.ref}
                onChange={(e) => setLessonForm((prev) => ({ ...prev, ref: e.target.value }))}
                required
                placeholder="Ex.: https://youtu.be/..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
              {lessonForm.tipo === "manual" && (
                <div className="flex items-center gap-3 mt-2">
                  <label className="text-xs text-gray-500">ou envie um arquivo</label>
                  <input
                    type="file"
                    accept="video/*"
                    disabled={uploadingLesson}
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        handleLessonUpload(file)
                      }
                    }}
                    className="text-xs"
                  />
                  {uploadingLesson && <span className="text-xs text-gray-500">Enviando...</span>}
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Duração (minutos)</label>
              <input
                type="number"
                value={lessonForm.durationMinutes}
                onChange={(e) => setLessonForm((prev) => ({ ...prev, durationMinutes: e.target.value }))}
                min="0"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
            </div>
            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                className="flex-1 px-6 py-3 bg-[#0e7490] hover:bg-[#0e7490]/90 text-white rounded-lg font-medium transition-all"
              >
                Salvar aula
              </button>
              <button
                type="button"
                onClick={closeLessonModal}
                className="flex-1 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all"
              >
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}

      {materialModal.open && (
        <Modal onClose={closeMaterialModal} title={materialForm.id ? "Editar material" : "Novo material"}>
          <form onSubmit={handleMaterialSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Título *</label>
              <input
                type="text"
                value={materialForm.titulo}
                onChange={(e) => setMaterialForm((prev) => ({ ...prev, titulo: e.target.value }))}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Tipo</label>
              <select
                value={materialForm.tipo}
                onChange={(e) => setMaterialForm((prev) => ({ ...prev, tipo: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              >
                {MATERIAL_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Link do material *</label>
              <input
                type="url"
                value={materialForm.url}
                onChange={(e) => setMaterialForm((prev) => ({ ...prev, url: e.target.value }))}
                placeholder="https://..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
              <div className="flex items-center gap-3">
                <label className="text-xs text-gray-500">ou envie um arquivo</label>
                <input
                  type="file"
                  accept=".pdf,.mp4,.ppt,.pptx,.doc,.docx,.zip,.rar"
                  disabled={uploadingMaterial}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) {
                      handleMaterialUpload(file)
                    }
                  }}
                  className="text-xs"
                />
                {uploadingMaterial && <span className="text-xs text-gray-500">Enviando...</span>}
              </div>
            </div>
            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                className="flex-1 px-6 py-3 bg-[#0e7490] hover:bg-[#0e7490]/90 text-white rounded-lg font-medium transition-all"
              >
                Salvar material
              </button>
              <button
                type="button"
                onClick={closeMaterialModal}
                className="flex-1 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-all"
              >
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}

function StatCard({ title, value, color = "" }) {
  return (
    <div className="bg-white p-6 rounded-xl shadow-soft">
      <p className="text-gray-600 text-sm">{title}</p>
      <p className={`text-3xl font-bold mt-2 ${color}`}>{value}</p>
    </div>
  )
}

function Modal({ children, onClose, title }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          <button
            onClick={onClose}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Fechar
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}
