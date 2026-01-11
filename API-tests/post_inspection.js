// post-event.js
const fs = require("fs")

const BASE_URL = "https://research.im.dhis2.org/in5320g14"
const USER = "in5320"
const PASS = "P1@tform"

const PROGRAM_ID = "UxK2o06ScIe"
const CLUSTER_OU = "Jj1IUjjPaWf"

const NUMERIC_VALUE_TYPES = new Set([
  "INTEGER",
  "INTEGER_ZERO_OR_POSITIVE",
  "INTEGER_POSITIVE",
  "INTEGER_NEGATIVE",
  "NUMBER"
])

const authHeader = "Basic " + Buffer.from(`${USER}:${PASS}`).toString("base64")

async function api(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Authorization": authHeader,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  })
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  return res
}

async function getStageMetadata(programId = PROGRAM_ID) {
  const params = new URLSearchParams({
    fields: "programStages[id,displayName,programStageDataElements[dataElement[id,displayName,valueType,optionSet[id,code,name,options[id,code,name,displayName]]]]]"
  })
  const res = await api(`/api/programs/${programId}?${params.toString()}`)
  const prog = await res.json()

  if (!prog.programStages || !prog.programStages.length) {
    throw new Error(`Program ${programId} does not have any stages`)
  }

  const stage = prog.programStages[0]
  const dataElements = stage.programStageDataElements.map(psde => {
    const de = psde.dataElement
    let optionSet = null
    if (de.optionSet) {
      optionSet = {
        id: de.optionSet.id,
        code: de.optionSet.code ?? null,
        name: de.optionSet.name ?? null,
        options: (de.optionSet.options || []).map(opt => ({
          id: opt.id,
          code: opt.code ?? null,
          name: opt.name ?? opt.displayName ?? ""
        }))
      }
    }
    return {
      id: de.id,
      name: de.displayName,
      valueType: de.valueType,
      optionSet
    }
  })

  return {
    stageId: stage.id,
    stageName: stage.displayName,
    dataElements
  }
}

async function getFirstChildSchool() {
  const params = new URLSearchParams({ fields: "name,children[id,displayName]" })
  const res = await api(`/api/organisationUnits/${CLUSTER_OU}?${params.toString()}`)
  const ou = await res.json()
  if (!ou.children || !ou.children.length) throw new Error("No child OUs under cluster")
  return { schoolId: ou.children[0].id, schoolName: ou.children[0].displayName }
}

function createLookupTables(dataElements) {
  const byId = new Map()
  const byName = new Map()
  for (const de of dataElements) {
    byId.set(de.id, de)
    byName.set(de.name.trim().toLowerCase(), de)
  }
  return { byId, byName }
}

function normaliseDataValues(rawValues, dataElements) {
  if (!rawValues) return null

  const lookups = createLookupTables(dataElements)
  const entries = []

  if (Array.isArray(rawValues)) {
    for (const item of rawValues) {
      if (!item || typeof item !== "object") {
        throw new Error("Each dataValues entry must be an object with dataElement and value")
      }
      if (!item.dataElement) {
        throw new Error("Missing dataElement property on dataValues entry")
      }
      const de = lookups.byId.get(item.dataElement)
      if (!de) {
        throw new Error(`Unknown dataElement id: ${item.dataElement}`)
      }
      entries.push({
        dataElement: de.id,
        value: normaliseValueForDataElement(de, item.value)
      })
    }
    return entries
  }

  if (typeof rawValues === "object") {
    for (const [key, value] of Object.entries(rawValues)) {
      let match = lookups.byId.get(key)
      if (!match) {
        match = lookups.byName.get(key.trim().toLowerCase())
      }
      if (!match) {
        throw new Error(`Unknown data element reference: ${key}`)
      }
      entries.push({
        dataElement: match.id,
        value: normaliseValueForDataElement(match, value)
      })
    }
    return entries
  }

  throw new Error("values/dataValues must be an object or an array")
}

async function hydrateOptionSets(dataElements) {
  const toHydrate = dataElements.filter(de => de.optionSet && (!de.optionSet.options || de.optionSet.options.length === 0))
  await Promise.all(toHydrate.map(async de => {
    try {
      const res = await api(`/api/optionSets/${de.optionSet.id}?fields=options[id,code,name,displayName]`)
      const body = await res.json()
      de.optionSet.options = (body.options || []).map(opt => ({
        id: opt.id,
        code: opt.code ?? null,
        name: opt.name ?? opt.displayName ?? ""
      }))
    } catch (err) {
      console.warn(`Could not load option set ${de.optionSet.id}: ${err.message}`)
      de.optionSet.options = de.optionSet.options || []
    }
  }))
}

