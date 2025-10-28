"use client"

import { useEffect, useMemo, useState } from "react"
import { ChevronDown, ChevronUp } from "lucide-react"
import { clearSessionLogs, login, getCurrentUser } from "../lib/api"
import { resolveBranding } from "../lib/branding"
import Login from "./components/Login"
import Dashboard from "./pages/Dashboard"
import Aluno from "./pages/Aluno"
import Professor from "./pages/Professor"
import AdminUsuarios from "./pages/AdminUsuarios"
import AdminCursos from "./pages/AdminCursos"
import AdminFinanceiro from "./pages/AdminFinanceiro"
import BrandingStrip from "./components/BrandingStrip"

export default function App() {
  const [usuario, setUsuario] = useState(() => {
    try {
      const storedUser = localStorage.getItem("user")
      return storedUser ? JSON.parse(storedUser) : null
    } catch {
      return null
    }
  })
  const [sessionId, setSessionId] = useState(() => {
    try {
      return localStorage.getItem("sessionId") || null
    } catch {
      return null
    }
  })
  const [activeTab, setActiveTab] = useState("dashboard")
  const [headerCollapsed, setHeaderCollapsed] = useState(false)

  const generateSessionId = () => {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID()
    }
    return `sess-${Date.now()}-${Math.random().toString(16).slice(2)}`
  }

  useEffect(() => {
    async function bootstrapUser() {
      try {
        const token = localStorage.getItem("authToken")
        if (token && !usuario) {
          const me = await getCurrentUser()
          if (me) {
            setUsuario(me)
            localStorage.setItem("user", JSON.stringify(me))
          }
        }
      } catch {
        try {
          localStorage.removeItem("authToken")
        } catch {
          // ignore
        }
      }
    }

    bootstrapUser()
  }, [usuario])

  useEffect(() => {
    if (usuario && !sessionId) {
      const newSession = generateSessionId()
      try {
        localStorage.setItem("sessionId", newSession)
      } catch {
        // ignore storage errors
      }
      setSessionId(newSession)
    }
  }, [usuario, sessionId])

  useEffect(() => {
    const handleUserUpdated = (event) => {
      const updatedUser = event?.detail
      if (!updatedUser || !updatedUser.id) {
        return
      }

      setUsuario((prev) => {
        if (!prev || prev.id !== updatedUser.id) {
          return prev
        }

        try {
          localStorage.setItem("user", JSON.stringify(updatedUser))
        } catch {
          // ignore storage errors
        }

        return { ...prev, ...updatedUser }
      })
    }

    window.addEventListener("cfpc:user-updated", handleUserUpdated)
    return () => {
      window.removeEventListener("cfpc:user-updated", handleUserUpdated)
    }
  }, [])

