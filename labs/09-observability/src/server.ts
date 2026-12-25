import { serve } from '@hono/node-server'
import { createApp } from './app.ts'

const port = Number(process.env.PORT ?? 3000)
serve({ fetch: createApp().fetch, port }, () => console.log(`Try http://localhost:${port}/monitors/1, /boom and /metrics`))
