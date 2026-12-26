// Reading a shared trip: what's in the link, fetching its record and unlocking it. No page here, so that tests can run it.
const CONTAINER = 'iCloud.SimplyKiwi.Crossbound'

const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

/** `#<record>.<key>`, with `.dev` on the end for a build run from Xcode. Null for anything else. */
export function parse(hash) {
  const m = /^#([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})(\.dev)?$/.exec(hash)
  return m && { id: m[1], key: m[2], environment: m[3] ? 'development' : 'production' }
}

/** The app's `LinkedTrip.sealed`: a 12-byte nonce, AES-GCM's bytes and tag, around raw-deflated JSON. */
export async function unlock(sealed, key) {
  const data = bytes(sealed)
  const k = await crypto.subtle.importKey('raw', bytes(key), 'AES-GCM', false, ['decrypt'])
  const small = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, k, data.slice(12))
  const json = new Blob([small]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return JSON.parse(await new Response(json).text())
}

/** The trip, or null once it's over: its record deleted, or past the time it's good for. Throws when it can't be asked. */
export async function load(link, token, now = Date.now(), ask = fetch) {
  const url = `https://api.apple-cloudkit.com/database/1/${CONTAINER}/${link.environment}/public/records/lookup?ckAPIToken=${encodeURIComponent(token)}`
  const answer = await ask(url, { method: 'POST', body: JSON.stringify({ records: [{ recordName: link.id }] }), cache: 'no-store' })
  if (!answer.ok) throw new Error(`CloudKit ${answer.status}`)
  const record = (await answer.json()).records?.[0]
  if (record?.serverErrorCode === 'NOT_FOUND') return null
  if (!record?.fields?.sealed) throw new Error(record?.serverErrorCode ?? 'No record')
  if (record.fields.expires?.value < now) return null
  return unlock(record.fields.sealed.value, link.key)
}
