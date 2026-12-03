// Self-check gerbang nomor. Jalankan: npx tsx tests/nomor.check.ts
import assert from 'node:assert'
import { nomorSah, saring } from '../functions/api/nomor'

const env = { META_PHONE_ID: '744890928718664' } as never
assert(nomorSah('', env))
assert(nomorSah('744890928718664', env))
assert(!nomorSah('1391092364097913', env))

const g = { data: [
  { id: 'w1', phone_numbers: { data: [{ id: '1391092364097913', display_phone_number: '+62 851-1144-6122', verified_name: 'KSA', status: 'CONNECTED', platform_type: 'CLOUD_API', quality_rating: 'UNKNOWN', name_status: 'PENDING_REVIEW' }] } },
  { id: 'w2', phone_numbers: { data: [
    { id: '744890928718664', display_phone_number: '+62 811-1055-7838', verified_name: 'KSA Resort', status: 'CONNECTED', platform_type: 'CLOUD_API', quality_rating: 'GREEN', name_status: 'APPROVED' },
    { id: '9', display_phone_number: '+62 811-1211-7838', verified_name: 'Lama', status: 'CONNECTED', platform_type: 'ON_PREMISE', quality_rating: 'GREEN', name_status: 'APPROVED' },
  ] } },
] }
const d = saring(g, '744890928718664')
assert.deepStrictEqual(d.map((n) => [n.phone_id, n.bisa_dipakai]), [['744890928718664', true], ['1391092364097913', false]])
console.log('nomor.check ok')
