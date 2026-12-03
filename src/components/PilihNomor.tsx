import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import type { NomorPengirim } from '../types'

const LABEL_KUALITAS: Record<string, string> = {
  GREEN: 'Kualitas baik',
  YELLOW: 'Kualitas sedang',
  RED: 'Kualitas rendah',
}

/** Dropdown nomor pengirim. Isinya dibaca dari Meta, bukan daftar tetap. */
export default function PilihNomor({
  nilai,
  onPilih,
  onSesiHabis,
}: {
  nilai: NomorPengirim | null
  onPilih: (n: NomorPengirim) => void
  onSesiHabis: () => void
}) {
  const [daftar, setDaftar] = useState<NomorPengirim[] | null>(null)
  const [error, setError] = useState('')
  const [memuat, setMemuat] = useState(false)

  function muat(paksa = false) {
    setMemuat(true)
    setError('')
    api
      .nomor(paksa)
      .then((r) => {
        setDaftar(r.nomor)
        const tetap = nilai && r.nomor.find((n) => n.phone_id === nilai.phone_id && n.bisa_dipakai)
        if (!tetap) {
          const pertama = r.nomor.find((n) => n.bisa_dipakai)
          if (pertama) onPilih(pertama)
        }
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 401) return onSesiHabis()
        setError(err instanceof Error ? err.message : 'Gagal memuat nomor.')
      })
      .finally(() => setMemuat(false))
  }

  // eslint-disable-next-line
  useEffect(() => muat(), [])

  const dipilih = daftar?.find((n) => n.phone_id === nilai?.phone_id)

  return (
    <div className="card mb-4 p-4">
      <div className="mb-1.5 flex items-center justify-between">
        <label htmlFor="nomor-pengirim" className="text-sm font-medium text-slate-700">
          Kirim dari nomor
        </label>
        <button
          type="button"
          onClick={() => muat(true)}
          disabled={memuat}
          className="text-xs font-medium text-slate-500 underline underline-offset-2 disabled:opacity-40"
        >
          {memuat ? 'Memuat…' : 'Perbarui daftar'}
        </button>
      </div>

      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      ) : (
        <select
          id="nomor-pengirim"
          value={nilai?.phone_id ?? ''}
          disabled={!daftar}
          onChange={(e) => {
            const n = daftar?.find((x) => x.phone_id === e.target.value)
            if (n) onPilih(n)
          }}
          className="w-full truncate rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 outline-none focus:border-brand-400 focus:bg-white"
        >
          {!daftar && <option value="">Memuat nomor…</option>}
          {daftar?.map((n) => (
            <option key={n.phone_id} value={n.phone_id} disabled={!n.bisa_dipakai}>
              {n.bisa_dipakai ? '' : '(segera) '}
              {n.nomor} · {n.nama}
            </option>
          ))}
        </select>
      )}

      {dipilih && (
        <p className="mt-1.5 text-xs text-slate-600">
          <span className="font-medium">{dipilih.nama}</span> · {LABEL_KUALITAS[dipilih.kualitas] ?? 'Kualitas belum ada'}
          {dipilih.nama_status === 'APPROVED' ? '' : ' · nama masih diperiksa WhatsApp'}
        </p>
      )}
      {daftar?.some((n) => !n.bisa_dipakai) && (
        <p className="mt-1 text-xs text-slate-400">Nomor bertanda "segera" belum bisa dipakai kirim.</p>
      )}
    </div>
  )
}
