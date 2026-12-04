import type {
  DaftarApi,
  DaftarMulaiBody,
  DashboardApi,
  NomorPengirim,
  HitungResult,
  Maks,
  PermintaanPromoBaru,
  Progres,
  PromoApi,
  PromoBaruApi,
  ResponKirim,
  ResponPengaturan,
  ResponPromoBaru,
} from '../types'

export class ApiError extends Error {
  status: number
  /** Isi balasan JSON server, kalau ada. Dipakai mis. buat baca `run` di balasan 409. */
  data?: unknown
  constructor(message: string, status: number, data?: unknown) {
    super(message)
    this.status = status
    this.data = data
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: 'same-origin',
    headers: init?.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : undefined,
    ...init,
  })

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    /* biarkan null — ditangani di bawah */
  }

  if (!response.ok) {
    const message =
      (payload as { error?: string } | null)?.error || 'Gagal menghubungi server. Coba lagi.'
    throw new ApiError(message, response.status, payload)
  }
  return payload as T
}

export const api = {
  me: () => request<{ loggedIn: boolean }>('/api/me'),
  login: (user: string, pass: string) =>
    request<{ ok: true }>('/api/login', { method: 'POST', body: JSON.stringify({ user, pass }) }),
  logout: () => request<{ ok: true }>('/api/logout', { method: 'POST' }),
  nomor: (paksa = false) =>
    request<{ ok: true; nomor: NomorPengirim[] }>('/api/nomor' + (paksa ? '?refresh=1' : '')),
  promos: (phoneId: string) =>
    request<{ ok: true; promos: PromoApi[] }>('/api/promos?phone_id=' + encodeURIComponent(phoneId)),
  pengaturan: () => request<ResponPengaturan>('/api/pengaturan'),
  hitung: (template: string, label: string, maks: Maks, daftarId: string, phoneId: string) =>
    request<HitungResult>('/api/hitung', {
      method: 'POST',
      body: JSON.stringify({ template, label, maks, daftar_id: daftarId, phone_id: phoneId }),
    }),
  /**
   * Kalau server balas 409 (sudah ada run jalan), error yang dilempar membawa
   * `data.run` (bentuk `Progres`) — pemanggil boleh langsung lompat ke layar
   * progres pakai itu tanpa nge-hit /api/run-aktif lagi.
   */
  kirim: (template: string, label: string, maks: Maks, daftarId: string, phoneId: string) =>
    request<ResponKirim>('/api/kirim', {
      method: 'POST',
      body: JSON.stringify({ template, label, maks, daftar_id: daftarId, phone_id: phoneId, konfirmasi: true }),
    }),
  progress: (runId: string) => request<Progres>(`/api/progress?run=${encodeURIComponent(runId)}`),
  runAktif: () => request<{ ok: true; run: Progres | null }>('/api/run-aktif'),
  dashboard: () => request<DashboardApi>('/api/dashboard'),
  promoBaruList: (phoneId: string) =>
    request<{ ok: true; promos: PromoBaruApi[] }>('/api/promo-baru?phone_id=' + encodeURIComponent(phoneId)),
  promoBaru: (data: PermintaanPromoBaru, phoneId: string) =>
    request<ResponPromoBaru>('/api/promo-baru', { method: 'POST', body: JSON.stringify({ ...data, phone_id: phoneId }) }),
  unggahGambar: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return request<{ ok: true; url: string }>('/api/unggah', { method: 'POST', body: form })
  },
  unggahAlamat: (url: string) =>
    request<{ ok: true; url: string }>('/api/unggah', { method: 'POST', body: JSON.stringify({ url }) }),
  daftarList: () => request<{ ok: true; daftar: DaftarApi[] }>('/api/daftar'),
  daftarMulai: (data: DaftarMulaiBody) =>
    request<{ ok: true; id: string }>('/api/daftar', { method: 'POST', body: JSON.stringify({ aksi: 'mulai', ...data }) }),
  daftarTambah: (id: string, nomor: { nomor: string; nama: string }[]) =>
    request<{ ok: true }>('/api/daftar', { method: 'POST', body: JSON.stringify({ aksi: 'tambah', id, nomor }) }),
  daftarSelesai: (id: string) =>
    request<{ ok: true; jumlah: number }>('/api/daftar', { method: 'POST', body: JSON.stringify({ aksi: 'selesai', id }) }),
  daftarHapus: (id: string) => request<{ ok: true }>(`/api/daftar?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
}
