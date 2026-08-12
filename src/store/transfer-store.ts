"use client";

import { create } from "zustand";

import { computeDegreeAudit } from "@/lib/articulation";
import type {
  ArticulationCollege,
  Concentration,
  DegreeAudit,
} from "@/types/articulation";

const STORAGE_KEY = "transfer-tool-state-v1";

export type WizardStep = 1 | 2 | 3;

interface PersistedSnapshot {
  selectedConcentrationId: string | null;
  selectedCollegeId: string | null;
  completedCourseIds: string[];
  step: WizardStep;
}

interface TransferState {
  concentrations: Concentration[];
  selectedConcentrationId: string | null;
  selectedCollegeId: string | null;
  completedCourseIds: Set<string>;
  step: WizardStep;
  hydrated: boolean;
  setConcentrations: (
    concentrations: Concentration[],
    options?: { preserveSelection?: boolean }
  ) => void;
  selectConcentration: (id: string) => void;
  selectCollege: (id: string) => void;
  toggleCourse: (id: string) => void;
  setCourseCompleted: (id: string, completed: boolean) => void;
  setCoursesCompleted: (ids: string[], completed: boolean) => void;
  setStep: (step: WizardStep) => void;
  resetSelections: () => void;
  hydrateFromStorageAndUrl: () => void;
  getSelectedConcentration: () => Concentration | null;
  getSelectedCollege: () => ArticulationCollege | null;
  getCollegesForSelectedConcentration: () => ArticulationCollege[];
  getAudit: () => DegreeAudit;
}

function readStorage(): PersistedSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedSnapshot;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      selectedConcentrationId: parsed.selectedConcentrationId ?? null,
      selectedCollegeId: parsed.selectedCollegeId ?? null,
      completedCourseIds: Array.isArray(parsed.completedCourseIds)
        ? parsed.completedCourseIds
        : [],
      step: ([1, 2, 3] as const).includes(parsed.step as WizardStep)
        ? (parsed.step as WizardStep)
        : 1,
    };
  } catch {
    return null;
  }
}

function writeStorage(state: {
  selectedConcentrationId: string | null;
  selectedCollegeId: string | null;
  completedCourseIds: Set<string>;
  step: WizardStep;
}) {
  if (typeof window === "undefined") return;
  const payload: PersistedSnapshot = {
    selectedConcentrationId: state.selectedConcentrationId,
    selectedCollegeId: state.selectedCollegeId,
    completedCourseIds: Array.from(state.completedCourseIds),
    step: state.step,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota / private mode
  }
}

function readUrlSnapshot(): Partial<PersistedSnapshot> | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const concentration = params.get("concentration");
  const college = params.get("college");
  const courses = params.get("courses");
  const stepParam = params.get("step");

  if (!concentration && !college && !courses && !stepParam) return null;

  const stepNum = stepParam ? Number(stepParam) : undefined;
  return {
    selectedConcentrationId: concentration,
    selectedCollegeId: college,
    completedCourseIds: courses
      ? courses.split(",").map((s) => s.trim()).filter(Boolean)
      : undefined,
    step:
      stepNum === 1 || stepNum === 2 || stepNum === 3 ? stepNum : undefined,
  };
}

/** Build a shareable URL for the current pathway + selected courses. */
export function buildShareUrl(state: {
  selectedConcentrationId: string | null;
  selectedCollegeId: string | null;
  completedCourseIds: Set<string>;
  step?: WizardStep;
}): string {
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.href);
  const params = new URLSearchParams();
  if (state.selectedConcentrationId) {
    params.set("concentration", state.selectedConcentrationId);
  }
  if (state.selectedCollegeId) {
    params.set("college", state.selectedCollegeId);
  }
  if (state.completedCourseIds.size) {
    params.set("courses", Array.from(state.completedCourseIds).join(","));
  }
  if (state.step && state.step !== 1) {
    params.set("step", String(state.step));
  }
  url.search = params.toString();
  return url.toString();
}

function syncUrl(state: {
  selectedConcentrationId: string | null;
  selectedCollegeId: string | null;
  completedCourseIds: Set<string>;
  step: WizardStep;
}) {
  if (typeof window === "undefined") return;
  const next = buildShareUrl(state);
  const current = window.location.href;
  if (next && next !== current) {
    window.history.replaceState(null, "", next);
  }
}

function persistAndSync() {
  const state = useTransferStore.getState();
  if (!state.hydrated) return;
  writeStorage(state);
  syncUrl(state);
}

