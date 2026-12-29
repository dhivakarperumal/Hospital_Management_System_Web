const BLOOD_TESTS = [
  { name: "Complete Blood Count", shortName: "CBC", sampleType: "Blood" },
  { name: "Hemoglobin", shortName: "Hb", sampleType: "Blood" },
  { name: "Blood Sugar (Fasting)", shortName: "FBS", sampleType: "Blood" },
  { name: "Random Blood Sugar", shortName: "RBS", sampleType: "Blood" },
  { name: "Post Prandial Blood Sugar", shortName: "PPBS", sampleType: "Blood" },
  { name: "Erythrocyte Sedimentation Rate", shortName: "ESR", sampleType: "Blood" },
  { name: "Blood Grouping & Rh Typing", shortName: "Blood Group", sampleType: "Blood" },
  { name: "Lipid Profile", shortName: "Lipid", sampleType: "Blood" },
  { name: "Liver Function Test", shortName: "LFT", sampleType: "Blood" },
  { name: "Kidney Function Test", shortName: "KFT", sampleType: "Blood" },
  { name: "Thyroid Stimulating Hormone", shortName: "TSH", sampleType: "Blood" },
  { name: "Vitamin D", shortName: "Vit D", sampleType: "Blood" },
  { name: "Vitamin B12", shortName: "Vit B12", sampleType: "Blood" },
  { name: "Glycated Hemoglobin", shortName: "HbA1c", sampleType: "Blood" },
  { name: "C-Reactive Protein", shortName: "CRP", sampleType: "Blood" },
  { name: "Serum Creatinine", shortName: "Creatinine", sampleType: "Blood" },
  { name: "Blood Urea", shortName: "Urea", sampleType: "Blood" },
  { name: "Uric Acid", shortName: "Uric Acid", sampleType: "Blood" },
  { name: "Total Cholesterol", shortName: "Cholesterol", sampleType: "Blood" },
  { name: "Platelet Count", shortName: "Platelets", sampleType: "Blood" },
];

const URINE_TESTS = [
  { name: "Urine Routine Examination", shortName: "Urine R/E", sampleType: "Urine" },
  { name: "Urine Microscopy", shortName: "Urine Microscopy", sampleType: "Urine" },
  { name: "Urine Culture & Sensitivity", shortName: "Urine C/S", sampleType: "Urine" },
  { name: "Urine Pregnancy Test", shortName: "UPT", sampleType: "Urine" },
  { name: "Urine Albumin", shortName: "Albumin", sampleType: "Urine" },
  { name: "Urine Sugar", shortName: "Glucose", sampleType: "Urine" },
  { name: "Urine Protein", shortName: "Protein", sampleType: "Urine" },
  { name: "Urine Ketones", shortName: "Ketones", sampleType: "Urine" },
  { name: "Urine Bile Salts", shortName: "Bile Salts", sampleType: "Urine" },
  { name: "Urine Bile Pigments", shortName: "Bile Pigments", sampleType: "Urine" },
  { name: "Urine pH", shortName: "pH", sampleType: "Urine" },
  { name: "Urine Specific Gravity", shortName: "SG", sampleType: "Urine" },
  { name: "Urine Microalbumin", shortName: "Microalbumin", sampleType: "Urine" },
  { name: "24-Hour Urine Protein", shortName: "24H Protein", sampleType: "Urine" },
  { name: "24-Hour Urine Creatinine", shortName: "24H Creatinine", sampleType: "Urine" },
];

const SCAN_TESTS = [
  { name: "Ultrasound Abdomen", shortName: "USG Abdomen", sampleType: "Scan" },
  { name: "Ultrasound Pelvis", shortName: "USG Pelvis", sampleType: "Scan" },
  { name: "Ultrasound Whole Abdomen", shortName: "USG Whole Abdomen", sampleType: "Scan" },
  { name: "Ultrasound KUB", shortName: "USG KUB", sampleType: "Scan" },
  { name: "Obstetric Ultrasound", shortName: "USG OB", sampleType: "Scan" },
  { name: "Ultrasound Breast", shortName: "USG Breast", sampleType: "Scan" },
  { name: "Ultrasound Thyroid", shortName: "USG Thyroid", sampleType: "Scan" },
  { name: "Ultrasound Scrotum", shortName: "USG Scrotum", sampleType: "Scan" },
  { name: "CT Brain", shortName: "CT Brain", sampleType: "Scan" },
  { name: "CT Chest", shortName: "CT Chest", sampleType: "Scan" },
  { name: "CT Abdomen", shortName: "CT Abdomen", sampleType: "Scan" },
  { name: "MRI Brain", shortName: "MRI Brain", sampleType: "Scan" },
  { name: "MRI Spine", shortName: "MRI Spine", sampleType: "Scan" },
  { name: "MRI Knee", shortName: "MRI Knee", sampleType: "Scan" },
  { name: "MRI Lumbar Spine", shortName: "MRI L-S Spine", sampleType: "Scan" },
];

