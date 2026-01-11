// delete-all-inspection-events-paginated.js
// This script handles pagination properly to delete ALL inspection events

const BASE_URL = "https://research.im.dhis2.org/in5320g14"
const USER = "in5320"
const PASS = "P1@tform"
const authHeader = "Basic " + Buffer.from(`${USER}:${PASS}`).toString("base64")

const CLUSTER_OU = "Jj1IUjjPaWf"
const SCHOOL_INSPECTION_PROGRAM_ID = "UxK2o06ScIe"

async function fetchAllInspectionEventsPaginated() {
  const allEvents = []
  let page = 1
  const pageSize = 200
  let hasMore = true

  while (hasMore) {
    try {
      const url = new URL(`${BASE_URL}/api/tracker/events`)
      url.searchParams.set("program", SCHOOL_INSPECTION_PROGRAM_ID)
      url.searchParams.set("orgUnit", CLUSTER_OU)
      url.searchParams.set("ouMode", "DESCENDANTS")
      url.searchParams.set("fields", "event")
      url.searchParams.set("page", page.toString())
      url.searchParams.set("pageSize", pageSize.toString())

      const res = await fetch(url, { headers: { Authorization: authHeader } })
      if (!res.ok) {
        const text = await res.text()
        throw new Error(`Failed to fetch events: ${res.status} ${text}`)
      }

      const data = await res.json()
      const events = data.events || []
      
      if (events.length > 0) {
        allEvents.push(...events)
        console.log(`Page ${page}: Found ${events.length} events (total so far: ${allEvents.length})`)
        
        // Check if there are more pages
        const pager = data.pager || {}
        const totalPages = pager.pageCount || 1
        hasMore = page < totalPages
        page++
      } else {
        hasMore = false
      }
    } catch (err) {
      console.error(`Error fetching page ${page}: ${err.message}`)
      hasMore = false
    }
  }

  // Also try fetching by individual schools to catch any missed events
  const schools = [
    "tfip7hOsZct", "F7n2HVKrRsb", "xOLgbVpqO1W", "X7AII3mZYCo",
    "tyrNtCcYNBz", "Tbuf053wtv1", "IT3x07NwCxd"
  ]

  const existingIds = new Set(allEvents.map(e => e.event))

  for (const schoolId of schools) {
    let schoolPage = 1
    let schoolHasMore = true

    while (schoolHasMore) {
      try {
        const url = new URL(`${BASE_URL}/api/tracker/events`)
        url.searchParams.set("program", SCHOOL_INSPECTION_PROGRAM_ID)
        url.searchParams.set("orgUnit", schoolId)
        url.searchParams.set("ouMode", "SELECTED")
        url.searchParams.set("fields", "event")
        url.searchParams.set("page", schoolPage.toString())
        url.searchParams.set("pageSize", pageSize.toString())

        const res = await fetch(url, { headers: { Authorization: authHeader } })
        if (res.ok) {
          const data = await res.json()
          const events = data.events || []
          
          if (events.length > 0) {
            events.forEach(e => {
              if (e.event && !existingIds.has(e.event)) {
                allEvents.push(e)
                existingIds.add(e.event)
              }
            })
            
            const pager = data.pager || {}
            const totalPages = pager.pageCount || 1
            schoolHasMore = schoolPage < totalPages
            schoolPage++
          } else {
            schoolHasMore = false
          }
        } else {
          schoolHasMore = false
        }
      } catch (err) {
        console.warn(`Error fetching school ${schoolId} page ${schoolPage}: ${err.message}`)
        schoolHasMore = false
      }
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
  console.log("Fetching all inspection events with pagination...")
  const events = await fetchAllInspectionEventsPaginated()
  
  console.log(`\nTotal unique events found: ${events.length}`)
  
  if (events.length === 0) {
    console.log("No inspection events found. Nothing to delete.")
    return
  }

  const eventIds = events.map(e => e.event).filter(Boolean)
  console.log(`Extracted ${eventIds.length} event IDs to delete`)

  // Delete in batches of 50
  const batchSize = 50
  let deleted = 0
  let failed = 0

  for (let i = 0; i < eventIds.length; i += batchSize) {
    const batch = eventIds.slice(i, i + batchSize)
    try {
      await deleteEventsBatch(batch)
      deleted += batch.length
      console.log(`Deleted batch ${Math.floor(i / batchSize) + 1}: ${batch.length} events (${deleted}/${eventIds.length} total)`)
      
      // Small delay to avoid rate limiting
      if (i + batchSize < eventIds.length) {
        await new Promise(resolve => setTimeout(resolve, 300))
      }
    } catch (err) {
      failed += batch.length
      console.error(`Failed to delete batch ${Math.floor(i / batchSize) + 1}: ${err.message}`)
      // Continue with next batch even if one fails
    }
  }

  console.log(`\nDeletion complete:`)
  console.log(`  - Successfully deleted: ${deleted}`)
  console.log(`  - Failed: ${failed}`)
  
  // Wait a bit for API to process
  console.log("\nWaiting 2 seconds for API to process deletions...")
  await new Promise(resolve => setTimeout(resolve, 2000))
  
  // Verify deletion
  console.log("Verifying deletion...")
  const remaining = await fetchAllInspectionEventsPaginated()
  console.log(`Remaining inspection events: ${remaining.length}`)
  
  if (remaining.length > 0) {
    console.log("\n⚠️  Some events still remain. You may need to run this script again.")
  } else {
    console.log("\n✅ All inspection events successfully deleted!")
  }
}

if (require.main === module) {
  main().catch(e => {
    console.error("Error:", e.message)
    process.exit(1)
  })
}

module.exports = { fetchAllInspectionEventsPaginated, deleteEventsBatch }