function resolveSelection(
  concentrations: Concentration[],
  preferred: {
    selectedConcentrationId?: string | null;
    selectedCollegeId?: string | null;
    completedCourseIds?: string[];
    step?: WizardStep;
  }
) {
  const concId =
    preferred.selectedConcentrationId &&
    concentrations.some((c) => c.id === preferred.selectedConcentrationId)
      ? preferred.selectedConcentrationId
      : concentrations.find((c) => c.colleges.length > 0)?.id ??
        concentrations[0]?.id ??
        null;

  const conc = concentrations.find((c) => c.id === concId);
  const collegeId =
    preferred.selectedCollegeId &&
    conc?.colleges.some((c) => c.college.id === preferred.selectedCollegeId)
      ? preferred.selectedCollegeId
      : conc?.colleges[0]?.college.id ?? null;

  const validIds = new Set(
    conc?.colleges
      .flatMap((c) => [
        ...c.tables.foundationRequirements,
        ...c.tables.engineeringTechCore,
      ])
      .map((r) => r.id) ?? []
  );

  const completed = new Set(
    (preferred.completedCourseIds ?? []).filter((id) => validIds.has(id))
  );

  let step: WizardStep = preferred.step ?? 1;
  if (!collegeId && step > 1) step = 1;

  return {
    selectedConcentrationId: concId,
    selectedCollegeId: collegeId,
    completedCourseIds: completed,
    step,
  };
}

export const useTransferStore = create<TransferState>((set, get) => ({
  concentrations: [],
  selectedConcentrationId: null,
  selectedCollegeId: null,
  completedCourseIds: new Set(),
  step: 1,
  hydrated: false,

  setConcentrations: (concentrations, options) => {
    if (options?.preserveSelection) {
      const current = get();
      const resolved = resolveSelection(concentrations, {
        selectedConcentrationId: current.selectedConcentrationId,
        selectedCollegeId: current.selectedCollegeId,
        completedCourseIds: Array.from(current.completedCourseIds),
        step: current.step,
      });
      set({ concentrations, ...resolved });
      return;
    }

    const firstWithColleges =
      concentrations.find((c) => c.colleges.length > 0) ??
      concentrations[0] ??
      null;
    set({
      concentrations,
      selectedConcentrationId: firstWithColleges?.id ?? null,
      selectedCollegeId: firstWithColleges?.colleges[0]?.college.id ?? null,
      completedCourseIds: new Set(),
    });
  },

  selectConcentration: (id) => {
    const conc = get().concentrations.find((c) => c.id === id);
    set({
      selectedConcentrationId: id,
      selectedCollegeId: conc?.colleges[0]?.college.id ?? null,
      completedCourseIds: new Set(),
    });
    persistAndSync();
  },

  selectCollege: (id) => {
    set({
      selectedCollegeId: id,
      completedCourseIds: new Set(),
    });
    persistAndSync();
  },

  toggleCourse: (id) => {
    set((state) => {
      const next = new Set(state.completedCourseIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { completedCourseIds: next };
    });
    persistAndSync();
  },

  setCourseCompleted: (id, completed) => {
    set((state) => {
      const next = new Set(state.completedCourseIds);
      if (completed) next.add(id);
      else next.delete(id);
      return { completedCourseIds: next };
    });
    persistAndSync();
  },

  setCoursesCompleted: (ids, completed) => {
    set((state) => {
      const next = new Set(state.completedCourseIds);
      for (const id of ids) {
        if (completed) next.add(id);
        else next.delete(id);
      }
      return { completedCourseIds: next };
    });
    persistAndSync();
  },

  setStep: (step) => {
    set({ step });
    persistAndSync();
  },

  resetSelections: () => {
    set({ completedCourseIds: new Set() });
    persistAndSync();
  },

  hydrateFromStorageAndUrl: () => {
    if (get().hydrated) return;
    const concentrations = get().concentrations;
    const fromUrl = readUrlSnapshot();
    const fromStorage = readStorage();

    const preferred = {
      selectedConcentrationId:
        fromUrl?.selectedConcentrationId ??
        fromStorage?.selectedConcentrationId ??
        null,
      selectedCollegeId:
        fromUrl?.selectedCollegeId ?? fromStorage?.selectedCollegeId ?? null,
      completedCourseIds:
        fromUrl?.completedCourseIds ??
        fromStorage?.completedCourseIds ??
        [],
      step: fromUrl?.step ?? fromStorage?.step ?? 1,
    };

    const resolved = resolveSelection(concentrations, preferred);
    set({ ...resolved, hydrated: true });
    writeStorage({ ...resolved });
    syncUrl({ ...resolved });
  },

  getSelectedConcentration: () => {
    const { concentrations, selectedConcentrationId } = get();
    return (
      concentrations.find((c) => c.id === selectedConcentrationId) ?? null
    );
  },

  getCollegesForSelectedConcentration: () => {
    return get().getSelectedConcentration()?.colleges ?? [];
  },

  getSelectedCollege: () => {
    const colleges = get().getCollegesForSelectedConcentration();
    const { selectedCollegeId } = get();
    return colleges.find((c) => c.college.id === selectedCollegeId) ?? null;
  },

  getAudit: () => {
    const college = get().getSelectedCollege();
    return computeDegreeAudit(college, get().completedCourseIds);
  },
}));
