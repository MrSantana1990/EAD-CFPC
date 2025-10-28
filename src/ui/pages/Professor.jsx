"use client"

import { useState } from "react"

export default function Professor({ currentUser = {}, onNavigate }) {
  const isAdmin = currentUser?.perfil === "admin"
  const [videoTitle, setVideoTitle] = useState("")
  const [videoFile, setVideoFile] = useState(null)
  const [materialFile, setMaterialFile] = useState(null)
  const [quizTitle, setQuizTitle] = useState("")
  const [quizLink, setQuizLink] = useState("")

  const handlePublishContent = (e) => {
    e.preventDefault()
    alert("Conteúdo publicado com sucesso! (Simulado)")
    setVideoTitle("")
    setVideoFile(null)
    setMaterialFile(null)
  }

  const handleSaveQuiz = (e) => {
    e.preventDefault()
    alert("Avaliação salva com sucesso! (Simulado)")
    setQuizTitle("")
    setQuizLink("")
  }

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-gray-900">Área do Professor</h2>

      <div className={`rounded-2xl p-4 ${isAdmin ? "bg-emerald-50 border border-emerald-100 text-emerald-800" : "bg-blue-50 border border-blue-100 text-blue-800"}`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm">
            {isAdmin
              ? "Como administrador, utilize a aba Cursos para cadastrar ou editar módulos, vídeos e materiais. Esta tela serve como referência rápida para professores."
              : "O cadastro real de vídeos, materiais e módulos é realizado pela equipe administrativa. Use esta área para organizar suas aulas, planejar avaliações e acompanhar o conteúdo disponibilizado para os alunos."}
          </p>
          {isAdmin && typeof onNavigate === "function" && (
            <button
              type="button"
              onClick={() => onNavigate("admin-cursos")}
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#0e7490] text-white text-sm font-medium hover:bg-[#0c5f75] transition-all"
            >
              Ir para Cursos
            </button>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Upload de Vídeo/Material */}
        <div className="bg-white rounded-2xl shadow-soft p-6 space-y-4">
          <h3 className="text-xl font-bold text-gray-900">Upload de Vídeo/Material</h3>

          <form onSubmit={handlePublishContent} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Título do Conteúdo</label>
              <input
                type="text"
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                placeholder="Ex: Módulo 4 – Psicologia Infantil"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Vídeo da Aula</label>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => setVideoFile(e.target.files[0])}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Material de Apoio (PDF)</label>
              <input
                type="file"
                accept=".pdf"
                onChange={(e) => setMaterialFile(e.target.files[0])}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#0e7490] text-white px-4 py-3 rounded-lg font-medium hover:bg-[#0e7490]/90 transition-colors"
            >
              📤 Publicar (Simulado)
            </button>
          </form>
        </div>

        {/* Criar Avaliação */}
        <div className="bg-white rounded-2xl shadow-soft p-6 space-y-4">
          <h3 className="text-xl font-bold text-gray-900">Criar Avaliação</h3>

          <form onSubmit={handleSaveQuiz} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Título da Avaliação</label>
              <input
                type="text"
                value={quizTitle}
                onChange={(e) => setQuizTitle(e.target.value)}
                placeholder="Ex: Avaliação Módulo 4"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Link do Google Forms</label>
              <input
                type="url"
                value={quizLink}
                onChange={(e) => setQuizLink(e.target.value)}
                placeholder="https://forms.gle/..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent"
              />
            </div>

            <div className="bg-blue-50 rounded-lg p-4">
              <p className="text-sm text-blue-800">
                💡 <strong>Dica:</strong> Combine com o administrador a data de liberação das avaliações para que os
                alunos recebam o link no momento certo.
              </p>
            </div>

            <button
              type="submit"
              className="w-full bg-[#f59e0b] text-white px-4 py-3 rounded-lg font-medium hover:bg-[#f59e0b]/90 transition-colors"
            >
              💾 Salvar (Simulado)
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
