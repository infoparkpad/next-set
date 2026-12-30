// Sends one encrypted web push (RFC 8291 and 8292). Only the phone that asked for it can read the text.
const enc = new TextEncoder(), P256 = { name: 'ECDH', namedCurve: 'P-256' }
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
const join = (...a) => { const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { out.set(x, i); i += x.length } return out }
const hkdf = async (salt, key, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits']), n * 8))

export async function newKey() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  return { public: b64(await crypto.subtle.exportKey('raw', k.publicKey)), private: await crypto.subtle.exportKey('jwk', k.privateKey) }
}
export async function seal(sub, text) {
  const them = raw(sub.keys.p256dh), me = await crypto.subtle.generateKey(P256, true, ['deriveBits']), mine = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey)), salt = crypto.getRandomValues(new Uint8Array(16))
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', them, P256, false, []) }, me.privateKey, 256))
  const key = await hkdf(raw(sub.keys.auth), shared, join(enc.encode('WebPush: info\0'), them, mine), 32)
  const aes = await crypto.subtle.importKey('raw', await hkdf(salt, key, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']), iv = await hkdf(salt, key, enc.encode('Content-Encoding: nonce\0'), 12)
  return join(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, join(enc.encode(text), new Uint8Array([2])))))
}
export async function pass(endpoint, vapid, site) {
  const part = o => b64(enc.encode(JSON.stringify(o))), body = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 6 * 3600, sub: site })
  const key = await crypto.subtle.importKey('jwk', vapid.private, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  return `vapid t=${body}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(body)))}, k=${vapid.public}`
}
/** Only the real push services, so nobody can point this server at anything else. */
export function allowed(endpoint) {
  try { const u = new URL(endpoint); return u.protocol === 'https:' && !u.port && !u.username && (/(^|\.)push\.apple\.com$/.test(u.hostname) || u.hostname === 'fcm.googleapis.com' || u.hostname === 'updates.push.services.mozilla.com' || /\.notify\.windows\.com$/.test(u.hostname)) } catch { return false }
}
export const send = async (sub, text, vapid, site) => fetch(sub.endpoint, { method: 'POST', redirect: 'manual', headers: { Authorization: await pass(sub.endpoint, vapid, site), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '120', Urgency: 'high' }, body: await seal(sub, text) })
