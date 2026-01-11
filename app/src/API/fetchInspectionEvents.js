import { useDataQuery } from '@dhis2/app-runtime';
import { SCHOOL_INSPECTION_PROGRAM_ID, CLUSTER_ID } from './constants.js';

const eventsQuery = {
    events: {
        resource: 'tracker/events',
        params: ({ orgUnit, program, orgUnitMode = 'SELECTED', pageSize }) => ({
            orgUnit,
            program,
            orgUnitMode,
            ...(pageSize && { pageSize }),
            skipPaging: !pageSize,
            fields: 'program, event, orgUnit, occurredAt, orgUnitName, dataValues[dataElement,value], notes',
        })
    }
};

export const fetchInspectionEvents = (schoolId) => {
    const isReady = Boolean(schoolId);
    
    return useDataQuery(eventsQuery, {
        variables: isReady ? {
            orgUnit: schoolId,
            program: SCHOOL_INSPECTION_PROGRAM_ID,
            orgUnitMode: 'SELECTED',
        } : undefined,
        lazy: !isReady,
    });
};

export const fetchAllInspectionEvents = () => {
    return useDataQuery(eventsQuery, {
        variables: {
            orgUnit: CLUSTER_ID,
            program: SCHOOL_INSPECTION_PROGRAM_ID,
            orgUnitMode: 'DESCENDANTS',
            pageSize: 500,
        },
    });
}