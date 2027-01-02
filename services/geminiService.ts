import { GoogleGenAI } from '@google/genai';
import { PromptOptions, StockMetadata, AspectRatioOption, ResolutionOption } from '../types';

export interface PromptApiResponse {
  metadata: StockMetadata;
  modelUsed: string;
}

export interface ImageApiResponse {
  imageUrl: string;
  modelUsed: string;
}

const TEXT_MODEL = 'gemini-3.5-flash-lite';
const IMAGE_MODEL = 'gemini-3.1-flash-lite-image';

// 옵션과 상관없이 모든 프롬프트에 반영되는 규칙 (모델에게 주는 지시)
const MANDATORY_RULES = `Step 1 - Create the space and background
Step 2 - Place key materials
Step 3 - Expressing details and adding special effects.
Please write the prompt in 3 steps.perfect human hand, natural fingers.
Please fill out the prompts according to the Nano Banana 2.1 and Pro optimization principles in the official guide.
Prohibition on making images.
pin-sharp focus from foreground to background, ultra-detailed raw stone texture, authentic coarse fabric grain, realistic skin pores, no artifact.
Make it clear in 8k resolution. Make your face and hands anatomically clear and not distorted.
Photorealistic, 8k resolution, shot on 35mm lens, commercial stock photo
It is important to have 95% Adobe stock approval.`;

// 최종 프롬프트 끝에 코드가 직접 붙이는 문구
const MANDATORY_QUALITY = `Perfect human hand, natural fingers. Pin-sharp focus from foreground to background, ultra-detailed raw stone texture, authentic coarse fabric grain, realistic skin pores, no artifact. Make it clear in 8k resolution. Make your face and hands anatomically clear and not distorted. Photorealistic, 8k resolution, shot on 35mm lens, commercial stock photo.`;

const DEFAULT_PRESET_SUFFIX =
  'captured on 35mm film photography, natural Kodak Portra 400 grain, pin-sharp focus on main subject, authentic micro-textures and raw surface details, natural directional motion blur where appropriate, realistic lighting and shadows, anatomically accurate hands with five fingers, clean unbranded surfaces, no text, no logos, no watermarks, no painterly smudges, no AI smoothness, no artifacts';

const STYLE_LABELS: Record<string, string> = {
  photorealistic: 'photorealistic raw photography (editorial/stock photo aesthetic, natural lens characteristics, authentic textures)',
  oil_painting: 'classic museum-grade oil painting on linen canvas (subtle impasto brushwork, chiaroscuro lighting, rich pigments)',
  watercolor: 'fine art botanical and atmospheric watercolor painting (soft wet-on-wet washes, cold-pressed paper texture, delicate light)',
  cinematic_illustration: 'cinematic digital painting illustration (painterly atmosphere, volumetric lighting, feature-film concept art framing)',
  minimal_editorial: 'minimalist modern editorial photography (clean negative space, restrained color palette, calm architectural light)',
};

const API_KEY_STORAGE = 'gemini_api_key';

// 키는 코드에 넣지 않고 이 브라우저에만 저장합니다.
export const getApiKey = (): string => {
  try {
    return localStorage.getItem(API_KEY_STORAGE) || '';
  } catch {
    return '';
  }
};

export const saveApiKey = (key: string) => {
  try {
    localStorage.setItem(API_KEY_STORAGE, key.trim());
  } catch {
    // 저장이 막힌 브라우저에서는 무시
  }
};

const getClient = () => {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('Gemini API 키를 먼저 입력해 주세요.');
  }
  return new GoogleGenAI({ apiKey });
};

function applyPresetToPrompt(prompt: string, opts: PromptOptions): string {
  const base = prompt.trim();
  let suffix = '';
  if (opts.applyDefaultPreset) {
    suffix = (opts.presetSuffix || DEFAULT_PRESET_SUFFIX)
      .replace(/\s*--ar\s+\d+:\d+\s*$/i, '')
      // 전체 선명 초점 규칙과 충돌하는 이전 문구 제거
      .replace(/natural directional motion blur where appropriate,\s*/i, '')
      .replace(/pin-sharp focus on main subject,\s*/i, '')
      .trim();
    if (opts.includeVerseText) {
      suffix = suffix.replace(/\bno text\s*,?\s*/gi, '').replace(/,\s*$/, '').trim();
    }
  }
  return `${[base, MANDATORY_QUALITY, suffix].filter(Boolean).join('\n\n')} --ar ${opts.aspectRatio}`;
}

