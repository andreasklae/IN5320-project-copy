// upload-inspections-from-json.js
// This script uploads inspection events from inspection_data.json to the API

const fs = require("fs")
const path = require("path")

const BASE_URL = "https://research.im.dhis2.org/in5320g14"
const USER = "in5320"
const PASS = "P1@tform"
const authHeader = "Basic " + Buffer.from(`${USER}:${PASS}`).toString("base64")

const SCHOOL_INSPECTION_PROGRAM_ID = "UxK2o06ScIe"
const SCHOOL_INSPECTION_STAGE_ID = "eJiBjm9Rl7E"

async function api(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Authorization": authHeader,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`${res.status} ${text}`)
  }
  return res
}

async function uploadEventsBatch(events) {
  const payload = { events }

  const res = await api("/api/tracker?async=false", {
    method: "POST",
    body: JSON.stringify(payload)
  })

  const body = await res.json()
  return body
}

async function main() {
  // Read the JSON file
  const jsonPath = path.join(__dirname, "..", "inspection_data.json")
  console.log(`Reading inspection data from: ${jsonPath}`)
  
  if (!fs.existsSync(jsonPath)) {
    throw new Error(`File not found: ${jsonPath}`)
  }

  const jsonData = JSON.parse(fs.readFileSync(jsonPath, "utf-8"))
  const events = jsonData.events || []

  console.log(`Found ${events.length} events in JSON file`)

  if (events.length === 0) {
    console.log("No events to upload.")
    return
  }

  // Prepare events for upload (ensure they have the correct structure)
  const eventsToUpload = events.map(event => ({
    program: event.program || SCHOOL_INSPECTION_PROGRAM_ID,
    programStage: event.programStage || SCHOOL_INSPECTION_STAGE_ID,
    orgUnit: event.orgUnit,
    occurredAt: event.occurredAt,
    status: event.status || "COMPLETED",
    dataValues: event.dataValues || [],
    notes: event.notes || []
  }))

  console.log(`Uploading ${eventsToUpload.length} events...`)

  // Upload in batches of 50 to avoid overwhelming the API
  const batchSize = 50
  let uploaded = 0
  let failed = 0

  for (let i = 0; i < eventsToUpload.length; i += batchSize) {
    const batch = eventsToUpload.slice(i, i + batchSize)
    try {
      const result = await uploadEventsBatch(batch)
      uploaded += batch.length
      console.log(`Uploaded batch ${Math.floor(i / batchSize) + 1}: ${batch.length} events (${uploaded}/${eventsToUpload.length} total)`)
      
      // Check for errors in the response
      if (result.bundleReport?.typeReportMap?.EVENT?.objectReports) {
        const errors = result.bundleReport.typeReportMap.EVENT.objectReports.filter(r => r.errorReports?.length > 0)
        if (errors.length > 0) {
          console.warn(`  Warning: ${errors.length} events in this batch had errors`)
        }
      }
    } catch (err) {
      failed += batch.length
      console.error(`Failed to upload batch ${Math.floor(i / batchSize) + 1}: ${err.message}`)
    }
  }

  console.log(`\nUpload complete:`)
  console.log(`  - Successfully uploaded: ${uploaded}`)
  console.log(`  - Failed: ${failed}`)
}

if (require.main === module) {
  main().catch(e => {
    console.error("Error:", e.message)
    process.exit(1)
  })
}

module.exports = { uploadEventsBatch }

