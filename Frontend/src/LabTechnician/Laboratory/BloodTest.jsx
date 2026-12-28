import { Droplets } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";

export default function BloodTest() {
  return (
    <LabTestWorkspace
      addButtonLabel="Add Blood Test"
      codeLabel="Sample ID"
      icon={Droplets}
      parameterOptions={[
        "Complete Blood Count (CBC)",
        "Fasting Blood Sugar (FBS)",
        "HbA1c",
        "Lipid Profile",
        "Liver Function Test (LFT)",
        "Kidney Function Test (KFT)",
        "Thyroid Profile (TSH/T3/T4)",
      ]}
      sectionLabel="Laboratory"
      specimenLabel="Test Panel"
      subtitle="Track blood sample collection, lab panels, and report readiness."
      title="Blood Test"
    />
  );
}