useEffect(() => {
    if (activeTab !== "aluno" && headerCollapsed) {
      setHeaderCollapsed(false)
    }
  }, [activeTab, headerCollapsed])

  const handleLogin = async (email, senha) => {
    try {
      const response = await login(email, senha)

      if (!response?.token || !response?.user) {
        throw new Error("Credenciais inválidas.")
      }

      try {
        localStorage.setItem("authToken", response.token)
      } catch {
        // ignore storage errors
      }

      const newSession = generateSessionId()
      try {
        localStorage.setItem("sessionId", newSession)
      } catch {
        // ignore storage errors
      }
      setSessionId(newSession)

      setUsuario(response.user)
      localStorage.setItem("user", JSON.stringify(response.user))

      return { ok: true }
    } catch (error) {
      try {
        localStorage.removeItem("authToken")
      } catch {
        // ignore
      }

      return {
        ok: false,
        message: error?.message || "Não foi possível autenticar com as credenciais informadas.",
      }
    }
  }

  const handleLogout = () => {
    const currentSession = sessionId || localStorage.getItem("sessionId")
    if (currentSession) {
      clearSessionLogs(currentSession)
    }

    setUsuario(null)
    setActiveTab("dashboard")
    try {
      localStorage.removeItem("authToken")
    } catch {
      // ignore
    }
    localStorage.removeItem("user")
    localStorage.removeItem("sessionId")
    setSessionId(null)
  }

  const branding = useMemo(() => resolveBranding(usuario), [usuario])

  if (!usuario) {
    return <Login onLogin={handleLogin} branding={branding.primary} />
  }

  const getTabsPorPerfil = () => {
    const todasAbas = [
      { id: "dashboard", label: "Dashboard", perfis: ["aluno", "professor", "admin"] },
      { id: "aluno", label: "Aluno", perfis: ["aluno", "admin"] },
      { id: "professor", label: "Professor", perfis: ["professor", "admin"] },
      { id: "admin-usuarios", label: "Usuários", perfis: ["admin"] },
      { id: "admin-cursos", label: "Cursos", perfis: ["admin"] },
      { id: "admin-financeiro", label: "Financeiro", perfis: ["admin"] },
    ]

    return todasAbas.filter((aba) => aba.perfis.includes(usuario.perfil))
  }

  const tabs = getTabsPorPerfil()
  const accentColor = branding.primary.accent
  const collapseHeader = () => setHeaderCollapsed(true)
  const expandHeader = () => setHeaderCollapsed(false)
  const headerStyle = headerCollapsed
    ? {
        zIndex: 50,
        transform: "translateY(calc(-100% + 56px))",
        boxShadow: "0 18px 48px -24px rgba(15, 23, 42, 0.45)",
        borderBottomColor: "rgba(15,23,42,0.08)",
      }
    : {
        zIndex: 50,
        transform: "translateY(0)",
        boxShadow: "0 22px 65px -35px rgba(15, 23, 42, 0.35)",
        borderBottomColor: "rgba(15,23,42,0.12)",
      }
  const navStyle = headerCollapsed
    ? { opacity: 0, pointerEvents: "none", transform: "translateY(-16px)" }
    : { opacity: 1, pointerEvents: "auto", transform: "translateY(0)" }

  const renderContent = () => {
    switch (activeTab) {
      case "dashboard":
        return <Dashboard onNavigate={setActiveTab} />
      case "aluno":
        return <Aluno />
      case "professor":
        return <Professor currentUser={usuario} onNavigate={setActiveTab} />
      case "admin-usuarios":
        return <AdminUsuarios />
      case "admin-cursos":
        return <AdminCursos />
      case "admin-financeiro":
        return <AdminFinanceiro />
      default:
        return <Dashboard onNavigate={setActiveTab} />
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {headerCollapsed && (
        <button
          onClick={expandHeader}
          className="fixed top-6 right-6 z-[60] flex items-center gap-2 rounded-full border border-white/50 bg-white/85 px-4 py-2 text-sm font-semibold text-slate-600 shadow-[0_14px_30px_rgba(15,23,42,0.25)] backdrop-blur-md transition hover:bg-white"
        >
          <ChevronDown size={16} />
          Mostrar painel
        </button>
      )}

      <header
        className="fixed top-0 left-0 right-0 border-b border-white/60 bg-white/95 backdrop-blur-xl transition-all duration-500"
        style={headerStyle}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div
              className={`transition-all duration-500 ${headerCollapsed ? "scale-95 opacity-80" : "scale-100 opacity-100"}`}
            >
              <BrandingStrip primary={branding.primary} extra={branding.extra} isMaster={branding.isMaster} />
            </div>

            <div className="flex items-center gap-3">
              {!headerCollapsed && (
                <button
                  onClick={collapseHeader}
                  className="hidden lg:flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/90 px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-slate-300 hover:text-slate-800"
                >
                  <ChevronUp size={16} />
                  Modo imersivo
                </button>
              )}

              <div className="flex items-center gap-4 rounded-full bg-slate-50/80 px-4 py-2 shadow-inner">
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-900">{usuario.nome}</p>
                  <p className="text-xs text-slate-500 capitalize">{usuario.perfil}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="rounded-full bg-[#0e7490] px-4 py-2 text-sm font-semibold text-white shadow-md transition hover:bg-[#0c5f75]"
                >
                  Sair
                </button>
              </div>
            </div>
          </div>
        </div>

        <nav
          className="border-t border-white/50 transition-all duration-500"
          style={{ borderTopColor: accentColor, ...navStyle }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex gap-2 overflow-x-auto py-2 flex-wrap md:flex-nowrap">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-6 py-2 rounded-lg font-medium transition-all whitespace-nowrap text-center min-w-[120px] ${
                    activeTab === tab.id
                      ? "text-white shadow-lg"
                      : "bg-white/70 text-slate-700 hover:bg-white"
                  }`}
                  style={
                    activeTab === tab.id
                      ? { backgroundColor: accentColor }
                      : { border: "1px solid rgba(15, 23, 42, 0.08)" }
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </nav>
      </header>

      <main
        className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8"
        style={{
          backgroundColor: `${branding.primary.background}33`,
          paddingTop: headerCollapsed ? "160px" : "320px",
        }}
      >
        {renderContent()}
      </main>

      <footer className="bg-white border-t border-gray-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-gray-600 text-sm">
            © 2026 CFPC – Plataforma de Ensino. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  )
}









