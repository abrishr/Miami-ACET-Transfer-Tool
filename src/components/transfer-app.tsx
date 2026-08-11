"use client";

import { PathwaySelect } from "@/components/pathway-select";
import { CourseChecklist } from "@/components/course-checklist";
import { DegreeReport } from "@/components/degree-report";
import { useTransferStore } from "@/store/transfer-store";
import type { Concentration } from "@/types/articulation";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: 1 as const, label: "Pathway" },
  { id: 2 as const, label: "Courses" },
  { id: 3 as const, label: "Report" },
];

function useSeedConcentrations(initialConcentrations: Concentration[]) {
  const concentrations = useTransferStore((s) => s.concentrations);
  if (!concentrations.length && initialConcentrations.length) {
    useTransferStore.getState().setConcentrations(initialConcentrations);
  }
}

export function TransferApp({
  initialConcentrations,
}: {
  initialConcentrations: Concentration[];
}) {
  useSeedConcentrations(initialConcentrations);

  const step = useTransferStore((s) => s.step);
  const setStep = useTransferStore((s) => s.setStep);
  const selectedCollegeId = useTransferStore((s) => s.selectedCollegeId);
  const concentrations = useTransferStore((s) => s.concentrations);
  const ready =
    concentrations.length > 0 || initialConcentrations.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="space-y-3 border-b border-border pb-6">
        <p className="text-primary text-xs font-semibold tracking-[0.16em] uppercase">
          Miami University · Engineering Technology
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-white sm:text-5xl">
          Transfer Articulation Planner
        </h1>
        <p className="text-muted-foreground max-w-2xl text-base leading-relaxed">
          Choose a BSET concentration and Ohio community college pathway, map
          completed coursework, and see what remains at your college versus Miami.
        </p>
      </header>

      <nav aria-label="Progress" className="flex flex-wrap gap-2">
        {STEPS.map((s) => {
          const active = step === s.id;
          const locked = s.id > 1 && !selectedCollegeId;
          return (
            <button
              key={s.id}
              type="button"
              disabled={locked}
              onClick={() => setStep(s.id)}
              className={cn(
                "rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors",
                active &&
                  "border-primary/50 bg-primary/15 text-white ring-1 ring-primary/30",
                !active &&
                  !locked &&
                  "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                locked && "cursor-not-allowed border-transparent opacity-40"
              )}
            >
              {s.id}. {s.label}
            </button>
          );
        })}
      </nav>

      {!ready ? (
        <p className="text-muted-foreground text-sm">
          No articulation data found. Run <code>npm run parse</code> after adding
          .docx files under <code>data/&lt;concentration&gt;/</code>.
        </p>
      ) : (
        <>
          {step === 1 && <PathwaySelect />}
          {step === 2 && <CourseChecklist />}
          {step === 3 && <DegreeReport />}
        </>
      )}
    </div>
  );
}
