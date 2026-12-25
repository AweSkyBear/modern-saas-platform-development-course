// RED metrics (Rate, Errors, Duration) in the Prometheus text format, plus SLO burn rate.
const BUCKETS = [0.05, 0.1, 0.25, 0.5, 1, 2.5]
interface Series { route: string; method: string; status: string; count: number; sum: number; buckets: number[] }

export class Metrics {
  readonly #series = new Map<string, Series>()

  /** Labels must have few possible values: a route PATTERN, never a URL, user id or org id. */
  observe(method: string, route: string, status: number, seconds: number) {
    const statusClass = `${Math.floor(status / 100)}xx`
    const key = `${method} ${route} ${statusClass}`
    const s = this.#series.get(key) ?? { method, route, status: statusClass, count: 0, sum: 0, buckets: BUCKETS.map(() => 0) }
    this.#series.set(key, s)
    s.count++
    s.sum += seconds
    BUCKETS.forEach((le, i) => { if (seconds <= le) s.buckets[i]!++ })
  }

  render() {
    const out = ['# TYPE http_request_duration_seconds histogram']
    for (const s of this.#series.values()) {
      const labels = `method="${s.method}",route="${s.route}",status="${s.status}"`
      BUCKETS.forEach((le, i) => out.push(`http_request_duration_seconds_bucket{${labels},le="${le}"} ${s.buckets[i]}`))
      out.push(`http_request_duration_seconds_bucket{${labels},le="+Inf"} ${s.count}`)
      out.push(`http_request_duration_seconds_sum{${labels}} ${s.sum}`, `http_request_duration_seconds_count{${labels}} ${s.count}`)
    }
    return out.join('\n') + '\n'
  }
}

/** 1 = spending the error budget exactly on schedule. 14.4 = a 30-day budget gone in about two days. */
export function burnRate(errors: number, total: number, slo: number) {
  return total === 0 ? 0 : errors / total / (1 - slo)
}
interface Window { errors: number; total: number }
/** Page only if BOTH windows burn fast: the long one proves it matters, the short one that it is still happening. */
export function shouldPage(hour: Window, fiveMinutes: Window, slo = 0.999, threshold = 14.4) {
  return [hour, fiveMinutes].every((w) => burnRate(w.errors, w.total, slo) >= threshold)
}
