# School Inspection Management System

A DHIS2 application for managing and tracking school inspections. The system enables inspectors to record facility conditions, assess resources, and generate scores that help identify schools requiring attention.

## Contributors

- Andreas Klæboe
- Karla Jacobsen
- John Böhmer
- Mats Ugland
- Eirik Egge

## Getting Started

### Prerequisites

- Node.js and Yarn installed
- Access to the DHIS2 instance at `https://research.im.dhis2.org/in5320g14`

### Installation and Running

1. Start the DHIS2 portal:
   ```bash
   npx dhis-portal --target=https://research.im.dhis2.org/in5320g14 --port=9999
   ```

2. Install dependencies:
   ```bash
   yarn
   ```

3. Start the development server:
   ```bash
   yarn start
   ```

The application will be available at `http://localhost:3000`.

## Application Features

The app is a DHIS2 React client with five main screens:
- **Overview (Homepage)**: Lists every school with a color‑coded freshness indicator (time since last inspection), calculated inspection score, and quick actions to start an inspection, view analytics, or record a resource count.
- **Inspection Form**: Guided inspection entry with validation for classroom/toilet counts and Likert/boolean questions about facilities. Date and school are required before submission.
- **Resource Count**: Captures furniture (seats/desks), textbooks per subject, and teachers per subject. Shows last submitted counts, change tags, and per‑student/teacher ratios while you type.
- **Inspection History**: Analytics view showing latest status, score, notes, facility availability and condition, classroom/toilet stats, and collapsible trend charts across inspections.
- **Inspection Walkthrough**: Same analytics view as History, useful after submitting forms to review a school’s latest state.

### How each page works
- **Overview (Homepage)**: Fetches all inspection events plus school metadata (`fetchAllInspectionEvents`, `useSchoolsQuery`), groups events by school, picks the most recent past event, and computes the 0–100 score from its data values plus enrollment from `SchoolEnum`. Rows are sorted by time since last inspection, and buttons set the shared `SchoolContext` then navigate.
- **Inspection Form**: Builds form fields from the inspection program metadata (`useInspectionQuery`). Uses DHIS2 UI + Final Form with validators for required fields, numeric ranges, and follow-up visibility. On submit, `useInspectionMutation` posts an event with `occurredAt`, orgUnit, dataValues, and optional notes; the selected school and date are required before sending.
- **Resource Count**: Loads program metadata via `useResourceCountFormQuery` and last counts via `fetchPreviousResourceCount`. As you type, it shows change tags versus the previous event and per-student/teacher ratios using enrollment from `SchoolEnum`. Submission uses `useResourceMutation` to post an event with `occurredAt` and dataValues for seats, desks, textbooks, and teachers.
- **Inspection History**: Reads all inspection events and resource count events (`fetchAllInspectionEvents`, `fetchAllResourceCounts`), filtered by the selected school from context. Calculates the same 0–100 score, latest notes, and condition/availability flags, then plots timelines (facilities, conditions, classrooms, toilets) with Recharts.
- **Inspection Walkthrough**: Reuses the same analytics component as History (`AnalyticsContent`), so behavior and data sources are identical; it’s linked from form success screens for a quick review path.

## Inspection Scoring System

The homepage displays a score from 0 to 100 for each school based on the most recent inspection. The score is calculated from four categories:

### Facilities Availability (25 points)
Five points are awarded for each of the following facilities:
- Electricity supply
- Computer lab
- Library
- Playground
- Handwashing facilities

### Facility Conditions (30 points)
Ten points each for condition ratings (0-5 scale converted to 0-10 points):
- Electricity condition
- Computer lab condition
- Handwashing condition

### Classroom Condition (20 points)
Based on the percentage of classrooms in good condition:
```
Score = (goodClassrooms / totalClassrooms) × 20
```
If no classrooms exist, 0 points are awarded.

### Toilet Availability (25 points)
Based on student-to-toilet ratio with a standard of 25 students per toilet:
- If ratio ≤ 25: full 25 points
- If ratio > 25: scaled down proportionally
- Example: 50 students per toilet = 12.5 points

**Total: 100 points maximum**

### Score Indicators

- Green (≥80): Good condition
- Orange (60-79): Needs improvement
- Red (<60): Poor condition

## Development Workflow

### Git Commands

**Fetching latest changes:**
```bash
git pull origin main
```

**Creating and switching branches:**
```bash
git branch name
git checkout branchName
```

**Committing changes:**
Always follow these steps in order:
```bash
git add .
git commit -m "message"
git push
```

Commit your changes regularly as you make progress.

## API Endpoints

For detailed information about API endpoints, authentication, and example requests, see [endpoints.md](endpoints.md).
