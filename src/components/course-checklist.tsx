"use client";

import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { computeDegreeAudit, rowCreditHours, rowHasExplicitCredits } from "@/lib/articulation";
import { cn } from "@/lib/utils";
import { useTransferStore } from "@/store/transfer-store";
import type { RequirementRow } from "@/types/articulation";
import { BookOpen, Search, Wrench } from "lucide-react";

type CourseTable = "foundation" | "core";

function CourseRow({
  row,
  checked,
  onToggle,
}: {
  row: RequirementRow;
  checked: boolean;
  onToggle: (id: string, next: boolean) => void;
}) {
  const hours = rowHasExplicitCredits(row) ? rowCreditHours(row) : null;
  const options = row.ccCourse?.options?.filter(Boolean) ?? [];

  return (
    <label
      htmlFor={row.id}
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-3 transition-colors",
        checked
          ? "border-success/40 bg-success/10"
          : "border-border bg-background/40 hover:bg-accent/60"
      )}
    >
      <Checkbox
        id={row.id}
        checked={checked}
        onCheckedChange={(value) => onToggle(row.id, value === true)}
        className="mt-0.5"
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold text-white">
            {row.miamiCourse.code}
          </span>
          <span className="text-muted-foreground text-sm">
            {row.miamiCourse.title}
          </span>
          {hours != null && (
            <Badge
              variant="outline"
              className="border-border text-muted-foreground"
            >
              {hours} cr
            </Badge>
          )}
          {row.isMiamiOnly && (
            <Badge className="border border-red-500/40 bg-red-500/10 text-red-300">
              Miami Only
            </Badge>
          )}
          {(row.miamiCourse.level ?? 0) >= 300 && (
            <Badge
              variant="outline"
              className="border-border text-muted-foreground"
            >
              300/400 Level
            </Badge>
          )}
        </div>
        <p className="text-sm">
          <span className="text-muted-foreground">CC equivalent: </span>
          {row.ccCourse ? (
            <span>
              <span className="font-mono text-sm font-semibold text-primary">
                {row.ccCourse.code}
              </span>{" "}
              <span className="text-foreground/80">
                {row.ccCourse.title.includes(row.ccCourse.code)
                  ? ""
                  : row.ccCourse.title}
              </span>
              {row.ccCourse.isOtm && (
                <Badge
                  variant="outline"
                  className="ml-2 border-success/40 text-success"
                >
                  OTM
                </Badge>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground italic">Take from Miami</span>
          )}
        </p>
        {options.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-muted-foreground text-xs">Any of:</span>
            {options.map((opt) => (
              <Badge
                key={opt.code}
                variant="outline"
                className="border-primary/30 bg-primary/5 font-mono text-[11px] text-primary"
              >
                {opt.code}
              </Badge>
            ))}
          </div>
        )}
        {row.miamiCourse.alternatives?.length ? (
          <p className="text-muted-foreground text-xs">
            Miami alternatives:{" "}
            {row.miamiCourse.alternatives
              .map((a) => `${a.code} ${a.title}`)
              .join(" or ")}
          </p>
        ) : null}
      </div>
    </label>
  );
}

