"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useTransferStore } from "@/store/transfer-store";
import { ArrowRight, Building2, GraduationCap } from "lucide-react";

const selectTriggerClass =
  "h-11 w-full max-w-xl border-border bg-[#0d1117] text-base text-white shadow-sm hover:border-primary/60 hover:bg-[#010409] data-placeholder:text-muted-foreground";

export function PathwaySelect() {
  const concentrations = useTransferStore((s) => s.concentrations);
  const selectedConcentrationId = useTransferStore(
    (s) => s.selectedConcentrationId
  );
  const selectedCollegeId = useTransferStore((s) => s.selectedCollegeId);
  const selectConcentration = useTransferStore((s) => s.selectConcentration);
  const selectCollege = useTransferStore((s) => s.selectCollege);
  const setStep = useTransferStore((s) => s.setStep);

  const selectedConcentration = concentrations.find(
    (c) => c.id === selectedConcentrationId
  );
  const colleges = selectedConcentration?.colleges ?? [];
  const selected = colleges.find((c) => c.college.id === selectedCollegeId);
  const hasPathwayData = colleges.length > 0;

  return (
    <Card className="border-border/80 ring-border/40">
      <CardHeader className="border-b border-border pb-4">
        <p className="text-primary mb-1 text-xs font-semibold tracking-[0.14em] uppercase">
          Step 1
        </p>
        <CardTitle>Pathway Selection</CardTitle>
        <CardDescription className="mt-1 max-w-2xl">
          Choose your Miami Engineering Technology concentration, then your Ohio
          community college articulation pathway.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-7 pt-2">
        <div className="space-y-3">
          <p className="text-sm font-semibold text-white">Concentration</p>
          <div className="grid gap-3 sm:grid-cols-1 md:grid-cols-3">
            {concentrations.map((entry) => {
              const active = entry.id === selectedConcentrationId;
              const count = entry.colleges.length;
              const comingSoon = count === 0;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => selectConcentration(entry.id)}
                  className={cn(
                    "flex h-full flex-col rounded-xl border p-4 text-left transition-colors",
                    active
                      ? "border-primary/50 bg-primary/10 ring-1 ring-primary/30"
                      : "border-border bg-[#0d1117] hover:border-primary/40 hover:bg-accent/40",
                    comingSoon && !active && "opacity-80"
                  )}
                >
                  <span className="mb-2 flex items-center gap-2">
                    <GraduationCap
                      className={cn(
                        "size-4 shrink-0",
                        active ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    {comingSoon ? (
                      <Badge
                        variant="outline"
                        className="border-border text-muted-foreground"
                      >
                        Coming soon
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className={cn(
                          "border-border",
                          active && "border-primary/40 text-primary"
                        )}
                      >
                        {count} college{count === 1 ? "" : "s"}
                      </Badge>
                    )}
                  </span>
                  <span
                    className={cn(
                      "font-heading text-base leading-snug font-semibold",
                      active ? "text-white" : "text-foreground/90"
                    )}
                  >
                    {entry.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <label
            className="block text-sm font-semibold text-white"
            htmlFor="college"
          >
            Community College
          </label>
          <Select
            value={selectedCollegeId ?? null}
            onValueChange={(value) => {
              if (value) selectCollege(value);
            }}
            disabled={!selectedConcentrationId || !hasPathwayData}
          >
            <SelectTrigger id="college" className={selectTriggerClass}>
              <SelectValue
                placeholder={
                  !selectedConcentrationId
                    ? "Select a concentration first…"
                    : !hasPathwayData
                      ? "No college pathways uploaded yet…"
                      : "Select a college…"
                }
              />
            </SelectTrigger>
            <SelectContent className="border-border bg-[#0d1117]">
              {colleges.map((entry) => (
                <SelectItem
                  key={entry.college.id}
                  value={entry.college.id}
                  className="text-foreground focus:bg-accent"
                >
                  {entry.college.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedConcentrationId && !hasPathwayData && (
            <div className="rounded-xl border border-dashed border-border bg-card/40 px-4 py-5">
              <p className="font-heading text-base font-semibold text-white">
                Pathways coming soon
              </p>
              <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
                Articulation documents for this concentration have not been
                added yet. Maintainers can place{" "}
                <code className="text-primary">.docx</code> files in{" "}
                <code className="text-primary">
                  data/{selectedConcentrationId}/
                </code>{" "}
                and run <code className="text-primary">npm run parse</code>.
              </p>
            </div>
          )}
        </div>

        {selected && selectedConcentration && (
          <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-4">
            <p className="text-primary mb-2 text-xs font-semibold tracking-wide uppercase">
              Confirm pathway
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1">
                <p className="flex items-start gap-2 font-heading text-lg font-semibold text-white">
                  <Building2 className="mt-1 size-4 shrink-0 text-primary" />
                  <span>{selected.college.name}</span>
                </p>
                <p className="text-foreground/80 text-sm">
                  {selectedConcentration.name}
                </p>
                <p className="text-muted-foreground text-sm">
                  Catalog Year:{" "}
                  <span className="text-foreground">
                    {selected.college.catalogYear}
                  </span>
                </p>
              </div>
              <Button
                size="lg"
                className="h-11 shrink-0 px-5 text-sm font-semibold"
                onClick={() => setStep(2)}
              >
                Continue to courses
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        )}

        {!selected && hasPathwayData && (
          <Button
            size="lg"
            className="h-10 px-5 text-sm font-semibold"
            disabled
          >
            Select a college to continue
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
