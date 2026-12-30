import { HeartPulse } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";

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
      title="ECG"
    />
  );
}
