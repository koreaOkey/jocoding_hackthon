import OpenAI from "openai";
import { NextRequest, NextResponse } from "next/server";

type HairFeedback = {
  recommendedMood: string;
  moodDetails: Record<
    string,
    {
      score: number;
      comment: string;
      tip: string;
    }
  >;
};

type GeminiPart = {
  text?: string;
  inline_data?: { mime_type?: string; data?: string };
  inlineData?: { mimeType?: string; data?: string };
};

type GeminiGenerateResult =
  | { ok: true; imageBase64: string; model: string }
  | { ok: false; model: string; errorMessage: string };

type Gender = "male" | "female";
type MoodOption = { key: string; label: string };

const maleMoods: MoodOption[] = [
  { key: "dandy", label: "댄디함" },
  { key: "fresh", label: "청량함" },
  { key: "boyish", label: "소년미" },
  { key: "strong", label: "강인함" },
  { key: "refined", label: "세련됨" },
];

const femaleMoods: MoodOption[] = [
  { key: "cute", label: "귀여움" },
  { key: "fresh", label: "상큼함" },
  { key: "pure", label: "청순함" },
  { key: "lovely", label: "러블리" },
  { key: "elegant", label: "우아함" },
];

const moodTextTemplate: Record<string, { comment: string; tip: string }> = {
  dandy: {
    comment: "이마 라인과 옆머리 정돈이 깔끔해서 댄디한 인상이 또렷하게 살아납니다.",
    tip: "탑 볼륨은 살리고 사이드는 다운해 실루엣을 슬림하게 유지해보세요.",
  },
  fresh: {
    comment: "모발 결이 가볍고 얼굴 주변이 밝아 보여 청량한 무드가 잘 드러납니다.",
    tip: "앞머리 끝을 가볍게 처리하고 텍스처 왁스로 결감을 살려보세요.",
  },
  boyish: {
    comment: "짧은 라인과 자연스러운 볼륨이 소년미를 강조해 친근한 분위기를 만듭니다.",
    tip: "앞머리를 살짝 내리고 옆머리는 귀 위로 정리하면 소년미가 더 살아납니다.",
  },
  strong: {
    comment: "헤어 라인의 각과 볼륨 대비가 강해서 단단하고 자신감 있는 인상이 납니다.",
    tip: "정수리 볼륨을 유지하고 페이스라인은 타이트하게 잡아 강한 이미지를 유지하세요.",
  },
  refined: {
    comment: "전체 실루엣이 정돈되어 세련되고 도시적인 이미지가 안정적으로 표현됩니다.",
    tip: "광택감 있는 스타일링 제품으로 잔머리를 정리해 완성도를 높여보세요.",
  },
  cute: {
    comment: "얼굴 주변 곡선과 부드러운 볼륨이 귀여운 무드를 자연스럽게 강화합니다.",
    tip: "앞머리를 얇게 내고 C컬을 더해 동글동글한 실루엣을 만들어보세요.",
  },
  pure: {
    comment: "무게감이 과하지 않은 라인과 깨끗한 결감이 청순한 분위기와 잘 맞습니다.",
    tip: "과한 질감 표현은 줄이고 자연스러운 윤기 위주로 스타일링해보세요.",
  },
  lovely: {
    comment: "부드러운 웨이브와 볼륨 포인트가 사랑스럽고 따뜻한 인상을 만들어줍니다.",
    tip: "중간 굵기 컬을 얼굴 바깥 방향으로 넣어 러블리한 움직임을 살려보세요.",
  },
  elegant: {
    comment: "라인이 차분하고 균형감 있어 우아하고 성숙한 무드가 잘 살아납니다.",
    tip: "컬의 크기를 통일하고 잔머리를 정돈해 클래식한 실루엣을 유지해보세요.",
  },
};

function getMoodOptions(gender: Gender): MoodOption[] {
  return gender === "male" ? maleMoods : femaleMoods;
}

function getMoodTemplate(key: string, label: string): { comment: string; tip: string } {
  return (
    moodTextTemplate[key] ?? {
      comment: `${label} 무드에서 얼굴선과 헤어 실루엣이 자연스럽게 어울립니다.`,
      tip: `${label} 느낌을 살리려면 앞머리와 옆 볼륨을 조금 더 조절해보세요.`,
    }
  );
}

function buildFallbackFeedback(moods: MoodOption[]): HairFeedback {
  const moodDetails = Object.fromEntries(
    moods.map((mood, index) => [
      mood.key,
      {
        score: Math.max(65, 82 - index * 3),
        comment: getMoodTemplate(mood.key, mood.label).comment,
        tip: getMoodTemplate(mood.key, mood.label).tip,
      },
    ]),
  );

  return {
    recommendedMood: moods[0]?.key ?? "default",
    moodDetails,
  };
}

