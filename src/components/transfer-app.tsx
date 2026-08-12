"use client";

import { useEffect, type ReactNode } from "react";
import { Check } from "lucide-react";

import { PathwaySelect } from "@/components/pathway-select";
import { CourseChecklist } from "@/components/course-checklist";
import { DegreeReport } from "@/components/degree-report";
import { computeDegreeAudit } from "@/lib/articulation";
import { cn } from "@/lib/utils";
import { useTransferStore } from "@/store/transfer-store";
import type { Concentration } from "@/types/articulation";

const STEPS = [
  { id: 1 as const, label: "Pathway" },
  { id: 2 as const, label: "Courses" },
  { id: 3 as const, label: "Report" },
];

function useSeedConcentrations(initialConcentrations: Concentration[]) {
  const concentrations = useTransferStore((s) => s.concentrations);
  if (!concentrations.length && initialConcentrations.length) {
    useTransferStore.getState().setConcentrations(initialConcentrations, {
      preserveSelection: true,
    });
  }
}

export function TransferApp({
  initialConcentrations,
  dataError,
}: {
  initialConcentrations: Concentration[];
  dataError?: string | null;
}) {
  useSeedConcentrations(initialConcentrations);

  const step = useTransferStore((s) => s.step);
  const setStep = useTransferStore((s) => s.setStep);
  const selectedCollegeId = useTransferStore((s) => s.selectedCollegeId);
  const concentrations = useTransferStore((s) => s.concentrations);
  const concentration = useTransferStore((s) => s.getSelectedConcentration());
  const college = useTransferStore((s) => s.getSelectedCollege());
  const completedCourseIds = useTransferStore((s) => s.completedCourseIds);
  const hydrateFromStorageAndUrl = useTransferStore(
    (s) => s.hydrateFromStorageAndUrl
  );
  const hydrated = useTransferStore((s) => s.hydrated);

  useEffect(() => {
    hydrateFromStorageAndUrl();
  }, [hydrateFromStorageAndUrl]);

  const ready =
    !dataError &&
    (concentrations.length > 0 || initialConcentrations.length > 0);
  const audit = computeDegreeAudit(college, completedCourseIds);
  const pathwayChosen = Boolean(selectedCollegeId && college);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="space-y-2 border-b border-border pb-5">
        <p className="text-primary text-xs font-semibold tracking-[0.16em] uppercase">
          Miami University · Engineering Technology
        </p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Plan your BSET transfer
        </h1>
        <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed sm:text-base">
          Pick a concentration and Ohio community college pathway, check off
          completed coursework, and see what remains at your college versus Miami.
        </p>
      </header>

      <nav aria-label="Progress" className="w-full">
        <ol className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-0">
          {STEPS.map((s, index) => {
            const active = step === s.id;
            const completed = step > s.id && Boolean(selectedCollegeId || s.id === 1);
            const locked = s.id > 1 && !selectedCollegeId;
            return (
              <li
                key={s.id}
                className={cn(
                  "flex flex-1 items-center",
                  index < STEPS.length - 1 && "sm:after:mx-2 sm:after:h-px sm:after:flex-1 sm:after:bg-border sm:after:content-['']"
                )}
              >
                <button
                  type="button"
                  disabled={locked}
                  aria-current={active ? "step" : undefined}
                  onClick={() => setStep(s.id)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors sm:w-auto sm:min-w-[8.5rem]",
                    active &&
                      "border-primary/50 bg-primary/15 text-white ring-1 ring-primary/30",
                    !active &&
                      completed &&
                      "border-success/35 bg-success/10 text-foreground",
                    !active &&
                      !completed &&
                      !locked &&
                      "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                    locked && "cursor-not-allowed border-transparent opacity-40"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                      active && "bg-primary text-primary-foreground",
                      completed && !active && "bg-success text-success-foreground",
                      !active && !completed && "bg-muted text-muted-foreground"
                    )}
                  >
                    {completed && !active ? (
                      <Check className="size-3.5" aria-hidden />
                    ) : (
                      s.id
                    )}
                  </span>
                  <span>{s.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {pathwayChosen && hydrated && (
        <div className="sticky top-0 z-20 -mx-4 border-y border-border bg-[#0d1117]/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-[#0d1117]/80 sm:-mx-0 sm:rounded-xl sm:border sm:px-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-0.5">
              <p className="truncate text-sm font-semibold text-white">
                {concentration?.name}
              </p>
              <p className="text-muted-foreground truncate text-xs sm:text-sm">
                {college?.college.name}
                <span className="mx-1.5 text-border">·</span>
                Catalog {college?.college.catalogYear}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
              <span className="font-semibold text-primary">
                {audit.progressPercent}% complete
              </span>
              <span className="text-muted-foreground">
                {audit.completedCount}/{audit.total} requirements
              </span>
              {audit.hasCreditData && (
                <span className="text-muted-foreground">
                  {audit.completedCredits}/{audit.totalCredits} credits
                </span>
              )}
            </div>
          </div>
          <div className="bg-muted mt-2 h-1.5 overflow-hidden rounded-full">
            <div
              className="bg-primary h-full rounded-full transition-[width]"
              style={{ width: `${audit.progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {dataError ? (
        <EmptyPanel
          title="Articulation data could not be loaded"
          body={dataError}
        />
      ) : !ready ? (
        <EmptyPanel
          title="No articulation data yet"
          body={
            <>
              Place <code className="text-primary">.docx</code> files under{" "}
              <code className="text-primary">data/&lt;concentration&gt;/</code>,
              then run <code className="text-primary">npm run parse</code>.
            </>
          }
        />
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

function EmptyPanel({
  title,
  body,
}: {
  title: string;
  body: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/50 px-5 py-10 text-center">
      <h2 className="font-heading text-xl font-semibold text-white">{title}</h2>
      <p className="text-muted-foreground mx-auto mt-2 max-w-md text-sm leading-relaxed">
        {body}
      </p>
    </div>
  );
}
