import type { Locale } from "../format/numbers.ts";

export interface UiStrings {
  readonly skipToMain: string;
  readonly workingNameNote: string;
  readonly navStatus: string;
  readonly navSpecimen: string;
  readonly navWorkspace: string;
  readonly switchLanguageLabel: string;
  readonly switchLanguageHrefSuffix: string;
  readonly themeLight: string;
  readonly themeDark: string;
  readonly themeToggleAria: string;
  readonly provenanceComputed: string;
  readonly provenancePrecomputed: string;
  readonly provenanceIllustrative: string;
  readonly predictionEyebrow: string;
  readonly predictionChoose: string;
  readonly predictionDraw: string;
  readonly predictionType: string;
  readonly predictionConfidence: string;
  readonly predictionDontKnow: string;
  readonly predictionSubmit: string;
  readonly predictionEdit: string;
  readonly predictionRecordedPrefix: string;
  readonly predictionDrawHelp: string;
  readonly resetDefault: string;
  readonly run: string;
  readonly pause: string;
  readonly stop: string;
  readonly step: string;
  readonly back: string;
  readonly reset: string;
  readonly seed: string;
  readonly stepOf: (step: number, total: number) => string;
  readonly computingNotice: string;
  readonly limitReachedNotice: string;
  readonly viewChart: string;
  readonly viewTable: string;
  readonly exportCsv: string;
  readonly exportSvg: string;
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
  readonly legendMaxDiff: string;
  readonly continueWithoutPython: string;
}

export const STRINGS: Record<Locale, UiStrings> = {
  en: {
    skipToMain: "Skip to main content",
    workingNameNote: "Temporary working name",
    navStatus: "Status",
    navSpecimen: "Design system",
    navWorkspace: "Workspace specimen",
    switchLanguageLabel: "বাংলা",
    switchLanguageHrefSuffix: "bn",
    themeLight: "Light theme",
    themeDark: "Dark theme",
    themeToggleAria: "Switch colour theme",
    provenanceComputed: "Computed",
    provenancePrecomputed: "Precomputed",
    provenanceIllustrative: "Illustrative",
    predictionEyebrow: "Prediction ink",
    predictionChoose: "Choose",
    predictionDraw: "Draw",
    predictionType: "Type",
    predictionConfidence: "Confidence (1 guess to 5 certain)",
    predictionDontKnow: "I don't know yet",
    predictionSubmit: "Compare with my prediction",
    predictionEdit: "Edit prediction",
    predictionRecordedPrefix: "Prediction recorded:",
    predictionDrawHelp:
      "Drag on the grid or adjust the numeric point inputs below to sketch your predicted loss curve.",
    resetDefault: "Reset",
    run: "Run",
    pause: "Pause",
    stop: "Stop",
    step: "Next step",
    back: "Back",
    reset: "Reset",
    seed: "Seed",
    stepOf: (step, total) => `Step ${step} / ${total}`,
    computingNotice: "Computing steps…",
    limitReachedNotice: "Step limit reached. Reset or adjust parameters to run again.",
    viewChart: "Chart view",
    viewTable: "Table view",
    exportCsv: "Export CSV",
    exportSvg: "Export SVG",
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
    closeConceptPath: "Close",
    toggleConceptPath: "Toggle concept path",
    toggleGuidance: "Toggle guidance",
    greyscaleToggle: "Greyscale check",
    legendPrediction: "Your prediction (ochre, dashed)",
    legendResult: "Trajectory (blue, solid)",
    legendMaxDiff: "Largest difference",
    continueWithoutPython: "Continue without Python",
  },
  bn: {
    skipToMain: "মূল অংশে যান",
    workingNameNote: "অস্থায়ী কাজের নাম",
    navStatus: "অবস্থা",
    navSpecimen: "ডিজাইন সিস্টেম",
    navWorkspace: "ওয়ার্কস্পেস নমুনা",
    switchLanguageLabel: "English",
    switchLanguageHrefSuffix: "en",
    themeLight: "আলোক থিম",
    themeDark: "অন্ধকার থিম",
    themeToggleAria: "রঙের থিম পরিবর্তন করুন",
    provenanceComputed: "হিসাবকৃত",
    provenancePrecomputed: "পূর্ব-হিসাবকৃত",
    provenanceIllustrative: "চিত্রিত উদাহরণ",
    predictionEyebrow: "অনুমানের কালি",
    predictionChoose: "বেছে নিন",
    predictionDraw: "আঁকুন",
    predictionType: "লিখুন",
    predictionConfidence: "আত্মবিশ্বাস (১ অনুমান থেকে ৫ নিশ্চিত)",
    predictionDontKnow: "এখনো নিশ্চিত নই",
    predictionSubmit: "আমার অনুমানের সাথে তুলনা করুন",
    predictionEdit: "অনুমান বদলান",
    predictionRecordedPrefix: "অনুমান সংরক্ষিত:",
    predictionDrawHelp:
      "গ্রিডে টেনে আঁকুন অথবা নিচের সংখ্যা-ঘর ব্যবহার করে আপনার অনুমিত ক্ষতির রেখা নির্ধারণ করুন।",
    resetDefault: "পূর্বাবস্থা",
    run: "চালান",
    pause: "থামান",
    stop: "বন্ধ করুন",
    step: "পরবর্তী ধাপ",
    back: "আগের ধাপ",
    reset: "পুনরায় শুরু",
    seed: "বীজ",
    stepOf: (step, total) => `ধাপ ${step} / ${total}`,
    computingNotice: "ধাপ হিসাব চলছে…",
    limitReachedNotice: "ধাপের সীমা পূর্ণ হয়েছে। আবার চালাতে পুনরায় শুরু করুন।",
    viewChart: "চার্ট দৃশ্য",
    viewTable: "সারণি দৃশ্য",
    exportCsv: "CSV রপ্তানি",
    exportSvg: "SVG রপ্তানি",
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
    closeConceptPath: "বন্ধ করুন",
    toggleConceptPath: "ধাপক্রম দেখান বা লুকান",
    toggleGuidance: "নির্দেশনা দেখান বা লুকান",
    greyscaleToggle: "সাদা-কালো যাচাই",
    legendPrediction: "আপনার অনুমান (গেরুয়া, ড্যাশ রেখা)",
    legendResult: "গতিপথ (নীল, অখণ্ড রেখা)",
    legendMaxDiff: "সর্বোচ্চ পার্থক্য",
    continueWithoutPython: "পাইথন ছাড়াই এগিয়ে যান",
  },
};
