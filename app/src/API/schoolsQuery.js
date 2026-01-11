import { useDataQuery } from "@dhis2/app-runtime";

//https://research.im.dhis2.org/in5320g14/api/organisationUnits/Jj1IUjjPaWf?fields=name,children[name,id,geometry,dataSets[name,id],programs[name,id]]
export const schoolsQuery = {
  schools: {
    resource: "organisationUnits",
    id: "Jj1IUjjPaWf",
    params: {
      fields:
        "name, children[name, id, geometry, dataSets[name, id], programs[name, id]]",
    },
  },
};

export const useSchoolsQuery = () => {
  return useDataQuery(schoolsQuery);
};
