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

/** Effective credits for a requirement; falls back to 1 when hours are missing. */
export function rowCreditHours(row: RequirementRow): number {
  return row.creditHours ?? row.miamiCourse.creditHours ?? 1;
}

export function rowHasExplicitCredits(row: RequirementRow): boolean {
  return (
    typeof row.creditHours === "number" ||
    typeof row.miamiCourse.creditHours === "number"
  );
}

/**
 * Lightweight runtime guard so bad JSON fails visibly instead of crashing mid-UI.
 * Returns an error message, or null when the payload looks usable.
 */
export function validateArticulationData(
  data: unknown
): string | null {
  if (!data || typeof data !== "object") {
    return "Articulation data is missing or not an object.";
  }

  const file = data as ArticulationDataFile;
  const hasConcentrations = Array.isArray(file.concentrations);
  const hasLegacy =
    Array.isArray(file.colleges) ||
    (file.college != null && file.tables != null);

  if (!hasConcentrations && !hasLegacy) {
    return "Articulation data must include concentrations or a legacy college shape.";
  }

  if (hasConcentrations) {
    for (const conc of file.concentrations ?? []) {
      if (!conc || typeof conc.id !== "string" || typeof conc.name !== "string") {
        return "Each concentration needs an id and name.";
      }
      if (!Array.isArray(conc.colleges)) {
        return `Concentration "${conc.id}" is missing a colleges array.`;
      }
      for (const college of conc.colleges) {
        const err = validateCollege(college);
        if (err) return err;
      }
    }
  }

  return null;
}

function validateCollege(college: ArticulationCollege): string | null {
  if (!college?.college?.id || !college.college.name) {
    return "A college entry is missing college.id or college.name.";
  }
  if (!college.tables) {
    return `College "${college.college.id}" is missing tables.`;
  }
  for (const key of [
    "foundationRequirements",
    "engineeringTechCore",
  ] as const) {
    const rows = college.tables[key];
    if (!Array.isArray(rows)) {
      return `College "${college.college.id}" tables.${key} must be an array.`;
    }
    for (const row of rows) {
      if (!row?.id || !row.miamiCourse?.code) {
        return `Invalid requirement row in "${college.college.id}" (${key}).`;
      }
      if (
        row.creditHours != null &&
        (typeof row.creditHours !== "number" || row.creditHours < 0)
      ) {
        return `Invalid creditHours on row "${row.id}".`;
      }
    }
  }
  return null;
}

export function normalizeArticulationData(
  data: ArticulationDataFile
): Concentration[] {
  if (data.concentrations?.length) {
    return data.concentrations.map((c) => ({
      ...c,
      colleges: (c.colleges ?? []).map(normalizeCollege),
    }));
  }

  // Legacy: flat colleges list → fold into electromechanical concentration
  let colleges: ArticulationCollege[] = [];
  if (data.colleges?.length) {
    colleges = data.colleges.map(normalizeCollege);
  } else if (data.college && data.tables) {
    colleges = [normalizeCollege({ college: data.college, tables: data.tables })];
  }

  return DEFAULT_CONCENTRATIONS.map((meta) => ({
    ...meta,
    colleges:
      meta.id === "electromechanical-and-automation" ? colleges : [],
  }));
}

/** Ensure legacy rows without creditHours still work; no field invention. */
function normalizeCollege(college: ArticulationCollege): ArticulationCollege {
  return {
    ...college,
    tables: {
      foundationRequirements: college.tables.foundationRequirements.map(
        normalizeRow
      ),
      engineeringTechCore: college.tables.engineeringTechCore.map(normalizeRow),
    },
  };
}

function normalizeRow(row: RequirementRow): RequirementRow {
  const creditHours =
    row.creditHours ?? row.miamiCourse.creditHours ?? undefined;
  return creditHours != null ? { ...row, creditHours } : { ...row };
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
      completedCredits: 0,
      remainingCcCredits: 0,
      remainingMiamiCredits: 0,
      totalCredits: 0,
      hasCreditData: false,
      creditProgressPercent: 0,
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
  const sumCredits = (list: RequirementRow[]) =>
    list.reduce((acc, row) => acc + rowCreditHours(row), 0);

  const completedCredits = sumCredits(completed);
  const remainingCcCredits = sumCredits(canCompleteAtCc);
  const remainingMiamiCredits = sumCredits(mustCompleteAtMiami);
  const totalCredits = sumCredits(rows);
  const hasCreditData = rows.some(rowHasExplicitCredits);

  return {
    completed,
    canCompleteAtCc,
    mustCompleteAtMiami,
    total,
    completedCount,
    progressPercent: total === 0 ? 0 : Math.round((completedCount / total) * 100),
    completedCredits,
    remainingCcCredits,
    remainingMiamiCredits,
    totalCredits,
    hasCreditData,
    creditProgressPercent:
      totalCredits === 0
        ? 0
        : Math.round((completedCredits / totalCredits) * 100),
  };
}
