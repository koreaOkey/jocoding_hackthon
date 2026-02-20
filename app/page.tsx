"use client";

import { useRef, useState } from "react";

type UploadSlot = {
  file: File | null;
  preview: string | null;
};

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

type Gender = "male" | "female";
type MoodOption = { key: string; label: string };

const moodOptionsByGender: Record<Gender, MoodOption[]> = {
  male: [
    { key: "dandy", label: "댄디함" },
    { key: "fresh", label: "청량함" },
    { key: "boyish", label: "소년미" },
    { key: "strong", label: "강인함" },
    { key: "refined", label: "세련됨" },
  ],
  female: [
    { key: "cute", label: "귀여움" },
    { key: "fresh", label: "상큼함" },
    { key: "pure", label: "청순함" },
    { key: "lovely", label: "러블리" },
    { key: "elegant", label: "우아함" },
  ],
};

function UploadBox({
  label,
  hint,
  slot,
  onFile,
  capture,
}: {
  label: string;
  hint: string;
  slot: UploadSlot;
  onFile: (file: File) => void;
  capture?: "user" | "environment";
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex-1 space-y-2">
      <p className="text-sm font-medium text-gray-300">{label}</p>
      <button
        type="button"
        className="h-52 w-full cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed border-gray-600 bg-gray-900 transition hover:border-purple-500"
        onClick={() => inputRef.current?.click()}
      >
        {slot.preview ? (
          <img src={slot.preview} alt={label} className="h-full w-full object-cover" />
        ) : (
          <p className="px-4 text-center text-sm text-gray-500">{hint}</p>
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture={capture}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
        }}
      />
    </div>
  );
}

