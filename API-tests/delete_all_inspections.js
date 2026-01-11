// delete-all-inspection-events.js
// This script deletes ALL inspection events but preserves resource count events

const BASE_URL = "https://research.im.dhis2.org/in5320g14"
const USER = "in5320"
const PASS = "P1@tform"
const authHeader = "Basic " + Buffer.from(`${USER}:${PASS}`).toString("base64")

const CLUSTER_OU = "Jj1IUjjPaWf"
const SCHOOL_INSPECTION_PROGRAM_ID = "UxK2o06ScIe"

async function fetchAllInspectionEvents() {
  const url = new URL(`${BASE_URL}/api/tracker/events`)
  url.searchParams.set("program", SCHOOL_INSPECTION_PROGRAM_ID)
  url.searchParams.set("orgUnit", CLUSTER_OU)
  url.searchParams.set("ouMode", "DESCENDANTS")
  url.searchParams.set("fields", "event")
  url.searchParams.set("pageSize", "5000") // Get all events

  const res = await fetch(url, { headers: { Authorization: authHeader } })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Failed to fetch events: ${res.status} ${text}`)
  }
  return res.json()
}

async function deleteEventsBatch(eventIds) {
  const payload = {
    events: eventIds.map(eventId => ({ event: eventId }))
  }

  const res = await fetch(`${BASE_URL}/api/tracker?importStrategy=DELETE`, {
    method: "POST",
    headers: {
      Authorization: authHeader,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Failed to delete events: ${res.status} ${text}`)
  }

  return res.json()
}

async function main() {
  console.log("Fetching all inspection events...")
  const data = await fetchAllInspectionEvents()
  const events = data.events || []
  
  console.log(`Found ${events.length} inspection events to delete`)
  
  if (events.length === 0) {
    console.log("No inspection events found. Nothing to delete.")
    return
  }

  const eventIds = events.map(e => e.event).filter(Boolean)
  console.log(`Deleting ${eventIds.length} events...`)

  // Delete in batches of 100 to avoid overwhelming the API
  const batchSize = 100
  let deleted = 0
  let failed = 0

  for (let i = 0; i < eventIds.length; i += batchSize) {
    const batch = eventIds.slice(i, i + batchSize)
    try {
      await deleteEventsBatch(batch)
      deleted += batch.length
      console.log(`Deleted batch ${Math.floor(i / batchSize) + 1}: ${batch.length} events (${deleted}/${eventIds.length} total)`)
    } catch (err) {
      failed += batch.length
      console.error(`Failed to delete batch ${Math.floor(i / batchSize) + 1}: ${err.message}`)
    }
  }

  console.log(`\nDeletion complete:`)
  console.log(`  - Successfully deleted: ${deleted}`)
  console.log(`  - Failed: ${failed}`)
}

if (require.main === module) {
  main().catch(e => {
    console.error("Error:", e.message)
    process.exit(1)
  })
}

module.exports = { fetchAllInspectionEvents, deleteEventsBatch }