function matchesSearch(row: RequirementRow, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  const haystack = [
    row.miamiCourse.code,
    row.miamiCourse.title,
    ...(row.miamiCourse.alternatives?.flatMap((a) => [a.code, a.title]) ?? []),
    row.ccCourse?.code,
    row.ccCourse?.title,
    ...(row.ccCourse?.options?.flatMap((o) => [o.code, o.title]) ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

export function CourseChecklist() {
  const [activeTable, setActiveTable] = useState<CourseTable>("foundation");
  const [search, setSearch] = useState("");
  const [incompleteOnly, setIncompleteOnly] = useState(false);

  const college = useTransferStore((s) => s.getSelectedCollege());
  const completedCourseIds = useTransferStore((s) => s.completedCourseIds);
  const setCourseCompleted = useTransferStore((s) => s.setCourseCompleted);
  const setCoursesCompleted = useTransferStore((s) => s.setCoursesCompleted);
  const audit = computeDegreeAudit(college, completedCourseIds);
  const setStep = useTransferStore((s) => s.setStep);
  const resetSelections = useTransferStore((s) => s.resetSelections);

  const foundation = college?.tables.foundationRequirements;
  const core = college?.tables.engineeringTechCore;

  const visibleRows = useMemo(() => {
    const source =
      activeTable === "foundation" ? (foundation ?? []) : (core ?? []);
    return source.filter((row) => {
      if (incompleteOnly && completedCourseIds.has(row.id)) return false;
      return matchesSearch(row, search.trim());
    });
  }, [
    activeTable,
    foundation,
    core,
    incompleteOnly,
    completedCourseIds,
    search,
  ]);

  if (!college) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card/50 px-5 py-10 text-center">
        <h2 className="font-heading text-xl font-semibold text-white">
          Select a pathway first
        </h2>
        <p className="text-muted-foreground mx-auto mt-2 max-w-md text-sm">
          Choose a concentration and community college on the Pathway step.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => setStep(1)}>
          Back to pathway
        </Button>
      </div>
    );
  }

  const foundationRows = college.tables.foundationRequirements;
  const coreRows = college.tables.engineeringTechCore;

  const foundationDone = foundationRows.filter((r) =>
    completedCourseIds.has(r.id)
  ).length;
  const coreDone = coreRows.filter((r) =>
    completedCourseIds.has(r.id)
  ).length;

  const sections = [
    {
      id: "foundation" as const,
      label: "Foundation Requirements",
      description: "General education & math/science foundations",
      count: foundationRows.length,
      done: foundationDone,
      icon: BookOpen,
    },
    {
      id: "core" as const,
      label: "Engineering Technology Core",
      description: "ENT major & technical coursework",
      count: coreRows.length,
      done: coreDone,
      icon: Wrench,
    },
  ];

  const active = sections.find((s) => s.id === activeTable)!;
  const allVisibleSelected =
    visibleRows.length > 0 &&
    visibleRows.every((r) => completedCourseIds.has(r.id));

  return (
    <Card className="border-border/80 ring-border/40 print:hidden">
      <CardHeader className="border-b border-border pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-primary mb-1 text-xs font-semibold tracking-[0.14em] uppercase">
              Step 2
            </p>
            <CardTitle>Course Selection Checklist</CardTitle>
            <CardDescription className="mt-1 max-w-2xl">
              Check each requirement you have already completed. Mapped community
              college courses appear beside Miami equivalents.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={resetSelections}>
            Clear selections
          </Button>
        </div>
        <div className="space-y-2 pt-3">
          <div className="flex flex-col gap-1 text-sm sm:flex-row sm:justify-between">
            <span className="text-muted-foreground">
              {audit.completedCount} of {audit.total} requirements
              {audit.hasCreditData && (
                <>
                  {" "}
                  · {audit.completedCredits} of {audit.totalCredits} credits
                </>
              )}
            </span>
            <span className="font-semibold text-primary">
              {audit.hasCreditData
                ? `${audit.creditProgressPercent}% credits`
                : `${audit.progressPercent}%`}
            </span>
          </div>
          <Progress
            value={
              audit.hasCreditData
                ? audit.creditProgressPercent
                : audit.progressPercent
            }
          />
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Miami or CC code / title…"
              className="border-border bg-[#0d1117] placeholder:text-muted-foreground focus-visible:ring-ring h-10 w-full rounded-lg border pr-3 pl-9 text-sm text-white outline-none focus-visible:ring-2"
            />
          </div>
          <label className="text-muted-foreground flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              checked={incompleteOnly}
              onCheckedChange={(v) => setIncompleteOnly(v === true)}
            />
            Show incomplete only
          </label>
        </div>

        <div className="flex flex-col gap-4 md:flex-row md:gap-6">
          <aside
            aria-label="Requirement sections"
            className="flex shrink-0 flex-row gap-2 overflow-x-auto rounded-xl border border-border bg-[#0d1117] p-2 md:w-72 md:flex-col md:overflow-visible"
          >
            <p className="text-muted-foreground hidden px-2 pt-1 text-xs font-semibold tracking-wide uppercase md:block">
              Sections
            </p>
            {sections.map((section) => {
              const Icon = section.icon;
              const isActive = activeTable === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setActiveTable(section.id)}
                  className={cn(
                    "flex min-w-[12rem] flex-1 items-start gap-3 rounded-lg px-3 py-3 text-left transition-colors md:min-w-0 md:flex-none md:w-full",
                    isActive
                      ? "bg-accent text-white ring-1 ring-primary/40"
                      : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                  )}
                >
                  <Icon
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      isActive ? "text-primary" : "text-muted-foreground"
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          "block text-sm leading-snug font-semibold",
                          isActive ? "text-white" : "text-foreground/90"
                        )}
                      >
                        {section.label}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "h-5 shrink-0 border-border px-1.5 text-[10px]",
                          isActive && "border-primary/40 text-primary"
                        )}
                      >
                        {section.done}/{section.count}
                      </Badge>
                    </span>
                    <span className="text-muted-foreground mt-1 hidden text-xs leading-snug md:block">
                      {section.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </aside>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border pb-3">
              <div>
                <h3 className="font-heading text-xl font-semibold tracking-tight text-white">
                  {active.label}
                </h3>
                <p className="text-muted-foreground text-sm">
                  <span className="font-semibold text-success">{active.done}</span>{" "}
                  of {active.count} checked
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={visibleRows.length === 0}
                onClick={() =>
                  setCoursesCompleted(
                    visibleRows.map((r) => r.id),
                    !allVisibleSelected
                  )
                }
              >
                {allVisibleSelected ? "Clear visible" : "Select all visible"}
              </Button>
            </div>

            {visibleRows.length === 0 ? (
              <p className="text-muted-foreground rounded-lg border border-dashed border-border/80 px-3 py-6 text-center text-sm">
                No courses match your filters.
              </p>
            ) : (
              <div className="space-y-2">
                {visibleRows.map((row) => (
                  <CourseRow
                    key={row.id}
                    row={row}
                    checked={completedCourseIds.has(row.id)}
                    onToggle={setCourseCompleted}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <Button variant="outline" onClick={() => setStep(1)}>
            Back
          </Button>
          <Button onClick={() => setStep(3)}>View Degree Completion Report</Button>
        </div>
      </CardContent>
    </Card>
  );
}
