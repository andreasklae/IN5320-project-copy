import { useDataQuery } from '@dhis2/app-runtime';


//https://research.im.dhis2.org/in5320g14/api/programs/UxK2o06ScIe?fields=programStages[id,name,programStageDataElements[compulsory,sortOrder,dataElement[id,code,name,shortName,description,valueType,formName,optionSet[id,name,options[code,name]]]]]
const inspectionFormQuery = {
    program: {
        resource: 'programs',
        id: 'UxK2o06ScIe',
        params: {
            fields:
                'programStages[id,name,programStageDataElements[compulsory,sortOrder,dataElement[id,code,name,shortName,description,valueType,formName,optionSet[id,name,options[code,name]]]]]'
        }
    }
};

// Fetches inspection form metadata;
export const useInspectionQuery = () => {
    return useDataQuery(inspectionFormQuery);
}
