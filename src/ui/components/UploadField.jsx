"use client"

export default function UploadField({ label, accept, onUpload, disabled }) {
  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Criar blobUrl para simular upload
    const blobUrl = URL.createObjectURL(file)
    const metadata = {
      nome: file.name,
      url: blobUrl,
      enviadoEm: new Date().toISOString(),
      tamanho: file.size,
      tipo: file.type,
    }

    onUpload?.(metadata)
  }

  return (
    <div>
      {label && <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>}
      <input
        type="file"
        accept={accept}
        onChange={handleFileChange}
        disabled={disabled}
        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0e7490] focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
      />
    </div>
  )
}