const XRAY_TESTS = [
  { name: "Chest X-Ray PA View", shortName: "Chest PA", sampleType: "X-Ray" },
  { name: "Chest X-Ray AP View", shortName: "Chest AP", sampleType: "X-Ray" },
  { name: "X-Ray Abdomen", shortName: "X-Ray Abdomen", sampleType: "X-Ray" },
  { name: "X-Ray Skull", shortName: "X-Ray Skull", sampleType: "X-Ray" },
  { name: "X-Ray Cervical Spine", shortName: "X-Ray C-Spine", sampleType: "X-Ray" },
  { name: "X-Ray Lumbar Spine", shortName: "X-Ray L-Spine", sampleType: "X-Ray" },
  { name: "X-Ray Thoracic Spine", shortName: "X-Ray T-Spine", sampleType: "X-Ray" },
  { name: "X-Ray Pelvis", shortName: "X-Ray Pelvis", sampleType: "X-Ray" },
  { name: "X-Ray Right Hand", shortName: "X-Ray R Hand", sampleType: "X-Ray" },
  { name: "X-Ray Left Hand", shortName: "X-Ray L Hand", sampleType: "X-Ray" },
  { name: "X-Ray Right Leg", shortName: "X-Ray R Leg", sampleType: "X-Ray" },
  { name: "X-Ray Left Leg", shortName: "X-Ray L Leg", sampleType: "X-Ray" },
  { name: "X-Ray Right Knee", shortName: "X-Ray R Knee", sampleType: "X-Ray" },
  { name: "X-Ray Left Knee", shortName: "X-Ray L Knee", sampleType: "X-Ray" },
  { name: "X-Ray Right Foot", shortName: "X-Ray R Foot", sampleType: "X-Ray" },
  { name: "X-Ray Left Foot", shortName: "X-Ray L Foot", sampleType: "X-Ray" },
  { name: "X-Ray Shoulder", shortName: "X-Ray Shoulder", sampleType: "X-Ray" },
  { name: "X-Ray Elbow", shortName: "X-Ray Elbow", sampleType: "X-Ray" },
];

const ECG_TESTS = [
  { name: "12-Lead ECG", shortName: "ECG", sampleType: "ECG" },
  { name: "3-Lead ECG", shortName: "3 Lead ECG", sampleType: "ECG" },
  { name: "5-Lead ECG", shortName: "5 Lead ECG", sampleType: "ECG" },
  { name: "Resting ECG", shortName: "Resting ECG", sampleType: "ECG" },
  { name: "Rhythm Strip ECG", shortName: "Rhythm Strip", sampleType: "ECG" },
  { name: "Exercise Stress Test", shortName: "TMT", sampleType: "ECG" },
  { name: "Holter Monitoring (24 Hours)", shortName: "Holter", sampleType: "ECG" },
  { name: "Holter Monitoring (48 Hours)", shortName: "48H Holter", sampleType: "ECG" },
];

const ALL_STANDARD_TESTS = [
  ...BLOOD_TESTS,
  ...URINE_TESTS,
  ...SCAN_TESTS,
  ...XRAY_TESTS,
  ...ECG_TESTS,
];

const DEFAULT_LAB_TESTS = ALL_STANDARD_TESTS.map((test) => [
  test.name === test.shortName ? test.name : `${test.name} (${test.shortName})`,
  test.sampleType,
]);

module.exports = {
  BLOOD_TESTS,
  URINE_TESTS,
  SCAN_TESTS,
  XRAY_TESTS,
  ECG_TESTS,
  ALL_STANDARD_TESTS,
  DEFAULT_LAB_TESTS,
};
