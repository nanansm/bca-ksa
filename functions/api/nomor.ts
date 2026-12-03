import { json, type Env } from '../_lib/auth'

/**
 * Daftar nomor pengirim, dibaca langsung dari Meta: semua WABA milik BM Kampung Sumber Alam.
 * Nomor ditambah/dihapus di Business Manager ikut berubah sendiri (cache 5 menit, ?refresh=1
 * memaksa baca ulang). Cuma nomor CONNECTED + CLOUD_API yang ditampilkan.
 *
 * ponytail: `bisa_dipakai` hanya true untuk META_PHONE_ID selama workflow n8n masih hardcode
 * satu nomor. Lepas syarat itu setelah n8n menerima phone_id/waba_id dari halaman ini.
 */

// ponytail: BM id tetap (satu klien). Pindah ke env kalau app ini dipakai BM lain.
const BM_ID = '1680380129075725'
const KUNCI = 'cache:meta:nomor:graph'
const TTL = 5 * 60

export interface NomorPengirim {
  phone_id: string
  waba_id: string
  nomor: string
  nama: string
  kualitas: string
  nama_status: string
  bisa_dipakai: boolean
}

interface Graph {
  data?: {
    id: string
    phone_numbers?: {
      data?: {
        id: string
        display_phone_number: string
        verified_name: string
        status: string
        platform_type: string
        quality_rating: string
        name_status: string
      }[]
    }
  }[]
}

export function saring(g: Graph, phoneAktif: string): NomorPengirim[] {
  const hasil: NomorPengirim[] = []
  for (const w of g.data ?? []) {
    for (const p of w.phone_numbers?.data ?? []) {
      if (p.status !== 'CONNECTED' || p.platform_type !== 'CLOUD_API') continue
      hasil.push({
        phone_id: p.id,
        waba_id: w.id,
        nomor: p.display_phone_number,
        nama: p.verified_name,
        kualitas: p.quality_rating,
        nama_status: p.name_status,
        bisa_dipakai: p.id === phoneAktif,
      })
    }
  }
  // Nomor yang bisa dipakai di atas, sisanya urut nomor.
  return hasil.sort((a, b) => Number(b.bisa_dipakai) - Number(a.bisa_dipakai) || a.nomor.localeCompare(b.nomor))
}

/** Gerbang server. ponytail: selama n8n hardcode satu nomor, cuma nomor env yang sah.
 * Fase B: ganti jadi "ada di daftar bacaNomor() dan bisa_dipakai". */
export function nomorSah(phoneId: string, env: Env): boolean {
  return !phoneId || phoneId === env.META_PHONE_ID.trim()
}

/** Cadangan kalau Meta gagal: nomor bawaan tetap tampil supaya broadcast tidak ikut mati. */
export function cadangan(env: Env): NomorPengirim[] {
  return [{
    phone_id: env.META_PHONE_ID.trim(), waba_id: env.META_WABA_ID.trim(), nomor: 'Nomor utama', nama: 'Kampung Sumber Alam Resort',
    kualitas: '', nama_status: 'APPROVED', bisa_dipakai: true,
  }]
}

export async function bacaNomor(env: Env, paksa = false): Promise<NomorPengirim[]> {
  let g: Graph | null = null
  if (!paksa) {
    const c = await env.BC_STATE.get(KUNCI)
    if (c) g = JSON.parse(c) as Graph
  }
  if (!g) {
  const url = new URL(`https://graph.facebook.com/v21.0/${BM_ID}/owned_whatsapp_business_accounts`)
  url.searchParams.set(
    'fields',
    'id,phone_numbers{id,display_phone_number,verified_name,status,platform_type,quality_rating,name_status}',
  )
  url.searchParams.set('limit', '100')
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${env.META_TOKEN}` },
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`Meta balas ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`)
  g = (await res.json()) as Graph
  await env.BC_STATE.put(KUNCI, JSON.stringify(g), { expirationTtl: TTL })
  }
  const daftar = saring(g, env.META_PHONE_ID.trim())
  if (!daftar.some((n) => n.bisa_dipakai)) daftar.unshift(...cadangan(env))
  return daftar
}

export const onRequestGet: PagesFunction<Env> = async ({ env, request }) => {
  const paksa = new URL(request.url).searchParams.get('refresh') === '1'
  try {
    return json({ ok: true, nomor: await bacaNomor(env, paksa) })
  } catch (e) {
    console.error('nomor: Meta gagal, pakai cadangan', e)
    return json({ ok: true, nomor: cadangan(env), cadangan: true })
  }
}
