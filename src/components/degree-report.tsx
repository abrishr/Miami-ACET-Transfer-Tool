"use client";

import { useState } from "react";
import { CheckCircle2, GraduationCap, Link2, Printer, School } from "lucide-react";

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
  rowCreditHours,
  rowHasExplicitCredits,
} from "@/lib/articulation";
import { cn } from "@/lib/utils";
import { buildShareUrl, useTransferStore } from "@/store/transfer-store";
import type { RequirementRow } from "@/types/articulation";

function ReportList({
  title,
  description,
  rows,
  empty,
  variant,
  creditTotal,
  showCredits,
}: {
  title: string;
  description: string;
  rows: RequirementRow[];
  empty: string;
  variant: "completed" | "cc" | "miami";
  creditTotal: number;
  showCredits: boolean;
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
    <section
      className={cn(
        "report-section space-y-4 rounded-xl border p-4",
        styles.panel
      )}
    >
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
        <div className="ml-auto flex flex-col items-end gap-1">
          <Badge variant="outline" className={styles.badge}>
            {rows.length} courses
          </Badge>
          {showCredits && (
            <span className="text-muted-foreground text-xs">
              {creditTotal} credits
            </span>
          )}
        </div>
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
                {rowHasExplicitCredits(row) && (
                  <Badge
                    variant="outline"
                    className="border-border text-muted-foreground"
                  >
                    {rowCreditHours(row)} cr
                  </Badge>
                )}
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
  const selectedConcentrationId = useTransferStore(
    (s) => s.selectedConcentrationId
  );
  const selectedCollegeId = useTransferStore((s) => s.selectedCollegeId);
  const step = useTransferStore((s) => s.step);
  const audit = computeDegreeAudit(college, completedCourseIds);
  const setStep = useTransferStore((s) => s.setStep);
  const [copied, setCopied] = useState(false);

  if (!college) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card/50 px-5 py-10 text-center">
        <h2 className="font-heading text-xl font-semibold text-white">
          Nothing to report yet
        </h2>
        <p className="text-muted-foreground mx-auto mt-2 max-w-md text-sm">
          Select a college and mark completed courses first.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => setStep(1)}>
          Choose pathway
        </Button>
      </div>
    );
  }

  const summaryCards = [
    {
      label: "Completed",
      count: audit.completedCount,
      credits: audit.completedCredits,
      className: "border-success/35 bg-success/10 text-success",
    },
    {
      label: "Still at CC",
      count: audit.canCompleteAtCc.length,
      credits: audit.remainingCcCredits,
      className: "border-primary/35 bg-primary/10 text-primary",
    },
    {
      label: "Must take at Miami",
      count: audit.mustCompleteAtMiami.length,
      credits: audit.remainingMiamiCredits,
      className: "border-destructive/35 bg-destructive/10 text-destructive",
    },
  ];

  async function copyShareLink() {
    const url = buildShareUrl({
      selectedConcentrationId,
      selectedCollegeId,
      completedCourseIds,
      step,
    });
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Card className="report-root border-border/80 ring-border/40">
      <CardHeader className="border-b border-border pb-4 print:border-black">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-primary mb-1 text-xs font-semibold tracking-[0.14em] uppercase print:text-black">
              Step 3
            </p>
            <CardTitle>Degree Completion Report</CardTitle>
            <CardDescription className="mt-1 max-w-3xl">
              Articulation pathway for{" "}
              <span className="text-foreground font-medium">
                {college.college.name}
              </span>{" "}
              → Miami University (
              {concentration?.name ?? college.college.program},{" "}
              {college.college.catalogYear}).
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={copyShareLink}
            >
              <Link2 className="size-4" />
              {copied ? "Link copied" : "Copy share link"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="size-4" />
              Print
            </Button>
          </div>
        </div>

        <div className="grid gap-3 pt-4 sm:grid-cols-3">
          {summaryCards.map((card) => (
            <div
              key={card.label}
              className={cn(
                "rounded-xl border px-4 py-3 text-center sm:text-left",
                card.className
              )}
            >
              <p className="text-3xl font-semibold tracking-tight text-white print:text-black">
                {card.count}
              </p>
              <p className="mt-0.5 text-sm font-medium opacity-90">{card.label}</p>
              {audit.hasCreditData && (
                <p className="mt-1 text-xs opacity-80">{card.credits} credits</p>
              )}
            </div>
          ))}
        </div>

        <div className="space-y-2 pt-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Degree progress</span>
            <span className="font-semibold text-primary print:text-black">
              {audit.completedCount}/{audit.total} ({audit.progressPercent}%)
              {audit.hasCreditData && (
                <>
                  {" "}
                  · {audit.completedCredits}/{audit.totalCredits} credits
                </>
              )}
            </span>
          </div>
          <Progress value={audit.progressPercent} className="print:hidden" />
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-2">
        <ReportList
          title="Completed Courses"
          description="Requirements you marked as satisfied."
          rows={audit.completed}
          empty="No courses selected yet. Go back and check completed courses."
          variant="completed"
          creditTotal={audit.completedCredits}
          showCredits={audit.hasCreditData}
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
          creditTotal={audit.remainingCcCredits}
          showCredits={audit.hasCreditData}
        />

        <ReportList
          title="Must Complete at Miami"
          description="300/400-level courses, or 100/200-level courses without a CC equivalent."
          rows={audit.mustCompleteAtMiami}
          empty="No remaining Miami-only requirements."
          variant="miami"
          creditTotal={audit.remainingMiamiCredits}
          showCredits={audit.hasCreditData}
        />

        <p className="text-muted-foreground rounded-lg border border-border/80 bg-background/40 px-3 py-3 text-xs leading-relaxed">
          Unofficial planning tool only. Course equivalencies and catalog years
          can change — confirm your plan with a Miami University academic advisor
          and your community college transfer counselor before registering.
        </p>

        <div className="flex flex-wrap gap-2 border-t border-border pt-4 print:hidden">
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
