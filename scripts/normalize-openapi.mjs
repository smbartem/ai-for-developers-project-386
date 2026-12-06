import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const artifactPath = path.join(projectRoot, 'openapi', 'booking.openapi.json')

/**
 * TypeSpec seals models with `additionalProperties: { not: {} }`, which is
 * equivalent to `false` but makes `openapi-typescript` add an unknown index
 * signature. Normalize the generated document to the OpenAPI 3.0 boolean
 * spelling so `openapi-typescript` emits sealed types without index signatures.
 */
function isNeverSchema(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === 1 &&
    value.not !== null &&
    typeof value.not === 'object' &&
    !Array.isArray(value.not) &&
    Object.keys(value.not).length === 0
  )
}

function normalizeAdditionalProperties(value) {
  if (Array.isArray(value)) {
    for (const item of value) {
      normalizeAdditionalProperties(item)
    }
    return 0
  }

  if (value === null || typeof value !== 'object') {
    return 0
  }

  let replaced = 0
  for (const [key, child] of Object.entries(value)) {
    if (key === 'additionalProperties' && isNeverSchema(child)) {
      value[key] = false
      replaced += 1
    } else {
      replaced += normalizeAdditionalProperties(child)
    }
  }
  return replaced
}

const source = await readFile(artifactPath, 'utf8')
const document = JSON.parse(source)
const replaced = normalizeAdditionalProperties(document)

await writeFile(artifactPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8')
console.log(`normalize-openapi: ${replaced} additionalProperties → false`)
