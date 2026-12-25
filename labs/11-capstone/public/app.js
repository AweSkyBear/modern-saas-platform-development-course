const $ = (id) => document.getElementById(id)
let org // the current organization: { slug, name, role }

async function api(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body && JSON.stringify(body),
  })
  const data = res.status === 204 ? undefined : await res.json()
  if (!res.ok) throw Object.assign(new Error(data.title), data)
  return data
}
const say = (text) => { $('message').textContent = text }
/** Run an action, show the error if it fails. */
const act = (fn) => async (event) => {
  event?.preventDefault()
  try { say(''); await fn(event) } catch (e) {
    say(e.status === 402 ? `${e.message}. Switch plan to continue.` : e.message)
  }
}
const fields = (form) => Object.fromEntries(new FormData(form))
function el(tag, text, props = {}) {
  return Object.assign(document.createElement(tag), { textContent: text }, props) // textContent: no XSS
}

async function refresh() {
  const { items, plan, limit, canWrite } = await api('GET', `/orgs/${org.slug}/monitors`)
  $('plan').textContent = `Plan: ${plan} · ${items.length} of ${limit} monitors`
  $('new-monitor').hidden = !canWrite
  $('monitors').replaceChildren(...items.map((m) => {
    const li = document.createElement('li')
    li.append(el('span', m.name), el('span', m.status, { className: m.status }))
    if (canWrite) {
      li.append(
        el('button', 'Toggle outage', { onclick: act(() => api('POST', `/orgs/${org.slug}/demo/outage`, { url: m.url })) }),
        el('button', 'Delete', { onclick: act(async () => { await api('DELETE', `/orgs/${org.slug}/monitors/${m.id}`); await refresh() }) }),
      )
    }
    return li
  }))
  const audit = await api('GET', `/orgs/${org.slug}/audit`).catch((e) => ({ items: [], note: e.message }))
  $('audit').replaceChildren(...(audit.note ? [el('li', audit.note)] : audit.items.map((a) =>
    el('li', `${new Date(a.at).toLocaleTimeString()} ${a.actor}: ${a.action}`))))
}

async function start() {
  const token = new URLSearchParams(location.hash.slice(1)).get('token')
  if (token) {
    history.replaceState(null, '', '/') // keep the token out of history and screenshots
    await api('POST', '/login/verify', { token })
  }
  const me = await api('GET', '/me').catch(() => undefined)
  org = me?.orgs[0]
  $('login').hidden = !!me
  $('new-org').hidden = !me || !!org
  $('dashboard').hidden = !org
  if (!org) return
  $('org-name').textContent = org.name
  $('status-link').href = `/status/${org.slug}`
  $('checkout').hidden = org.role !== 'owner'
  await refresh()
}

$('login').onsubmit = act(async (e) => { say((await api('POST', '/login', fields(e.target))).message) })
$('new-org').onsubmit = act(async (e) => { await api('POST', '/orgs', fields(e.target)); await start() })
$('new-monitor').onsubmit = act(async (e) => {
  const form = e.target
  await api('POST', `/orgs/${org.slug}/monitors`, fields(form))
  form.reset()
  await refresh()
})
$('checkout').onclick = act(async () => { await api('POST', `/orgs/${org.slug}/demo/checkout`); await refresh() })
$('logout').onclick = act(async () => { await api('POST', '/logout'); org = undefined; await start() })
window.addEventListener('hashchange', act(start))
setInterval(() => { if (org && !document.hidden) refresh().catch(() => {}) }, 3000)
act(start)()
