"use client";

import { create } from "zustand";

import { computeDegreeAudit } from "@/lib/articulation";
import type {
  ArticulationCollege,
  Concentration,
  DegreeAudit,
} from "@/types/articulation";

interface TransferState {
  concentrations: Concentration[];
  selectedConcentrationId: string | null;
  selectedCollegeId: string | null;
  completedCourseIds: Set<string>;
  step: 1 | 2 | 3;
  setConcentrations: (concentrations: Concentration[]) => void;
  selectConcentration: (id: string) => void;
  selectCollege: (id: string) => void;
  toggleCourse: (id: string) => void;
  setCourseCompleted: (id: string, completed: boolean) => void;
  setStep: (step: 1 | 2 | 3) => void;
  resetSelections: () => void;
  getSelectedConcentration: () => Concentration | null;
  getSelectedCollege: () => ArticulationCollege | null;
  getCollegesForSelectedConcentration: () => ArticulationCollege[];
  getAudit: () => DegreeAudit;
}

export const useTransferStore = create<TransferState>((set, get) => ({
  concentrations: [],
  selectedConcentrationId: null,
  selectedCollegeId: null,
  completedCourseIds: new Set(),
  step: 1,

  setConcentrations: (concentrations) => {
    const firstWithColleges =
      concentrations.find((c) => c.colleges.length > 0) ?? concentrations[0] ?? null;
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
  },

  selectCollege: (id) =>
    set({
      selectedCollegeId: id,
      completedCourseIds: new Set(),
    }),

  toggleCourse: (id) =>
    set((state) => {
      const next = new Set(state.completedCourseIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { completedCourseIds: next };
    }),

  setCourseCompleted: (id, completed) =>
    set((state) => {
      const next = new Set(state.completedCourseIds);
      if (completed) next.add(id);
      else next.delete(id);
      return { completedCourseIds: next };
    }),

  setStep: (step) => set({ step }),

  resetSelections: () => set({ completedCourseIds: new Set() }),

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
