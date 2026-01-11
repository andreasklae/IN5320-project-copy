// Integration test runner for inspection helper scripts
const { submitInspection } = require("./post_inspection")
const { fetchInspections } = require("./fetch_inspections")
const { deleteInspection } = require("./delete_inspection")

const WAIT_AFTER_DELETE_MS = 1500

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function run() {
  console.log("1) Creating inspection event...")
  const created = await submitInspection()
  if (!created.eventId) {
    throw new Error("submitInspection did not return an event id; cannot proceed")
  }
  console.log(`   [OK] Created event ${created.eventId} for ${created.orgUnitName || created.orgUnitId}`)

  console.log("2) Confirming fetch_inspections lists the new event...")
  const fetchedList = await fetchInspections({
    orgUnitId: created.orgUnitId,
    ouMode: "SELECTED",
    order: "createdAt:desc",
    pageSize: "50"
  })
  const fetchedEvent = fetchedList.events?.find(ev => ev.event === created.eventId)
  if (!fetchedEvent) {
    throw new Error(`fetchInspections did not return the created event ${created.eventId}`)
  }
  console.log(`   [OK] Event present with status ${fetchedEvent.status}`)

  console.log("3) Deleting the event...")
  await deleteInspection(created.eventId)
  console.log("   [OK] delete_inspection succeeded")

  console.log("4) Verifying deletion...")
  await sleep(WAIT_AFTER_DELETE_MS)
  const afterDeleteList = await fetchInspections({
    orgUnitId: created.orgUnitId,
    ouMode: "SELECTED",
    order: "createdAt:desc",
    pageSize: "50"
  })
  const stillPresent = afterDeleteList.events?.some(ev => ev.event === created.eventId)
  if (stillPresent) {
    throw new Error(`Event ${created.eventId} still present after deletion`)
  }
  console.log("   [OK] Event no longer returned by fetch_inspections")

  console.log("\nAll scripts passed their integration test.")
}

if (require.main === module) {
  run().catch(err => {
    console.error(`Test run failed: ${err.message}`)
    process.exit(1)
  })
}

module.exports = { run }
