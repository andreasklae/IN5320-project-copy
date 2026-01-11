const { submitInspection } = require("./post_inspection")

async function run() {
  const inspectionValues = {
    "CHK Computer Lab": true,
    "CHK Computer Lab Condition": 3,
    "CHK electricity supply": true,
    "CHK Electricity supply condition": 3,
    "CHK Handwashing": true,
    "CHK Handwashing condition": 3,
    "CHK library": false,
    "CHK Library condition": null,
    "CHK number of classrooms": 12,
    "CHK Number of classrooms clean and secure ": 10,
    "CHK Playground": true,
    "CHK Playground condition": 3,
    "CHK Toilet for teachers": 4
  }

  const result = await submitInspection({
    orgUnit: "tfip7hOsZct",
    status: "COMPLETED",
    occurredAt: "2026-05-05T10:00:00.000Z",
    values: inspectionValues,
    persistLastId: true
  })

  console.log("Created event id:", result.eventId)
}

run().catch(console.error)
