import type { Locale } from "../format/numbers.ts";

export interface UiStrings {
  readonly skipToMain: string;
  readonly workingNameNote: string;
  readonly devSpecimenBadge: string;
  readonly navStatus: string;
  readonly navSpecimen: string;
  readonly navWorkspace: string;
  readonly switchLanguageLabel: string;
  readonly switchLanguageHrefSuffix: string;
  readonly themeGroupLabel: string;
  readonly themeLight: string;
  readonly themeDark: string;
  readonly provenanceComputed: string;
  readonly provenancePrecomputed: string;
  readonly provenanceIllustrative: string;
  readonly predictionEyebrow: string;
  readonly predictionInputMode: string;
  readonly predictionChoose: string;
  readonly predictionDraw: string;
  readonly predictionType: string;
  readonly predictionConfidence: string;
  readonly predictionDontKnow: string;
  readonly predictionSubmit: string;
  readonly predictionEdit: string;
  readonly predictionRecordedPrefix: string;
  readonly predictionDrawHelp: string;
  readonly predictionTextNotKept: string;
  readonly sliderSuffix: string;
  readonly resetParameter: string;
  readonly resetExperiment: string;
  readonly runControlsLabel: string;
  readonly run: string;
  readonly pause: string;
  readonly stop: string;
  readonly step: string;
  readonly back: string;
  readonly seed: string;
  readonly stepOf: (step: number, total: number) => string;
  readonly computingNotice: string;
  readonly limitReachedNotice: string;
  readonly viewChart: string;
  readonly viewTable: string;
  readonly exportCsv: string;
  readonly chartLegend: string;
  readonly stateTree: string;
  readonly stateTable: string;
  readonly copyJson: string;
  readonly copied: string;
  readonly changed: string;
  readonly readOnlyCode: string;
  readonly copyLatex: string;
  readonly hintLevel: (shown: number, total: number) => string;
  readonly showNextHint: string;
  readonly showFullSolution: string;
  readonly hideHints: string;
  readonly solutionLabel: string;
  readonly showEqualRows: (count: number) => string;
  readonly hideEqualRows: (count: number) => string;
  readonly conceptPath: string;
  readonly guidance: string;
  readonly openConceptPath: string;
  readonly closeConceptPath: string;
  readonly toggleConceptPath: string;
  readonly toggleGuidance: string;
  readonly greyscaleToggle: string;
  readonly legendPrediction: string;
  readonly legendResult: string;
  readonly legendMaxDiffAtDrawn: string;
  readonly continueWithoutPython: string;
  readonly pathStatusExampleDone: string;
  readonly pathStatusCurrent: string;
  readonly pathStatusUpcoming: string;
}

