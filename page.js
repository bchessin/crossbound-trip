// Shows the trip in the link, and looks for news while the page is on screen.
import { API_TOKENS, APP_STORE } from './config.js'
import { load, parse } from './trip.js'

const EVERY = 2 * 60_000
const main = document.getElementById('trip')
const zone = 'America/New_York'
const clock = (t) => new Date(t * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: zone })
const away = Intl.DateTimeFormat().resolvedOptions().timeZone !== zone

// Everything from the trip goes in as text, never as markup.
function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) if (v) e.setAttribute(k, v)
  e.append(...children.filter((c) => c !== null && c !== undefined && c !== false))
  return e
}
const say = (title, words) => main.replaceChildren(el('div', { class: 'card' }, el('h1', {}, title), el('p', { class: 'quiet' }, words)))

function row(left, time) { return el('div', { class: 'row' }, el('span', {}, left), el('span', {}, time)) }

function bullet(leg) {
  const b = el('span', { class: 'bullet' }, leg.line || '•')
  // Set from a script, which the page's content policy allows where a style attribute isn't.
  if (/^[0-9a-f]{6}$/i.test(leg.color)) b.style.backgroundColor = `#${leg.color}`
  b.style.color = /^[0-9a-f]{6}$/i.test(leg.ink) ? `#${leg.ink}` : '#fff'
  return b
}

function step(trip, leg, k) {
  const over = trip.stage === 'arrived' || k < trip.leg
  const here = !over && k === trip.leg
  const item = el('li', { class: `leg${over ? ' done' : ''}${here ? ' here' : ''}` })
  const minutes = Math.max(1, Math.round((leg.end - leg.start) / 60))
  if (leg.kind !== 'ride') {
    item.append(row(`${leg.kind === 'bike' ? 'Bike' : 'Walk'} to ${leg.to}`, `${minutes} min`))
  } else {
    item.append(el('div', {}, bullet(leg), leg.headsign ? `to ${leg.headsign}` : ''),
      row(`On at ${leg.from}${leg.track ? `, track ${leg.track}` : ''}`, clock(leg.start)),
      row(`Off at ${leg.to}`, clock(leg.end)))
    const between = (leg.stops || []).slice(1, -1)
    if (between.length) {
      item.append(el('details', {}, el('summary', {}, `${between.length} ${between.length === 1 ? 'stop' : 'stops'} between`),
        el('ol', {}, ...between.map((s) => el('li', {}, row(s.name, clock(s.time)))))))
    }
  }
  return item
}

function doing(trip) {
  const leg = trip.legs[trip.leg]
  if (!leg) return null
  if (trip.stage === 'riding') return `On the ${leg.line || 'way'} to ${leg.to}`
  if (trip.stage === 'waiting') return `Waiting for the ${leg.line || 'ride'} at ${leg.from}`
  return `${leg.kind === 'bike' ? 'Biking' : 'Walking'} to ${leg.to}`
}

function show(trip, stale) {
  const open = [...main.querySelectorAll('details')].map((d) => d.open)
  const minutes = Math.ceil((trip.arrive - Date.now() / 1000) / 60)
  const from = trip.legs[0]?.from
  main.replaceChildren(
    el('div', { class: 'card' },
      el('h1', {}, `Trip to ${trip.to}`),
      from ? el('div', { class: 'quiet' }, `From ${from}`) : null,
      el('div', { class: 'arrival' }, clock(trip.arrive)),
      el('div', {}, minutes > 0 ? `Arriving in ${minutes} min` : 'Should be there by now', away ? ' · New York time' : ''),
      el('p', { class: 'now' }, doing(trip)),
      el('div', { class: 'quiet' }, `${stale ? 'Couldn’t check just now. ' : ''}Last updated ${clock(trip.updated)}`)),
    el('div', { class: 'card' }, el('ol', {}, ...trip.legs.map((leg, k) => step(trip, leg, k)))))
  main.querySelectorAll('details').forEach((d, i) => { d.open = !!open[i] })
}

const link = parse(location.hash)
let trip = null, asked = 0, stale = false, over = false, busy = false

async function look() {
  if (busy || over) return
  busy = true; asked = Date.now()
  try {
    const found = await load(link, API_TOKENS[link.environment])
    stale = false
    if (found) show(trip = found, false)
    else { over = true; say('This trip is over', 'Its details have been deleted.') }
  } catch {
    stale = true
    if (trip) show(trip, true)
    else say('Couldn’t open the trip', 'Check your connection. This page will try again.')
  }
  busy = false
}

if (APP_STORE) { document.getElementById('store').href = APP_STORE; document.getElementById('get').hidden = false }

if (!link) say('Follow a trip', 'Open a link someone shared from Crossbound to see where they’re headed and when they’ll get there.')
else {
  look()
  // Nothing is asked for while the page is out of sight.
  setInterval(() => {
    if (document.hidden || over) return
    if (Date.now() - asked >= EVERY) look()
    else if (trip) show(trip, stale)
  }, 15_000)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked >= 30_000) look() })
}
addEventListener('hashchange', () => location.reload())
