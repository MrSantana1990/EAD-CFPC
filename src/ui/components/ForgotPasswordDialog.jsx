import { useEffect, useMemo, useState } from "react"
import { requestPasswordReset, resetPassword } from "../../lib/api"

const MIN_PASSWORD_LENGTH = 6

export default function ForgotPasswordDialog({ onClose, initialEmail = "" }) {
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState(initialEmail)
  const [token, setToken] = useState("")
  const [novaSenha, setNovaSenha] = useState("")
  const [confirmacaoSenha, setConfirmacaoSenha] = useState("")
  const [mensagem, setMensagem] = useState("")
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)
  const [sucesso, setSucesso] = useState("")
  const [debugToken, setDebugToken] = useState("")

  useEffect(() => {
    setEmail(initialEmail || "")
  }, [initialEmail])

  useEffect(() => {
    if (!carregando && sucesso) {
      const timer = setTimeout(() => {
        handleFechar()
      }, 3200)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [carregando, sucesso])

  const debugAviso = useMemo(() => {
    if (!debugToken) return null
    return (
      <div className="mt-3 rounded-lg border border-dashed border-amber-400 bg-amber-50 px-4 py-3 text-xs text-amber-700">
        Ambiente de testes: o token de redefinição foi gerado automaticamente. Copie-o ou mantenha-o preenchido
        abaixo para concluir a troca de senha.
      </div>
    )
  }, [debugToken])

  const handleFechar = () => {
    setStep(1)
    setToken("")
    setNovaSenha("")
    setConfirmacaoSenha("")
    setMensagem("")
    setErro("")
    setSucesso("")
    setCarregando(false)
    setDebugToken("")
    onClose?.()
  }

  const handleSolicitar = async (evento) => {
    evento.preventDefault()
    setErro("")
    setMensagem("")
    setCarregando(true)

    try {
      const resposta = await requestPasswordReset(email)
      const texto = resposta?.message || "Se o email estiver cadastrado, enviamos as instruções por email."
      setMensagem(texto)
      if (resposta?.debugToken) {
        setDebugToken(resposta.debugToken)
        setToken(resposta.debugToken)
      } else {
        setToken("")
      }
      setStep(2)
    } catch (error) {
      setErro(error?.message || "Não foi possível enviar a solicitação agora. Tente novamente em instantes.")
    } finally {
      setCarregando(false)
    }
  }

  const handleRedefinir = async (evento) => {
    evento.preventDefault()
    setErro("")
    setSucesso("")
    setCarregando(true)

    const trimmedToken = token.trim()
    if (!trimmedToken) {
      setCarregando(false)
      return setErro("Informe o código recebido para redefinir a senha.")
    }

    if (!novaSenha || novaSenha.length < MIN_PASSWORD_LENGTH) {
      setCarregando(false)
      return setErro(`A nova senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`)
    }

    if (novaSenha !== confirmacaoSenha) {
      setCarregando(false)
      return setErro("A confirmação precisa ser igual à nova senha.")
    }

    try {
      const resposta = await resetPassword(trimmedToken, novaSenha)
      setSucesso(resposta?.message || "Senha redefinida com sucesso! Você já pode entrar com a nova credencial.")
    } catch (error) {
      const fallback = error?.details?.error || error?.message
      setErro(fallback || "Não foi possível redefinir a senha agora. Solicite um novo link.")
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-slate-900/70 px-4 py-6">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-600">Recuperar acesso</p>
            <h2 className="text-lg font-bold text-slate-900">
              {step === 1 ? "Vamos localizar sua conta" : "Defina uma nova senha"}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleFechar}
            className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fechar modal"
          >
            <span className="text-lg font-semibold leading-none">&times;</span>
          </button>
        </div>

        <div className="px-6 py-5">
          {step === 1 ? (
            <form className="space-y-5" onSubmit={handleSolicitar}>
              <p className="text-sm text-slate-600">
                Informe o email cadastrado. Vamos enviar um código temporário para redefinir a sua senha.
              </p>

              <div>
                <label htmlFor="reset-email" className="mb-2 block text-sm font-medium text-slate-700">
                  Email cadastrado
                </label>
                <input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={(evento) => setEmail(evento.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm shadow-sm transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/40"
                  placeholder="nome@cfpc.org"
                  autoFocus
                />
              </div>

              {erro && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</div>}

              {mensagem && (
                <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-700">{mensagem}</div>
              )}

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleFechar}
                  className="text-sm font-medium text-slate-500 transition hover:text-slate-700"
                >
                  Voltar ao login
                </button>
                <button
                  type="submit"
                  disabled={carregando}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {carregando ? "Enviando..." : "Enviar instruções"}
                </button>
              </div>
            </form>
          ) : (
            <form className="space-y-5" onSubmit={handleRedefinir}>
              <p className="text-sm text-slate-600">
                Cole o código recebido e escolha uma nova senha. Se o código expirar, solicite outro.
              </p>

              <div>
                <label htmlFor="reset-token" className="mb-2 block text-sm font-medium text-slate-700">
                  Código de redefinição
                </label>
                <input
                  id="reset-token"
                  type="text"
                  value={token}
                  onChange={(evento) => setToken(evento.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm shadow-sm transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/40"
                  placeholder="Cole aqui o código recebido"
                  required
                />
                {debugAviso}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="reset-password" className="mb-2 block text-sm font-medium text-slate-700">
                    Nova senha
                  </label>
                  <input
                    id="reset-password"
                    type="password"
                    value={novaSenha}
                    onChange={(evento) => setNovaSenha(evento.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm shadow-sm transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/40"
                    placeholder="Mínimo de 6 caracteres"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reset-password-confirm" className="mb-2 block text-sm font-medium text-slate-700">
                    Confirmar nova senha
                  </label>
                  <input
                    id="reset-password-confirm"
                    type="password"
                    value={confirmacaoSenha}
                    onChange={(evento) => setConfirmacaoSenha(evento.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm shadow-sm transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/40"
                    placeholder="Repita a nova senha"
                    required
                  />
                </div>
              </div>

              {erro && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</div>}

              {sucesso && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                  {sucesso}
                </div>
              )}

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1)
                    setErro("")
                    setMensagem("")
                    setSucesso("")
                  }}
                  className="text-sm font-medium text-slate-500 transition hover:text-slate-700"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  disabled={carregando || Boolean(sucesso)}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {sucesso ? "Senha atualizada" : carregando ? "Atualizando..." : "Redefinir senha"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
