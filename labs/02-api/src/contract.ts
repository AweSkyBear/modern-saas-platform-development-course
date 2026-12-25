// The contract: one file, imported by the server AND the client.
import { z } from 'zod'

export const MonitorInput = z.strictObject({
  name: z.string().trim().min(1).max(80),
  url: z.url({ protocol: /^https$/ }),
  intervalSeconds: z.number().int().min(30).max(3600).default(60),
})
export const Monitor = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  intervalSeconds: z.number(),
  createdAt: z.string(),
})
export const MonitorPage = z.object({ items: z.array(Monitor), nextCursor: z.string().nullable() })
export const Problem = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number(),
  detail: z.string().optional(),
  requestId: z.string().optional(),
  errors: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
})

export type MonitorInput = z.input<typeof MonitorInput>
export type Monitor = z.infer<typeof Monitor>
export type Problem = z.infer<typeof Problem>
