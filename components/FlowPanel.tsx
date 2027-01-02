import { copyText } from '../services/copyText';
import React, { useState } from 'react';

const STORAGE_KEY = 'flow_prompt_template';
const FLOW_URL = 'https://labs.google/fx/tools/flow';

const DEFAULT_TEMPLATE = `Please write the prompt for create the attached image as is. 
Step 1 - Create the space and background
Step 2 - Place key materials
Step 3 - Expressing details and adding special effects. 
Please write the prompt in 3 steps.perfect human hand, natural fingers. 
Please fill out the prompts according to the Nano Banana 2.1 and Pro optimization principles in the official guide.
Prohibition on making images.
pin-sharp focus from foreground to background, ultra-detailed raw stone texture, authentic coarse fabric grain, realistic skin pores, no artifact.
Make it clear in 8k resolution. Make your face and hands anatomically clear and not distorted.
Photorealistic, 8k resolution, shot on 35mm lens, commercial stock photo
It is important to have 95% Adobe stock approval.`;

const loadTemplate = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_TEMPLATE;
  } catch {
    return DEFAULT_TEMPLATE;
  }
};

export const FlowPanel: React.FC = () => {
  const [text, setText] = useState(loadTemplate);
  const [status, setStatus] = useState('');

  const update = (value: string) => {
    setText(value);
    setStatus('');
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // 저장이 막힌 브라우저에서는 무시
    }
  };

  const copy = () => {
    copyText(text).then(
      () => setStatus('복사했습니다. Flow에 이미지를 첨부하고 붙여넣으세요.'),
      () => setStatus('복사하지 못했습니다. 위 글을 직접 선택해 복사해 주세요.')
    );
  };

  return (
    <div className="bg-white border border-[#E5E5E0] rounded-2xl p-5 space-y-3">
      <label htmlFor="flow-template" className="block text-sm font-semibold text-[#18181B]">
        Flow 이미지 분석용 프롬프트
      </label>
      <textarea
        id="flow-template"
        rows={11}
        value={text}
        onChange={(e) => update(e.target.value)}
        className="w-full rounded-lg border border-[#E5E5E0] bg-[#FAF9F7] px-3.5 py-2.5 font-mono text-xs leading-relaxed"
      />
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={FLOW_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={copy}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
        >
          복사하고 Flow 열기 ↗
        </a>
        <button type="button" onClick={copy} className="px-4 py-2.5 text-sm bg-[#F4F4F0] rounded-lg">
          복사만
        </button>
        <button type="button" onClick={() => update(DEFAULT_TEMPLATE)} className="px-4 py-2.5 text-sm text-[#52525B]">
          기본 문구로 되돌리기
        </button>
      </div>
      {status && <p className="text-xs text-[#52525B]">{status}</p>}
    </div>
  );
};
