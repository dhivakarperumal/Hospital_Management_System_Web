import { Scan as ScanIcon } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";

export default function Scan() {
  return (
    <LabTestWorkspace
      addButtonLabel="Add Scan Record"
      codeLabel="Scan ID"
      icon={ScanIcon}
      sampleType="Scan"
      sectionLabel="Diagnostics"
      specimenLabel="Scan Test Name"
      subtitle="Schedule and review ultrasound, CT, and MRI diagnostic scan requests."
      title="Scan"
    />
  );
}
