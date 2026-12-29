import { Droplets } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";
import { BLOOD_TESTS } from "../Utils/testCatalog";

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
      subtitle="Track blood sample collection, lab panels, and doctor-assigned blood test requests."
      testCatalog={BLOOD_TESTS}
      title="Blood Test"
    />
  );
}
