"use client";

import { useState } from "react";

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
import { computeDegreeAudit } from "@/lib/articulation";
import { cn } from "@/lib/utils";
import { useTransferStore } from "@/store/transfer-store";
import type { RequirementRow } from "@/types/articulation";
import { BookOpen, Wrench } from "lucide-react";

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

function CourseList({ rows }: { rows: RequirementRow[] }) {
  const completedCourseIds = useTransferStore((s) => s.completedCourseIds);
  const setCourseCompleted = useTransferStore((s) => s.setCourseCompleted);

  if (!rows.length) {
    return (
      <p className="text-muted-foreground text-sm">No courses in this section.</p>
    );
  }

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <CourseRow
          key={row.id}
          row={row}
          checked={completedCourseIds.has(row.id)}
          onToggle={setCourseCompleted}
        />
      ))}
    </div>
  );
}

export function CourseChecklist() {
  const [activeTable, setActiveTable] = useState<CourseTable>("foundation");
  const college = useTransferStore((s) => s.getSelectedCollege());
  const completedCourseIds = useTransferStore((s) => s.completedCourseIds);
  const audit = computeDegreeAudit(college, completedCourseIds);
  const setStep = useTransferStore((s) => s.setStep);
  const resetSelections = useTransferStore((s) => s.resetSelections);

  if (!college) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Course Selection</CardTitle>
          <CardDescription>Select a college first.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const foundation = college.tables.foundationRequirements;
  const core = college.tables.engineeringTechCore;
  const foundationDone = foundation.filter((r) =>
    completedCourseIds.has(r.id)
  ).length;
  const coreDone = core.filter((r) => completedCourseIds.has(r.id)).length;

  const sections = [
    {
      id: "foundation" as const,
      label: "Foundation Requirements",
      description: "General education & math/science foundations",
      count: foundation.length,
      done: foundationDone,
      icon: BookOpen,
    },
    {
      id: "core" as const,
      label: "Engineering Technology Core Courses",
      description: "ENT major & technical coursework",
      count: core.length,
      done: coreDone,
      icon: Wrench,
    },
  ];

  const active = sections.find((s) => s.id === activeTable)!;

  return (
    <Card className="border-border/80 ring-border/40">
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
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              {audit.completedCount} of {audit.total} requirements selected
            </span>
            <span className="font-semibold text-primary">
              {audit.progressPercent}%
            </span>
          </div>
          <Progress value={audit.progressPercent} />
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-2">
        <div className="flex flex-col gap-4 md:flex-row md:gap-6">
          <aside
            aria-label="Requirement sections"
            className="flex shrink-0 flex-col gap-2 rounded-xl border border-border bg-[#0d1117] p-2 md:w-72"
          >
            <p className="text-muted-foreground px-2 pt-1 text-xs font-semibold tracking-wide uppercase">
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
                    "flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left transition-colors",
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
                    <span className="text-muted-foreground mt-1 block text-xs leading-snug">
                      {section.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </aside>

          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border pb-3">
              <h3 className="font-heading text-xl font-semibold tracking-tight text-white">
                {active.label}
              </h3>
              <p className="text-muted-foreground text-sm">
                <span className="font-semibold text-success">{active.done}</span> of{" "}
                {active.count} checked
              </p>
            </div>
            <CourseList
              rows={activeTable === "foundation" ? foundation : core}
            />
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
