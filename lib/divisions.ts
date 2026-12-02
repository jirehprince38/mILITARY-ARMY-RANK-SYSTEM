export const USME_RANK_TRACKS = {
  MAIN: {
    name: "USME Main Division",
    ranks: [
      ["PDI", "Probationary Drill Instructor"],
      ["JDI", "Junior Drill Instructor"],
      ["ADI", "Assistant Drill Instructor"],
      ["DI", "Drill Instructor"],
      ["SDI", "Senior Drill Instructor"],
      ["CDI", "Chief Drill Instructor"],
      ["MDI", "Master Drill Instructor"],
      ["SI", "Senior Instructor"],
      ["CI", "Chief Instructor"],
      ["IS", "Instructor Supervisor"],
      ["CSI", "Chief Supervisor of Instruction"],
      ["ADE", "Assistant Director of Education"],
      ["DDE", "Deputy Director of Education"],
      ["DE", "Director of Education"],
      ["CDE", "Chief Director of Education"]
    ]
  },
  LM: {
    name: "Logistics Management",
    ranks: [
      ["LT", "Logistics Trainee"],
      ["JLA", "Junior Logistics Assistant"],
      ["LA", "Logistics Assistant"],
      ["SLA", "Senior Logistics Assistant"],
      ["JLO", "Junior Logistics Officer"],
      ["LO", "Logistics Officer"],
      ["SLO", "Senior Logistics Officer"],
      ["LS", "Logistics Supervisor"],
      ["SLS", "Senior Logistics Supervisor"],
      ["ACOL", "Assistant Chief of Logistics"],
      ["DCOL", "Deputy Chief of Logistics"],
      ["COL", "Chief of Logistics"],
      ["DOL", "Director of Logistics"]
    ]
  },
  RS: {
    name: "Recruitment Sector",
    ranks: [
      ["RT", "Recruitment Trainee"],
      ["JR", "Junior Recruiter"],
      ["R", "Recruiter"],
      ["SR", "Senior Recruiter"],
      ["RO", "Recruitment Officer"],
      ["SRO", "Senior Recruitment Officer"],
      ["RE", "Recruitment Evaluator"],
      ["RS", "Recruitment Supervisor"],
      ["SRS", "Senior Recruitment Supervisor"],
      ["ACR", "Assistant Chief Recruiter"],
      ["DCR", "Deputy Chief Recruiter"],
      ["CR", "Chief Recruiter"],
      ["DOR", "Director of Recruitment"]
    ]
  },
  SD: {
    name: "Security Department",
    ranks: [
      ["ST", "Security Trainee"],
      ["JSO", "Junior Security Officer"],
      ["SO", "Security Officer"],
      ["SSO", "Senior Security Officer"],
      ["SS", "Security Specialist"],
      ["SSV", "Security Supervisor"],
      ["SSSV", "Senior Security Supervisor"],
      ["SI", "Security Inspector"],
      ["SSI", "Senior Security Inspector"],
      ["ACOS", "Assistant Chief of Security"],
      ["DCOS", "Deputy Chief of Security"],
      ["COS", "Chief of Security"],
      ["DOS", "Director of Security"]
    ]
  }
} as const;

export type USMETrackCode = keyof typeof USME_RANK_TRACKS;

export function getUSMERankCatalog() {
  return Object.entries(USME_RANK_TRACKS).flatMap(([trackCode, track]) =>
    track.ranks.map(([code, name], index) => ({
      code,
      name,
      track_code: trackCode,
      track_name: track.name,
      sort_order: index + 1
    }))
  );
}
