// delete-event.js
const fs = require("fs")

const BASE_URL = "https://research.im.dhis2.org/in5320g14"
const USER = "in5320"
const PASS = "P1@tform"
const authHeader = "Basic " + Buffer.from(`${USER}:${PASS}`).toString("base64")

async function deleteInspection(eventId) {
  if (!eventId) throw new Error("Event ID is required")

  const res = await fetch(`${BASE_URL}/api/tracker/events/${eventId}`, {
    method: "DELETE",
    headers: { Authorization: authHeader }
  })

  if (res.status === 200 || res.status === 204) return { eventId, status: res.status }

  const body = await res.text()
  const err = new Error(`Failed to delete event ${eventId}: ${res.status} ${body}`)
  err.status = res.status
  err.responseBody = body
  throw err
}

async function main() {
  let eventId = process.argv[2]
  if (!eventId) {
    try { eventId = fs.readFileSync("last_event_id.txt", "utf-8").trim() } catch {}
  }

  if (!eventId) {
    console.error("Usage: node delete_inspection.js <EVENT_UID>  (or ensure last_event_id.txt exists)")
    process.exit(1)
  }

  try {
    await deleteInspection(eventId)
    console.log(`Deleted event ${eventId}`)
  } catch (err) {
    console.error(err.message)
    process.exit(1)
  }
}

if (require.main === module) {
  main().catch(e => { console.error(e); process.exit(1) })
}

module.exports = { deleteInspection }
