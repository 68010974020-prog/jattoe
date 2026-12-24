/**
 * Anonymous visit statistics for the admin dashboard (/admin).
 * Sends page views and a few actions to /api/collect.php on jattoe.com. Nothing personal is sent:
 * no names, e-mails or design contents. Off on localhost and while you are on /admin.
 */
const ENDPOINT = '/api/collect.php'

const enabled = () =>
  typeof window !== 'undefined' &&
  import.meta.env.PROD &&
  !/^(localhost|127\.|\[::1\])/.test(location.hostname) &&
  !/^(\/[a-z]{2})?\/admin/.test(location.pathname)

function send(body: object) {
  if (!enabled()) return
  const data = JSON.stringify(body)
  try {
    if (navigator.sendBeacon?.(ENDPOINT, new Blob([data], { type: 'text/plain' }))) return
  } catch {
    /* fall through */
  }
  fetch(ENDPOINT, { method: 'POST', body: data, keepalive: true }).catch(() => {})
}

let firstView = true
export function trackPageView(path: string) {
  // The referrer only means something for the first page of a visit.
  send({ t: 'pv', p: path, r: firstView ? document.referrer : '', w: window.innerWidth })
  firstView = false
}

export type TrackEvent = 'shop_click' | 'design_save' | 'share_link' | 'export_png' | 'remix' | 'publish' | 'register' | 'add_item' | 'pc_share' | 'pc_preset' | 'pc_to_designer'

export function trackEvent(name: TrackEvent, detail = '') {
  send({ t: 'ev', n: name, d: detail.slice(0, 100) })
}
