import React, { useMemo } from "react";
import {
  CircularLoader,
  NoticeBox,
  DataTable,
  TableHead,
  DataTableRow,
  DataTableColumnHeader,
  TableBody,
  DataTableCell,
  IconWarningFilled24	,
  IconQuestionFilled24,
  IconErrorFilled24,
  IconCheckmarkCircle24,
  Button
} from "@dhis2/ui";

import { fetchAllInspectionEvents } from '../API/fetchInspectionEvents.js';
import { useSchoolsQuery } from "../API/schoolsQuery.js";
import { useSchool } from "../context/SchoolContext.jsx";
import { SchoolEnum } from "../constants/SchoolEnum.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DAYS_UNTILL_WARNING = 30

function getDaysSince(occurredAt) {
  if (!occurredAt) {
    return null;
  }

  const occurredTime = Date.parse(occurredAt);
  if (Number.isNaN(occurredTime)) {
    return null;
  }

  const elapsed = Date.now() - occurredTime;
  return Math.floor(elapsed / MS_PER_DAY);
}

function formatDays(days) {
  if (days === null) {
    return "No inspections";
  }
  if (days === 0) {
    return "Today";
  }
  if (days === 1) {
    return "1 day";
  }
  return `${days} days`;
}

function getSymbol(days){
  if(days == null){
    return(<IconQuestionFilled24 color="gray"></IconQuestionFilled24>)
  }
  if(days > 60){
    // More than 2 months - Red
    return (<IconErrorFilled24 color="red"></IconErrorFilled24>)
  }
  if(days > 30){
    // More than 1 month - Orange
    return(<IconWarningFilled24 color="orange"></IconWarningFilled24>)
  }
  else{
    // Less than 1 month - Green
    return(<IconCheckmarkCircle24 color="green"></IconCheckmarkCircle24>)
  }
}

/**
 * Calculates a school inspection score (0-100) based on the most recent inspection.
 * 
 * Scoring breakdown:
 * 1. Facilities Availability (25 points): 5 points each for:
 *    - Electricity supply, Computer lab, Library, Playground, Handwashing facilities
 * 
 * 2. Facility Conditions (30 points): 10 points each for:
 *    - Electricity condition (0-5 scale → 0-10 points)
 *    - Computer lab condition (0-5 scale → 0-10 points)
 *    - Handwashing condition (0-5 scale → 0-10 points)
 * 
 * 3. Classroom Condition (20 points):
 *    - Percentage of classrooms in good condition
 *    - Score = (goodClassrooms / totalClassrooms) * 20
 * 
 * 4. Toilet Availability (25 points):
 *    - Based on student-to-toilet ratio (standard: 25 students per toilet)
 *    - Score = min(25, (toilets * 25 / students) * 25)
 * 
 * Total: 100 points maximum
 */
function calculateInspectionScore(event, studentCount) {
  if (!event || !event.dataValues) {
    return null;
  }

  // Create a map of data values for easy lookup
  const dataValuesMap = {};
  event.dataValues.forEach(dv => {
    dataValuesMap[dv.dataElement] = dv.value;
  });

  let score = 0;

  // 1. Facilities Availability (25 points: 5 points each)
  const hasElectricity = dataValuesMap['IKiSAA19Xvl'] === 'true';
  const hasComputerLab = dataValuesMap['Nvp4hIbXrzF'] === 'true';
  const hasLibrary = dataValuesMap['Y6DQqwTdhiZ'] === 'true';
  const hasPlayground = dataValuesMap['XThfmg6f2oC'] === 'true';
  const hasHandwashing = dataValuesMap['n9KwS4rY2HC'] === 'true';

  if (hasElectricity) score += 5;
  if (hasComputerLab) score += 5;
  if (hasLibrary) score += 5;
  if (hasPlayground) score += 5;
  if (hasHandwashing) score += 5;

  // 2. Facility Conditions (30 points: 10 points each)
  // Convert 0-5 scale to 0-10 points (multiply by 2)
  const electricityCondition = parseInt(dataValuesMap['MH2eDd7qWxR']) || 0;
  const computerLabCondition = parseInt(dataValuesMap['gzhjCMe7OyS']) || 0;
  const handwashingCondition = parseInt(dataValuesMap['ie3bFiVatHT']) || 0;

  score += electricityCondition * 2; // 0-10 points
  score += computerLabCondition * 2; // 0-10 points
  score += handwashingCondition * 2; // 0-10 points

  // 3. Classroom Condition (20 points)
  const totalClassrooms = parseInt(dataValuesMap['ya5SyA5hej4']) || 0;
  const goodClassrooms = parseInt(dataValuesMap['XIgpDhDC4Ol']) || 0;
  
  if (totalClassrooms > 0) {
    const classroomPercentage = goodClassrooms / totalClassrooms;
    score += classroomPercentage * 20; // 0-20 points
  }

  // 4. Toilet Availability (25 points)
  const teacherToilets = parseInt(dataValuesMap['I13NTyLrHBm']) || 0;
  if (studentCount && teacherToilets > 0) {
    const studentsPerToilet = studentCount / teacherToilets;
    const standardRatio = 25; // Standard: 25 students per toilet
    // If ratio is better than standard, get full points
    // Otherwise, scale down proportionally
    if (studentsPerToilet <= standardRatio) {
      score += 25;
    } else {
      // Scale down: if ratio is 2x standard, get 50% of points, etc.
      const ratioScore = (standardRatio / studentsPerToilet) * 25;
      score += Math.min(25, ratioScore);
    }
  }

  return Math.round(score);
}

