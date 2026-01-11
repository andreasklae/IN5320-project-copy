const createSchool = (name, id, studentCount) =>
  Object.freeze({ name, id, studentCount });

/**
 * Enumeration of supported schools with stable ids and student counts.
 * Student counts are synthetic (50-100) and used for UI calculations.
 */
export class SchoolEnum {
  static REV_JC_FAYE = createSchool(
    "Rev. J. C. Faye Memorial LBS (Banjul)",
    "tfip7hOsZct",
    92
  );

  static WESLEY = createSchool("Wesley LBS (Banjul)", "F7n2HVKrRsb", 77);

  static METHODIST = createSchool(
    "Methodist LBS (Banjul)",
    "xOLgbVpqO1W",
    68
  );

  static MUHAMMEDAN = createSchool(
    "Muhammedan LBS (Banjul)",
    "X7AII3mZYCo",
    95
  );

  static ST_MARYS = createSchool(
    "St. Mary's LBS (Banjul)",
    "tyrNtCcYNBz",
    81
  );

  static SENEGALESE_ANNEX = createSchool(
    "Senegalese Annex LBS (Banjul)",
    "Tbuf053wtv1",
    54
  );

  static CAMPAMA = createSchool("Campama LBS (Banjul)", "IT3x07NwCxd", 88);

  static ALL = Object.freeze([
    SchoolEnum.REV_JC_FAYE,
    SchoolEnum.WESLEY,
    SchoolEnum.METHODIST,
    SchoolEnum.MUHAMMEDAN,
    SchoolEnum.ST_MARYS,
    SchoolEnum.SENEGALESE_ANNEX,
    SchoolEnum.CAMPAMA,
  ]);

  static byId(id) {
    if (!id) return null;
    return SchoolEnum.ALL.find((school) => school.id === id) ?? null;
  }
}

Object.freeze(SchoolEnum);
