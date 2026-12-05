import { Hono } from 'hono'
import type { AppConfig } from '../env'

export function configRoute(config: AppConfig) {
  const route = new Hono()

  route.get('/', (context) =>
    context.json({
      publicBaseUrl: config.publicBaseUrl,
      maxUploadBytes: config.maxUploadBytes,
      maxUrlLength: config.maxUrlLength,
      defaultCodeLength: config.defaultCodeLength,
      htmlScriptsEnabled: config.htmlScriptsEnabled,
    }),
  )

  return route
}
