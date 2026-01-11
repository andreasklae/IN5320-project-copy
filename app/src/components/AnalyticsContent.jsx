import { useState, useMemo } from "react";
import { useSchool } from "../context/SchoolContext.jsx";
import { fetchAllInspectionEvents } from '../API/fetchInspectionEvents.js';
import { fetchAllResourceCounts } from '../API/fetchResourceEvents.js';
import { useSchoolsQuery } from "../API/schoolsQuery.js";
import { SchoolEnum } from "../constants/SchoolEnum.js";
import {
  SingleSelectField,
  SingleSelectOption,
  NoticeBox,
  CircularLoader,
  Card,
  Button,
  IconCheckmarkCircle24,
  IconCross24,
  IconWarningFilled24,
  IconQuestionFilled24,
  IconErrorFilled24,
  IconChevronDown24,
  IconChevronUp24,
} from "@dhis2/ui";
import { CustomTooltip } from './CustomTooltip.jsx';
import { ResourceCard } from './ResourceCard.jsx';
import { ChartLine } from './ChartLine.jsx';
import { ChartArea } from './ChartArea.jsx';
import { CollapsibleChartSection } from './CollapsibleChartSection.jsx';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

// Field mappings from inspection form
const FIELD_NAMES = {
  'IKiSAA19Xvl': 'Electricity supply',
  'MH2eDd7qWxR': 'Electricity condition',
  'Nvp4hIbXrzF': 'Computer lab',
  'gzhjCMe7OyS': 'Computer lab condition',
  'Y6DQqwTdhiZ': 'Library',
  'XThfmg6f2oC': 'Playground',
  'n9KwS4rY2HC': 'Handwashing facilities',
  'ie3bFiVatHT': 'Handwashing condition',
  'ya5SyA5hej4': 'Total classrooms',
  'XIgpDhDC4Ol': 'Classrooms in good condition',
  'I13NTyLrHBm': 'Functional teacher toilets',
};

// Resource count data element IDs
const RESOURCE_FIELDS = {
  SEATS_ACTUAL: 'yFg7edPn9Td',
  DESKS_ACTUAL: 'Tkt7Q54WtFn',
  TB_ENGLISH: 'OssnOal5Wz9',
  TB_INTSCI: 'nJrcLl1ctgD',
  TB_MATHS: 'mMAjM8I7HdT',
  TB_SCIENCE: 'YrsokpHgEcG',
  TB_SES: 'gmGnElbfXi8',
  TEACHERS_ENGLISH: 'N9gxiwOWHTa',
  TEACHERS_SCIENCE: 'oUt00jQHC6E',
  TEACHERS_INTSCI: 'H4GyogYK3mC',
  TEACHERS_MATHS: 'EUcCvvuf1Xt',
  TEACHERS_SES: 'oG3HFQuggza',
};

// Standards for minimum ratios
const STANDARDS = {
  SEATS_PER_STUDENT: 1,
  DESKS_PER_STUDENT: 1,
  TEXTBOOKS_PER_STUDENT: 1,
  STUDENTS_PER_CLASSROOM: 53,
  STUDENTS_PER_TEACHER: 45,
  STUDENTS_PER_TOILET: 25,
};


// Helper functions from Homepage
const MS_PER_DAY = 24 * 60 * 60 * 1000;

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
    return "1 day ago";
  }
  return `${days} days ago`;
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

