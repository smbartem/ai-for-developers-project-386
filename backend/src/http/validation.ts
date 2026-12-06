import { AjvCompiler } from '@fastify/ajv-compiler'
import type { FastifyInstance } from 'fastify'

/**
 * HTTP-валидация запросов: компилятор Ajv по частям запроса и маппинг ошибок
 * схемы в контрактный конверт ошибок.
 */

interface FastifyValidationError {
  readonly code?: unknown
  readonly statusCode?: unknown
  readonly validationContext?: unknown
  readonly validation?: readonly { readonly instancePath?: unknown }[]
}

interface AjvCustomOptions {
  readonly coerceTypes: boolean
  readonly removeAdditional: boolean
  readonly useDefaults: boolean
  readonly allErrors: boolean
}

/** Собирает валидатор Fastify с общими флагами и переданными правилами Ajv. */
function createAjvValidator(customOptions: AjvCustomOptions) {
  return AjvCompiler()({}, { customOptions })
}

/** Русские тексты ошибок полей; для `limit`/`offset` они заданы контрактом query. */
function fieldValidationMessage(field: string, context: unknown): string {
  if (context === 'querystring') {
    if (field === 'limit') {
      return 'Укажите целое число от 1 до 200.'
    }

    if (field === 'offset') {
      return 'Укажите целое число не меньше 0.'
    }
  }

  return 'Проверьте значение поля.'
}

export function isRequestValidationError(error: unknown): error is FastifyValidationError {
  if (typeof error !== 'object' || error === null) {
    return false
  }

  const { code, statusCode } = error as FastifyValidationError

  return (
    statusCode === 400 &&
    typeof code === 'string' &&
    (code.startsWith('FST_ERR_CTP_') || code === 'FST_ERR_VALIDATION')
  )
}

/**
 * Переводит ошибку разбора тела или схемы Fastify в карту `details`.
 *
 * Битый JSON не содержит списка полей, поэтому получает ключ `body`.
 */
export function validationDetails(error: FastifyValidationError): Record<string, string> {
  const details: Record<string, string> = {}

  for (const issue of error.validation ?? []) {
    const path = typeof issue.instancePath === 'string' ? issue.instancePath : ''
    const field = path.replace(/^\//, '') || 'body'
    details[field] = fieldValidationMessage(field, error.validationContext)
  }

  if (Object.keys(details).length === 0) {
    details.body = 'Не удалось прочитать тело запроса.'
  }

  return details
}

/**
 * Компилятор с правилами по частям запроса: тело и заголовки строгие,
 * query/params приводят типы и подставляют defaults из OpenAPI.
 */
export function createValidatorCompiler(): Parameters<FastifyInstance['setValidatorCompiler']>[0] {
  const strictValidator = createAjvValidator({
    coerceTypes: false,
    removeAdditional: false,
    useDefaults: false,
    allErrors: true,
  })
  const queryValidator = createAjvValidator({
    coerceTypes: true,
    removeAdditional: false,
    useDefaults: true,
    allErrors: true,
  })

  return ({ schema, httpPart }) =>
    httpPart === 'querystring' || httpPart === 'params'
      ? queryValidator({ schema: schema as Record<string, unknown>, httpPart })
      : strictValidator({ schema: schema as Record<string, unknown>, httpPart })
}
