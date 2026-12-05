import type { ErrorHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { ZodError } from 'zod'
import { ApiError } from '../lib/errors'

export const errorHandler: ErrorHandler = (error, context) => {
  if (error instanceof ApiError) {
    return context.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details === undefined ? {} : { details: error.details }),
        },
      },
      error.status,
    )
  }

  if (error instanceof HTTPException) {
    return error.getResponse()
  }

  if (error instanceof ZodError) {
    return context.json(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: '请求参数不合法',
          details: error.issues,
        },
      },
      400,
    )
  }

  console.error('Unhandled API error', error)
  return context.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: '服务器内部错误',
      },
    },
    500,
  )
}
