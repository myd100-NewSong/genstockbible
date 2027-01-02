import { copyText as copyWithToast } from './services/copyText';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Copy,
  Check,
  Download,
  History,
  Image as ImageIcon,
  RotateCcw,
  Send,
  AlertCircle,
} from 'lucide-react';
import {
  generateOptimizedPrompt,
  refineOptimizedPrompt,
  generateBibleImage,
  getApiKey,
  saveApiKey,
} from './services/geminiService';
import {
  getHistory,
  saveHistoryItem,
  deleteHistoryItem,
  clearHistory,
} from './services/storageService';
import {
  AppState,
  AspectRatioOption,
  HistoryItem,
  PromptOptions,
  ResolutionOption,
  StockMetadata,
  VisualStyle,
} from './types';
import { LoadingSpinner } from './components/LoadingSpinner';
import { HistorySidebar } from './components/HistorySidebar';
import { FlowPanel } from './components/FlowPanel';
import { ReversePrompt } from './components/ReversePrompt';

const STYLE_OPTIONS: { value: VisualStyle; label: string }[] = [
  { value: 'photorealistic', label: '포토리얼' },
  { value: 'oil_painting', label: '유화' },
  { value: 'watercolor', label: '수채화' },
  { value: 'cinematic_illustration', label: '시네마틱' },
  { value: 'minimal_editorial', label: '미니멀' },
];

const RATIO_OPTIONS: AspectRatioOption[] = ['16:9', '4:3', '1:1', '4:5', '9:16', '21:9'];
const RESOLUTION_OPTIONS: ResolutionOption[] = ['1K', '2K', '4K'];

const SAMPLE_VERSES = [
  {
    ref: '시편 23:1-2',
    text: '여호와는 나의 목자시니 내게 부족함이 없으리로다 그가 나를 푸른 풀밭에 누이시며 쉴 만한 물 가로 인도하시는도다',
  },
  {
    ref: '이사야 40:31',
    text: '오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리가 날개치며 올라감 같을 것이요',
  },
  {
    ref: '요한복음 8:12',
    text: '나는 세상의 빛이니 나를 따르는 자는 어둠에 다니지 아니하고 생명의 빛을 얻으리라',
  },
  {
    ref: '마태복음 11:28',
    text: '수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라',
  },
];

const DEFAULT_PRESET_SUFFIX =
  'captured on 35mm film photography, natural Kodak Portra 400 grain, authentic micro-textures and raw surface details, realistic lighting and shadows, anatomically accurate hands with five fingers, clean unbranded surfaces, no text, no logos, no watermarks, no painterly smudges, no AI smoothness, no artifacts';

const DEFAULT_OPTIONS: PromptOptions = {
  style: 'photorealistic',
  aspectRatio: '16:9',
  resolution: '2K',
  noText: true,
  copySpace: true,
  includeVerseText: false,
  applyDefaultPreset: true,
  presetSuffix: DEFAULT_PRESET_SUFFIX,
  specificSceneRequest: '',
};

function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, ' ').replace(/"/g, '""');
  return `"${safe}"`;
}

