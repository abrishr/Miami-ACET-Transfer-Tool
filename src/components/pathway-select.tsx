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
import { useTransferStore } from "@/store/transfer-store";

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
        <div className="space-y-2.5">
          <label
            className="block text-sm font-semibold text-white"
            htmlFor="concentration"
          >
            Concentration
          </label>
          <Select
            value={selectedConcentrationId ?? null}
            onValueChange={(value) => {
              if (value) selectConcentration(value);
            }}
          >
            <SelectTrigger id="concentration" className={selectTriggerClass}>
              <SelectValue placeholder="Select a concentration…" />
            </SelectTrigger>
            <SelectContent className="border-border bg-[#0d1117]">
              {concentrations.map((entry) => (
                <SelectItem
                  key={entry.id}
                  value={entry.id}
                  className="text-foreground focus:bg-accent"
                >
                  {entry.name}
                  {entry.colleges.length === 0 ? " (coming soon)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
                      : "Search or select a college…"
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
            <p className="text-muted-foreground text-sm leading-relaxed">
              Articulation documents for this concentration have not been added
              yet. Place <code className="text-primary">.docx</code> files in{" "}
              <code className="text-primary">data/{selectedConcentrationId}/</code>{" "}
              and run <code className="text-primary">npm run parse</code>.
            </p>
          )}
        </div>

        {selected && selectedConcentration && (
          <div className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-4">
            <p className="text-primary mb-1 text-xs font-semibold tracking-wide uppercase">
              Selected pathway
            </p>
            <p className="font-heading text-lg font-semibold text-white">
              {selected.college.name}
            </p>
            <p className="text-foreground/80 mt-1 text-sm">
              {selectedConcentration.name}
            </p>
            <p className="text-muted-foreground mt-1 text-sm">
              Catalog Year:{" "}
              <span className="text-foreground">{selected.college.catalogYear}</span>
            </p>
          </div>
        )}

        <Button
          size="lg"
          className="h-10 px-5 text-sm font-semibold"
          disabled={!selectedCollegeId || !hasPathwayData}
          onClick={() => setStep(2)}
        >
          Continue to Course Selection
        </Button>
      </CardContent>
    </Card>
  );
}
