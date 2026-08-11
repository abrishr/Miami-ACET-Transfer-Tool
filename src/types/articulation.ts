export interface CourseRef {
  code: string;
  title: string;
  level?: number;
  isOtm?: boolean;
  alternatives?: CourseRef[] | null;
  options?: CourseRef[] | null;
}

export interface RequirementRow {
  id: string;
  miamiCourse: CourseRef;
  ccCourse: CourseRef | null;
  isMiamiOnly: boolean;
  raw?: { miami: string; cc: string };
}

export interface CollegeMeta {
  id: string;
  name: string;
  program: string;
  catalogYear: string;
}

export interface ArticulationCollege {
  college: CollegeMeta;
  concentrationId?: string;
  tables: {
    foundationRequirements: RequirementRow[];
    engineeringTechCore: RequirementRow[];
  };
}

export interface Concentration {
  id: string;
  name: string;
  colleges: ArticulationCollege[];
}

export interface ArticulationDataFile {
  concentrations?: Concentration[];
  /** Legacy single-college / flat colleges shapes still supported. */
  college?: CollegeMeta;
  tables?: ArticulationCollege["tables"];
  colleges?: ArticulationCollege[];
}

export type RequirementBucket =
  | "completed"
  | "canCompleteAtCc"
  | "mustCompleteAtMiami";

export interface DegreeAudit {
  completed: RequirementRow[];
  canCompleteAtCc: RequirementRow[];
  mustCompleteAtMiami: RequirementRow[];
  total: number;
  completedCount: number;
  progressPercent: number;
}
