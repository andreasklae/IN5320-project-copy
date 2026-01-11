// fetch-events.js
const BASE_URL = "https://research.im.dhis2.org/in5320g14"
const USER = "in5320"
const PASS = "P1@tform"

const CLUSTER_OU = "Jj1IUjjPaWf"
const PROGRAM_ID = "UxK2o06ScIe"

const authHeader = "Basic " + Buffer.from(`${USER}:${PASS}`).toString("base64")

async function fetchInspections({
  programId = PROGRAM_ID,
  orgUnitId = CLUSTER_OU,
  ouMode = "DESCENDANTS",
  order = "occurredAt:desc",
  pageSize = "2000",
  fields = "event,orgUnit,orgUnitName,occurredAt,status,dataValues[dataElement,value]"
} = {}) {
  const url = new URL(`${BASE_URL}/api/tracker/events`)
  url.searchParams.set("program", programId)
  url.searchParams.set("orgUnit", orgUnitId)
  url.searchParams.set("ouMode", ouMode)
  url.searchParams.set("fields", fields)
  url.searchParams.set("order", order)
  url.searchParams.set("pageSize", pageSize)

  const res = await fetch(url, { headers: { Authorization: authHeader } })
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  return res.json()
}

async function main() {
  const data = await fetchInspections()
  console.log(JSON.stringify(data, null, 2))
}

if (require.main === module) {
  main().catch(e => { console.error(e); process.exit(1) })
}

module.exports = { fetchInspections }
