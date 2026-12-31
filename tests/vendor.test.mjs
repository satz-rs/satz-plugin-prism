import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'

const { files } = JSON.parse(readFileSync('provenance/upstream-inputs.json', 'utf8'))

test('every bundled upstream file has a recorded origin', () => {
  const vendor = readdirSync('vendor').map(name => 'vendor/' + name)
  assert.deepEqual(files.map(file => file.path).sort(), vendor.sort())
})

for (const { path, size, sha256 } of files) {
  test(path, () => {
    const bytes = readFileSync(path)
    assert.equal(bytes.length, size)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256)
  })
}
