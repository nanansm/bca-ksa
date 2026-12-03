// Self-check gerbang nomor. Jalankan: npx tsx tests/nomor.check.ts
import assert from 'node:assert'
import { nomorSah, saring } from '../functions/api/nomor'

const g = { data: [
  { id: 'w1', phone_numbers: { data: [{ id: '1391092364097913', display_phone_number: '+62 851-1144-6122', verified_name: 'KSA', status: 'CONNECTED', platform_type: 'CLOUD_API', quality_rating: 'UNKNOWN', name_status: 'PENDING_REVIEW' }] } },
  { id: 'w2', phone_numbers: { data: [
    { id: '744890928718664', display_phone_number: '+62 811-1055-7838', verified_name: 'KSA Resort', status: 'CONNECTED', platform_type: 'CLOUD_API', quality_rating: 'GREEN', name_status: 'APPROVED' },
    { id: '9', display_phone_number: '+62 811-1211-7838', verified_name: 'Lama', status: 'CONNECTED', platform_type: 'ON_PREMISE', quality_rating: 'GREEN', name_status: 'APPROVED' },
  ] } },
] }

// on-premise dibuang, 1055 di atas, semua tersambung bisa dipakai
const d = saring(g, '744890928718664')
assert.deepStrictEqual(d.map((n) => [n.phone_id, n.waba_id, n.bisa_dipakai]), [['744890928718664', 'w2', true], ['1391092364097913', 'w1', true]])

const kv = new Map<string, string>([['cache:meta:nomor:graph', JSON.stringify(g)]])
const env = {
  META_PHONE_ID: '744890928718664 ', META_WABA_ID: '1322073749294194', META_TOKEN: 'x',
  BC_STATE: { get: async (k: string) => kv.get(k) ?? null, put: async () => {} },
} as never

;(async () => {
  assert.deepStrictEqual(await nomorSah('', env), { phone_id: '744890928718664', waba_id: '1322073749294194' })
  assert.deepStrictEqual(await nomorSah('1391092364097913', env), { phone_id: '1391092364097913', waba_id: 'w1' })
  assert.strictEqual(await nomorSah('9', env), null) // on-premise ditolak
  assert.strictEqual(await nomorSah('123456', env), null) // tidak ada di BM
  console.log('nomor.check ok')
})()
