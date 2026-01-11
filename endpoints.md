# API Endpoints

## Base URL
```
https://research.im.dhis2.org/in5320g14
```

## Posting Inspection Events

### Endpoint
```
POST https://research.im.dhis2.org/in5320g14/api/tracker/events
```

This endpoint is used to submit new school inspection events to the DHIS2 tracker.

## Deleting Inspections

### Endpoint
```
POST https://research.im.dhis2.org/in5320g14/api/tracker?importStrategy=DELETE
```

### Example Request
```bash
curl -u in5320:P1@tform \
  -H "Content-Type: application/json" \
  -X POST \
  "https://research.im.dhis2.org/in5320g14/api/tracker?importStrategy=DELETE" \
  -d '{
    "events": [
      { "event": "<EVENT_UID>" }
    ]
  }'
```

Replace `<EVENT_UID>` with the actual event UID you want to delete.

## Additional Resources

### DHIS2 App Runtime Query Documentation
For information about using `useDataQuery` in the application:
https://developers.dhis2.org/docs/tutorials/app-runtime-query/#1-getting-started