function normaliseValueForDataElement(dataElement, value) {
  if (dataElement.optionSet) {
    if (value === undefined || value === null) return ""
    const raw = typeof value === "string" ? value.trim() : String(value)
    const lowered = raw.toLowerCase()
    const options = dataElement.optionSet.options || []

    if (!options.length) {
      return raw
    }

    for (const opt of options) {
      const code = opt.code ?? ""
      if (code && code.toLowerCase() === lowered) return code
    }
    for (const opt of options) {
      const name = (opt.name ?? "").toLowerCase()
      if (name && name === lowered) return opt.code ?? opt.name
    }
    if (typeof value === "number" && Number.isInteger(value)) {
      const index = value >= 1 ? value - 1 : value
      if (index >= 0 && index < options.length) {
        const opt = options[index]
        return opt.code ?? opt.name
      }
    }
    const optionHints = options
      .map(opt => opt.code || opt.name)
      .filter(Boolean)
      .join(", ")
    throw new Error(`Value '${value}' is not a valid option for ${dataElement.name}. Expected one of: ${optionHints}`)
  }

  if (dataElement.valueType === "BOOLEAN") {
    if (typeof value === "boolean") return value ? "true" : "false"
    if (typeof value === "number") return value === 0 ? "false" : "true"
    if (typeof value === "string") {
      const lower = value.trim().toLowerCase()
      if (["true", "yes", "y", "1"].includes(lower)) return "true"
      if (["false", "no", "n", "0"].includes(lower)) return "false"
    }
    throw new Error(`Value '${value}' is not a valid boolean for ${dataElement.name}`)
  }

  if (NUMERIC_VALUE_TYPES.has(dataElement.valueType)) {
    if (value === "" || value === null || value === undefined) return null
    const num = Number(value)
    if (!Number.isFinite(num)) {
      throw new Error(`Value '${value}' is not a valid number for ${dataElement.name}`)
    }
    if (dataElement.valueType.includes("POSITIVE") && num <= 0) {
      throw new Error(`${dataElement.name} requires a positive number`)
    }
    if (dataElement.valueType.includes("ZERO") && num < 0) {
      throw new Error(`${dataElement.name} cannot be negative`)
    }
    return num
  }

  return value
}

function buildDemoDataValues(dataElements) {
  const demoNumbers = [100, 5, 120]
  const collected = []
  for (const de of dataElements) {
    if (de.optionSet && de.optionSet.options.length) {
      const opt = de.optionSet.options.find(o => o.code) || de.optionSet.options[0]
      collected.push({ dataElement: de.id, value: opt.code ?? opt.name })
      continue
    }
    if (de.valueType === "BOOLEAN" && collected.length < demoNumbers.length) {
      collected.push({ dataElement: de.id, value: "true" })
      continue
    }
    if (NUMERIC_VALUE_TYPES.has(de.valueType) && collected.length < demoNumbers.length) {
      collected.push({ dataElement: de.id, value: demoNumbers[collected.length] })
    }
  }

  if (collected.length) return collected

  if (dataElements.length) {
    return [{ dataElement: dataElements[0].id, value: "" }]
  }

  return []
}

async function submitInspection({
  programId = PROGRAM_ID,
  stageId,
  orgUnitId,
  occurredAt = new Date().toISOString(),
  status = "COMPLETED",
  values,
  dataValues,
  persistLastId = false
} = {}) {
  const stageMeta = await getStageMetadata(programId)
  await hydrateOptionSets(stageMeta.dataElements)
  const resolvedStageId = stageId ?? stageMeta.stageId

  let resolvedOrgUnitId = orgUnitId
  let resolvedOrgUnitName = null
  if (!resolvedOrgUnitId) {
    const { schoolId, schoolName } = await getFirstChildSchool()
    resolvedOrgUnitId = schoolId
    resolvedOrgUnitName = schoolName
  }

  const resolvedDataValues =
    normaliseDataValues(dataValues ?? values, stageMeta.dataElements) ??
    buildDemoDataValues(stageMeta.dataElements)

  if (!resolvedDataValues.length) {
    throw new Error("No data values provided and no defaults could be determined for the stage.")
  }

  const payload = {
    events: [{
      program: programId,
      programStage: resolvedStageId,
      orgUnit: resolvedOrgUnitId,
      occurredAt,
      status,
      dataValues: resolvedDataValues
    }]
  }

  const trackerPath = "/api/tracker?async=false"
  const res = await api(trackerPath, { method: "POST", body: JSON.stringify(payload) })
  const body = await res.json()

  let evId = null
  try {
    evId = body.bundleReport.typeReportMap.EVENT.objectReports[0].uid
  } catch {}
  if (!evId) {
    const params = new URLSearchParams({
      program: programId,
      orgUnit: resolvedOrgUnitId,
      ouMode: "SELECTED",
      order: "createdAt:desc",
      pageSize: "1",
      fields: "event"
    })
    const latestRes = await api(`/api/tracker/events?${params.toString()}`)
    const latestJson = await latestRes.json()
    evId = latestJson.events?.[0]?.event ?? null
  }

  if (evId && persistLastId) {
    try {
      fs.writeFileSync("last_event_id.txt", evId)
      console.log(`Saved created event id to last_event_id.txt: ${evId}`)
    } catch (err) {
      console.warn(`Could not persist event id: ${err.message}`)
    }
  }

  return {
    response: body,
    eventId: evId,
    stageId: resolvedStageId,
    stageName: stageMeta.stageName,
    orgUnitId: resolvedOrgUnitId,
    orgUnitName: resolvedOrgUnitName,
    dataValues: resolvedDataValues
  }
}

async function main() {
  const result = await submitInspection({ persistLastId: true })
  console.log(JSON.stringify(result.response, null, 2))
  if (!result.eventId) {
    console.log("Could not determine created event id from response.")
  }
}

if (require.main === module) {
  main().catch(e => { console.error(e); process.exit(1) })
}

module.exports = {
  submitInspection,
  createInspection: submitInspection,
  getStageMetadata
}