function ensureMoodDetailCompleteness(
  moodDetails: Record<string, { score: number; comment: string; tip: string }>,
  moods: MoodOption[],
): Record<string, { score: number; comment: string; tip: string }> {
  const next = { ...moodDetails };

  for (const mood of moods) {
    const current = next[mood.key];
    const template = getMoodTemplate(mood.key, mood.label);
    if (!current) {
      next[mood.key] = { score: 70, comment: template.comment, tip: template.tip };
      continue;
    }

    const comment = current.comment?.trim() || template.comment;
    const tip = current.tip?.trim() || template.tip;
    next[mood.key] = {
      score: current.score,
      comment,
      tip,
    };
  }

  return next;
}

function hasDuplicateMoodTexts(
  moodDetails: Record<string, { score: number; comment: string; tip: string }>,
): boolean {
  const comments = Object.values(moodDetails).map((v) => v.comment?.trim()).filter(Boolean);
  const tips = Object.values(moodDetails).map((v) => v.tip?.trim()).filter(Boolean);
  return new Set(comments).size < comments.length || new Set(tips).size < tips.length;
}

function extractJsonObject(raw: string): string | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  return raw.slice(start, end + 1);
}

function extractGeminiErrorMessage(payload: unknown): string {
  if (!payload || typeof payload !== "object") {
    return "Gemini 합성 요청에 실패했습니다.";
  }

  const obj = payload as {
    error?: { message?: string; status?: string };
  };

  const raw = obj.error?.message;
  if (!raw) return "Gemini 합성 요청에 실패했습니다.";

  const lower = raw.toLowerCase();
  const isQuota =
    lower.includes("quota exceeded") ||
    lower.includes("resource_exhausted") ||
    lower.includes("limit: 0");

  if (isQuota) {
    return [
      "Gemini API 쿼터가 부족하거나(현재 limit=0) 결제가 활성화되지 않았습니다.",
      "Google AI Studio/Cloud에서 결제 및 쿼터를 설정한 뒤 다시 시도해주세요.",
      "임시로는 UI 프리뷰 모드로 테스트 가능합니다.",
    ].join(" ");
  }

  return raw;
}

function parseFeedback(
  raw: string | null | undefined,
  moods: MoodOption[],
): HairFeedback {
  const fallback = buildFallbackFeedback(moods);

  if (!raw) return fallback;

  try {
    const candidate = extractJsonObject(raw) ?? raw;
    const json = JSON.parse(candidate) as Partial<HairFeedback>;
    const sourceMoodDetails =
      json.moodDetails && typeof json.moodDetails === "object" ? json.moodDetails : {};

    const moodDetails = Object.fromEntries(
      moods.map((mood) => {
        const value = (sourceMoodDetails as Record<string, unknown>)[mood.key];
        const detail =
          value && typeof value === "object" ? (value as Record<string, unknown>) : {};
        const scoreRaw = detail.score;
        const score =
          typeof scoreRaw === "number" && Number.isFinite(scoreRaw)
            ? Math.max(0, Math.min(100, Math.round(scoreRaw)))
            : fallback.moodDetails[mood.key]?.score ?? 70;
        const comment =
          typeof detail.comment === "string"
            ? detail.comment
            : fallback.moodDetails[mood.key]?.comment ??
              `${mood.label} 무드에서 자연스럽게 어울립니다.`;
        const tip =
          typeof detail.tip === "string"
            ? detail.tip
            : fallback.moodDetails[mood.key]?.tip ??
              `${mood.label} 무드를 강조하려면 디테일을 조금 조정해보세요.`;

        return [mood.key, { score, comment, tip }];
      }),
    );

    const completedMoodDetails = ensureMoodDetailCompleteness(moodDetails, moods);
    const recommendedMood =
      typeof json.recommendedMood === "string" && completedMoodDetails[json.recommendedMood]
        ? json.recommendedMood
        : moods[0]?.key ?? fallback.recommendedMood;

    return {
      recommendedMood,
      moodDetails: completedMoodDetails,
    };
  } catch {
    return fallback;
  }
}

function findGeminiImage(parts: GeminiPart[]): string | null {
  for (const part of parts) {
    const inlineSnake = part.inline_data?.data;
    const inlineCamel = part.inlineData?.data;
    if (inlineSnake) return inlineSnake;
    if (inlineCamel) return inlineCamel;
  }
  return null;
}

function summarizeGeminiText(parts: GeminiPart[]): string {
  return parts
    .map((part) => part.text)
    .filter((value): value is string => typeof value === "string" && value.length > 0)
    .join("\n")
    .trim();
}