const App: React.FC = () => {
  const [verse, setVerse] = useState<string>('');
  const [apiKey, setApiKey] = useState<string>(getApiKey);
  const [options, setOptions] = useState<PromptOptions>(DEFAULT_OPTIONS);
  const [stockData, setStockData] = useState<StockMetadata | null>(null);
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [error, setError] = useState<string | null>(null);

  const [refineInput, setRefineInput] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [keywordView, setKeywordView] = useState<'csv' | 'list'>('csv');

  useEffect(() => {
    setHistory(getHistory());
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const copyText = useCallback((key: string, text: string) => {
    copyWithToast(
      text,
      key === 'title'
        ? '✓ 제목을 복사했습니다.'
        : key === 'keywords'
          ? '✓ 키워드를 복사했습니다.'
          : undefined
    ).then(() => {
      setCopiedKey(key);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1800);
    }).catch(() => {});
  }, []);

  const handleGenerate = useCallback(async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = verse.trim();
    if (!trimmed) return;

    setError(null);
    setImageError(null);
    setImageUrl(null);
    setRefineInput('');
    setAppState(AppState.GENERATING_PROMPT);

    try {
      const { metadata } = await generateOptimizedPrompt(trimmed, options);
      setStockData(metadata);
      const updated = saveHistoryItem(trimmed, metadata, options);
      setHistory(updated);
      setAppState(AppState.COMPLETE);
    } catch (err: any) {
      setError(err?.message || '프롬프트 생성 중 오류가 발생했습니다.');
      setAppState(AppState.ERROR);
    }
  }, [verse, options]);

  const handleRefine = useCallback(async (instructionText: string) => {
    const trimmedInstruction = instructionText.trim();
    if (!stockData || !verse.trim() || !trimmedInstruction) return;

    setError(null);
    setImageError(null);
    setImageUrl(null);
    setAppState(AppState.REFINING_PROMPT);

    try {
      const { metadata } = await refineOptimizedPrompt(
        verse.trim(),
        stockData.prompt,
        trimmedInstruction,
        options
      );
      setStockData(metadata);
      setRefineInput('');
      const updated = saveHistoryItem(verse.trim(), metadata, options);
      setHistory(updated);
      setAppState(AppState.COMPLETE);
    } catch (err: any) {
      setError(err?.message || '프롬프트 수정 중 오류가 발생했습니다.');
      setAppState(AppState.COMPLETE);
    }
  }, [stockData, verse, options]);

  const handleRenderImage = useCallback(async () => {
    if (!stockData?.prompt) return;
    setImageError(null);
    setIsGeneratingImage(true);
    try {
      const { imageUrl: url } = await generateBibleImage(
        stockData.prompt,
        options.aspectRatio,
        options.resolution === '4K' ? '2K' : options.resolution
      );
      setImageUrl(url);
    } catch (err: any) {
      setImageError(err?.message || '이미지 생성 중 오류가 발생했습니다.');
    } finally {
      setIsGeneratingImage(false);
    }
  }, [stockData, options.aspectRatio, options.resolution]);

  const handleDownloadCsv = useCallback(() => {
    if (!stockData) return;
    const filenameSlug = stockData.title.replace(/[^a-z0-9]+/gi, '_').toLowerCase().slice(0, 40) || 'bible_stock';
    const header = 'Filename,Title,Keywords,Category';
    const row = [
      escapeCsvCell(`${filenameSlug}.png`),
      escapeCsvCell(stockData.title),
      escapeCsvCell(stockData.keywords.join(', ')),
      escapeCsvCell('Religion'),
    ].join(',');
    const csvContent = `\uFEFF${header}\n${row}\n`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filenameSlug}_adobe_stock.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }, [stockData]);

  const handleDownloadTxt = useCallback(() => {
    if (!stockData) return;
    const filenameSlug = stockData.title.replace(/[^a-z0-9]+/gi, '_').toLowerCase().slice(0, 40) || 'bible_stock';
    const lines = [
      `[성경 구절]`,
      verse.trim(),
      '',
      `[Nano Banana 2.1 Prompt]`,
      stockData.prompt,
      '',
      ...(stockData.promptKo ? [`[장면 해석]`, stockData.promptKo, ''] : []),
      `[Adobe Stock Title]`,
      stockData.title,
      '',
      `[Keywords (${stockData.keywords.length})]`,
      stockData.keywords.join(', '),
      '',
      `[Recommended Settings]`,
      `Aspect Ratio: ${options.aspectRatio} | Resolution: ${options.resolution}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filenameSlug}_prompt.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }, [stockData, verse, options.aspectRatio, options.resolution]);

  const handleHistorySelect = (item: HistoryItem) => {
    setVerse(item.verse);
    if (item.options) {
      setOptions({
        ...DEFAULT_OPTIONS,
        ...item.options,
        applyDefaultPreset: item.options.applyDefaultPreset ?? true,
        presetSuffix: item.options.presetSuffix ?? DEFAULT_PRESET_SUFFIX,
        specificSceneRequest: item.options.specificSceneRequest ?? '',
      });
    }
    setStockData(item.metadata);
    setImageUrl(null);
    setImageError(null);
    setError(null);
    setRefineInput('');
    setAppState(AppState.COMPLETE);
    setIsHistoryOpen(false);
  };

  const handleHistoryDelete = (id: string) => {
    setHistory(deleteHistoryItem(id));
  };

  const handleHistoryClearAll = () => {
    setHistory(clearHistory());
    setIsHistoryOpen(false);
  };

  const handleReset = () => {
    setVerse('');
    setStockData(null);
    setImageUrl(null);
    setImageError(null);
    setError(null);
    setRefineInput('');
    setAppState(AppState.IDLE);
  };

  const isBusy = appState === AppState.GENERATING_PROMPT || appState === AppState.REFINING_PROMPT;

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#18181B] flex flex-col">
      <HistorySidebar
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        history={history}
        onSelect={handleHistorySelect}
        onDelete={handleHistoryDelete}
        onClearAll={handleHistoryClearAll}
      />

      <header className="bg-white/95 backdrop-blur border-b border-[#E5E5E0] sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#studio"
            className="text-lg font-bold tracking-tight text-[#18181B] whitespace-nowrap shrink-0"
          >
            성경 스톡 이미지 만들기
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#52525B]">
            <a href="#studio" className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0">
              프롬프트 작성
            </a>
            <a href="#result" className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0">
              생성 결과
            </a>
            <a href="#guide" className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0">
              작성 가이드
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#18181B] bg-[#F4F4F0] hover:bg-[#EAEAE4] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <History className="w-4 h-4" />
              <span>기록{history.length > 0 ? ` (${history.length})` : ''}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 py-10 sm:py-12 space-y-12">
        <section id="studio" className="scroll-mt-24 space-y-8">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-medium text-[#52525B]">
              Nano Banana 2.1 프롬프트 · Adobe Stock 메타데이터 · 3단계 구조화
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#18181B] leading-tight [text-wrap:balance]">
              성경 구절을 3단계 스톡 프롬프트로
            </h1>
            <p className="text-[15px] text-[#52525B] leading-relaxed">
              구절을 입력하면 공간·배경, 주요 소재, 디테일 효과의 3단계로 나누어 완벽한 스톡 이미지를 생성합니다.
            </p>
          </div>

          <ReversePrompt />

          <div className="bg-white border border-[#E5E5E0] rounded-2xl p-5 space-y-2">
            <label htmlFor="api-key" className="block text-xs font-semibold text-[#18181B]">
              Gemini API 키 (이 브라우저에만 저장됩니다)
            </label>
            <input
              id="api-key"
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                saveApiKey(e.target.value);
              }}
              placeholder="Google AI Studio에서 발급한 키를 붙여넣으세요"
              className="w-full rounded-lg border border-[#E5E5E0] bg-[#FAF9F7] px-3.5 py-2.5 text-sm"
            />
          </div>

          <form
            onSubmit={handleGenerate}
            className="bg-white border border-[#E5E5E0] rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <label htmlFor="verse-input" className="text-sm font-semibold text-[#18181B]">
                  성경 구절 입력
                </label>
                <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-xs">
                  <span className="text-[#71717A]">예시:</span>
                  {SAMPLE_VERSES.map((sample) => (
                    <button
                      key={sample.ref}
                      type="button"
                      onClick={() => setVerse(`${sample.ref} — ${sample.text}`)}
                      disabled={isBusy}
                      className="text-[#1D4ED8] hover:underline font-medium whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      {sample.ref}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                id="verse-input"
                value={verse}
                onChange={(e) => setVerse(e.target.value)}
                rows={3}
                disabled={isBusy}
                placeholder="예: 시편 23:1 — 여호와는 나의 목자시니 내게 부족함이 없으리로다"
                className="w-full rounded-xl border border-[#D4D4CE] bg-[#FAF9F7] focus:bg-white focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-600/15 px-4 py-3.5 text-base text-[#18181B] placeholder:text-[#A1A1AA] leading-relaxed resize-none transition-colors disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 border-t border-[#ECECE8]">
              <div className="lg:col-span-5 space-y-2">
                <span className="block text-xs font-semibold text-[#52525B]">이미지 화풍</span>
                <div className="flex flex-wrap gap-1.5">
                  {STYLE_OPTIONS.map((item) => {
                    const active = options.style === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setOptions((prev) => ({ ...prev, style: item.value }))}
                        className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#18181B] text-white'
                            : 'bg-[#F4F4F0] text-[#52525B] hover:bg-[#E8E8E2] hover:text-[#18181B]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-4 space-y-2">
                <span className="block text-xs font-semibold text-[#52525B]">화면 비율</span>
                <div className="flex flex-wrap gap-1.5">
                  {RATIO_OPTIONS.map((ratio) => {
                    const active = options.aspectRatio === ratio;
                    return (
                      <button
                        key={ratio}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setOptions((prev) => ({ ...prev, aspectRatio: ratio }))}
                        className={`px-2.5 py-2 text-xs font-medium tabular-nums rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#18181B] text-white'
                            : 'bg-[#F4F4F0] text-[#52525B] hover:bg-[#E8E8E2] hover:text-[#18181B]'
                        }`}
                      >
                        {ratio}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-3 space-y-2">
                <span className="block text-xs font-semibold text-[#52525B]">목표 해상도</span>
                <div className="flex gap-1.5">
                  {RESOLUTION_OPTIONS.map((res) => {
                    const active = options.resolution === res;
                    return (
                      <button
                        key={res}
                        type="button"
                        disabled={isBusy}
                        onClick={() => setOptions((prev) => ({ ...prev, resolution: res }))}
                        className={`flex-1 px-2.5 py-2 text-xs font-medium tabular-nums rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#18181B] text-white'
                            : 'bg-[#F4F4F0] text-[#52525B] hover:bg-[#E8E8E2] hover:text-[#18181B]'
                        }`}
                      >
                        {res}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#ECECE8] space-y-2">
              <label htmlFor="specific-scene" className="block text-xs font-semibold text-[#18181B]">
                이미지에 꼭 표출되기를 원하는 장면 (선택사항)
              </label>
              <input
                id="specific-scene"
                type="text"
                value={options.specificSceneRequest || ''}
                disabled={isBusy}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, specificSceneRequest: e.target.value }))
                }
                placeholder="예: 지팡이를 짚은 노인이 올리브 나무 그늘 아래 서 있는 모습"
                className="w-full rounded-lg border border-[#D4D4CE] bg-[#FAF9F7] focus:bg-white focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-600/15 px-3.5 py-2.5 text-xs text-[#18181B] placeholder:text-[#A1A1AA] disabled:opacity-60 transition-colors"
              />
            </div>

            <div className="pt-4 border-t border-[#ECECE8] space-y-2.5">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs font-semibold text-[#3F3F46]">
                  <input
                    type="checkbox"
                    checked={options.applyDefaultPreset}
                    disabled={isBusy}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, applyDefaultPreset: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-[#D4D4CE] text-[#1D4ED8] focus:ring-blue-600"
                  />
                  <span>기본 스타일·품질 구문 자동 적용 (35mm Kodak Portra 400 · --ar {options.aspectRatio})</span>
                </label>
              </div>
              {options.applyDefaultPreset && (
                <textarea
                  value={options.presetSuffix}
                  disabled={isBusy}
                  rows={2}
                  onChange={(e) =>
                    setOptions((prev) => ({ ...prev, presetSuffix: e.target.value }))
                  }
                  className="w-full rounded-lg border border-[#E5E5E0] bg-[#FAF9F7] px-3.5 py-2.5 font-mono text-[11px] leading-relaxed text-[#52525B] resize-none"
                />
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pt-4 border-t border-[#ECECE8]">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-[#3F3F46]">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={options.noText}
                    disabled={isBusy}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setOptions((prev) => ({
                        ...prev,
                        noText: checked,
                        includeVerseText: checked ? false : prev.includeVerseText,
                      }));
                    }}
                    className="h-4 w-4 rounded border-[#D4D4CE] text-[#1D4ED8]"
                  />
                  <span>텍스트 제외</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={options.copySpace}
                    disabled={isBusy}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, copySpace: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-[#D4D4CE] text-[#1D4ED8]"
                  />
                  <span>카피 스페이스 확보</span>
                </label>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {(stockData || verse) && (
                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#52525B] hover:text-[#18181B] hover:bg-[#F4F4F0] rounded-lg transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>초기화</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={!verse.trim() || isBusy}
                  className="inline-flex items-center justify-center px-6 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#A1A1AA] rounded-lg transition-colors"
                >
                  {appState === AppState.GENERATING_PROMPT
                    ? '3단계 작성 중...'
                    : appState === AppState.REFINING_PROMPT
                      ? '수정 반영 중...'
                      : '프롬프트 생성'}
                </button>
                <FlowPanel />
              </div>
            </div>
          </form>
        </section>

        {error && (
          <div role="alert" className="bg-red-50 border border-red-200 rounded-xl px-5 py-4 flex items-start gap-3 text-red-800">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold">작성 오류</p>
              <p className="text-red-700 leading-relaxed">{error}</p>
            </div>
          </div>
        )}

        {appState === AppState.GENERATING_PROMPT && (
          <section className="bg-white border border-[#E5E5E0] rounded-2xl">
            <LoadingSpinner message="Nano Banana 2.1 3단계 프롬프트와 Adobe Stock 메타데이터를 구성하고 있습니다..." />
          </section>
        )}

        <section id="result" className="scroll-mt-24">
          {stockData && appState !== AppState.GENERATING_PROMPT && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 bg-white border border-[#E5E5E0] rounded-2xl divide-y divide-[#ECECE8]">
                <div className="px-6 py-5 flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-[#18181B]">
                      Nano Banana 2.1 3단계 프롬프트
                    </h2>
                    <p className="text-xs text-[#71717A] mt-0.5 tabular-nums">
                      비율 {stockData.recommendedSettings?.aspectRatio || options.aspectRatio} · 해상도{' '}
                      {stockData.recommendedSettings?.resolution || options.resolution}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('prompt', stockData.prompt)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#18181B] hover:bg-[#27272A] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedKey === 'prompt' ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>전체 복사됨</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>전체 프롬프트 복사</span>
                      </>
                    )}
                  </button>
                </div>

                {appState === AppState.REFINING_PROMPT ? (
                  <div className="p-6">
                    <LoadingSpinner compact message="수정 요청을 반영해 프롬프트를 다듬는 중..." />
                  </div>
                ) : (
                  <div className="p-6 space-y-6">
                    {stockData.step1Background && (
                      <div className="space-y-2 bg-[#FAF9F7] border border-[#ECECE8] rounded-xl p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                            1단계 - 공간 및 배경 생성하기
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText('step1', stockData.step1Background || '')}
                            className="text-[11px] font-medium text-[#1D4ED8] hover:underline"
                          >
                            {copiedKey === 'step1' ? '복사됨' : '복사'}
                          </button>
                        </div>
                        <p className="font-mono text-[12px] leading-relaxed text-[#18181B] select-all">
                          {stockData.step1Background}
                        </p>
                      </div>
                    )}

                    {stockData.step2Subject && (
                      <div className="space-y-2 bg-[#FAF9F7] border border-[#ECECE8] rounded-xl p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
                            2단계 - 주요 소재 배치하기
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText('step2', stockData.step2Subject || '')}
                            className="text-[11px] font-medium text-[#1D4ED8] hover:underline"
                          >
                            {copiedKey === 'step2' ? '복사됨' : '복사'}
                          </button>
                        </div>
                        <p className="font-mono text-[12px] leading-relaxed text-[#18181B] select-all">
                          {stockData.step2Subject}
                        </p>
                      </div>
                    )}

                    {stockData.step3Details && (
                      <div className="space-y-2 bg-[#FAF9F7] border border-[#ECECE8] rounded-xl p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-purple-800 border border-purple-200">
                            3단계 - 디테일 표현 및 특수 효과 추가하기
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText('step3', stockData.step3Details || '')}
                            className="text-[11px] font-medium text-[#1D4ED8] hover:underline"
                          >
                            {copiedKey === 'step3' ? '복사됨' : '복사'}
                          </button>
                        </div>
                        <p className="font-mono text-[12px] leading-relaxed text-[#18181B] select-all">
                          {stockData.step3Details}
                        </p>
                      </div>
                    )}

                    <div className="space-y-2 pt-2 border-t border-[#ECECE8]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#52525B]">
                          통합 완성 프롬프트 (Nano Banana 2.1 적용용)
                        </span>
                        <button
                          type="button"
                          onClick={() => copyText('prompt', stockData.prompt)}
                          className="text-[11px] font-medium text-[#1D4ED8] hover:underline"
                        >
                          {copiedKey === 'prompt' ? '복사됨' : '복사'}
                        </button>
                      </div>
                      <p className="font-mono text-[12px] leading-relaxed text-[#18181B] bg-[#F4F4F0] border border-[#D4D4CE] rounded-xl p-4 select-all">
                        {stockData.prompt}
                      </p>
                    </div>

                    {stockData.promptKo && (
                      <div className="space-y-1.5 pt-2">
                        <h3 className="text-xs font-semibold text-[#52525B]">장면 해석</h3>
                        <p className="text-sm text-[#3F3F46] leading-relaxed">
                          {stockData.promptKo}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <div className="p-6 space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-[#18181B]">이어서 수정하기</h3>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleRefine(refineInput);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={refineInput}
                      disabled={isBusy}
                      onChange={(e) => setRefineInput(e.target.value)}
                      placeholder="예: 새벽 안개를 더 부드럽게 하고 양떼를 원경에 배치해줘"
                      className="flex-1 min-w-0 rounded-lg border border-[#D4D4CE] bg-[#FAF9F7] px-3.5 py-2 text-sm text-[#18181B] placeholder:text-[#A1A1AA]"
                    />
                    <button
                      type="submit"
                      disabled={!refineInput.trim() || isBusy}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#A1A1AA] rounded-lg"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>반영</span>
                    </button>
                  </form>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-6">
                <div className="bg-white border border-[#E5E5E0] rounded-2xl divide-y divide-[#ECECE8]">
                  <div className="p-6 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-[#18181B]">Adobe Stock 제목</h2>
                      <button
                        type="button"
                        onClick={() => copyText('title', stockData.title)}
                        className="text-xs font-medium text-[#1D4ED8] hover:underline"
                      >
                        {copiedKey === 'title' ? '복사됨' : '복사'}
                      </button>
                    </div>
                    <p className="text-sm text-[#18181B] leading-relaxed">{stockData.title}</p>
                  </div>

                  <div className="p-6 space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h2 className="text-sm font-semibold text-[#18181B]">
                        키워드 ({stockData.keywords.length}개)
                      </h2>
                      <button
                        type="button"
                        onClick={() => copyText('keywords', stockData.keywords.join(', '))}
                        className="text-xs font-medium text-[#1D4ED8] hover:underline"
                      >
                        {copiedKey === 'keywords' ? '복사됨' : '전체 복사'}
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-[#3F3F46] bg-[#FAF9F7] border border-[#ECECE8] rounded-xl p-3.5 max-h-48 overflow-y-auto select-all">
                      {stockData.keywords.join(', ')}
                    </p>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleDownloadCsv}
                        className="flex-1 px-3.5 py-2 text-xs font-medium text-[#18181B] bg-[#F4F4F0] hover:bg-[#EAEAE4] rounded-lg transition-colors"
                      >
                        Adobe Stock CSV 저장
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadTxt}
                        className="flex-1 px-3.5 py-2 text-xs font-medium text-[#18181B] bg-[#F4F4F0] hover:bg-[#EAEAE4] rounded-lg transition-colors"
                      >
                        전체 TXT 저장
                      </button>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-[#E5E5E0] rounded-2xl p-6 space-y-4">
                  <h2 className="text-sm font-semibold text-[#18181B]">Nano Banana 2.1 미리보기 생성</h2>
                  {imageUrl ? (
                    <div className="space-y-3">
                      <div className="rounded-xl overflow-hidden border border-[#ECECE8] bg-[#FAF9F7]">
                        <img src={imageUrl} alt={stockData.title} className="w-full h-auto block" />
                      </div>
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={handleRenderImage}
                          disabled={isGeneratingImage}
                          className="text-xs font-medium text-[#52525B]"
                        >
                          다시 생성
                        </button>
                        <a
                          href={imageUrl}
                          download={`${stockData.title.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.png`}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#18181B] rounded-lg"
                        >
                          이미지 다운로드
                        </a>
                      </div>
                    </div>
                  ) : isGeneratingImage ? (
                    <LoadingSpinner compact message="이미지를 생성하고 있습니다..." />
                  ) : (
                    <button
                      type="button"
                      onClick={handleRenderImage}
                      className="w-full px-4 py-2.5 text-sm font-medium text-[#18181B] bg-[#F4F4F0] hover:bg-[#EAEAE4] rounded-lg"
                    >
                      앱에서 이미지 생성 시도
                    </button>
                  )}
                  {imageError && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
                      {imageError}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-[#E5E5E0] bg-white mt-16">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 flex justify-between text-xs text-[#71717A]">
          <span>성경 스톡 이미지 만들기</span>
          <span>Nano Banana 2.1 3단계 프롬프트</span>
        </div>
      </footer>
    </div>
  );
};

export default App;