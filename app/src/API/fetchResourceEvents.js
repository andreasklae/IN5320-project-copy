import { useDataQuery } from '@dhis2/app-runtime';
import { RESOURCE_COUNT_PROGRAM_ID, CLUSTER_ID } from './constants.js';

const eventsQuery = {
    events: {
        resource: 'tracker/events',
        params: ({ orgUnit, program, orgUnitMode = 'SELECTED', pageSize, occurredAfter, occurredBefore }) => ({
            orgUnit,
            program,
            orgUnitMode,
            ...(pageSize && { pageSize }),
            ...(occurredAfter && { occurredAfter }),
            ...(occurredBefore && { occurredBefore }),
            skipPaging: !pageSize,
            fields: 'program, event, orgUnit, occurredAt, orgUnitName, dataValues[dataElement,value], notes',
        })
    }
};

// Fetch all resource counts for a school
export const fetchResourceCounts = (schoolId) => {
    const isReady = Boolean(schoolId);

    return useDataQuery(eventsQuery, {
        variables: isReady ? {
            orgUnit: schoolId,
            program: RESOURCE_COUNT_PROGRAM_ID,
            orgUnitMode: 'SELECTED',
        } : undefined,
        lazy: !isReady,
    });
};

// Fetch latest count at school
export const fetchPreviousResourceCount = (schoolId) => {
    const isReady = Boolean(schoolId);

    return useDataQuery(eventsQuery, {
        variables: isReady ? {
            orgUnit: schoolId,
            program: RESOURCE_COUNT_PROGRAM_ID,
            orgUnitMode: 'SELECTED',
            pageSize: 1,
            order: 'occurredAt:desc',
        } : undefined,
        lazy: !isReady,
    });
};

// Fetch all resource counts for all schools (similar to fetchAllInspectionEvents)
export const fetchAllResourceCounts = () => {
    return useDataQuery(eventsQuery, {
        variables: {
            orgUnit: CLUSTER_ID,
            program: RESOURCE_COUNT_PROGRAM_ID,
            orgUnitMode: 'DESCENDANTS',
            pageSize: 500,
        },
    });
};