export function Homepage({ onNavigate }) {

  const {
    loading: inspectionsLoading,
    error: inspectionsError,
    data: inspectionsData
  } = fetchAllInspectionEvents();

  const {
    loading: schoolsLoading,
    error: schoolsError,
    data: schoolsData,
  } = useSchoolsQuery();


  // Get school id from the context provided by App.jsx
  const { schoolId, setSchoolId } = useSchool();


  const rows = useMemo(() => {
    const events = inspectionsData?.events?.events ?? [];
    if (events.length === 0) {
      return [];
    }

    const grouped = events.reduce((acc, event) => {
      const schoolId = event.orgUnit ?? 'Unknown';
      if(!schoolId) return acc;
  
      if (!acc[schoolId]) {
        acc[schoolId] = [];
      }
      acc[schoolId].push(event);
      return acc;
    }, {});

    const schools = schoolsData?.schools.children ?? [];

    return schools
      .map((school) => {
        const schoolEvents = grouped[school.id] ?? [];
        
        // Filter to only past/present inspections (exclude future dates)
        const now = Date.now();
        const pastEvents = schoolEvents.filter(event => {
          const eventDate = Date.parse(event.occurredAt ?? event.createdAt ?? 0);
          return eventDate <= now;
        });
        
        // Sort past events by date (most recent first)
        pastEvents.sort(
          (a, b) => Date.parse(b.occurredAt ?? b.createdAt ?? 0) -
            Date.parse(a.occurredAt ?? a.createdAt ?? 0)
        );
        
        const latest = pastEvents[0] ?? null;
        const occurredAt = latest?.occurredAt ?? latest?.createdAt ?? null;
        const daysSince = getDaysSince(occurredAt);

        // Get student count for score calculation
        const schoolInfo = SchoolEnum.byId(school.id);
        const studentCount = schoolInfo?.studentCount ?? null;
        
        // Calculate inspection score
        const score = latest ? calculateInspectionScore(latest, studentCount) : null;

        return {
            id: school.id,
            name: school.name || "Unnamed school",
            daysSince,
            display: formatDays(daysSince),
            score,
        };
      })
      .sort((a, b) => {
        // Sort by daysSince: null (no inspections) first, then highest to lowest
        // Schools with longest time since inspection at top, most recent at bottom
        if (a.daysSince === null && b.daysSince === null) {
          return a.name.localeCompare(b.name); // If both null, sort alphabetically
        }
        if (a.daysSince === null) return -1; // null goes to top
        if (b.daysSince === null) return 1; // null goes to top
        return b.daysSince - a.daysSince; // Descending: highest days first
      });
    }, [inspectionsData, schoolsData]);

  if (inspectionsLoading || schoolsLoading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
        }}
      >
        <CircularLoader small />
        <span>Loading inspection summaries…</span>
      </div>
    );
  }

  if (inspectionsError || schoolsError) {
    return (
      <NoticeBox error title="Could not load inspection data">
        {(inspectionsError ?? schoolsError).message ?? "Unknown error"}
      </NoticeBox>
    );
  }

  if (rows.length === 0) {
    return (
      <NoticeBox title="No schools found">
        The Jambalaya cluster did not return any schools.
      </NoticeBox>
    );
  }

  return (
    <div>
      <h1>Overview</h1>
      <DataTable>
        <TableHead>
          <DataTableRow>
            <DataTableColumnHeader>Status</DataTableColumnHeader>
            <DataTableColumnHeader>School name</DataTableColumnHeader>
            <DataTableColumnHeader>Score</DataTableColumnHeader>
            <DataTableColumnHeader>Days since last inspection</DataTableColumnHeader>
            <DataTableColumnHeader>History</DataTableColumnHeader>
            <DataTableColumnHeader>Inspection</DataTableColumnHeader>
            <DataTableColumnHeader>Resource Count</DataTableColumnHeader>
          </DataTableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <DataTableRow key={row.id}>
              <DataTableCell>{getSymbol(row.daysSince)}</DataTableCell>
              <DataTableCell>{row.name}</DataTableCell>
              <DataTableCell>
                {row.score !== null ? (
                  <span style={{ 
                    fontWeight: 'bold',
                    fontSize: '1.1rem',
                    color: row.score >= 80 ? '#22c55e' : row.score >= 60 ? '#f59e0b' : '#ef4444'
                  }}>
                    {row.score}/100
                  </span>
                ) : (
                  <span style={{ color: '#999' }}>—</span>
                )}
              </DataTableCell>
              <DataTableCell>{row.display}</DataTableCell>
              <DataTableCell>
                <Button
                  onClick={() => { setSchoolId(row.id); onNavigate("History"); }}
                >
                  Show history
                </Button>
              </DataTableCell>
              <DataTableCell>
                <Button primary 
                  onClick={() => { setSchoolId(row.id); onNavigate("InspectionForm"); }}
                >
                  Start inspection
                </Button>
              </DataTableCell>
              <DataTableCell>
                <Button primary 
                  onClick={() => { setSchoolId(row.id); onNavigate("ResourceCount"); }}
                >
                  Count resources
                </Button>
              </DataTableCell>
            </DataTableRow>
          ))}
        </TableBody>
      </DataTable>
    </div>
  );
}
