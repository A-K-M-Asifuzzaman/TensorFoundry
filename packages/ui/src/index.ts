export {
  type CodeLanguage,
  type CodeToken,
  type HighlightedLine,
  type TermLinkRule,
  tokenizeCode,
} from "./code/highlight.ts";
export {
  buildChartCsv,
  ChartFrame,
  type ChartFrameProps,
  type ChartTableRow,
  joinSeriesByStep,
  type ProvenanceKind,
} from "./components/ChartFrame.tsx";
export { CodeView, type CodeViewProps } from "./components/CodeView.tsx";
export {
  type ComparisonRow,
  ComparisonTable,
  type ComparisonTableProps,
} from "./components/ComparisonTable.tsx";
export { HintLadder, type HintLadderProps } from "./components/HintLadder.tsx";
export {
  EmptyDashboardState,
  type EmptyDashboardStateProps,
  Notice,
  type NoticeKind,
  type NoticeProps,
  PythonLoadingNotice,
  type PythonLoadingStateProps,
} from "./components/Notice.tsx";
export { ParameterControl, type ParameterControlProps } from "./components/ParameterControl.tsx";
export {
  type PredictionChoice,
  PredictionGate,
  type PredictionGateProps,
  type PredictionMode,
  type PredictionSubmission,
  pointerToDrawPoint,
} from "./components/PredictionGate.tsx";
export { RunBar, type RunBarProps, type RunStatus } from "./components/RunBar.tsx";
export {
  type StateEntry,
  StateInspector,
  type StateInspectorProps,
} from "./components/StateInspector.tsx";
export {
  type AxisScale,
  computeAxisTicks,
  type DataPoint,
  type FormatNumberOptions,
  finiteExtent,
  formatNumber,
  formatTick,
  type Locale,
  MAX_PLOT_POINTS,
  type PlottablePoint,
  splitFiniteSegments,
  toLocaleDigits,
} from "./format/numbers.ts";
export { describePrediction } from "./format/prediction.ts";
export { STRINGS, type UiStrings } from "./i18n/strings.ts";
export {
  type FormulaTermItem,
  LinkedMathTerm,
  type LinkedMathTermProps,
  type LinkedTermController,
  MathFormula,
  type MathFormulaProps,
  useLinkedTerm,
} from "./math/MathFormula.tsx";
export {
  DesignSystemSpecimen,
  type DesignSystemSpecimenProps,
} from "./specimen/DesignSystemSpecimen.tsx";
export {
  GradientDescentSpecimen,
  type GradientDescentSpecimenProps,
  ILLUSTRATIVE_GD_PRESETS,
  type IllustrativeStep,
  type PresetKey,
} from "./specimen/GradientDescentSpecimen.tsx";
export {
  auditAllThemesContrast,
  auditThemeContrast,
  type ContrastCheck,
  contrastRatio,
  mixSrgb,
  parseHex,
  relativeLuminance,
} from "./tokens/contrast.ts";
export {
  DARK_ONLY_DATA_CLASSES,
  DATA_CLASSES,
  type DataClassToken,
  DESIGN_TOKENS_VERSION,
  INTERACTION_MIX,
  LAYERS,
  MOTION_MS,
  RADII,
  SPACING_PX,
  THEME_COLORS,
  type ThemeColors,
  type ThemeName,
} from "./tokens/tokens.ts";
export {
  type ConceptStep,
  ThemeSwitcher,
  useTheme,
  WorkspaceShell,
  type WorkspaceShellProps,
} from "./workspace/WorkspaceShell.tsx";
