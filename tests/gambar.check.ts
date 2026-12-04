// Self-check gambar promo. Jalankan: npx tsx tests/gambar.check.ts
import assert from 'node:assert'
import { jenisAsli, urlAsetSah } from '../functions/_lib/gambar'

assert.strictEqual(jenisAsli(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg')
assert.strictEqual(jenisAsli(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d])), 'image/png')
assert.strictEqual(jenisAsli(new TextEncoder().encode('<svg>')), null) // file palsu ganti nama
assert.strictEqual(jenisAsli(new Uint8Array([])), null)

const ok = 'https://aset.kampungsumberalam.com/promo/2026-12-04/0f8e2a1c-1234-4abc-9def-0123456789ab.jpg'
assert.ok(urlAsetSah(ok))
assert.ok(!urlAsetSah(ok.replace('https://aset.', 'https://evil.')))
assert.ok(!urlAsetSah('https://aset.kampungsumberalam.com/promo_akhir_tahun.jpg')) // bukan unggahan
assert.ok(!urlAsetSah(ok + '?x=1'))
assert.ok(!urlAsetSah('https://aset.kampungsumberalam.com/promo/../rahasia.jpg'))
console.log('gambar.check OK')
