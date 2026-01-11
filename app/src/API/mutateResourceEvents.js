import { useDataMutation } from '@dhis2/app-runtime';
import { RESOURCE_COUNT_PROGRAM_ID, RESOURCE_COUNT_STAGE_ID } from './constants';


const resourceFormMutation = {
    resource: 'tracker',
    type: 'create',
    params: { async: 'false' },
    data: ({ orgUnit, occurredAt, dataValues }) => ({
        events: [{
            program: RESOURCE_COUNT_PROGRAM_ID,
            programStage: RESOURCE_COUNT_STAGE_ID,
            orgUnit,
            occurredAt,           
            status: 'COMPLETED', 
            dataValues
        }]
    })
}


export const useResourceMutation = () => {
    return useDataMutation(resourceFormMutation);
}