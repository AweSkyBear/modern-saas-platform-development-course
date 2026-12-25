import { serve } from '@hono/node-server'
import { createEdge } from './edge.ts'
import { createOrigin } from './origin.ts'

const port = Number(process.env.PORT ?? 3000)
const { origin } = createOrigin()
const edge = createEdge({ origin, customDomains: new Map([['status.acme.example', 'acme']]) })

serve({ fetch: edge.fetch, port }, () => {
  console.log(`Edge listening on http://localhost:${port}`)
  console.log(`Try: curl -i -H "Host: acme.beaconstatus.example" localhost:${port}/`)
})
