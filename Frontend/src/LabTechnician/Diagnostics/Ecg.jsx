import { HeartPulse } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";

export default function Ecg() {
  return (
    <LabTestWorkspace
      addButtonLabel="Add ECG Record"
      codeLabel="ECG ID"
      icon={HeartPulse}
      parameterOptions={[
        "12-Lead Resting ECG",
        "Stress ECG (TMT)",
        "Rhythm Strip",
        "Holter Monitoring",
      ]}
      sectionLabel="Diagnostics"
      specimenLabel="ECG Type"
      subtitle="Record electrocardiogram studies, rhythms, and reporting status."
      title="ECG"
    />
  );
}
