const BRANDING_BY_LEVEL = {
  BASICO: {
    id: "BASICO",
    label: "Básico",
    logo: "/assets/logos/modalidade-basico.png",
    accent: "#facc15",
    background: "#fef3c7",
  },
  AVANCADO: {
    id: "AVANCADO",
    label: "Avançado",
    logo: "/assets/logos/modalidade-avancado.png",
    accent: "#38bdf8",
    background: "#e0f2fe",
  },
  EXTENSIVO: {
    id: "EXTENSIVO",
    label: "Extensivo",
    logo: "/assets/logos/modalidade-extensivo.png",
    accent: "#34d399",
    background: "#d1fae5",
  },
  LIBRAS: {
    id: "LIBRAS",
    label: "Libras",
    logo: "/assets/logos/modalidade-libras.png",
    accent: "#f87171",
    background: "#fee2e2",
  },
}

const DEFAULT_BRANDING = {
  id: "DEFAULT",
  label: "CFPC",
  logo: "/assets/logos/cfpc-logo.png",
  accent: "#0e7490",
  background: "#e0f2fe",
}

const MASTER_PROFILES = new Set(["admin"])

export function resolveBranding(user) {
  if (!user) {
    return {
      primary: DEFAULT_BRANDING,
      extra: [],
      isMaster: false,
    }
  }

  const level = (user.courseLevel || "").toUpperCase()
  const primary = BRANDING_BY_LEVEL[level] || DEFAULT_BRANDING
  const isMaster = MASTER_PROFILES.has(user.perfil)

  const extra = isMaster
    ? Object.values(BRANDING_BY_LEVEL).filter((item) => item.id !== primary.id)
    : []

  return { primary, extra, isMaster }
}

export { BRANDING_BY_LEVEL, DEFAULT_BRANDING }
