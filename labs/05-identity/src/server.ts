import { serve } from '@hono/node-server'
import { createApp } from './app.ts'

const port = Number(process.env.PORT ?? 3000)
const app = createApp({ sendEmail: (to, token) => console.log(`[email to ${to}] accept with token: ${token}`) })
serve({ fetch: app.fetch, port }, () => console.log(`Identity lab on http://localhost:${port}`))
