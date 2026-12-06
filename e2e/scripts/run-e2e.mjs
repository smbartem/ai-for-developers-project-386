import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
const tempDir = fileURLToPath(new URL('../.tmp', import.meta.url))
const playwrightBin = join(repoRoot, 'node_modules', '.bin', 'playwright')
const playwrightConfig = join(repoRoot, 'e2e', 'playwright.config.ts')

function cleanTempDir() {
  rmSync(tempDir, { recursive: true, force: true })
}

// Временная база создаётся сервером заново на каждый прогон и удаляется после.
cleanTempDir()

const child = spawn(
  playwrightBin,
  ['test', '--config', playwrightConfig, ...process.argv.slice(2)],
  {
    cwd: repoRoot,
    env: process.env,
    stdio: 'inherit',
  },
)

let closed = false

function finish(code, signal) {
  if (closed) {
    return
  }

  closed = true
  cleanTempDir()

  if (signal !== null) {
    process.kill(process.pid, signal)
    return
  }

  process.exit(code ?? 1)
}

child.on('exit', finish)
child.on('error', (error) => {
  console.error(error)
  finish(1, null)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    child.kill(signal)
    finish(1, null)
  })
}
