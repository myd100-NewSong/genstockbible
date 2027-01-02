import { copyText } from '../services/copyText';
import React, { useEffect, useRef, useState } from 'react';
import { generateReversePrompt, ReversePromptResult } from '../services/geminiService';
import { AspectRatioOption } from '../types';

const RATIOS: AspectRatioOption[] = ['16:9', '4:3', '1:1', '4:5', '9:16', '21:9'];
const MAX_SIDE = 1536;

interface Sample {
  dataUrl: string;
  ratio: AspectRatioOption;
}

// 큰 이미지는 줄여서 보내고, 원본에 가장 가까운 화면 비율을 고릅니다.
const readImage = (file: File): Promise<Sample> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const value = (r: AspectRatioOption) => {
        const [w, h] = r.split(':').map(Number);
        return Math.abs(Math.log(img.width / img.height / (w / h)));
      };
      resolve({
        dataUrl: canvas.toDataURL('image/jpeg', 0.9),
        ratio: [...RATIOS].sort((a, b) => value(a) - value(b))[0],
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('이 이미지는 열 수 없습니다. JPG나 PNG를 사용해 주세요.'));
    };
    img.src = url;
  });

export const ReversePrompt: React.FC = () => {
  const [sample, setSample] = useState<Sample | null>(null);
  const [result, setResult] = useState<ReversePromptResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const requestId = useRef(0);

  const pick = async (file?: File | null) => {
    if (!file || !file.type.startsWith('image/')) return;
    const id = ++requestId.current;
    setResult(null);
    setLoading(false);
    setMessage('');
    try {
      const next = await readImage(file);
      if (id === requestId.current) setSample(next);
    } catch (e: any) {
      if (id === requestId.current) setMessage(e.message);
    }
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items || []).find((i) => i.type.startsWith('image/'));
      if (!item) return; // 글자 붙여넣기는 그대로 둡니다.
      e.preventDefault();
      pick(item.getAsFile());
    };
    // 영역 밖에 떨어뜨려도 브라우저가 이미지를 열지 않게 합니다.
    const block = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    };
    window.addEventListener('paste', onPaste);
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('paste', onPaste);
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
    };
  }, []);

  const analyze = async () => {
    if (!sample) return;
    const id = ++requestId.current;
    setLoading(true);
    setMessage('');
    setResult(null);
    try {
      const next = await generateReversePrompt(sample.dataUrl.split(',')[1], 'image/jpeg', sample.ratio);
      if (id === requestId.current) setResult(next);
    } catch (e: any) {
      if (id === requestId.current) setMessage(e.message || '분석에 실패했습니다.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  };

  const copy = (text: string) =>
    copyText(text).then(
      () => setMessage('복사했습니다.'),
      () => setMessage('복사하지 못했습니다. 글을 직접 선택해 주세요.')
    );

  return (
    <div className="bg-white border border-[#E5E5E0] rounded-2xl p-5 space-y-3">
      <h2 className="text-sm font-semibold text-[#18181B]">Reverse Prompting</h2>
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files[0]);
        }}
        className="flex flex-col items-center justify-center gap-2 min-h-[160px] p-4 cursor-pointer rounded-xl border-2 border-dashed border-[#D4D4CE] bg-[#FAF9F7] text-sm text-[#52525B]"
      >
        {sample ? (
          <img src={sample.dataUrl} alt="샘플 이미지" className="max-h-64 rounded-lg" />
        ) : (
          <span>샘플 이미지를 끌어다 놓거나, 붙여넣거나(⌘V / Ctrl+V), 눌러서 선택하세요</span>
        )}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      <button
        type="button"
        onClick={analyze}
        disabled={!sample || loading}
        className="px-5 py-2.5 text-sm font-semibold text-white bg-[#18181B] rounded-lg disabled:opacity-40"
      >
        {loading ? '분석 중…' : '3단계 프롬프트 만들기'}
      </button>
      {message && <p className="text-xs text-[#52525B]">{message}</p>}
      {result && (
        <div className="space-y-3">
          <p className="text-sm">{result.summaryKo}</p>
          {result.steps.map((step) => (
            <div key={step.title} className="rounded-lg bg-[#FAF9F7] p-3 space-y-1">
              <div className="flex justify-between gap-2 text-xs font-semibold">
                <span>{step.title}</span>
                <button type="button" onClick={() => copy(`${step.title}: ${step.body}`)}>복사</button>
              </div>
              <p className="text-xs leading-relaxed">{step.body}</p>
            </div>
          ))}
          <pre className="whitespace-pre-wrap rounded-lg bg-[#F4F4F0] p-3 text-xs">{result.fullPrompt}</pre>
          <a
            href="https://labs.google/fx/tools/flow"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => copy(result.fullPrompt)}
            className="inline-block px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg"
          >
            전체 복사하고 Flow 열기 ↗
          </a>
        </div>
      )}
    </div>
  );
};
