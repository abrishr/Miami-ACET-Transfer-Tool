export interface CourseRef {
  code: string;
  title: string;
  level?: number;
  isOtm?: boolean;
  /** Credit hours when present in the articulation document. */
  creditHours?: number;
  alternatives?: CourseRef[] | null;
  options?: CourseRef[] | null;
}

export interface RequirementRow {
  id: string;
  miamiCourse: CourseRef;
  ccCourse: CourseRef | null;
  isMiamiOnly: boolean;
  /**
   * Miami-side requirement credit hours (preferred for audit totals).
   * Optional for legacy JSON that predates credit parsing.
   */
  creditHours?: number;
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
  /** Sum of requirement credits (falls back to 1 per row when hours missing). */
  completedCredits: number;
  remainingCcCredits: number;
  remainingMiamiCredits: number;
  totalCredits: number;
  /** True when at least one row has explicit creditHours from the parser. */
  hasCreditData: boolean;
  creditProgressPercent: number;
}
