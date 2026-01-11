import { useDataQuery } from '@dhis2/app-runtime';

// https://research.im.dhis2.org/in5320g14/api/dataSets/Abp17dyKIx0?fields=dataSetElements[dataElement[id,name,domainType,valueType]]

/*
Data elements ID (domainType = Aggregate):
Seats actual: wtb5WXeFMEo,
Seats good: FwGGnSzec4L,

Desks actual: KJjZzCPINlq,
Desks good: s3qtY5uMFos,

Textbooks - SES: NlZm4uNDbUr,
Textbooks - Maths: jJMhXmFIysR,
Textbooks - Integrated Science: g7b1iutNl9v,
Textbooks - Science: LUf2YUKvsIX,
Textbooks - English: YFOGWXXcCgO,


Teachers - English: N9gxiwOWHTa,
Teachers - Science: oUt00jQHC6E, 
Teachers - Integrated Science: H4GyogYK3mC,
Teachers - Maths: EUcCvvuf1Xt, 
Teachers - SES: oG3HFQuggza

*/

/* 
(domainType = Tracker)
{
dataElements: [
{
code: "RC_DESKS_ACTUAL",
name: "Desks - actual (RC)",
domainType: "TRACKER",
id: "Tkt7Q54WtFn"
},
{
code: "RC_DESKS_GOOD",
name: "Desks - good (RC)",
domainType: "TRACKER",
id: "oiWpqoC2bhK"
},
{
code: "RC_SEATS_ACTUAL",
name: "Seats - actual (RC)",
domainType: "TRACKER",
id: "yFg7edPn9Td"
},
{
code: "RC_SEATS_GOOD",
name: "Seats - good (RC)",
domainType: "TRACKER",
id: "kfxwC8uXPFw"
},
{
code: "RC_TB_ENGLISH",
name: "Textbooks - English (RC)",
domainType: "TRACKER",
id: "OssnOal5Wz9"
},
{
code: "RC_TB_INTSCI",
name: "Textbooks - Integrated Science (RC)",
domainType: "TRACKER",
id: "nJrcLl1ctgD"
},
{
code: "RC_TB_MATHS",
name: "Textbooks - Maths (RC)",
domainType: "TRACKER",
id: "mMAjM8I7HdT"
},
{
code: "RC_TB_SCIENCE",
name: "Textbooks - Science (RC)",
domainType: "TRACKER",
id: "YrsokpHgEcG"
},
{
code: "RC_TB_SES",
name: "Textbooks - SES (RC)",
domainType: "TRACKER",
id: "gmGnElbfXi8"
}
]
}

*/


// https://research.im.dhis2.org/in5320g14/api/programs/DDe0tg4J3pj?fields=programStages[id,name,programStageDataElements[compulsory,sortOrder,dataElement[id,code,name,shortName,description,valueType,formName,optionSet[id,name,options[code,name]]]]]

const resourceFormQuery = {
    program: {
        resource: 'programs',
        id: 'DDe0tg4J3pj',
        params: {
            fields:
                'programStages[id,name,programStageDataElements[compulsory,sortOrder,dataElement[id,code,name,shortName,description,valueType,formName,optionSet[id,name,options[code,name]]]]]'
        }
    }
};

// Fetch resource count meta data
export const useResourceCountFormQuery = () => {
    return useDataQuery(resourceFormQuery);
};
