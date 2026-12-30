import { ScanLine } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";

export default function Xray() {
  return (
    <LabTestWorkspace
      addButtonLabel="Add X-ray Record"
      codeLabel="X-ray ID"
      icon={ScanLine}
      sampleType="X-Ray"
      sectionLabel="Diagnostics"
      specimenLabel="X-Ray Test Name"
      subtitle="Manage radiographic X-ray imaging orders and doctor-assigned requests."
      title="X-ray"
    />
  );
}
