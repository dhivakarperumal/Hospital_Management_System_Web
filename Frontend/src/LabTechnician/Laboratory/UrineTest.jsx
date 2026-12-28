import { TestTube2 } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";

export default function UrineTest() {
  return (
    <LabTestWorkspace
      addButtonLabel="Add Urine Test"
      codeLabel="Sample ID"
      icon={TestTube2}
      parameterOptions={[
        "Urine Routine & Microscopy",
        "Urine Culture & Sensitivity",
        "Urine Pregnancy Test (UPT)",
        "24-Hour Urine Protein",
        "Urine Microalbumin",
      ]}
      sectionLabel="Laboratory"
      specimenLabel="Test Type"
      subtitle="Manage urine specimen intake, microscopy results, and report status."
      title="Urine Test"
    />
  );
}
