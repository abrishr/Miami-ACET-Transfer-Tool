import type {
  ArticulationCollege,
  ArticulationDataFile,
  Concentration,
  DegreeAudit,
  RequirementRow,
} from "@/types/articulation";

/** Canonical concentration list when JSON is empty / legacy. */
export const DEFAULT_CONCENTRATIONS: Omit<Concentration, "colleges">[] = [
  {
    id: "electromechanical-and-automation",
    name: "Electromechanical and Automation Engineering Technology",
  },
  {
    id: "electrical-computer-and-robotics",
    name: "Electrical, Computer, and Robotics Engineering Technology",
  },
  {
    id: "mechanical-and-industrial",
    name: "Mechanical and Industrial Engineering Technology",
  },
];

export function normalizeArticulationData(
  data: ArticulationDataFile
): Concentration[] {
  if (data.concentrations?.length) {
    return data.concentrations.map((c) => ({
      ...c,
      colleges: c.colleges ?? [],
    }));
  }

  // Legacy: flat colleges list → fold into electromechanical concentration
  let colleges: ArticulationCollege[] = [];
  if (data.colleges?.length) {
    colleges = data.colleges;
  } else if (data.college && data.tables) {
    colleges = [{ college: data.college, tables: data.tables }];
  }

  return DEFAULT_CONCENTRATIONS.map((meta) => ({
    ...meta,
    colleges:
      meta.id === "electromechanical-and-automation" ? colleges : [],
  }));
}

export function allRequirements(college: ArticulationCollege): RequirementRow[] {
  return [
    ...college.tables.foundationRequirements,
    ...college.tables.engineeringTechCore,
  ];
}

export function miamiCourseLabel(row: RequirementRow): string {
  const { code, title, alternatives } = row.miamiCourse;
  const alt =
    alternatives?.map((a) => `${a.code} ${a.title}`).join(" or ") ?? "";
  const primary = `${code} ${title}`.trim();
  return alt ? `${primary} or ${alt}` : primary;
}

export function ccCourseLabel(row: RequirementRow): string {
  if (!row.ccCourse) return "Take from Miami";
  const { code, title } = row.ccCourse;
  if (title.includes(code)) return title;
  return `${code} ${title}`.trim();
}

/** 100/200-level with a CC equivalent can still be finished at the community college. */
export function canCompleteAtCommunityCollege(row: RequirementRow): boolean {
  const level = row.miamiCourse.level ?? 0;
  return Boolean(row.ccCourse) && level < 300 && !row.isMiamiOnly;
}

export function computeDegreeAudit(
  college: ArticulationCollege | null,
  selectedIds: Set<string>
): DegreeAudit {
  if (!college) {
    return {
      completed: [],
      canCompleteAtCc: [],
      mustCompleteAtMiami: [],
      total: 0,
      completedCount: 0,
      progressPercent: 0,
    };
  }

  const rows = allRequirements(college);
  const completed: RequirementRow[] = [];
  const canCompleteAtCc: RequirementRow[] = [];
  const mustCompleteAtMiami: RequirementRow[] = [];

  for (const row of rows) {
    if (selectedIds.has(row.id)) {
      completed.push(row);
      continue;
    }
    if (canCompleteAtCommunityCollege(row)) {
      canCompleteAtCc.push(row);
    } else {
      mustCompleteAtMiami.push(row);
    }
  }

  const total = rows.length;
  const completedCount = completed.length;

  return {
    completed,
    canCompleteAtCc,
    mustCompleteAtMiami,
    total,
    completedCount,
    progressPercent: total === 0 ? 0 : Math.round((completedCount / total) * 100),
  };
}