export default function Home() {
  // UI 확인용. 실제 API 테스트 시 false로 바꾸세요.
  const uiPreviewMode = false;

  const [gender, setGender] = useState<Gender>("female");
  const currentMoodOptions = moodOptionsByGender[gender];
  const [selfie, setSelfie] = useState<UploadSlot>({ file: null, preview: null });
  const [styleImage, setStyleImage] = useState<UploadSlot>({ file: null, preview: null });
  const [result, setResult] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<HairFeedback | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [feedbackFallbackUsed, setFeedbackFallbackUsed] = useState(false);
  const [feedbackErrorMessage, setFeedbackErrorMessage] = useState<string | null>(null);
  const [selectedMood, setSelectedMood] = useState<string>(currentMoodOptions[0].key);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [videoLoading, setVideoLoading] = useState(false);

  const updateSlot = (setter: (value: UploadSlot) => void) => (file: File) => {
    setter({ file, preview: URL.createObjectURL(file) });
    setResult(null);
    setFeedback(null);
    setModelUsed(null);
    setFallbackUsed(false);
    setFeedbackFallbackUsed(false);
    setFeedbackErrorMessage(null);
    setError("");
  };

  const canGenerate = Boolean(selfie.file && styleImage.file && !loading);

  const onGenerate = async () => {
    if (!selfie.file || !styleImage.file) {
      setError("내 사진과 헤어스타일 사진을 모두 업로드해주세요.");
      return;
    }

    if (uiPreviewMode) {
      setError("");
      setResult(selfie.preview);
      const previewScores = Object.fromEntries(
        currentMoodOptions.map((option, index) => [
          option.key,
          {
            score: Math.max(65, 86 - index * 4),
            comment: `${option.label} 무드에서 얼굴과 헤어 실루엣이 자연스럽게 어울립니다.`,
            tip: `${option.label} 느낌을 더 살리려면 앞머리/옆볼륨을 조금 조절해보세요.`,
          },
        ]),
      );
      setFeedback({
        recommendedMood: currentMoodOptions[0].key,
        moodDetails: previewScores,
      });
      setSelectedMood(currentMoodOptions[0].key);
      setModelUsed("preview-mock");
      setFallbackUsed(false);
      setFeedbackFallbackUsed(false);
      setFeedbackErrorMessage(null);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("image", selfie.file);
      formData.append("styleImage", styleImage.file);
      formData.append("gender", gender);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 70000);
      let res: Response;
      try {
        res = await fetch("/api/generate", {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error ?? "생성에 실패했습니다.");
      }

      setResult(data.image);
      setFeedback(data.feedback ?? null);
      setModelUsed(data.modelUsed ?? null);
      setFallbackUsed(Boolean(data.fallbackUsed));
      setFeedbackFallbackUsed(Boolean(data.feedbackFallbackUsed));
      setFeedbackErrorMessage(data.feedbackErrorMessage ?? null);
      const recommended = data.feedback?.recommendedMood;
      if (recommended && data.feedback?.moodDetails?.[recommended]) {
        setSelectedMood(recommended);
      } else {
        const firstMood = currentMoodOptions[0]?.key;
        if (firstMood && !data.feedback?.moodDetails?.[selectedMood]) {
          setSelectedMood(firstMood);
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setError("요청 시간이 초과되었습니다. 잠시 후 다시 시도해주세요.");
      } else {
        setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
      }
    } finally {
      setLoading(false);
    }
  };

  const toDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const onDownloadVideo = async () => {
    if (!selfie.file || !styleImage.file || !result) return;

    setVideoLoading(true);
    try {
      const [selfieUrl, styleUrl] = await Promise.all([
        toDataUrl(selfie.file),
        toDataUrl(styleImage.file),
      ]);

      const res = await fetch("/api/render-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selfieUrl,
          styleUrl,
          resultUrl: result,
          score: feedback?.moodDetails?.[selectedMood]?.score ?? 0,
          mood: currentMoodOptions.find((item) => item.key === selectedMood)?.label ?? "",
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data?.error ?? "영상 생성에 실패했습니다.");
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "hairstyle-comparison.mp4";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "영상 생성 중 오류가 발생했습니다.");
    } finally {
      setVideoLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center bg-gray-950 px-4 py-12 text-white">
      <h1 className="mb-1 text-3xl font-bold"> 헤어스타일 가상 피팅</h1>
      <p className="mb-8 text-sm text-gray-400">
       헤어스타일 바꾸기 전에, 내 얼굴에 적용한 결과와 전체 무드까지 한 번에 확인하세요.
      </p>

      <div className="w-full max-w-3xl space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-medium text-gray-300">성별 선택</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setGender("male");
                setSelectedMood(moodOptionsByGender.male[0].key);
                setFeedback(null);
              }}
              className={`rounded-full px-4 py-1.5 text-sm transition ${
                gender === "male"
                  ? "bg-purple-600 text-white"
                  : "bg-gray-800 text-gray-300 hover:bg-gray-700"
              }`}
            >
              남성
            </button>
            <button
              type="button"
              onClick={() => {
                setGender("female");
                setSelectedMood(moodOptionsByGender.female[0].key);
                setFeedback(null);
              }}
              className={`rounded-full px-4 py-1.5 text-sm transition ${
                gender === "female"
                  ? "bg-purple-600 text-white"
                  : "bg-gray-800 text-gray-300 hover:bg-gray-700"
              }`}
            >
              여성
            </button>
          </div>
        </div>

        {uiPreviewMode ? (
          <p className="rounded-lg border border-yellow-500/40 bg-yellow-500/10 px-3 py-2 text-xs text-yellow-200">
            프리뷰 모드: 현재는 API 호출 없이 UI만 확인 중입니다.
          </p>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <UploadBox
            label="내 사진"
            hint={"모바일에서는 터치하면 셀카 카메라가 열립니다."}
            slot={selfie}
            onFile={updateSlot(setSelfie)}
            capture="user"
          />
          <UploadBox
            label="원하는 헤어 사진"
            hint={"적용하고 싶은 헤어스타일 사진을 업로드하세요."}
            slot={styleImage}
            onFile={updateSlot(setStyleImage)}
          />
        </div>

        <div className="flex items-center gap-3 text-xs text-gray-500">
          <span className={selfie.file ? "text-green-400" : ""}>
            내 사진 {selfie.file ? "완료" : "미완료"}
          </span>
          <span>/</span>
          <span className={styleImage.file ? "text-green-400" : ""}>
            헤어 사진 {styleImage.file ? "완료" : "미완료"}
          </span>
          <span>/</span>
          <span className={result ? "text-purple-300" : ""}></span>
        </div>

        <button
          type="button"
          onClick={onGenerate}
          disabled={!canGenerate}
          className="w-full rounded-xl bg-purple-600 py-3 font-semibold transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? "피팅 중입니다....." : "헤어스타일 적용하기"}
        </button>

        {error ? <p className="text-center text-sm text-red-400">{error}</p> : null}

        {result ? (
          <div className="space-y-3">
            <h2 className="text-center font-semibold text-purple-300">생성 결과</h2>
            {modelUsed ? (
              <p className="text-center text-xs text-gray-400">
                사용 모델: {modelUsed} {fallbackUsed ? "(기본 모델로 자동 전환)" : ""}
              </p>
            ) : null}
            {feedbackFallbackUsed ? (
              <p className="text-center text-xs text-yellow-300">
                분위기 평가는 일시 실패하여 기본 코멘트로 표시됩니다.
              </p>
            ) : null}
            {feedbackErrorMessage ? (
              <p className="text-center text-xs text-yellow-200">
                평가 실패 원인: {feedbackErrorMessage}
              </p>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <p className="text-center text-xs text-gray-400">내 사진</p>
                <img
                  src={selfie.preview ?? ""}
                  alt="내 사진"
                  className="h-40 w-full rounded-xl object-cover"
                />
              </div>

              <div className="space-y-1">
                <p className="text-center text-xs text-gray-400">헤어 참고</p>
                <img
                  src={styleImage.preview ?? ""}
                  alt="헤어 참고"
                  className="h-40 w-full rounded-xl object-cover"
                />
              </div>

              <div className="space-y-1">
                <p className="text-center text-xs font-medium text-purple-300">결과</p>
                <img
                  src={result}
                  alt="생성 결과"
                  className="h-40 w-full rounded-xl object-cover ring-2 ring-purple-500"
                />
              </div>
            </div>

            {feedback ? (
              <div className="rounded-xl border border-gray-700 bg-gray-900/70 p-4 text-sm">
                <div className="mt-4 space-y-2">
                  <p className="text-xs text-gray-400">원하는 무드로 점수 보기</p>
                  <div className="flex flex-wrap gap-2">
                    {currentMoodOptions.map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => setSelectedMood(option.key)}
                        className={`rounded-full px-3 py-1 text-xs transition ${
                          selectedMood === option.key
                            ? "bg-purple-600 text-white"
                            : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500">
                    AI 추천 무드:{" "}
                    {currentMoodOptions.find((item) => item.key === feedback.recommendedMood)?.label ??
                      feedback.recommendedMood}
                  </p>
                </div>
                <div className="mt-4 rounded-lg border border-gray-700 bg-gray-800/60 p-3">
                  <p className="mb-1 text-purple-200">
                    {currentMoodOptions.find((item) => item.key === selectedMood)?.label} 무드 점수:{" "}
                    {feedback.moodDetails[selectedMood]?.score ?? "-"} /100
                  </p>
                  <p className="mb-1 text-gray-200">
                    코멘트: {feedback.moodDetails[selectedMood]?.comment ?? "-"}
                  </p>
                  <p className="text-gray-400">제안: {feedback.moodDetails[selectedMood]?.tip ?? "-"}</p>
                </div>
              </div>
            ) : null}

            <div className="flex gap-3">
              <a
                href={result}
                download="hairstyle-preview.png"
                className="flex-1 rounded-xl border border-purple-700 py-2 text-center text-sm text-purple-400 hover:bg-purple-900/30"
              >
                이미지 다운로드
              </a>
              <button
                type="button"
                onClick={onDownloadVideo}
                disabled={videoLoading}
                className="flex-1 rounded-xl bg-purple-700 py-2 text-sm font-semibold transition hover:bg-purple-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {videoLoading ? "영상 생성 중..." : "영상으로 저장 (.mp4)"}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}
