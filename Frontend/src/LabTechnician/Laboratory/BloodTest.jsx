import { Droplets } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";

export default function BloodTest() {
  return (
    <LabTestWorkspace
      addButtonLabel="Add Blood Test"
      codeLabel="Sample ID"
      collectSampleButtonLabel="Collect Sample"
      icon={Droplets}
      sampleType="Blood"
      sectionLabel="Laboratory"
      specimenLabel="Test Name"
      showHero
      subtitle="Track blood sample collection, lab panels, and doctor-assigned blood test requests."
      title="Blood Test"
    />
  );
}
