import type { Env as EnvDasar } from './auth'

/**
 * Gambar header promo. Kunci R2 selalu baru (tanggal + uuid), tidak pernah ditimpa,
 * jadi cache CDN/Meta tidak mungkin menyajikan gambar lama untuk promo baru.
 */
export interface EnvGambar extends EnvDasar {
  ASET?: R2Bucket
  META_APP_ID?: string
}

// ponytail: domain aset di-hardcode (sama dengan n8n). Pindah ke env kalau domain berganti.
export const DASAR_ASET = 'https://aset.kampungsumberalam.com/'
export const MAKS_BYTE = 5 * 1024 * 1024
const VERSI = 'v21.0'

/** Jenis dari isi file (magic bytes), bukan dari nama atau header kiriman. */
export function jenisAsli(b: Uint8Array): 'image/jpeg' | 'image/png' | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png'
  return null
}

/** Hanya gambar yang kita simpan sendiri di R2 promo/ yang boleh dipakai template & broadcast. */
export function urlAsetSah(url: string): boolean {
  return /^https:\/\/aset\.kampungsumberalam\.com\/promo\/\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}\.(jpg|png)$/.test(url)
}

/** Cek isi lalu simpan ke R2 dengan kunci unik. Balas URL publik atau pesan galat untuk staf. */
export async function simpanGambar(env: EnvGambar, isi: Uint8Array): Promise<{ url: string } | { error: string }> {
  if (!env.ASET) return { error: 'Penyimpanan gambar belum dipasang di server ini.' }
  if (isi.byteLength === 0) return { error: 'File kosong.' }
  if (isi.byteLength > MAKS_BYTE) return { error: 'Gambar maksimal 5 MB.' }
  const jenis = jenisAsli(isi)
  if (!jenis) return { error: 'Gambar harus JPG atau PNG.' }
  const kunci = `promo/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${jenis === 'image/png' ? 'png' : 'jpg'}`
  await env.ASET.put(kunci, isi, {
    httpMetadata: { contentType: jenis, cacheControl: 'public, max-age=31536000, immutable' },
  })
  return { url: DASAR_ASET + kunci }
}

/** App pemilik META_TOKEN: dari env kalau dipasang, kalau tidak ditanya ke Graph (/app). */
async function idApp(env: EnvGambar): Promise<string> {
  if (env.META_APP_ID) return env.META_APP_ID
  const r = await fetch(`https://graph.facebook.com/${VERSI}/app?fields=id`, {
    headers: { Authorization: `Bearer ${env.META_TOKEN}` },
    signal: AbortSignal.timeout(15_000),
  })
  const d = (await r.json().catch(() => ({}))) as { id?: string }
  if (!r.ok || !d.id) throw new Error('Gagal membaca app WhatsApp. Hubungi Mote.')
  return d.id
}

/**
 * Meta tidak menerima URL gambar saat template dibuat, hanya `header_handle` hasil
 * Resumable Upload (buka sesi, lalu kirim byte). Gambar diambil dari R2 kita sendiri.
 */
export async function handleHeader(env: EnvGambar, url: string): Promise<string> {
  if (!urlAsetSah(url) || !env.ASET) throw new Error('Gambar promo tidak dikenali. Unggah ulang gambarnya.')
  const obj = await env.ASET.get(url.slice(DASAR_ASET.length))
  if (!obj) throw new Error('Gambar promo tidak ditemukan. Unggah ulang gambarnya.')
  const isi = new Uint8Array(await obj.arrayBuffer())
  const jenis = jenisAsli(isi)
  if (!jenis) throw new Error('Gambar harus JPG atau PNG.')

  const app = await idApp(env)
  const sesi = await fetch(
    `https://graph.facebook.com/${VERSI}/${app}/uploads?file_length=${isi.byteLength}&file_type=${encodeURIComponent(jenis)}`,
    { method: 'POST', headers: { Authorization: `Bearer ${env.META_TOKEN}` }, signal: AbortSignal.timeout(15_000) },
  )
  const s = (await sesi.json().catch(() => ({}))) as { id?: string }
  if (!sesi.ok || !s.id) throw new Error('WhatsApp menolak membuka unggahan gambar. Coba lagi sebentar.')

  const kirim = await fetch(`https://graph.facebook.com/${VERSI}/${s.id}`, {
    method: 'POST',
    // Langkah kedua Resumable Upload memakai skema OAuth, bukan Bearer.
    headers: { Authorization: `OAuth ${env.META_TOKEN}`, file_offset: '0', 'Content-Type': jenis },
    body: isi,
    signal: AbortSignal.timeout(30_000),
  })
  const h = (await kirim.json().catch(() => ({}))) as { h?: string }
  if (!kirim.ok || !h.h) throw new Error('Gambar gagal dikirim ke WhatsApp. Coba lagi sebentar.')
  return h.h
}
