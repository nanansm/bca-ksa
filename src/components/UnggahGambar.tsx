import { useRef, useState, type ChangeEvent } from 'react'
import { api, ApiError } from '../lib/api'

/**
 * Pola sama dengan CRM Rancabango: staf pilih file dari HP/laptop. Alamat manual
 * disediakan untuk gambar yang sudah ada di internet; server menyalinnya ke
 * aset.kampungsumberalam.com dengan nama unik, jadi gambar lama tidak pernah tertimpa.
 */
export default function UnggahGambar({
  nilai,
  onUbah,
  onSesiHabis,
}: {
  nilai: string
  onUbah: (url: string) => void
  onSesiHabis: () => void
}) {
  const [mengunggah, setMengunggah] = useState(false)
  const [galat, setGalat] = useState('')
  const [manual, setManual] = useState(false)
  const [alamat, setAlamat] = useState('')
  const inputFile = useRef<HTMLInputElement>(null)

  async function jalankan(kerja: () => Promise<{ url: string }>) {
    setGalat('')
    setMengunggah(true)
    try {
      onUbah((await kerja()).url)
      setAlamat('')
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return onSesiHabis()
      setGalat(err instanceof Error ? err.message : 'Gambar gagal diunggah.')
    } finally {
      setMengunggah(false)
      if (inputFile.current) inputFile.current.value = ''
    }
  }

  function pilih(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) return setGalat('Gambar maksimal 5 MB.')
    jalankan(() => api.unggahGambar(file))
  }

  return (
    <div className="space-y-2">
      <label htmlFor="gambar" className="block text-sm font-medium text-slate-700">
        Gambar promo (boleh kosong)
      </label>
      <input
        ref={inputFile}
        id="gambar"
        type="file"
        accept="image/jpeg,image/png"
        onChange={pilih}
        disabled={mengunggah}
        className="w-full text-sm text-slate-500 file:mr-3 file:min-h-[44px] file:rounded-lg file:border-0 file:bg-[#1a3a2a]/10 file:px-4 file:text-sm file:font-medium file:text-[#1a3a2a]"
      />
      <p className="text-xs text-slate-400">JPG atau PNG, maksimal 5 MB. WhatsApp menolak jenis lain.</p>

      {mengunggah && <p className="text-sm text-slate-500">Mengunggah gambar...</p>}
      {galat && <p className="text-sm text-red-700">{galat}</p>}

      {nilai && (
        <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-2">
          <img src={nilai} alt="Gambar promo terpilih" className="h-16 w-16 shrink-0 rounded object-cover" />
          <p className="min-w-0 flex-1 truncate text-xs text-slate-500">{nilai}</p>
          <button type="button" onClick={() => onUbah('')} className="min-h-[44px] shrink-0 px-2 text-xs font-semibold text-red-700">
            Hapus
          </button>
        </div>
      )}

      <button type="button" onClick={() => setManual((m) => !m)} className="text-xs font-medium text-slate-500 underline">
        {manual ? 'Sembunyikan alamat gambar' : 'Punya alamat gambar sendiri?'}
      </button>

      {manual && (
        <div className="flex gap-2">
          <input
            id="gambar-url"
            type="url"
            aria-label="Alamat gambar"
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
            placeholder="https://..."
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-brand-400 focus:bg-white"
          />
          <button
            type="button"
            disabled={mengunggah || !alamat.trim()}
            onClick={() => jalankan(() => api.unggahAlamat(alamat.trim()))}
            className="btn-ghost shrink-0"
          >
            Pakai
          </button>
        </div>
      )}
    </div>
  )
}
