import { json, type Env } from '../_lib/auth'

/**
 * Daftar nomor pengirim, dibaca langsung dari Meta: semua WABA milik BM Kampung Sumber Alam.
 * Nomor ditambah/dihapus di Business Manager ikut berubah sendiri (cache 5 menit, ?refresh=1
 * memaksa baca ulang). Cuma nomor CONNECTED + CLOUD_API yang ditampilkan.
 *
 * Semua nomor CONNECTED + CLOUD_API bisa dipakai. n8n menerima phone_id/waba_id dari sini
 * (kosong = nomor bawaan 1055).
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
        bisa_dipakai: true,
      })
    }
  }
  // Nomor utama (1055) paling atas, sisanya urut nomor.
  return hasil.sort((a, b) => Number(b.phone_id === phoneAktif) - Number(a.phone_id === phoneAktif) || a.nomor.localeCompare(b.nomor))
}

/**
 * Gerbang server: phone_id dari browser -> {phone_id, waba_id} yang SAH (ada di BM, tersambung).
 * WABA tidak pernah diambil dari browser. Kosong = nomor bawaan. null = tolak.
 * Kalau Meta gagal dibaca, cuma nomor bawaan yang lolos (jangan kirim dari nomor yang tak terverifikasi).
 */
export async function nomorSah(phoneId: string, env: Env): Promise<{ phone_id: string; waba_id: string } | null> {
  const bawaan = { phone_id: (env.META_PHONE_ID ?? '').trim(), waba_id: (env.META_WABA_ID ?? '').trim() }
  if (!phoneId || phoneId === bawaan.phone_id) return bawaan
  try {
    const n = (await bacaNomor(env)).find((x) => x.phone_id === phoneId && x.bisa_dipakai)
    return n ? { phone_id: n.phone_id, waba_id: n.waba_id } : null
  } catch {
    return null
  }
}

/** Untuk handler: baca ?phone_id= / body.phone_id, balas 400 kalau tidak sah. */
export async function nomorDariUrl(request: Request, env: Env) {
  const p = (new URL(request.url).searchParams.get('phone_id') ?? '').trim()
  if (p && !/^[0-9]{5,25}$/.test(p)) return null
  return nomorSah(p, env)
}

/** Cadangan kalau Meta gagal: nomor bawaan tetap tampil supaya broadcast tidak ikut mati. */
export function cadangan(env: Env): NomorPengirim[] {
  return [{
    phone_id: (env.META_PHONE_ID ?? '').trim(), waba_id: (env.META_WABA_ID ?? '').trim(), nomor: 'Nomor utama', nama: 'Kampung Sumber Alam Resort',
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
  const daftar = saring(g, (env.META_PHONE_ID ?? '').trim())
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
