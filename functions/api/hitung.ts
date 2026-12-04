import { json } from '../_lib/auth'
import { gambarPromo, type Env } from '../_lib/db'
import { callN8n } from '../_lib/n8n'
import { bacaPermintaan } from '../_lib/permintaan'
import { nomorSah } from './nomor'

/** Hitungan kering: tidak ada satu pesan pun yang dikirim. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const permintaan = await bacaPermintaan(request)
  if ('error' in permintaan) return json({ error: permintaan.error }, { status: 400 })

  try {
    const pengirim = await nomorSah(permintaan.phone_id, env)
    if (!pengirim) return json({ error: 'Nomor pengirim tidak ada di daftar WhatsApp KSA.' }, { status: 400 })
    const data = await callN8n(env, 'ksa-bc-run', { ...permintaan, ...pengirim, mode: 'DRY', gambar_url: await gambarPromo(env, permintaan.template) })
    return json(data)
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'Gagal menghitung.' },
      { status: 502 },
    )
  }
}
