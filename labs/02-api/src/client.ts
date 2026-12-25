// A small typed client built from the contract. It validates responses at the boundary, so a
// breaking API change fails loudly here rather than as "undefined" deep inside a component.
import { Monitor, MonitorPage, Problem } from './contract.ts'
import type { MonitorInput } from './contract.ts'

export class ApiError extends Error {
  readonly problem: Problem
  constructor(problem: Problem) {
    super(problem.title)
    this.problem = problem
  }
}

type Fetch = (path: string, init?: RequestInit) => Response | Promise<Response>

export function createClient(fetcher: Fetch, token: string) {
  async function call<T>(schema: { parse(v: unknown): T }, path: string, init: RequestInit = {}): Promise<T> {
    const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...init.headers }
    const res = await fetcher(path, { ...init, headers })
    const body: unknown = await res.json()
    if (!res.ok) throw new ApiError(Problem.parse(body))
    return schema.parse(body)
  }
  return {
    createMonitor: (input: MonitorInput, idempotencyKey: string = crypto.randomUUID()) =>
      call(Monitor, '/v1/monitors', {
        method: 'POST', body: JSON.stringify(input), headers: { 'idempotency-key': idempotencyKey },
      }),
    getMonitor: (id: string) => call(Monitor, `/v1/monitors/${id}`),
    listMonitors: (cursor = '', limit = 20) => call(MonitorPage, `/v1/monitors?limit=${limit}&cursor=${cursor}`),
  }
}
