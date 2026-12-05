import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const artifactPaths = ['openapi', 'types/api.d.ts']

const status = execFileSync('git', ['status', '--porcelain', '--', ...artifactPaths], {
  cwd: projectRoot,
  encoding: 'utf8',
})

if (status.trim() !== '') {
  console.error('Артефакты контракта расходятся с TypeSpec:')
  console.error(status.trimEnd())
  console.error('\nВыполните `pnpm contract:build` и закоммитьте изменения.')
  process.exit(1)
}

console.log('contract:check: артефакты контракта совпадают с TypeSpec')
