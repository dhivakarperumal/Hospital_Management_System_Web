import { ScanLine } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";

export default function Xray() {
  return (
    <LabTestWorkspace
      addButtonLabel="Add X-ray Record"
      codeLabel="X-ray ID"
      icon={ScanLine}
      parameterOptions={[
        "Chest PA View",
        "Chest AP View",
        "Spine (Lumbar / Cervical)",
        "Knee / Joint X-ray",
        "Dental X-ray",
        "Abdomen X-ray",
      ]}
      sectionLabel="Diagnostics"
      specimenLabel="View / Region"
      subtitle="Manage radiographic X-ray imaging orders and report status."
      title="X-ray"
    />
  );
}
