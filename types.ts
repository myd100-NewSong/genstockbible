export interface GeneratedImage {
  url: string;
  prompt: string;
}

export type VisualStyle =
  | 'photorealistic'
  | 'oil_painting'
  | 'watercolor'
  | 'cinematic_illustration'
  | 'minimal_editorial';

export type AspectRatioOption = '16:9' | '4:3' | '1:1' | '4:5' | '9:16' | '21:9';
export type ResolutionOption = '1K' | '2K' | '4K';

export interface PromptOptions {
  style: VisualStyle;
  aspectRatio: AspectRatioOption;
  resolution: ResolutionOption;
  noText: boolean;
  copySpace: boolean;
  includeVerseText: boolean;
  applyDefaultPreset: boolean;
  presetSuffix: string;
  specificSceneRequest?: string;
}

export interface RecommendedSettings {
  aspectRatio: string;
  resolution: string;
  thinkingLevel: string;
  styleNote: string;
}

export interface EditSuggestion {
  labelKo: string;
  instructionEn: string;
}

export interface StockMetadata {
  prompt: string;
  step1Background?: string;
  step2Subject?: string;
  step3Details?: string;
  promptKo?: string;
  title: string;
  keywords: string[];
  recommendedSettings?: RecommendedSettings;
  avoidNotes?: string[];
  editSuggestions?: EditSuggestion[];
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  verse: string;
  options?: PromptOptions;
  metadata: StockMetadata;
}

export enum AppState {
  IDLE = 'IDLE',
  GENERATING_PROMPT = 'GENERATING_PROMPT',
  REFINING_PROMPT = 'REFINING_PROMPT',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR',
}