export function AnalyticsContent({ title = "School Inspection Analytics", afterContent = null }) {
  const { schoolId, setSchoolId } = useSchool();
  
  // Initialize with schoolId from context if available, otherwise empty string
  const [selectedSchool, setSelectedSchool] = useState(() => schoolId || '');
  
  // State for collapsible sections
  const [showInfrastructureTrends, setShowInfrastructureTrends] = useState(false);
  const [showFurnitureTrends, setShowFurnitureTrends] = useState(false);
  const [showTextbookTrends, setShowTextbookTrends] = useState(false);
  const [showTeacherTrends, setShowTeacherTrends] = useState(false);

  const {
    loading: schoolsLoading,
    error: schoolsError,
    data: schoolsData
  } = useSchoolsQuery();

  // Fetch ALL inspections (same as homepage)
  const {
    loading: inspectionsLoading,
    error: inspectionsError,
    data: inspectionsData,
  } = fetchAllInspectionEvents();

  // Fetch ALL resource counts
  const {
    loading: resourcesLoading,
    error: resourcesError,
    data: resourcesData,
  } = fetchAllResourceCounts();

  const handleSchoolChange = (newSchoolId) => {
    setSelectedSchool(newSchoolId);
    setSchoolId(newSchoolId);
  };

  // Process inspection data - filter by selected school
  const inspections = useMemo(() => {
    if (!selectedSchool) return [];
    
    const events = inspectionsData?.events?.events ?? [];
    
    // Filter events for the selected school
    const schoolEvents = events.filter(event => event.orgUnit === selectedSchool);
    
    return schoolEvents
      .map(event => {
        const dataValuesMap = {};
        event.dataValues?.forEach(dv => {
          dataValuesMap[dv.dataElement] = dv.value;
        });
        
        return {
          id: event.event,
          date: event.occurredAt,
          orgUnit: event.orgUnit,
          orgUnitName: event.orgUnitName,
          dataValues: dataValuesMap,
          notes: event.notes?.[0]?.value || '',
        };
      })
      .sort((a, b) => new Date(a.date) - new Date(b.date)); // Oldest first for charts
  }, [inspectionsData, selectedSchool]);

  const selectedSchoolInfo = useMemo(
    () => SchoolEnum.byId(selectedSchool),
    [selectedSchool]
  );
  const studentCount = selectedSchoolInfo?.studentCount ?? null;

  // Process resource count data - get all events and latest for selected school
  const resourceCounts = useMemo(() => {
    if (!selectedSchool) return { latest: null, timeline: [] };
    
    const events = resourcesData?.events?.events ?? [];
    const schoolEvents = events.filter(event => event.orgUnit === selectedSchool);
    
    if (schoolEvents.length === 0) return { latest: null, timeline: [] };
    
    // Sort by date
    const sortedEvents = [...schoolEvents].sort((a, b) => 
      new Date(a.occurredAt) - new Date(b.occurredAt)
    );
    
    // Get timeline data
    const timeline = sortedEvents.map(event => {
      const dataValuesMap = {};
      event.dataValues?.forEach(dv => {
        dataValuesMap[dv.dataElement] = parseInt(dv.value) || 0;
      });
      const eventDate = new Date(event.occurredAt);
      return {
        date: eventDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' }),
        fullDate: event.occurredAt,
        eventId: event.event, // Add unique identifier for each resource count event
        seats: dataValuesMap[RESOURCE_FIELDS.SEATS_ACTUAL] || 0,
        desks: dataValuesMap[RESOURCE_FIELDS.DESKS_ACTUAL] || 0,
        // Textbooks by subject
        tbEnglish: dataValuesMap[RESOURCE_FIELDS.TB_ENGLISH] || 0,
        tbIntSci: dataValuesMap[RESOURCE_FIELDS.TB_INTSCI] || 0,
        tbMaths: dataValuesMap[RESOURCE_FIELDS.TB_MATHS] || 0,
        tbScience: dataValuesMap[RESOURCE_FIELDS.TB_SCIENCE] || 0,
        tbSES: dataValuesMap[RESOURCE_FIELDS.TB_SES] || 0,
        textbooksTotal: (dataValuesMap[RESOURCE_FIELDS.TB_ENGLISH] || 0) +
                        (dataValuesMap[RESOURCE_FIELDS.TB_INTSCI] || 0) +
                        (dataValuesMap[RESOURCE_FIELDS.TB_MATHS] || 0) +
                        (dataValuesMap[RESOURCE_FIELDS.TB_SCIENCE] || 0) +
                        (dataValuesMap[RESOURCE_FIELDS.TB_SES] || 0),
        // Teachers by subject
        teachersEnglish: dataValuesMap[RESOURCE_FIELDS.TEACHERS_ENGLISH] || 0,
        teachersScience: dataValuesMap[RESOURCE_FIELDS.TEACHERS_SCIENCE] || 0,
        teachersIntSci: dataValuesMap[RESOURCE_FIELDS.TEACHERS_INTSCI] || 0,
        teachersMaths: dataValuesMap[RESOURCE_FIELDS.TEACHERS_MATHS] || 0,
        teachersSES: dataValuesMap[RESOURCE_FIELDS.TEACHERS_SES] || 0,
        teachersTotal: (dataValuesMap[RESOURCE_FIELDS.TEACHERS_ENGLISH] || 0) +
                       (dataValuesMap[RESOURCE_FIELDS.TEACHERS_SCIENCE] || 0) +
                       (dataValuesMap[RESOURCE_FIELDS.TEACHERS_INTSCI] || 0) +
                       (dataValuesMap[RESOURCE_FIELDS.TEACHERS_MATHS] || 0) +
                       (dataValuesMap[RESOURCE_FIELDS.TEACHERS_SES] || 0),
      };
    });
    
    // Get latest
    const latest = sortedEvents[sortedEvents.length - 1];
    const dataValuesMap = {};
    latest.dataValues?.forEach(dv => {
      dataValuesMap[dv.dataElement] = parseInt(dv.value) || 0;
    });
    
    return {
      latest: {
        date: latest.occurredAt,
        dataValues: dataValuesMap,
      },
      timeline,
    };
  }, [resourcesData, selectedSchool]);

  const latestResourceCount = resourceCounts.latest;

  // Calculate ratios with color coding
  const ratios = useMemo(() => {
    if (!latestResourceCount || inspections.length === 0 || !studentCount) return null;
    
    const latest = inspections[inspections.length - 1]; // Most recent inspection
    const rc = latestResourceCount.dataValues;
    
    // Get classroom and toilet counts from latest inspection
    const totalClassrooms = parseInt(latest.dataValues['ya5SyA5hej4']) || 0;
    const teacherToilets = parseInt(latest.dataValues['I13NTyLrHBm']) || 0;
    
    // Calculate totals
    const totalSeats = rc[RESOURCE_FIELDS.SEATS_ACTUAL] || 0;
    const totalDesks = rc[RESOURCE_FIELDS.DESKS_ACTUAL] || 0;
    
    // Textbooks by subject
    const tbEnglish = rc[RESOURCE_FIELDS.TB_ENGLISH] || 0;
    const tbIntSci = rc[RESOURCE_FIELDS.TB_INTSCI] || 0;
    const tbMaths = rc[RESOURCE_FIELDS.TB_MATHS] || 0;
    const tbScience = rc[RESOURCE_FIELDS.TB_SCIENCE] || 0;
    const tbSES = rc[RESOURCE_FIELDS.TB_SES] || 0;
    
    // Teachers by subject
    const teachersEnglish = rc[RESOURCE_FIELDS.TEACHERS_ENGLISH] || 0;
    const teachersScience = rc[RESOURCE_FIELDS.TEACHERS_SCIENCE] || 0;
    const teachersIntSci = rc[RESOURCE_FIELDS.TEACHERS_INTSCI] || 0;
    const teachersMaths = rc[RESOURCE_FIELDS.TEACHERS_MATHS] || 0;
    const teachersSES = rc[RESOURCE_FIELDS.TEACHERS_SES] || 0;
    
    const totalTeachers = teachersEnglish + teachersScience + teachersIntSci + teachersMaths + teachersSES;
    
    // Calculate per-student ratios
    const seatsPerStudent = totalSeats / studentCount;
    const desksPerStudent = totalDesks / studentCount;
    const studentsPerClassroom = totalClassrooms > 0 ? studentCount / totalClassrooms : 0;
    const studentsPerToilet = teacherToilets > 0 ? studentCount / teacherToilets : 0;
    
    // Per-student ratios for each textbook subject
    const tbEnglishPerStudent = tbEnglish / studentCount;
    const tbIntSciPerStudent = tbIntSci / studentCount;
    const tbMathsPerStudent = tbMaths / studentCount;
    const tbSciencePerStudent = tbScience / studentCount;
    const tbSESPerStudent = tbSES / studentCount;
    
    // Students per teacher for each subject
    const studentsPerTeacherEnglish = teachersEnglish > 0 ? studentCount / teachersEnglish : 0;
    const studentsPerTeacherIntSci = teachersIntSci > 0 ? studentCount / teachersIntSci : 0;
    const studentsPerTeacherMaths = teachersMaths > 0 ? studentCount / teachersMaths : 0;
    const studentsPerTeacherScience = teachersScience > 0 ? studentCount / teachersScience : 0;
    const studentsPerTeacherSES = teachersSES > 0 ? studentCount / teachersSES : 0;
    
    // Color coding helper functions
    const getPerStudentStatus = (ratio, standard) => {
      if (ratio >= standard) return 'good';
      if (ratio >= standard * 0.7) return 'warning';
      return 'poor';
    };
    
    const getStudentsPerStatus = (ratio, maximum) => {
      if (ratio < maximum) return 'good';
      if (ratio < maximum * 1.15) return 'warning';
      return 'poor';
    };
    
    return {
      seats: {
        total: totalSeats,
        ratio: seatsPerStudent,
        ratioDisplay: `${seatsPerStudent.toFixed(2)} per student`,
        status: getPerStudentStatus(seatsPerStudent, STANDARDS.SEATS_PER_STUDENT),
        label: 'Seats',
        standard: 'Min 1 per student',
      },
      desks: {
        total: totalDesks,
        ratio: desksPerStudent,
        ratioDisplay: `${desksPerStudent.toFixed(2)} per student`,
        status: getPerStudentStatus(desksPerStudent, STANDARDS.DESKS_PER_STUDENT),
        label: 'Desks',
        standard: 'Min 1 per student',
      },
      // Textbooks by subject
      tbEnglish: {
        total: tbEnglish,
        ratio: tbEnglishPerStudent,
        ratioDisplay: `${tbEnglishPerStudent.toFixed(2)} per student`,
        status: getPerStudentStatus(tbEnglishPerStudent, STANDARDS.TEXTBOOKS_PER_STUDENT),
        label: 'English Textbooks',
        standard: 'Min 1 per student',
      },
      tbMaths: {
        total: tbMaths,
        ratio: tbMathsPerStudent,
        ratioDisplay: `${tbMathsPerStudent.toFixed(2)} per student`,
        status: getPerStudentStatus(tbMathsPerStudent, STANDARDS.TEXTBOOKS_PER_STUDENT),
        label: 'Maths Textbooks',
        standard: 'Min 1 per student',
      },
      tbScience: {
        total: tbScience,
        ratio: tbSciencePerStudent,
        ratioDisplay: `${tbSciencePerStudent.toFixed(2)} per student`,
        status: getPerStudentStatus(tbSciencePerStudent, STANDARDS.TEXTBOOKS_PER_STUDENT),
        label: 'Science Textbooks',
        standard: 'Min 1 per student',
      },
      tbIntSci: {
        total: tbIntSci,
        ratio: tbIntSciPerStudent,
        ratioDisplay: `${tbIntSciPerStudent.toFixed(2)} per student`,
        status: getPerStudentStatus(tbIntSciPerStudent, STANDARDS.TEXTBOOKS_PER_STUDENT),
        label: 'Int. Science Textbooks',
        standard: 'Min 1 per student',
      },
      tbSES: {
        total: tbSES,
        ratio: tbSESPerStudent,
        ratioDisplay: `${tbSESPerStudent.toFixed(2)} per student`,
        status: getPerStudentStatus(tbSESPerStudent, STANDARDS.TEXTBOOKS_PER_STUDENT),
        label: 'SES Textbooks',
        standard: 'Min 1 per student',
      },
      classrooms: {
        total: totalClassrooms,
        ratio: studentsPerClassroom,
        ratioDisplay: `${studentsPerClassroom.toFixed(0)} students per classroom`,
        status: getStudentsPerStatus(studentsPerClassroom, STANDARDS.STUDENTS_PER_CLASSROOM),
        label: 'Classrooms',
        standard: 'Max 53 per teacher',
      },
      // Teachers by subject
      teachersEnglish: {
        total: teachersEnglish,
        ratio: studentsPerTeacherEnglish,
        ratioDisplay: `${studentsPerTeacherEnglish.toFixed(0)} students per teacher`,
        status: getStudentsPerStatus(studentsPerTeacherEnglish, STANDARDS.STUDENTS_PER_TEACHER),
        label: 'English Teachers',
        standard: 'Max 45 per teacher',
      },
      teachersMaths: {
        total: teachersMaths,
        ratio: studentsPerTeacherMaths,
        ratioDisplay: `${studentsPerTeacherMaths.toFixed(0)} students per teacher`,
        status: getStudentsPerStatus(studentsPerTeacherMaths, STANDARDS.STUDENTS_PER_TEACHER),
        label: 'Maths Teachers',
        standard: 'Max 45 per teacher',
      },
      teachersScience: {
        total: teachersScience,
        ratio: studentsPerTeacherScience,
        ratioDisplay: `${studentsPerTeacherScience.toFixed(0)} students per teacher`,
        status: getStudentsPerStatus(studentsPerTeacherScience, STANDARDS.STUDENTS_PER_TEACHER),
        label: 'Science Teachers',
        standard: 'Max 45 per teacher',
      },
      teachersIntSci: {
        total: teachersIntSci,
        ratio: studentsPerTeacherIntSci,
        ratioDisplay: `${studentsPerTeacherIntSci.toFixed(0)} students per teacher`,
        status: getStudentsPerStatus(studentsPerTeacherIntSci, STANDARDS.STUDENTS_PER_TEACHER),
        label: 'Int. Science Teachers',
        standard: 'Max 45 per teacher',
      },
      teachersSES: {
        total: teachersSES,
        ratio: studentsPerTeacherSES,
        ratioDisplay: `${studentsPerTeacherSES.toFixed(0)} students per teacher`,
        status: getStudentsPerStatus(studentsPerTeacherSES, STANDARDS.STUDENTS_PER_TEACHER),
        label: 'SES Teachers',
        standard: 'Max 45 per teacher',
      },
      toilets: {
        total: teacherToilets,
        ratio: studentsPerToilet,
        ratioDisplay: `${studentsPerToilet.toFixed(0)} students per toilet`,
        status: getStudentsPerStatus(studentsPerToilet, STANDARDS.STUDENTS_PER_TOILET),
        label: 'Toilets',
        standard: 'Max 25 per teacher',
      },
    };
  }, [latestResourceCount, inspections, studentCount]);

  // Calculate summary statistics and chart data
  const { summary, chartData } = useMemo(() => {
    if (inspections.length === 0) return { summary: null, chartData: null };

    const latest = inspections[inspections.length - 1]; // Most recent (at end after sort)
    const hasElectricity = latest.dataValues['IKiSAA19Xvl'] === 'true';
    const hasComputerLab = latest.dataValues['Nvp4hIbXrzF'] === 'true';
    const hasLibrary = latest.dataValues['Y6DQqwTdhiZ'] === 'true';
    const hasPlayground = latest.dataValues['XThfmg6f2oC'] === 'true';
    const hasHandwashing = latest.dataValues['n9KwS4rY2HC'] === 'true';
    
    // Get condition ratings (0-5 Likert scale)
    const electricityCondition = parseInt(latest.dataValues['MH2eDd7qWxR']) || 0;
    const computerLabCondition = parseInt(latest.dataValues['gzhjCMe7OyS']) || 0;
    const handwashingCondition = parseInt(latest.dataValues['ie3bFiVatHT']) || 0;
    // Note: Playground condition (JzZfwXtdL6G) uses empty option set in API - cannot store values
    
    const totalClassrooms = parseInt(latest.dataValues['ya5SyA5hej4']) || 0;
    const goodClassrooms = parseInt(latest.dataValues['XIgpDhDC4Ol']) || 0;
    const teacherToilets = parseInt(latest.dataValues['I13NTyLrHBm']) || 0;

    // Prepare data for charts
    const timelineData = inspections.map(inspection => {
      const dv = inspection.dataValues;
      const inspectionDate = new Date(inspection.date);
      return {
        date: inspectionDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' }),
        fullDate: inspection.date,
        inspectionId: inspection.id, // Add unique identifier for each inspection
        electricity: dv['IKiSAA19Xvl'] === 'true' ? 1 : 0,
        computerLab: dv['Nvp4hIbXrzF'] === 'true' ? 1 : 0,
        library: dv['Y6DQqwTdhiZ'] === 'true' ? 1 : 0,
        playground: dv['XThfmg6f2oC'] === 'true' ? 1 : 0,
        handwashing: dv['n9KwS4rY2HC'] === 'true' ? 1 : 0,
        electricityCondition: parseInt(dv['MH2eDd7qWxR']) || 0,
        computerLabCondition: parseInt(dv['gzhjCMe7OyS']) || 0,
        handwashingCondition: parseInt(dv['ie3bFiVatHT']) || 0,
        totalClassrooms: parseInt(dv['ya5SyA5hej4']) || 0,
        goodClassrooms: parseInt(dv['XIgpDhDC4Ol']) || 0,
        teacherToilets: parseInt(dv['I13NTyLrHBm']) || 0,
        notes: inspection.notes,
      };
    });

    const daysSince = getDaysSince(latest.date);

    // Calculate inspection score
    // Convert dataValuesMap back to array format for calculateInspectionScore
    const latestEvent = {
      dataValues: Object.entries(latest.dataValues).map(([dataElement, value]) => ({
        dataElement,
        value: String(value),
      })),
    };
    const score = calculateInspectionScore(latestEvent, studentCount);

    return {
      summary: {
        totalInspections: inspections.length,
        lastInspection: latest.date,
        daysSince,
        score,
        facilities: {
          electricity: { has: hasElectricity, condition: electricityCondition },
          computerLab: { has: hasComputerLab, condition: computerLabCondition },
          library: { has: hasLibrary, condition: null },
          playground: { has: hasPlayground, condition: null }, // Empty option set in API
          handwashing: { has: hasHandwashing, condition: handwashingCondition },
        },
        classrooms: {
          total: totalClassrooms,
          good: goodClassrooms,
          percentage: totalClassrooms > 0 ? Math.round((goodClassrooms / totalClassrooms) * 100) : 0,
        },
        teacherToilets,
        latestNotes: latest.notes || 'No notes recorded',
      },
      chartData: {
        timeline: timelineData,
      }
    };
  }, [inspections, studentCount]);

  const selectedSchoolName = useMemo(() => {
    if (!selectedSchool) return '';
    const school = schoolsData?.schools.children.find(s => s.id === selectedSchool);
    return school?.name || selectedSchoolInfo?.name || '';
  }, [schoolsData, selectedSchool, selectedSchoolInfo]);

  if (schoolsLoading) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <CircularLoader small />
        <span>Loading schools...</span>
      </div>
    );
  }

  if (schoolsError) {
    return (
      <NoticeBox error title="Could not load schools">
        {schoolsError.message}
      </NoticeBox>
    );
  }


  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>{title}</h1>
      
      {/* School Selector */}
      <div style={{ marginBottom: '2rem', maxWidth: '400px' }}>
        {schoolsData && (
          <SingleSelectField
            label="Select School"
            selected={selectedSchool || undefined}
            onChange={({ selected }) => handleSchoolChange(selected)}
            placeholder="Choose a school to view analytics..."
            empty="No schools available"
          >
            {schoolsData.schools.children.map((school) => (
              <SingleSelectOption
                key={school.id}
                label={school.name}
                value={school.id}
            />
          ))}
          </SingleSelectField>
        )}
      </div>

      {/* Content */}
      {!selectedSchool && (
        <NoticeBox title="No school selected">
          Please select a school from the dropdown above to view inspection analytics.
        </NoticeBox>
      )}

      {selectedSchool && inspectionsLoading && (
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <CircularLoader small />
          <span>Loading inspection data...</span>
      </div>
      )}

      {selectedSchool && inspectionsError && (
        <NoticeBox error title="Could not load inspections">
          {inspectionsError.message}
        </NoticeBox>
      )}

      {selectedSchool && !inspectionsLoading && !inspectionsError && inspections.length === 0 && (
        <NoticeBox warning title="No inspections found">
          No inspection records found for {selectedSchoolName}.
        </NoticeBox>
      )}

      {selectedSchool && !inspectionsLoading && !inspectionsError && inspections.length > 0 && summary && chartData && (
        <div>
          {/* ==================== OVERVIEW SECTION ==================== */}
          <h2 style={{ marginTop: '2rem', marginBottom: '1rem', fontSize: '1.5rem', borderBottom: '2px solid #2c6693', paddingBottom: '0.5rem' }}>
            Overview
          </h2>

          {/* Current Condition Summary */}
          <Card style={{ marginBottom: '2rem' }}>
            <div style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                <h3 style={{ margin: 0 }}>Current Condition</h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {getSymbol(summary.daysSince)}
                  <span style={{ fontSize: '1rem', fontWeight: '500' }}>
                    {formatDays(summary.daysSince)}
                  </span>
                </div>
              </div>
              
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', 
                gap: '1.5rem',
                marginTop: '1.5rem'
              }}>
                <div>
                  <h4 style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1rem', color: '#666' }}>
                    Last Inspection Date
                  </h4>
                  <p style={{ margin: 0, fontSize: '1.25rem', fontWeight: '500' }}>
                    {new Date(summary.lastInspection).toLocaleDateString('en-US', { 
                      weekday: 'long', 
                      year: 'numeric', 
                      month: 'long', 
                      day: 'numeric' 
                    })}
                  </p>
                </div>

                <div>
                  <h4 style={{ marginTop: 0, marginBottom: '1rem', fontSize: '1rem', color: '#666' }}>
                    Latest Inspection Notes
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.95rem', lineHeight: '1.5' }}>
                    {summary.latestNotes}
                  </p>
                </div>
              </div>
            </div>
          </Card>

          {/* Summary Cards */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', 
            gap: '1rem',
            marginBottom: '2rem'
          }}>
            <Card>
              <div style={{ padding: '1.5rem' }}>
                <h3 style={{ marginTop: 0, marginBottom: '0.5rem' }}>Inspection Score</h3>
                <div style={{ 
                  fontSize: '2rem', 
                  fontWeight: 'bold', 
                  color: summary.score >= 80 ? '#22c55e' : summary.score >= 60 ? '#f59e0b' : '#ef4444'
                }}>
                  {summary.score !== null ? `${summary.score}/100` : '-'}
                </div>
                <div style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.5rem' }}>
                  {summary.score !== null && (
                    summary.score >= 80 ? 'Good condition' :
                    summary.score >= 60 ? 'Needs improvement' :
                    'Poor condition'
                  )}
                </div>
              </div>
            </Card>

            <Card>
              <div style={{ padding: '1.5rem' }}>
                <h3 style={{ marginTop: 0, marginBottom: '0.5rem' }}>Student Enrollment</h3>
                <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#2c6693' }}>
                  {studentCount ?? '-'}
                </div>
                <div style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.5rem' }}>
                  From 2025
                </div>
              </div>
            </Card>

            <Card>
              <div style={{ padding: '1.5rem' }}>
                <h3 style={{ marginTop: 0, marginBottom: '0.5rem' }}>Total Inspections</h3>
                <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#2c6693' }}>
                  {summary.totalInspections}
                </div>
                <div style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.5rem' }}>
                  From {new Date(inspections[0].date).getFullYear()} to {new Date(summary.lastInspection).getFullYear()}
                </div>
              </div>
            </Card>
          </div>

          {/* ==================== INFRASTRUCTURE SECTION ==================== */}
          <h2 style={{ marginTop: '3rem', marginBottom: '1rem', fontSize: '1.5rem', borderBottom: '2px solid #2c6693', paddingBottom: '0.5rem' }}>
            School Infrastructure
          </h2>

          {/* Facilities Availability */}
          <h3 style={{ marginTop: '1.5rem', marginBottom: '0.75rem', color: '#4b5563' }}>Basic Facilities</h3>
          <Card style={{ marginBottom: '2rem' }}>
            <div style={{ padding: '1.5rem' }}>
              <h4 style={{ marginTop: 0, marginBottom: '1rem', fontSize: '0.95rem', color: '#666' }}>Available Facilities</h4>
              <div style={{ 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
                gap: '0.75rem'
              }}>
                {Object.entries(summary.facilities).map(([key, facility]) => (
                  <div key={key} style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.75rem',
                    padding: '0.75rem',
                    backgroundColor: facility.has ? '#f0f9f4' : '#fef2f2',
                    borderRadius: '6px',
                    border: facility.has ? '1px solid #82ca9d' : '1px solid #fca5a5'
                  }}>
                    {facility.has ? (
                      <IconCheckmarkCircle24 color="green" />
                    ) : (
                      <IconCross24 color="red" />
                    )}
                    <span style={{ 
                      fontSize: '0.95rem',
                      fontWeight: '500',
                      textTransform: 'capitalize' 
                    }}>
                      {key.replace(/([A-Z])/g, ' $1').trim()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Facility Conditions (for facilities with condition ratings) */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', 
            gap: '1rem',
            marginBottom: '2rem'
          }}>
            {/* Electricity */}
            {summary.facilities.electricity.has && (
              <Card>
                <div style={{ 
                  padding: '1.5rem',
                  backgroundColor: summary.facilities.electricity.condition >= 4 ? '#f0fdf4' : 
                                   summary.facilities.electricity.condition >= 3 ? '#fffbeb' : '#fef2f2',
                  borderLeft: summary.facilities.electricity.condition >= 4 ? '4px solid #22c55e' : 
                               summary.facilities.electricity.condition >= 3 ? '4px solid #f59e0b' : '4px solid #ef4444'
                }}>
                  <h4 style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '0.95rem' }}>
                    Electricity Supply
                  </h4>
                  <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#1f2937' }}>
                    {summary.facilities.electricity.condition}/5
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#666', marginTop: '0.5rem' }}>
                    {summary.facilities.electricity.condition >= 4 ? 'Excellent condition' :
                     summary.facilities.electricity.condition === 3 ? 'Fair condition' :
                     summary.facilities.electricity.condition === 2 ? 'Poor condition' :
                     summary.facilities.electricity.condition === 1 ? 'Very poor' : 'Not functioning'}
                  </div>
                </div>
              </Card>
            )}

            {/* Computer Lab */}
            {summary.facilities.computerLab.has && (
              <Card>
                <div style={{ 
                  padding: '1.5rem',
                  backgroundColor: summary.facilities.computerLab.condition >= 4 ? '#f0fdf4' : 
                                   summary.facilities.computerLab.condition >= 3 ? '#fffbeb' : '#fef2f2',
                  borderLeft: summary.facilities.computerLab.condition >= 4 ? '4px solid #22c55e' : 
                               summary.facilities.computerLab.condition >= 3 ? '4px solid #f59e0b' : '4px solid #ef4444'
                }}>
                  <h4 style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '0.95rem' }}>
                    Computer Lab
                  </h4>
                  <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#1f2937' }}>
                    {summary.facilities.computerLab.condition}/5
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#666', marginTop: '0.5rem' }}>
                    {summary.facilities.computerLab.condition >= 4 ? 'Excellent condition' :
                     summary.facilities.computerLab.condition === 3 ? 'Fair condition' :
                     summary.facilities.computerLab.condition === 2 ? 'Poor condition' :
                     summary.facilities.computerLab.condition === 1 ? 'Very poor' : 'Not functioning'}
                  </div>
                </div>
              </Card>
            )}

            {/* Handwashing */}
            {summary.facilities.handwashing.has && (
              <Card>
                <div style={{ 
                  padding: '1.5rem',
                  backgroundColor: summary.facilities.handwashing.condition >= 4 ? '#f0fdf4' : 
                                   summary.facilities.handwashing.condition >= 3 ? '#fffbeb' : '#fef2f2',
                  borderLeft: summary.facilities.handwashing.condition >= 4 ? '4px solid #22c55e' : 
                               summary.facilities.handwashing.condition >= 3 ? '4px solid #f59e0b' : '4px solid #ef4444'
                }}>
                  <h4 style={{ marginTop: 0, marginBottom: '0.75rem', fontSize: '0.95rem' }}>
                    Handwashing Facilities
                  </h4>
                  <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#1f2937' }}>
                    {summary.facilities.handwashing.condition}/5
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#666', marginTop: '0.5rem' }}>
                    {summary.facilities.handwashing.condition >= 4 ? 'Excellent condition' :
                     summary.facilities.handwashing.condition === 3 ? 'Fair condition' :
                     summary.facilities.handwashing.condition === 2 ? 'Poor condition' :
                     summary.facilities.handwashing.condition === 1 ? 'Very poor' : 'Not functioning'}
                  </div>
                </div>
              </Card>
            )}
          </div>

          {/* Classrooms & Toilets */}
          {resourceCounts.latest && (() => {
            const getCardStyle = (status) => {
              if (status === 'good') return { 
                backgroundColor: '#f0fdf4', 
                borderLeft: '4px solid #22c55e' 
              };
              if (status === 'warning') return { 
                backgroundColor: '#fffbeb', 
                borderLeft: '4px solid #f59e0b' 
              };
              return { 
                backgroundColor: '#fef2f2', 
                borderLeft: '4px solid #ef4444' 
              };
            };

            return (
              <>
                <h3 style={{ marginTop: '1.5rem', marginBottom: '0.75rem', color: '#4b5563' }}>Classrooms & Toilets</h3>
                <div style={{ 
                  display: 'grid', 
                  gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', 
                  gap: '1rem',
                  marginBottom: '2rem'
                }}>
                  <ResourceCard resource={ratios.classrooms} resourceKey="classrooms" />
                  <ResourceCard resource={ratios.toilets} resourceKey="toilets" />
                </div>
              </>
            );
          })()}

          {/* Infrastructure Trends (Collapsible) */}
          {inspections.length > 0 && (
            <>
              <div style={{ marginTop: '1rem', marginBottom: '1rem' }}>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'center'
                }}>
                  <Button 
                    onClick={() => setShowInfrastructureTrends(!showInfrastructureTrends)}
                    icon={showInfrastructureTrends ? <IconChevronUp24 /> : <IconChevronDown24 />}
                  >
                    {showInfrastructureTrends ? 'Hide' : 'Show'} Infrastructure Trends Over Time
                  </Button>
                </div>
              </div>

              {showInfrastructureTrends && (
                <>
                  {/* Classroom Condition */}
                  <ChartArea
                    title="Classroom Condition Over Time"
                    data={chartData.timeline}
                    areas={[
                      { dataKey: 'totalClassrooms', stroke: '#1976d2', fill: '#1976d2', name: 'Total Classrooms' },
                      { dataKey: 'goodClassrooms', stroke: '#22c55e', fill: '#22c55e', name: 'Good Condition' }
                    ]}
                    timelineData={chartData.timeline}
                    showCustomTooltip={true}
                  />

                  {/* Teacher Toilets */}
                  <ChartLine
                    title="Functional Teacher Toilets Over Time"
                    data={chartData.timeline}
                    lines={[
                      { dataKey: 'teacherToilets', stroke: '#2c6693', name: 'Teacher Toilets' }
                    ]}
                    yAxisDomain={undefined}
                    timelineData={chartData.timeline}
                    showCustomTooltip={true}
                  />

                  {/* Individual Facility Condition Charts */}
                  {summary.facilities.electricity.has && (
                    <ChartLine
                      title="Electricity Condition Over Time (0-5 Scale)"
                      data={chartData.timeline}
                      lines={[
                        { dataKey: 'electricityCondition', stroke: '#2c6693', name: 'Electricity Condition' }
                      ]}
                      yAxisDomain={[0, 5]}
                      timelineData={chartData.timeline}
                      showCustomTooltip={true}
                    />
                  )}

                  {summary.facilities.computerLab.has && (
                    <ChartLine
                      title="Computer Lab Condition Over Time (0-5 Scale)"
                      data={chartData.timeline}
                      lines={[
                        { dataKey: 'computerLabCondition', stroke: '#82ca9d', name: 'Computer Lab Condition' }
                      ]}
                      yAxisDomain={[0, 5]}
                      timelineData={chartData.timeline}
                      showCustomTooltip={true}
                    />
                  )}

                  {summary.facilities.handwashing.has && (
                    <ChartLine
                      title="Handwashing Facilities Condition Over Time (0-5 Scale)"
                      data={chartData.timeline}
                      lines={[
                        { dataKey: 'handwashingCondition', stroke: '#ffc658', name: 'Handwashing Condition' }
                      ]}
                      yAxisDomain={[0, 5]}
                      timelineData={chartData.timeline}
                      showCustomTooltip={true}
                    />
                  )}
                </>
              )}
            </>
          )}

          {/* ==================== RESOURCES SECTION ==================== */}
          {ratios && (
            <>
              <h2 style={{ marginTop: '3rem', marginBottom: '1rem', fontSize: '1.5rem', borderBottom: '2px solid #2c6693', paddingBottom: '0.5rem' }}>
                Resources
              </h2>
              
              {/* Helper function for card styling */}
              {(() => {
                const getCardStyle = (status) => {
                  if (status === 'good') return { 
                    backgroundColor: '#f0fdf4', 
                    borderLeft: '4px solid #22c55e' 
                  };
                  if (status === 'warning') return { 
                    backgroundColor: '#fffbeb', 
                    borderLeft: '4px solid #f59e0b' 
                  };
                  return { 
                    backgroundColor: '#fef2f2', 
                    borderLeft: '4px solid #ef4444' 
                  };
                };

                return (
                  <>
                    {/* Furniture */}
                    <h3 style={{ marginTop: '1.5rem', marginBottom: '0.75rem', color: '#4b5563' }}>Furniture</h3>
                    <div style={{ 
                      display: 'grid', 
                      gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', 
                      gap: '1rem',
                      marginBottom: '1rem'
                    }}>
                      <ResourceCard resource={ratios.seats} resourceKey="seats" />
                      <ResourceCard resource={ratios.desks} resourceKey="desks" />
                    </div>
                  </>
                );
              })()}

              {/* Furniture Trends */}
              {resourceCounts.timeline.length > 0 && (
                <>
                  <div style={{ marginTop: '2rem', marginBottom: '1rem' }}>
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'center'
                    }}>
                      <Button 
                        onClick={() => setShowFurnitureTrends(!showFurnitureTrends)}
                        icon={showFurnitureTrends ? <IconChevronUp24 /> : <IconChevronDown24 />}
                      >
                        {showFurnitureTrends ? 'Hide' : 'Show'} Furniture Trends
                      </Button>
                    </div>
                  </div>

                  {showFurnitureTrends && (
                    <>
                      {/* Desks */}
                      <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>Desks Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis 
                            dataKey="date" 
                            angle={-45}
                            textAnchor="end"
                            height={80}
                            interval="preserveStartEnd"
                          />
                          <YAxis domain={[0, 'dataMax + 50']} />
                          <Tooltip 
                            cursor={{ stroke: '#888', strokeWidth: 1, strokeDasharray: '3 3' }}
                            allowEscapeViewBox={{ x: true, y: true }}
                          />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="desks" 
                            stroke="#8884d8" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#8884d8' }}
                            name="Desks Count"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => studentCount}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (1:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  {/* Seats */}
                  <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>Seats Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis 
                            dataKey="date" 
                            angle={-45}
                            textAnchor="end"
                            height={80}
                            interval="preserveStartEnd"
                          />
                          <YAxis domain={[0, 'dataMax + 50']} />
                          <Tooltip 
                            cursor={{ stroke: '#888', strokeWidth: 1, strokeDasharray: '3 3' }}
                            allowEscapeViewBox={{ x: true, y: true }}
                          />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="seats" 
                            stroke="#82ca9d" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#82ca9d' }}
                            name="Seats Count"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => studentCount}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (1:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                    </>
                  )}
                </>
              )}

              {/* Textbooks by Subject Cards */}
              {(() => {
                const getCardStyle = (status) => {
                  if (status === 'good') return { 
                    backgroundColor: '#f0fdf4', 
                    borderLeft: '4px solid #22c55e' 
                  };
                  if (status === 'warning') return { 
                    backgroundColor: '#fffbeb', 
                    borderLeft: '4px solid #f59e0b' 
                  };
                  return { 
                    backgroundColor: '#fef2f2', 
                    borderLeft: '4px solid #ef4444' 
                  };
                };

                const ResourceCard = ({ resource, resourceKey }) => (
                  <Card key={resourceKey}>
                    <div style={{ 
                      padding: '1.5rem',
                      ...getCardStyle(resource.status)
                    }}>
                      <h3 style={{ marginTop: 0, marginBottom: '0.5rem', fontSize: '0.95rem' }}>
                        {resource.label}
                      </h3>
                      <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#1f2937' }}>
                        {resource.total}
                      </div>
                      <div style={{ fontSize: '1.1rem', color: '#4b5563', marginTop: '0.25rem' }}>
                        {resource.ratioDisplay}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#666', marginTop: '0.5rem' }}>
                        Standard: {resource.standard}
                      </div>
                    </div>
                  </Card>
                );

                return (
                  <>
                    <h3 style={{ marginTop: '2rem', marginBottom: '0.75rem', color: '#4b5563' }}>Textbooks by Subject</h3>
                    <div style={{ 
                      display: 'grid', 
                      gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', 
                      gap: '1rem',
                      marginBottom: '1rem'
                    }}>
                      <ResourceCard resource={ratios.tbEnglish} resourceKey="tbEnglish" />
                      <ResourceCard resource={ratios.tbIntSci} resourceKey="tbIntSci" />
                      <ResourceCard resource={ratios.tbMaths} resourceKey="tbMaths" />
                      <ResourceCard resource={ratios.tbScience} resourceKey="tbScience" />
                      <ResourceCard resource={ratios.tbSES} resourceKey="tbSES" />
                    </div>
                  </>
                );
              })()}

              {/* Textbooks Trends */}
              {resourceCounts.timeline.length > 0 && (
                <>
                  <div style={{ marginTop: '2rem', marginBottom: '1rem' }}>
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'center'
                    }}>
                      <Button 
                        onClick={() => setShowTextbookTrends(!showTextbookTrends)}
                        icon={showTextbookTrends ? <IconChevronUp24 /> : <IconChevronDown24 />}
                      >
                        {showTextbookTrends ? 'Hide' : 'Show'} Textbook Trends
                      </Button>
                    </div>
                  </div>

                  {showTextbookTrends && (
                    <>
                      {/* English Textbooks */}
                      <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>English Textbooks Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis 
                            dataKey="date" 
                            angle={-45}
                            textAnchor="end"
                            height={80}
                            interval="preserveStartEnd"
                          />
                          <YAxis domain={[0, 'dataMax + 50']} />
                          <Tooltip 
                            cursor={{ stroke: '#888', strokeWidth: 1, strokeDasharray: '3 3' }}
                            allowEscapeViewBox={{ x: true, y: true }}
                          />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="tbEnglish" 
                            stroke="#8884d8" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#8884d8' }}
                            name="English Textbooks"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => studentCount}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (1:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  {/* Integrated Science Textbooks */}
                  <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>Integrated Science Textbooks Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis 
                            dataKey="date" 
                            angle={-45}
                            textAnchor="end"
                            height={80}
                            interval="preserveStartEnd"
                          />
                          <YAxis domain={[0, 'dataMax + 50']} />
                          <Tooltip 
                            cursor={{ stroke: '#888', strokeWidth: 1, strokeDasharray: '3 3' }}
                            allowEscapeViewBox={{ x: true, y: true }}
                          />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="tbIntSci" 
                            stroke="#ff7c7c" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#ff7c7c' }}
                            name="Int. Science Textbooks"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => studentCount}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (1:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  {/* Maths Textbooks */}
                  <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>Maths Textbooks Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis domain={[0, 'dataMax + 50']} />
                          <Tooltip />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="tbMaths" 
                            stroke="#82ca9d" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#82ca9d' }}
                            name="Maths Textbooks"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => studentCount}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (1:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  {/* Science Textbooks */}
                  <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>Science Textbooks Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis domain={[0, 'dataMax + 50']} />
                          <Tooltip />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="tbScience" 
                            stroke="#ffc658" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#ffc658' }}
                            name="Science Textbooks"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => studentCount}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (1:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  {/* SES Textbooks */}
                  <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>SES Textbooks Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis domain={[0, 'dataMax + 50']} />
                          <Tooltip />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="tbSES" 
                            stroke="#a78bfa" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#a78bfa' }}
                            name="SES Textbooks"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => studentCount}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (1:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                    </>
                  )}
                </>
              )}

              {/* Teachers by Subject Cards */}
              {(() => {
                const getCardStyle = (status) => {
                  if (status === 'good') return { 
                    backgroundColor: '#f0fdf4', 
                    borderLeft: '4px solid #22c55e' 
                  };
                  if (status === 'warning') return { 
                    backgroundColor: '#fffbeb', 
                    borderLeft: '4px solid #f59e0b' 
                  };
                  return { 
                    backgroundColor: '#fef2f2', 
                    borderLeft: '4px solid #ef4444' 
                  };
                };

                const ResourceCard = ({ resource, resourceKey }) => (
                  <Card key={resourceKey}>
                    <div style={{ 
                      padding: '1.5rem',
                      ...getCardStyle(resource.status)
                    }}>
                      <h3 style={{ marginTop: 0, marginBottom: '0.5rem', fontSize: '0.95rem' }}>
                        {resource.label}
                      </h3>
                      <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#1f2937' }}>
                        {resource.total}
                      </div>
                      <div style={{ fontSize: '1.1rem', color: '#4b5563', marginTop: '0.25rem' }}>
                        {resource.ratioDisplay}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#666', marginTop: '0.5rem' }}>
                        Standard: {resource.standard}
                      </div>
                    </div>
                  </Card>
                );

                return (
                  <>
                    <h3 style={{ marginTop: '2rem', marginBottom: '0.75rem', color: '#4b5563' }}>Teachers by Subject</h3>
                    <div style={{ 
                      display: 'grid', 
                      gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', 
                      gap: '1rem',
                      marginBottom: '1rem'
                    }}>
                      <ResourceCard resource={ratios.teachersEnglish} resourceKey="teachersEnglish" />
                      <ResourceCard resource={ratios.teachersIntSci} resourceKey="teachersIntSci" />
                      <ResourceCard resource={ratios.teachersMaths} resourceKey="teachersMaths" />
                      <ResourceCard resource={ratios.teachersScience} resourceKey="teachersScience" />
                      <ResourceCard resource={ratios.teachersSES} resourceKey="teachersSES" />
                    </div>
                  </>
                );
              })()}

              {/* Teachers Trends */}
              {resourceCounts.timeline.length > 0 && (
                <>
                  <div style={{ marginTop: '2rem', marginBottom: '1rem' }}>
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'center'
                    }}>
                      <Button 
                        onClick={() => setShowTeacherTrends(!showTeacherTrends)}
                        icon={showTeacherTrends ? <IconChevronUp24 /> : <IconChevronDown24 />}
                      >
                        {showTeacherTrends ? 'Hide' : 'Show'} Teacher Trends
                      </Button>
                    </div>
                  </div>

                  {showTeacherTrends && (
                    <>
                      {/* English Teachers */}
                      <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>English Teachers Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis domain={[0, 'dataMax + 10']} />
                          <Tooltip />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="teachersEnglish" 
                            stroke="#8884d8" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#8884d8' }}
                            name="English Teachers"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => Math.ceil(studentCount / 45)}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (45:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  {/* Int. Science Teachers */}
                  <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>Integrated Science Teachers Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis domain={[0, 'dataMax + 10']} />
                          <Tooltip />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="teachersIntSci" 
                            stroke="#ff7c7c" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#ff7c7c' }}
                            name="Int. Science Teachers"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => Math.ceil(studentCount / 45)}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (45:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  {/* Maths Teachers */}
                  <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>Maths Teachers Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis domain={[0, 'dataMax + 10']} />
                          <Tooltip />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="teachersMaths" 
                            stroke="#82ca9d" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#82ca9d' }}
                            name="Maths Teachers"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => Math.ceil(studentCount / 45)}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (45:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  {/* Science Teachers */}
                  <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>Science Teachers Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis domain={[0, 'dataMax + 10']} />
                          <Tooltip />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="teachersScience" 
                            stroke="#ffc658" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#ffc658' }}
                            name="Science Teachers"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => Math.ceil(studentCount / 45)}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (45:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>

                  {/* SES Teachers */}
                  <Card style={{ marginBottom: '2rem' }}>
                    <div style={{ padding: '1.5rem' }}>
                      <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>SES Teachers Over Time</h4>
                      <ResponsiveContainer width="100%" height={400}>
                        <LineChart data={resourceCounts.timeline}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="date" />
                          <YAxis domain={[0, 'dataMax + 10']} />
                          <Tooltip />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="teachersSES" 
                            stroke="#a78bfa" 
                            strokeWidth={2}
                            dot={false}
                            activeDot={{ r: 4, fill: '#a78bfa' }}
                            name="SES Teachers"
                            isAnimationActive={false}
                          />
                          {studentCount && (
                            <Line 
                              type="monotone" 
                              dataKey={() => Math.ceil(studentCount / 45)}
                              stroke="#ef4444" 
                              strokeWidth={2}
                              strokeDasharray="5 5"
                              dot={false}
                              name="Min. Required (45:1)"
                            />
                          )}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}
      {afterContent && (
        <div style={{ marginTop: '2rem' }}>
          {afterContent}
        </div>
      )}
    </div>
  );
}

export function Analytics(props) {
  return <AnalyticsContent {...props} />;
}
