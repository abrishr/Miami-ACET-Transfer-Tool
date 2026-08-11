"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  ccCourseLabel,
  computeDegreeAudit,
  miamiCourseLabel,
} from "@/lib/articulation";
import { cn } from "@/lib/utils";
import { useTransferStore } from "@/store/transfer-store";
import type { RequirementRow } from "@/types/articulation";
import { CheckCircle2, GraduationCap, School } from "lucide-react";

function ReportList({
  title,
  description,
  rows,
  empty,
  variant,
}: {
  title: string;
  description: string;
  rows: RequirementRow[];
  empty: string;
  variant: "completed" | "cc" | "miami";
}) {
  const styles = {
    completed: {
      panel: "border-success/35 bg-success/10",
      icon: <CheckCircle2 className="size-5 text-success" />,
      badge: "border-success/40 bg-success/20 text-success",
      row: "border-success/25 bg-success/5",
      code: "text-success",
    },
    cc: {
      panel: "border-primary/35 bg-primary/10",
      icon: <School className="size-5 text-primary" />,
      badge: "border-primary/40 bg-primary/20 text-primary",
      row: "border-primary/25 bg-primary/5",
      code: "text-primary",
    },
    miami: {
      panel: "border-destructive/35 bg-destructive/10",
      icon: <GraduationCap className="size-5 text-destructive" />,
      badge: "border-destructive/40 bg-destructive/20 text-destructive",
      row: "border-destructive/25 bg-destructive/5",
      code: "text-destructive",
    },
  }[variant];

  return (
    <section className={cn("space-y-4 rounded-xl border p-4", styles.panel)}>
      <div className="flex items-start gap-3">
        {styles.icon}
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-xl font-semibold tracking-tight text-white">
            {title}
          </h3>
          <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
            {description}
          </p>
        </div>
        <Badge variant="outline" className={cn("ml-auto", styles.badge)}>
          {rows.length}
        </Badge>
      </div>

      {rows.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed border-border/80 bg-background/30 px-3 py-4 text-sm">
          {empty}
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row) => (
            <li
              key={row.id}
              className={cn("rounded-lg border px-3 py-3 text-sm", styles.row)}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn("font-mono font-semibold", styles.code)}>
                  {row.miamiCourse.code}
                </span>
                <span className="text-foreground/90">{row.miamiCourse.title}</span>
                {row.isMiamiOnly && (
                  <Badge className="border border-red-500/40 bg-red-500/10 text-red-300">
                    Miami Only
                  </Badge>
                )}
              </div>
              {variant !== "miami" && row.ccCourse && (
                <p className="text-muted-foreground mt-1.5 text-sm">
                  CC:{" "}
                  <span className="text-foreground/85">{ccCourseLabel(row)}</span>
                </p>
              )}
              {variant === "miami" && (
                <p className="text-muted-foreground mt-1.5 text-sm">
                  {miamiCourseLabel(row)}
                  {!row.ccCourse
                    ? " — no community college equivalent"
                    : " — must be completed at Miami"}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function DegreeReport() {
  const college = useTransferStore((s) => s.getSelectedCollege());
  const concentration = useTransferStore((s) => s.getSelectedConcentration());
  const completedCourseIds = useTransferStore((s) => s.completedCourseIds);
  const audit = computeDegreeAudit(college, completedCourseIds);
  const setStep = useTransferStore((s) => s.setStep);

  if (!college) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Degree Completion Report</CardTitle>
          <CardDescription>Select a college and courses first.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="border-border/80 ring-border/40">
      <CardHeader className="border-b border-border pb-4">
        <p className="text-primary mb-1 text-xs font-semibold tracking-[0.14em] uppercase">
          Step 3
        </p>
        <CardTitle>Degree Completion Report</CardTitle>
        <CardDescription className="mt-1 max-w-3xl">
          Articulation pathway for{" "}
          <span className="text-foreground font-medium">{college.college.name}</span>{" "}
          → Miami University (
          {concentration?.name ?? college.college.program},{" "}
          {college.college.catalogYear}).
        </CardDescription>
        <div className="space-y-2 pt-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Degree progress</span>
            <span className="font-semibold text-primary">
              {audit.completedCount}/{audit.total} ({audit.progressPercent}%)
            </span>
          </div>
          <Progress value={audit.progressPercent} />
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-2">
        <ReportList
          title="Completed Courses"
          description="Requirements you marked as satisfied."
          rows={audit.completed}
          empty="No courses selected yet. Go back and check completed courses."
          variant="completed"
        />

        <div className="space-y-1">
          <h3 className="font-heading text-xl font-semibold tracking-tight text-white">
            Remaining Requirements
          </h3>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Split by where you can still complete them.
          </p>
        </div>

        <ReportList
          title="Can Complete at Community College"
          description="100/200-level Miami courses that have community college equivalents."
          rows={audit.canCompleteAtCc}
          empty="No remaining transferable lower-division requirements."
          variant="cc"
        />

        <ReportList
          title="Must Complete at Miami"
          description="300/400-level courses, or 100/200-level courses without a CC equivalent."
          rows={audit.mustCompleteAtMiami}
          empty="No remaining Miami-only requirements."
          variant="miami"
        />

        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <Button variant="outline" onClick={() => setStep(2)}>
            Back to Courses
          </Button>
          <Button variant="outline" onClick={() => setStep(1)}>
            Change Pathway
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