async function generateWithGeminiModel({
  model,
  geminiKey,
  imageMimeType,
  styleMimeType,
  selfieBase64,
  styleBase64,
  prompt,
  timeoutMs = 25000,
}: {
  model: string;
  geminiKey: string;
  imageMimeType: string;
  styleMimeType: string;
  selfieBase64: string;
  styleBase64: string;
  prompt: string;
  timeoutMs?: number;
}): Promise<GeminiGenerateResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": geminiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  inline_data: {
                    mime_type: imageMimeType,
                    data: selfieBase64,
                  },
                },
                {
                  inline_data: {
                    mime_type: styleMimeType,
                    data: styleBase64,
                  },
                },
                { text: prompt },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ["TEXT", "IMAGE"],
          },
        }),
        signal: controller.signal,
      },
    );

    const geminiJson = await geminiRes.json();
    if (!geminiRes.ok) {
      return {
        ok: false,
        model,
        errorMessage: extractGeminiErrorMessage(geminiJson),
      };
    }

    const candidateParts: GeminiPart[] = geminiJson?.candidates?.[0]?.content?.parts ?? [];
    const generatedBase64 = findGeminiImage(candidateParts);
    if (!generatedBase64) {
      return {
        ok: false,
        model,
        errorMessage:
          summarizeGeminiText(candidateParts) || "Gemini가 이미지 결과를 반환하지 않았습니다.",
      };
    }

    return { ok: true, imageBase64: generatedBase64, model };
  } catch (error) {
    const timeoutMessage =
      error instanceof Error && error.name === "AbortError"
        ? `요청 시간 초과(${Math.round(timeoutMs / 1000)}초)`
        : error instanceof Error
          ? error.message
          : "Gemini 요청 중 오류가 발생했습니다.";
    return { ok: false, model, errorMessage: timeoutMessage };
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(req: NextRequest) {
  try {
    const geminiKey = process.env.GEMINI_API_KEY;
    const geminiPrimaryModel =
      process.env.GEMINI_IMAGE_MODEL_PRIMARY || "gemini-3-pro-image-preview";
    const geminiFallbackModel =
      process.env.GEMINI_IMAGE_MODEL_FALLBACK || "gemini-2.5-flash-image";
    const openaiKey = process.env.OPENAI_API_KEY;

    if (!geminiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY가 설정되지 않았습니다." },
        { status: 500 },
      );
    }

    if (!openaiKey) {
      return NextResponse.json(
        { error: "OPENAI_API_KEY가 설정되지 않았습니다." },
        { status: 500 },
      );
    }

    const openai = new OpenAI({ apiKey: openaiKey });

    const formData = await req.formData();
    const imageFile = formData.get("image");
    const styleFile = formData.get("styleImage");
    const genderRaw = formData.get("gender");
    const gender: Gender = genderRaw === "male" ? "male" : "female";
    const moodOptions = getMoodOptions(gender);

    if (!(imageFile instanceof File) || !(styleFile instanceof File)) {
      return NextResponse.json(
        { error: "내 사진과 헤어스타일 사진을 모두 업로드해주세요." },
        { status: 400 },
      );
    }

    const selfieBase64 = Buffer.from(await imageFile.arrayBuffer()).toString("base64");
    const styleBase64 = Buffer.from(await styleFile.arrayBuffer()).toString("base64");

    const geminiPrompt = [
      "You will receive two images.",
      "Image 1 is the person's selfie.",
      "Image 2 is the target hairstyle reference.",
      "Edit image 1 so the person gets the hairstyle from image 2.",
      "Preserve identity, face, skin tone, expression, clothing, and background.",
      "Only modify hair shape, length, texture, and color.",
      "Output a realistic photo result.",
    ].join(" ");
    const firstAttempt = await generateWithGeminiModel({
      model: geminiPrimaryModel,
      geminiKey,
      imageMimeType: imageFile.type || "image/jpeg",
      styleMimeType: styleFile.type || "image/jpeg",
      selfieBase64,
      styleBase64,
      prompt: geminiPrompt,
    });

    let usedModel = geminiPrimaryModel;
    let generatedBase64 = "";
    let fallbackUsed = false;

    if (firstAttempt.ok) {
      generatedBase64 = firstAttempt.imageBase64;
    } else {
      const shouldTryFallback = geminiFallbackModel !== geminiPrimaryModel;
      if (!shouldTryFallback) {
        throw new Error(firstAttempt.errorMessage);
      }

      const secondAttempt = await generateWithGeminiModel({
        model: geminiFallbackModel,
        geminiKey,
        imageMimeType: imageFile.type || "image/jpeg",
        styleMimeType: styleFile.type || "image/jpeg",
        selfieBase64,
        styleBase64,
        prompt: geminiPrompt,
      });

      if (!secondAttempt.ok) {
        throw new Error(
          `Pro 모델 실패(${geminiPrimaryModel}): ${firstAttempt.errorMessage} / 기본 모델 실패(${geminiFallbackModel}): ${secondAttempt.errorMessage}`,
        );
      }

      generatedBase64 = secondAttempt.imageBase64;
      usedModel = geminiFallbackModel;
      fallbackUsed = true;
    }

    const moodScoreProperties = Object.fromEntries(
      moodOptions.map((mood) => [
        mood.key,
        {
          type: "object",
          additionalProperties: false,
          properties: {
            score: { type: "integer", minimum: 0, maximum: 100 },
            comment: { type: "string" },
            tip: { type: "string" },
          },
          required: ["score", "comment", "tip"],
        },
      ]),
    );
    const moodScoreRequired = moodOptions.map((mood) => mood.key);

    let feedback = buildFallbackFeedback(moodOptions);
    let feedbackFallbackUsed = false;
    let feedbackErrorMessage: string | null = null;

    try {
    const feedbackResponse = await openai.chat.completions.create({
        model: "gpt-4o",
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "hair_feedback",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              properties: {
                recommendedMood: { type: "string", enum: moodScoreRequired },
                moodDetails: {
                  type: "object",
                  properties: moodScoreProperties,
                  required: moodScoreRequired,
                  additionalProperties: false,
                },
              },
              required: ["recommendedMood", "moodDetails"],
            },
          },
        },
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: [
                  "You are a professional hairstylist.",
                  "Assess hairstyle suitability and overall vibe based on the three images.",
                  "Return the response in Korean.",
                  `The selected gender is ${gender}.`,
                  `Return moodDetails only for these keys: ${moodOptions.map((m) => m.key).join(", ")}.`,
                `Mood labels reference: ${moodOptions
                  .map((m) => `${m.key}=${m.label}`)
                  .join(", ")}.`,
                "Each moodDetails item must include score(0-100), comment, and tip.",
                "recommendedMood must be one of the provided mood keys.",
                "Write DIFFERENT comment and DIFFERENT tip for each mood key.",
                "Do not reuse same sentence pattern across moods.",
                "Mention different hairstyle elements per mood (bangs, volume, texture, line, curl).",
              ].join(" "),
            },
              {
                type: "image_url",
                image_url: { url: `data:${imageFile.type};base64,${selfieBase64}` },
              },
              {
                type: "image_url",
                image_url: { url: `data:${styleFile.type};base64,${styleBase64}` },
              },
              {
                type: "image_url",
                image_url: { url: `data:image/png;base64,${generatedBase64}` },
              },
            ],
          },
        ],
        max_tokens: 180,
      });

      feedback = parseFeedback(feedbackResponse.choices[0]?.message?.content, moodOptions);

      if (hasDuplicateMoodTexts(feedback.moodDetails)) {
        const rewriteResponse = await openai.chat.completions.create({
          model: "gpt-4o",
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "hair_feedback_rewrite",
              strict: true,
              schema: {
                type: "object",
                additionalProperties: false,
                properties: {
                  recommendedMood: { type: "string", enum: moodScoreRequired },
                  moodDetails: {
                    type: "object",
                    properties: moodScoreProperties,
                    required: moodScoreRequired,
                    additionalProperties: false,
                  },
                },
                required: ["recommendedMood", "moodDetails"],
              },
            },
          },
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: [
                    "Rewrite the moodDetails below in Korean.",
                    "Keep all scores as-is.",
                    "Make every mood comment and tip clearly different from each other.",
                    "Use concrete hairstyle differences per mood (bangs, texture, volume, line, curl).",
                    `Allowed mood keys: ${moodOptions.map((m) => m.key).join(", ")}.`,
                    `Mood labels: ${moodOptions.map((m) => `${m.key}=${m.label}`).join(", ")}.`,
                    "Return JSON only.",
                    `Draft JSON: ${JSON.stringify(feedback)}`,
                  ].join(" "),
                },
              ],
            },
          ],
          max_tokens: 260,
        });

        feedback = parseFeedback(rewriteResponse.choices[0]?.message?.content, moodOptions);
      }
    } catch (feedbackError) {
      console.error("Feedback evaluation failed:", feedbackError);
      feedbackFallbackUsed = true;
      feedbackErrorMessage =
        feedbackError instanceof Error
          ? feedbackError.message
          : "OpenAI 평가 중 알 수 없는 오류가 발생했습니다.";
    }

    return NextResponse.json({
      image: `data:image/png;base64,${generatedBase64}`,
      feedback,
      modelUsed: usedModel,
      fallbackUsed,
      feedbackFallbackUsed,
      feedbackErrorMessage,
    });
  } catch (error) {
    console.error(error);
    const message =
      error instanceof Error ? error.message : "서버 처리 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
