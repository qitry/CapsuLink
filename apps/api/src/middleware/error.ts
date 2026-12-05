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
          message: 'Invalid request',
          details: error.issues,
        },
      },
      400,
    )
  }

  console.error('Unhandled Worker error', error)
  return context.json(
    {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
    },
    500,
  )
}
