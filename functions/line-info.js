/**
 * Cloudflare Pages Function — /line-info
 * Looks up an IPTV line's start and expiry dates through the panel's
 * Xtream Codes API (player_api.php), so /trial can fill in the subscription
 * duration automatically. Only hosts listed below are contacted.
 *
 * GET /line-info?host=line.taskora.art&username=...&password=...
 * -> { ok: true, created_at: <unix>, exp_date: <unix|null>, status, max_connections }
 */

const ALLOWED_HOSTS = new Set([
  // Strong
  'cf.bluvia.live', 'pro.corelio.art',
  // Trex
  'line.workzen.click', 'line.taskora.art', 'line.trxdnscloud.ru', 'line.truthdaily.me',
  'vpn.fanjerseysonline.com', 'line.blogworld.shop',
  // Dino
  'vpn.fanjerseys.space', 'smart.cwdn.cx',
]);

export async function onRequest(context) {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  const reply = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers });

  const url = new URL(context.request.url);
  const host = (url.searchParams.get('host') || '').toLowerCase();
  const username = url.searchParams.get('username') || '';
  const password = url.searchParams.get('password') || '';

  if (!ALLOWED_HOSTS.has(host)) return reply({ ok: false, error: 'host not allowed' }, 400);
  if (!username || !password) return reply({ ok: false, error: 'missing credentials' }, 400);

  const api = 'http://' + host + '/player_api.php?username=' + encodeURIComponent(username) +
              '&password=' + encodeURIComponent(password);

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(api, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json, */*' },
    });
    const data = await res.json();
    const info = data && data.user_info;
    if (!info || String(info.auth) === '0') return reply({ ok: false, error: 'line not found' });
    const num = v => (v === null || v === undefined || v === '' ? null : Number(v));
    return reply({
      ok: true,
      created_at: num(info.created_at),
      exp_date: num(info.exp_date),
      status: info.status || null,
      max_connections: num(info.max_connections),
    });
  } catch (e) {
    return reply({ ok: false, error: e.name === 'AbortError' ? 'timeout' : 'unreachable' });
  } finally {
    clearTimeout(timer);
  }
}