const STOCK_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    prompt: {
      type: 'string',
      description: 'Complete integrated English image generation prompt combining all 3 steps for Nano Banana 2.1.',
    },
    step1Background: {
      type: 'string',
      description: 'Step 1 (공간 및 배경 생성하기): Detailed English description of the spatial environment, atmosphere, architecture or natural landscape, and lighting.',
    },
    step2Subject: {
      type: 'string',
      description: 'Step 2 (주요 소재 배치하기): Detailed English description of the central subjects, symbolic elements, and compositional placement.',
    },
    step3Details: {
      type: 'string',
      description: 'Step 3 (디테일 표현 및 특수 효과 추가하기): Detailed English description of surface textures, lighting highlights, atmospheric particles, and finishing film characteristics.',
    },
    promptKo: {
      type: 'string',
      description: 'Natural Korean explanation (2-3 sentences) summarizing the 3-step visual scene.',
    },
    title: {
      type: 'string',
      description: 'Concise descriptive English Adobe Stock title (5-15 words).',
    },
    keywords: {
      type: 'array',
      items: { type: 'string' },
      description: '30 to 50 English Adobe Stock keywords sorted by relevance (conceptual + visual).',
    },
    recommendedSettings: {
      type: 'object',
      properties: {
        aspectRatio: { type: 'string', description: 'Recommended aspect ratio matching user selection.' },
        resolution: { type: 'string', description: 'Recommended resolution (1K, 2K, or 4K).' },
        thinkingLevel: { type: 'string', description: 'One of minimal, medium, or high.' },
        styleNote: { type: 'string', description: 'Short Korean tip on how to get the best output.' },
      },
      required: ['aspectRatio', 'resolution', 'thinkingLevel', 'styleNote'],
    },
    avoidNotes: {
      type: 'array',
      items: { type: 'string' },
      description: '2 to 4 short Korean bullet tips about what to check or avoid for Adobe Stock compliance.',
    },
    editSuggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          labelKo: { type: 'string', description: 'Short Korean button label (4-12 chars).' },
          instructionEn: { type: 'string', description: 'Targeted single-change English follow-up edit prompt.' },
        },
        required: ['labelKo', 'instructionEn'],
      },
      description: '3 concise single-change conversational edit prompts.',
    },
  },
  required: [
    'prompt',
    'step1Background',
    'step2Subject',
    'step3Details',
    'promptKo',
    'title',
    'keywords',
    'recommendedSettings',
    'avoidNotes',
    'editSuggestions',
  ],
};

