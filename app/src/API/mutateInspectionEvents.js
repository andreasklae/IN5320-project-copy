import { useDataMutation } from '@dhis2/app-runtime';
import { SCHOOL_INSPECTION_PROGRAM_ID, SCHOOL_INSPECTION_STAGE_ID } from './constants';


const createInspectionMutation = {
    resource: 'tracker',
    type: 'create',
    params: { async: 'false' },
    data: ({ orgUnit, occurredAt, dataValues, notes }) => ({
        events: [{
            program: SCHOOL_INSPECTION_PROGRAM_ID,
            programStage: SCHOOL_INSPECTION_STAGE_ID,
            orgUnit,
            occurredAt,
            status: "COMPLETED",
            dataValues,
            notes,
        }]
    })
};

export const useInspectionMutation = () => {
    return useDataMutation(createInspectionMutation);
};