// AsyncLocalStorage carries request context (who, which tenant) through every await, so log lines
// deep inside your code are automatically tagged. Think React context, for a request.
import { AsyncLocalStorage } from 'node:async_hooks'

export interface RequestContext { requestId: string; orgId?: string; route?: string }
export const context = new AsyncLocalStorage<RequestContext>()

type Level = 'info' | 'warn' | 'error'
export type Sink = (line: string) => void
const SECRET = /pass(word)?|token|secret|authorization|cookie/i

export function createLogger(sink: Sink = console.log) {
  const write = (level: Level, msg: string, fields: Record<string, unknown> = {}) => {
    const safe = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, SECRET.test(k) ? '[redacted]' : v]))
    sink(JSON.stringify({ time: new Date().toISOString(), level, msg, ...context.getStore(), ...safe }))
  }
  return {
    info: (msg: string, f?: Record<string, unknown>) => write('info', msg, f),
    warn: (msg: string, f?: Record<string, unknown>) => write('warn', msg, f),
    error: (msg: string, f?: Record<string, unknown>) => write('error', msg, f),
  }
}
export type Logger = ReturnType<typeof createLogger>
