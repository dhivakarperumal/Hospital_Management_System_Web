import { Scan as ScanIcon } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";

export default function Scan() {
  return (
    <LabTestWorkspace
      addButtonLabel="Add Scan Record"
      codeLabel="Scan ID"
      icon={ScanIcon}
      parameterOptions={[
        "Ultrasound (Abdomen)",
        "Ultrasound (Pelvis)",
        "CT Scan (Brain)",
        "CT Scan (Chest)",
        "MRI (Spine)",
        "MRI (Brain)",
      ]}
      sectionLabel="Diagnostics"
      specimenLabel="Scan Modality"
      subtitle="Schedule and review ultrasound, CT, and MRI diagnostic scans."
      title="Scan"
    />
  );
}