function buildSystemInstruction(opts: PromptOptions) {
  const styleDesc = STYLE_LABELS[opts.style] || STYLE_LABELS.photorealistic;
  const textRule = opts.includeVerseText
    ? 'The user explicitly wants the Bible verse text rendered inside the image. Put the exact requested wording inside double quotes in the prompt and clearly describe typography placement, legible hierarchy, margin, and high-contrast backing.'
    : opts.noText
      ? 'Strictly NO text, NO letters, NO watermarks, NO signage, NO logos, NO recognizable trademarks, and NO copyrighted artworks.'
      : 'Keep text minimal and only use subtle atmospheric visual cues unless requested.';

  const copySpaceRule = opts.copySpace
    ? 'Deliberately compose the scene with generous, clean negative space (copy space) on one side or upper third suitable for banner headlines or sermon slides.'
    : 'Compose using balanced rule-of-thirds framing with harmonious visual weight.';

  return `
You are a veteran stock photography art director, visual theologian, and prompt engineer specializing in Google's Nano Banana / Flash image models and Adobe Stock curation.

Your job is to transform a Bible verse into a structured, professional 3-step image prompt and Adobe Stock metadata package:
1단계 (공간 및 배경 생성하기): Spatial environment, lighting, and atmosphere.
2단계 (주요 소재 배치하기): Central subject placement and symbolic focus.
3단계 (디테일 표현 및 특수 효과 추가하기): Micro-textures, atmospheric depth, and finishing touch.

Target medium/style: ${styleDesc}.
Target aspect ratio: ${opts.aspectRatio}.
Target resolution profile: ${opts.resolution}.
Text handling: ${textRule}
Composition note: ${copySpaceRule}
${
  opts.specificSceneRequest
    ? `- CRITICAL USER SCENE REQUEST (User explicitly wants this specific scene/imagery emphasized or included in the composition): "${opts.specificSceneRequest}". Make sure 1단계, 2단계, and 3단계 seamlessly integrate this requested detail into the visual narrative.`
    : ''
}
${
  opts.applyDefaultPreset
    ? `- Required style & quality baseline (do not contradict this; our appends the exact suffix and --ar ${opts.aspectRatio} flag automatically after your scene prose, so write the main scene prose cleanly without duplicating the suffix or --ar flag): ${opts.presetSuffix || DEFAULT_PRESET_SUFFIX}.`
    : ''
}

MANDATORY RULES (always apply, they override any conflicting guidance above):
${MANDATORY_RULES}

Output strictly valid JSON matching the provided schema. Write promptKo, recommendedSettings.styleNote, avoidNotes, and editSuggestions.labelKo in clear, natural Korean. Write step1Background, step2Subject, step3Details, prompt, title, keywords, and editSuggestions.instructionEn in English.
`.trim();
}

function parseModelJson(text: string, fallbackAspect: string, fallbackResolution: string, opts: PromptOptions) {
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
  const parsed = JSON.parse(cleaned);
  const promptRaw = typeof parsed.prompt === 'string' ? parsed.prompt : '';
  const steps = [
    ['Step 1 - Create the space and background', parsed.step1Background],
    ['Step 2 - Place key materials', parsed.step2Subject],
    ['Step 3 - Expressing details and adding special effects', parsed.step3Details],
  ];
  const hasAllSteps = steps.every(([, body]) => typeof body === 'string' && body.trim());
  const scene = hasAllSteps
    ? steps.map(([title, body]) => `${title}: ${String(body).trim()}`).join('\n\n')
    : promptRaw;
  const finalPrompt = applyPresetToPrompt(scene, opts);

  return {
    metadata: {
      prompt: finalPrompt,
      step1Background: typeof parsed.step1Background === 'string' ? parsed.step1Background : '',
      step2Subject: typeof parsed.step2Subject === 'string' ? parsed.step2Subject : '',
      step3Details: typeof parsed.step3Details === 'string' ? parsed.step3Details : '',
      promptKo: typeof parsed.promptKo === 'string' ? parsed.promptKo : '',
      title: typeof parsed.title === 'string' ? parsed.title : 'Scripture Inspired Visual',
      keywords: Array.isArray(parsed.keywords)
        ? parsed.keywords.map((k: any) => String(k).trim()).filter(Boolean)
        : [],
      recommendedSettings: {
        aspectRatio: parsed.recommendedSettings?.aspectRatio || fallbackAspect,
        resolution: parsed.recommendedSettings?.resolution || fallbackResolution,
        thinkingLevel: parsed.recommendedSettings?.thinkingLevel || 'medium',
        styleNote: parsed.recommendedSettings?.styleNote || '자연광과 구도의 균형을 확인한 뒤 필요하면 아래 수정 프롬프트로 세부 톤을 다듬어 보세요.',
      },
      avoidNotes: Array.isArray(parsed.avoidNotes)
        ? parsed.avoidNotes.map((n: any) => String(n).trim()).filter(Boolean)
        : [],
      editSuggestions: Array.isArray(parsed.editSuggestions)
        ? parsed.editSuggestions
            .filter((item: any) => item && typeof item.labelKo === 'string' && typeof item.instructionEn === 'string')
            .slice(0, 4)
        : [],
    },
    modelUsed: TEXT_MODEL,
  };
}

