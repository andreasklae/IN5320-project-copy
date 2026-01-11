// force-delete-all-inspection-events.js
// This script aggressively deletes ALL inspection events by fetching in multiple ways

const BASE_URL = "https://research.im.dhis2.org/in5320g14"
const USER = "in5320"
const PASS = "P1@tform"
const authHeader = "Basic " + Buffer.from(`${USER}:${PASS}`).toString("base64")

const CLUSTER_OU = "Jj1IUjjPaWf"
const SCHOOL_INSPECTION_PROGRAM_ID = "UxK2o06ScIe"

async function fetchAllInspectionEvents() {
  // Try multiple approaches to get all events
  const allEvents = []
  
  // Approach 1: With skipPaging
  try {
    const url1 = new URL(`${BASE_URL}/api/tracker/events`)
    url1.searchParams.set("program", SCHOOL_INSPECTION_PROGRAM_ID)
    url1.searchParams.set("orgUnit", CLUSTER_OU)
    url1.searchParams.set("ouMode", "DESCENDANTS")
    url1.searchParams.set("fields", "event")
    url1.searchParams.set("skipPaging", "true")

    const res1 = await fetch(url1, { headers: { Authorization: authHeader } })
    if (res1.ok) {
      const data1 = await res1.json()
      if (data1.events && data1.events.length > 0) {
        console.log(`Found ${data1.events.length} events with skipPaging=true`)
        allEvents.push(...data1.events)
      }
    }
  } catch (err) {
    console.warn(`Approach 1 failed: ${err.message}`)
  }

  // Approach 2: Large pageSize
  try {
    const url2 = new URL(`${BASE_URL}/api/tracker/events`)
    url2.searchParams.set("program", SCHOOL_INSPECTION_PROGRAM_ID)
    url2.searchParams.set("orgUnit", CLUSTER_OU)
    url2.searchParams.set("ouMode", "DESCENDANTS")
    url2.searchParams.set("fields", "event")
    url2.searchParams.set("pageSize", "10000")

    const res2 = await fetch(url2, { headers: { Authorization: authHeader } })
    if (res2.ok) {
      const data2 = await res2.json()
      if (data2.events && data2.events.length > 0) {
        console.log(`Found ${data2.events.length} events with pageSize=10000`)
        // Merge unique events
        const existingIds = new Set(allEvents.map(e => e.event))
        data2.events.forEach(e => {
          if (e.event && !existingIds.has(e.event)) {
            allEvents.push(e)
          }
        })
      }
    }
  } catch (err) {
    console.warn(`Approach 2 failed: ${err.message}`)
  }

  // Approach 3: Fetch each school individually
  const schools = [
    "tfip7hOsZct", // Rev. J. C. Faye
    "F7n2HVKrRsb", // Wesley
    "xOLgbVpqO1W", // Methodist
    "X7AII3mZYCo", // Muhammedan
    "tyrNtCcYNBz", // St. Mary's
    "Tbuf053wtv1", // Senegalese Annex
    "IT3x07NwCxd"  // Campama
  ]

  for (const schoolId of schools) {
    try {
      const url3 = new URL(`${BASE_URL}/api/tracker/events`)
      url3.searchParams.set("program", SCHOOL_INSPECTION_PROGRAM_ID)
      url3.searchParams.set("orgUnit", schoolId)
      url3.searchParams.set("ouMode", "SELECTED")
      url3.searchParams.set("fields", "event")
      url3.searchParams.set("skipPaging", "true")

      const res3 = await fetch(url3, { headers: { Authorization: authHeader } })
      if (res3.ok) {
        const data3 = await res3.json()
        if (data3.events && data3.events.length > 0) {
          console.log(`Found ${data3.events.length} events for school ${schoolId}`)
          const existingIds = new Set(allEvents.map(e => e.event))
          data3.events.forEach(e => {
            if (e.event && !existingIds.has(e.event)) {
              allEvents.push(e)
            }
          })
        }
      }
    } catch (err) {
      console.warn(`Failed to fetch for school ${schoolId}: ${err.message}`)
    }
  }

  return allEvents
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
  console.log("Fetching all inspection events using multiple approaches...")
  const events = await fetchAllInspectionEvents()
  
  console.log(`\nTotal unique events found: ${events.length}`)
  
  if (events.length === 0) {
    console.log("No inspection events found. Nothing to delete.")
    return
  }

  const eventIds = events.map(e => e.event).filter(Boolean)
  console.log(`Extracted ${eventIds.length} event IDs to delete`)
  console.log(`First few IDs: ${eventIds.slice(0, 5).join(", ")}`)

  // Delete in batches of 50 to avoid overwhelming the API
  const batchSize = 50
  let deleted = 0
  let failed = 0

  for (let i = 0; i < eventIds.length; i += batchSize) {
    const batch = eventIds.slice(i, i + batchSize)
    try {
      const result = await deleteEventsBatch(batch)
      deleted += batch.length
      console.log(`Deleted batch ${Math.floor(i / batchSize) + 1}: ${batch.length} events (${deleted}/${eventIds.length} total)`)
      
      // Small delay to avoid rate limiting
      if (i + batchSize < eventIds.length) {
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    } catch (err) {
      failed += batch.length
      console.error(`Failed to delete batch ${Math.floor(i / batchSize) + 1}: ${err.message}`)
    }
  }

  console.log(`\nDeletion complete:`)
  console.log(`  - Successfully deleted: ${deleted}`)
  console.log(`  - Failed: ${failed}`)
  
  // Verify deletion
  console.log("\nVerifying deletion...")
  const remaining = await fetchAllInspectionEvents()
  console.log(`Remaining inspection events: ${remaining.length}`)
}

if (require.main === module) {
  main().catch(e => {
    console.error("Error:", e.message)
    process.exit(1)
  })
}

module.exports = { fetchAllInspectionEvents, deleteEventsBatch }

