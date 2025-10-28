import { memo } from "react"

function BrandingStrip({ primary, extra = [], isMaster = false }) {
  const secondaryItems = isMaster ? extra : []

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
      <div className="flex items-center gap-3">
        <img src="/assets/logos/ad-belem-campinas.png" alt="AD Belém - Campinas" className="h-14 w-auto object-contain" />
        <img src="/assets/logos/cfpc-logo.png" alt="CFPC" className="h-12 w-auto object-contain" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200">
          <img src={primary.logo} alt={primary.label} className="h-6 w-auto object-contain" />
          {primary.label}
        </span>

        {secondaryItems.map((item) => (
          <span
            key={item.id}
            className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs text-slate-500 shadow-sm ring-1 ring-slate-200"
          >
            <img src={item.logo} alt={item.label} className="h-6 w-auto object-contain" />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  )
}

export default memo(BrandingStrip)