export const generateOptimizedPrompt = async (
  verse: string,
  options: PromptOptions
): Promise<PromptApiResponse> => {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: `Create a structured 3-step image prompt and Adobe Stock metadata set for this Bible verse:\n\n"${verse}"`,
    config: {
      systemInstruction: buildSystemInstruction(options),
      temperature: 0.7,
      responseMimeType: 'application/json',
      responseSchema: STOCK_RESPONSE_SCHEMA,
    },
  });

  const text = response.text || '{}';
  return parseModelJson(text, options.aspectRatio, options.resolution, options);
};

export const refineOptimizedPrompt = async (
  verse: string,
  currentPrompt: string,
  instruction: string,
  options: PromptOptions
): Promise<PromptApiResponse> => {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: [
      `Bible verse: "${verse}"`,
      `Current prompt:\n${currentPrompt}`,
      `User refinement request:\n"${instruction}"`,
      'Revise step1Background, step2Subject, step3Details, prompt, Korean summary, title, keywords, and follow-up edit suggestions cleanly.',
    ].join('\n\n'),
    config: {
      systemInstruction: buildSystemInstruction(options),
      temperature: 0.7,
      responseMimeType: 'application/json',
      responseSchema: STOCK_RESPONSE_SCHEMA,
    },
  });

  const text = response.text || '{}';
  return parseModelJson(text, options.aspectRatio, options.resolution, options);
};

export const generateBibleImage = async (
  prompt: string,
  aspectRatio: AspectRatioOption,
  resolution: ResolutionOption
): Promise<ImageApiResponse> => {
  const ai = getClient();
  const cleanPrompt = prompt.replace(/\s*--ar\s+\d+:\d+\s*$/i, '').trim();

  const response = await ai.models.generateContent({
    model: IMAGE_MODEL,
    contents: {
      parts: [{ text: cleanPrompt }],
    },
    config: {
      imageConfig: {
        aspectRatio,
        imageSize: resolution === '4K' ? '2K' : resolution,
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      const base64EncodeString: string = part.inlineData.data;
      const mimeType = part.inlineData.mimeType || 'image/png';
      return {
        imageUrl: `data:${mimeType};base64,${base64EncodeString}`,
        modelUsed: IMAGE_MODEL,
      };
    }
  }

  throw new Error('이미지 데이터가 반환되지 않았습니다.');
};

export interface ReversePromptResult {
  summaryKo: string;
  steps: { title: string; body: string }[];
  fullPrompt: string;
}

export const generateReversePrompt = async (
  imageBase64: string,
  mimeType: string,
  aspectRatio: AspectRatioOption
): Promise<ReversePromptResult> => {
  const ai = getClient();
  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType, data: imageBase64 } },
          {
            text: `Analyze the attached sample image and write a Google Flow prompt in 3 steps that creates a SIMILAR scene: same mood, composition, lighting, palette and subject type, but an original image rather than a copy. Never name real people, artists, brands or characters, and leave out logos, watermarks and text. Use only materials and people that fit this image.

${MANDATORY_RULES}

Write step1, step2 and step3 in English, and summaryKo in Korean (one or two sentences describing the scene).`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'object' as any,
        properties: {
          summaryKo: { type: 'string' as any },
          step1: { type: 'string' as any },
          step2: { type: 'string' as any },
          step3: { type: 'string' as any },
        },
        required: ['summaryKo', 'step1', 'step2', 'step3'],
      },
    },
  });

  const parsed = JSON.parse(response.text || '{}');
  const titles = [
    'Step 1 - Create the space and background',
    'Step 2 - Place key materials',
    'Step 3 - Expressing details and adding special effects',
  ];
  const steps = titles.map((title, i) => {
    const body = String(parsed[`step${i + 1}`] || '').trim();
    if (!body) {
      throw new Error('3단계 결과가 완성되지 않았습니다. 다시 시도해 주세요.');
    }
    return { title, body };
  });

  return {
    summaryKo: String(parsed.summaryKo || ''),
    steps,
    fullPrompt: `${steps.map((s) => `${s.title}: ${s.body}`).join('\n\n')}\n\n${MANDATORY_QUALITY} --ar ${aspectRatio}`,
  };
};
