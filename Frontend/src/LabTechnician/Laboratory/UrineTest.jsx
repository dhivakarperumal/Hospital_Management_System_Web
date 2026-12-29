import { TestTube2 } from "lucide-react";
import LabTestWorkspace from "../LabTestWorkspace";
import { URINE_TESTS } from "../Utils/testCatalog";

export default function UrineTest() {
  return (
    <LabTestWorkspace
      addButtonLabel="Add Urine Test"
      codeLabel="Sample ID"
      collectSampleButtonLabel="Collect Sample"
      icon={TestTube2}
      sampleType="Urine"
      sectionLabel="Laboratory"
      specimenLabel="Test Name"
      subtitle="Manage urine specimen intake, microscopy results, and doctor-assigned urine test requests."
      testCatalog={URINE_TESTS}
      title="Urine Test"
    />
  );
}
