import ForgotPasswordDialog from "./ForgotPasswordDialog"
"use client"

import { useState } from "react"
import { Eye, EyeOff } from "lucide-react"

export default function Login({ onLogin, branding }) {
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [mostrarRecuperacao, setMostrarRecuperacao] = useState(false)

  const cursoLogo = branding?.logo || "/assets/logos/cfpc-logo.svg"
  const cursoLabel = branding?.label || "CFPC"

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErro("")
    setCarregando(true)

    try {
      const resultado = await onLogin(email.trim(), senha)
      if (!resultado?.ok) {
        setErro(resultado?.message || "Email ou senha incorretos")
      }
    } catch (error) {
      setErro(error?.message || "Não foi possível autenticar. Tente novamente.")
    } finally {
      setCarregando(false)
    }
  }

  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-[#0e7490] to-[#0c5f75] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo e Título */}
        <div className="text-center mb-8 space-y-3">
          <img
            src="/assets/logos/ad-belem-campinas.png"
            alt="AD Belém - Campinas"
            className="mx-auto h-16 w-auto drop-shadow-md"
            loading="lazy"
          />
          <div className="bg-white/90 backdrop-blur rounded-2xl shadow-lg px-6 py-4 inline-flex items-center gap-4">
            <img src={cursoLogo} alt={cursoLabel} className="h-10 w-auto object-contain" loading="lazy" />
            <div className="text-left">
              <p className="text-sm text-slate-500 uppercase tracking-wide">Curso CFPC</p>
              <p className="text-base font-semibold text-slate-700">Formação de Professores de Criança</p>
            </div>
          </div>
        </div>

        {/* Card de Login */}
        <div className="bg-white/95 backdrop-blur rounded-2xl shadow-xl p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">Entrar na Plataforma</h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent transition-all"
                placeholder="seu@email.com"
              />
            </div>

            <div>
              <label htmlFor="senha" className="block text-sm font-medium text-gray-700 mb-2">
                Senha
              </label>
              <div className="relative">
                <input
                  id="senha"
                  type={mostrarSenha ? "text" : "password"}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  required
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent transition-all pr-20"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((prev) => !prev)}
                  className="absolute inset-y-0 right-3 flex items-center justify-center text-[#0e7490] hover:text-[#0c5f75] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0e7490] rounded bg-white/90 p-1"
                  aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                >
                  {mostrarSenha ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <div className="mt-2 text-right">
                <button
                  type="button"
                  onClick={() => setMostrarRecuperacao(true)}
                  className="text-xs text-[#0e7490] hover:text-[#0c5f75]"
                >
                  Esqueceu sua senha?
                </button>
              </div>
            </div>

            {erro && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{erro}</div>
            )}

            <button
              type="submit"
              disabled={carregando}
              className="w-full bg-[#0e7490] text-white py-3 rounded-lg font-semibold hover:bg-[#0c5f75] transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
            >
              {carregando ? "Entrando..." : "Entrar"}
            </button>
          </form>

          {/* Credenciais de Teste */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-600 mb-3 font-semibold">Credenciais de teste:</p>
            <div className="space-y-2 text-xs text-gray-600">
              <div className="bg-gray-50 p-2 rounded">
                <strong>Aluno:</strong> maria@cfpc.org / aluno123
              </div>
              <div className="bg-gray-50 p-2 rounded">
                <strong>Professor:</strong> joao@cfpc.org / prof123
              </div>
              <div className="bg-gray-50 p-2 rounded">
                <strong>Admin:</strong> admin@cfpc.org / admin123
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    {mostrarRecuperacao && (
      <ForgotPasswordDialog
        onClose={() => setMostrarRecuperacao(false)}
        initialEmail={email}
      />
    )}
  </>
  )
}
