import { TransferApp } from "@/components/transfer-app";
import {
  normalizeArticulationData,
  validateArticulationData,
} from "@/lib/articulation";
import type { ArticulationDataFile } from "@/types/articulation";
import articulationData from "../../public/data/articulation_data.json";

export default function Home() {
  const dataError = validateArticulationData(articulationData);
  const concentrations = dataError
    ? []
    : normalizeArticulationData(articulationData as ArticulationDataFile);

  return (
    <TransferApp
      initialConcentrations={concentrations}
      dataError={dataError}
    />
  );
}
