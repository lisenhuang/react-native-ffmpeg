const { test } = require('node:test')
const assert = require('node:assert/strict')
const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { createRequire } = require('node:module')
const { createHash } = require('node:crypto')

// Exercise the installed CLI so a missing or stale postinstall patch fails here.
const fromCli = createRequire(require.resolve('@expo/cli/package.json'))
const tar = fromCli('tar')
const { extractLocalNpmTarballAsync } = fromCli('./build/src/utils/npm.js')

test('Expo extracts an npm template with tar 8', async t => {
  const root = mkdtempSync(join(tmpdir(), 'expo-tar-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'package')
  const cwd = join(root, 'output')
  const file = join(root, 'template.tgz')
  const binary = Buffer.from([0, 255, 1, 128])
  mkdirSync(source)
  writeFileSync(join(source, 'gitignore'), 'node_modules')
  writeFileSync(join(source, 'HelloWorld.txt'), 'HelloWorld 雪')
  writeFileSync(join(source, 'image.png'), binary)
  await tar.create({ cwd: root, file, gzip: true }, ['package'])

  const checksum = await extractLocalNpmTarballAsync(file, {
    cwd,
    name: 'Example',
    checksumAlgorithm: 'sha256'
  })
  assert.equal(readFileSync(join(cwd, '.gitignore'), 'utf8'), 'node_modules')
  assert.deepEqual(readFileSync(join(cwd, 'image.png')), binary)
  assert.equal(readFileSync(join(cwd, 'Example.txt'), 'utf8'), 'HelloWorld 雪')
  assert.equal(checksum, createHash('sha256').update(readFileSync(file)).digest('hex'))
})
