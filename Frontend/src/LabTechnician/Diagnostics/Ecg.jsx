import { HeartPulse } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";
import { ECG_TESTS } from "../Utils/testCatalog";

export default function Ecg() {
  return (
    <LabTestWorkspace
      addButtonLabel="Add ECG Record"
      codeLabel="ECG ID"
      icon={HeartPulse}
      sampleType="ECG"
      sectionLabel="Diagnostics"
      specimenLabel="ECG Test Name"
      subtitle="Record electrocardiogram studies, rhythms, and doctor-assigned ECG requests."
      testCatalog={ECG_TESTS}
      title="ECG"
    />
  );
}
