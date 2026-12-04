import { json } from '../_lib/auth'
import { MAKS_BYTE, simpanGambar, type EnvGambar } from '../_lib/gambar'

/**
 * POST /api/unggah -- wajib login (dijaga _middleware.ts).
 * Dua cara: multipart `file` dari HP/laptop, atau JSON `{ url }` untuk gambar yang sudah
 * ada di internet. Keduanya disalin ke R2 kita, jadi Meta dan tamu selalu membaca
 * dari aset.kampungsumberalam.com.
 */
export const onRequestPost: PagesFunction<EnvGambar> = async ({ request, env }) => {
  let isi: Uint8Array
  if ((request.headers.get('content-type') ?? '').includes('application/json')) {
    const { url } = (await request.json().catch(() => ({}))) as { url?: unknown }
    const alamat = String(url ?? '').trim()
    if (!alamat.startsWith('https://')) return json({ error: 'Alamat gambar harus diawali https://' }, { status: 400 })
    let r: Response
    try {
      r = await fetch(alamat, { redirect: 'follow', signal: AbortSignal.timeout(15_000) })
    } catch {
      return json({ error: 'Gambar di alamat itu tidak bisa diambil.' }, { status: 400 })
    }
    if (!r.ok) return json({ error: 'Gambar di alamat itu tidak bisa diambil.' }, { status: 400 })
    if (Number(r.headers.get('content-length') ?? 0) > MAKS_BYTE) return json({ error: 'Gambar maksimal 5 MB.' }, { status: 400 })
    isi = new Uint8Array(await r.arrayBuffer())
  } else {
    let form: FormData
    try {
      form = await request.formData()
    } catch {
      return json({ error: 'Permintaan tidak terbaca.' }, { status: 400 })
    }
    const berkas = form.get('file')
    if (!(berkas instanceof File)) return json({ error: 'Pilih file gambar dulu.' }, { status: 400 })
    if (berkas.size > MAKS_BYTE) return json({ error: 'Gambar maksimal 5 MB.' }, { status: 400 })
    isi = new Uint8Array(await berkas.arrayBuffer())
  }

  const hasil = await simpanGambar(env, isi)
  if ('error' in hasil) return json(hasil, { status: hasil.error.includes('belum dipasang') ? 503 : 400 })
  return json({ ok: true, url: hasil.url })
}