export const STRINGS: Record<Locale, UiStrings> = {
  en: {
    skipToMain: "Skip to main content",
    workingNameNote: "Temporary working name",
    devSpecimenBadge: "Development specimen",
    navStatus: "Status",
    navSpecimen: "Design system",
    navWorkspace: "Workspace specimen",
    switchLanguageLabel: "বাংলা",
    switchLanguageHrefSuffix: "bn",
    themeGroupLabel: "Colour theme",
    themeLight: "Light",
    themeDark: "Dark",
    provenanceComputed: "Computed",
    provenancePrecomputed: "Precomputed",
    provenanceIllustrative: "Illustrative",
    predictionEyebrow: "Your prediction",
    predictionInputMode: "Prediction input mode",
    predictionChoose: "Choose",
    predictionDraw: "Draw",
    predictionType: "Type",
    predictionConfidence: "Confidence (1 guess to 5 certain)",
    predictionDontKnow: "I don't know yet",
    predictionSubmit: "Save prediction",
    predictionEdit: "Edit prediction",
    predictionRecordedPrefix: "Prediction saved:",
    predictionDrawHelp:
      "Tap, click or draw from side to side in the plot area, or type values below. Leave a step blank to say nothing about it.",
    predictionTextNotKept: "In your own words (the text itself is not saved)",
    sliderSuffix: "slider",
    resetParameter: "Reset",
    resetExperiment: "Reset experiment",
    runControlsLabel: "Run controls",
    run: "Run",
    pause: "Pause",
    stop: "Stop",
    step: "Next step",
    back: "Back",
    seed: "Seed",
    stepOf: (step, total) => `Step ${step} / ${total}`,
    computingNotice: "Computing steps…",
    limitReachedNotice:
      "Planned steps completed. Reset the experiment or change a parameter to run again.",
    viewChart: "Chart view",
    viewTable: "Table view",
    exportCsv: "Export CSV",
    chartLegend: "Chart legend",
    stateTree: "Tree",
    stateTable: "Table",
    copyJson: "Copy JSON",
    copied: "Copied",
    changed: "changed",
    readOnlyCode: "Read-only reference",
    copyLatex: "Copy LaTeX",
    hintLevel: (shown, total) => `Hint ${shown} of ${total}`,
    showNextHint: "Show next hint",
    showFullSolution: "Show full solution",
    hideHints: "Reset hints",
    solutionLabel: "Full solution",
    showEqualRows: (count) => `Show ${count} equal settings`,
    hideEqualRows: (count) => `Hide ${count} equal settings`,
    conceptPath: "Concept path",
    guidance: "Guidance",
    openConceptPath: "Concept path",
    closeConceptPath: "Close concept path",
    toggleConceptPath: "Concept path",
    toggleGuidance: "Guidance",
    greyscaleToggle: "Greyscale",
    legendPrediction: "Your drawn prediction (ochre, dashed)",
    legendResult: "Trajectory (blue, solid)",
    legendMaxDiffAtDrawn: "Largest difference at drawn steps",
    continueWithoutPython: "Continue without Python",
    pathStatusExampleDone: "Illustrative prior lesson",
    pathStatusCurrent: "Current specimen",
    pathStatusUpcoming: "Illustrative next lesson",
  },
  bn: {
    skipToMain: "মূল অংশে যান",
    workingNameNote: "অস্থায়ী কাজের নাম",
    devSpecimenBadge: "উন্নয়নকালীন নমুনা",
    navStatus: "অবস্থা",
    navSpecimen: "ডিজাইন সিস্টেম",
    navWorkspace: "ওয়ার্কস্পেস নমুনা",
    switchLanguageLabel: "English",
    switchLanguageHrefSuffix: "en",
    themeGroupLabel: "রঙের থিম",
    themeLight: "আলোক",
    themeDark: "অন্ধকার",
    provenanceComputed: "হিসাবকৃত",
    provenancePrecomputed: "পূর্ব-হিসাবকৃত",
    provenanceIllustrative: "চিত্রিত উদাহরণ",
    predictionEyebrow: "আপনার অনুমান",
    predictionInputMode: "অনুমানের ধরন",
    predictionChoose: "বেছে নিন",
    predictionDraw: "আঁকুন",
    predictionType: "লিখুন",
    predictionConfidence: "আত্মবিশ্বাস (১ অনুমান থেকে ৫ নিশ্চিত)",
    predictionDontKnow: "এখনো নিশ্চিত নই",
    predictionSubmit: "অনুমান সংরক্ষণ করুন",
    predictionEdit: "অনুমান বদলান",
    predictionRecordedPrefix: "অনুমান সংরক্ষিত:",
    predictionDrawHelp:
      "গ্রাফের ভেতরে ট্যাপ বা ক্লিক করুন, পাশাপাশি টেনে আঁকুন, অথবা নিচে সংখ্যা লিখুন। কোনো ধাপ নিয়ে কিছু বলতে না চাইলে ঘরটি খালি রাখুন।",
    predictionTextNotKept: "নিজের ভাষায় লেখা (লেখাটি নিজে সংরক্ষিত হয় না)",
    sliderSuffix: "স্লাইডার",
    resetParameter: "আগের মান",
    resetExperiment: "পরীক্ষা পুনরায় শুরু",
    runControlsLabel: "নিয়ন্ত্রণ বার",
    run: "চালান",
    pause: "থামান",
    stop: "বন্ধ করুন",
    step: "পরবর্তী ধাপ",
    back: "আগের ধাপ",
    seed: "বীজ",
    stepOf: (step, total) => `ধাপ ${step} / ${total}`,
    computingNotice: "ধাপ হিসাব চলছে…",
    limitReachedNotice: "নির্ধারিত ধাপ সম্পন্ন হয়েছে। আবার চালাতে পরীক্ষা পুনরায় শুরু করুন।",
    viewChart: "চার্ট দৃশ্য",
    viewTable: "সারণি দৃশ্য",
    exportCsv: "CSV রপ্তানি",
    chartLegend: "চার্ট পরিচিতি",
    stateTree: "তালিকা",
    stateTable: "সারণি",
    copyJson: "JSON কপি",
    copied: "কপি হয়েছে",
    changed: "পরিবর্তিত",
    readOnlyCode: "কেবল পড়ার জন্য",
    copyLatex: "LaTeX কপি",
    hintLevel: (shown, total) => `ইঙ্গিত ${shown} / ${total}`,
    showNextHint: "পরবর্তী ইঙ্গিত দেখুন",
    showFullSolution: "সম্পূর্ণ সমাধান দেখুন",
    hideHints: "ইঙ্গিত লুকান",
    solutionLabel: "সম্পূর্ণ সমাধান",
    showEqualRows: (count) => `একই ${count}টি সেটিং দেখান`,
    hideEqualRows: (count) => `একই ${count}টি সেটিং লুকান`,
    conceptPath: "ধারণার ধাপক্রম",
    guidance: "নির্দেশনা",
    openConceptPath: "ধারণার ধাপক্রম",
    closeConceptPath: "ধাপক্রম বন্ধ করুন",
    toggleConceptPath: "ধাপক্রম",
    toggleGuidance: "নির্দেশনা",
    greyscaleToggle: "সাদা-কালো",
    legendPrediction: "আপনার আঁকা অনুমান (গেরুয়া, ড্যাশ রেখা)",
    legendResult: "গতিপথ (নীল, অখণ্ড রেখা)",
    legendMaxDiffAtDrawn: "আঁকা ধাপগুলোতে সর্বোচ্চ পার্থক্য",
    continueWithoutPython: "পাইথন ছাড়াই এগিয়ে যান",
    pathStatusExampleDone: "চিত্রিত পূর্ববর্তী পাঠ",
    pathStatusCurrent: "বর্তমান নমুনা",
    pathStatusUpcoming: "চিত্রিত পরবর্তী পাঠ",
  },
};
