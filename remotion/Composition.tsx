import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export type CompositionProps = {
  selfieUrl: string;
  styleUrl: string;
  resultUrl: string;
  score: number;
  mood: string;
};

export const defaultProps: CompositionProps = {
  selfieUrl: "",
  styleUrl: "",
  resultUrl: "",
  score: 80,
  mood: "세련되고 깔끔한 분위기",
};

function Panel({
  imageUrl,
  label,
  delay,
  direction,
}: {
  imageUrl: string;
  label: string;
  delay: number;
  direction: "left" | "up" | "right";
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = spring({
    frame: frame - delay,
    fps,
    config: { damping: 14, stiffness: 120, mass: 1 },
  });

  const opacity = interpolate(progress, [0, 1], [0, 1]);

  const translateX =
    direction === "left"
      ? interpolate(progress, [0, 1], [-80, 0])
      : direction === "right"
        ? interpolate(progress, [0, 1], [80, 0])
        : 0;

  const translateY =
    direction === "up" ? interpolate(progress, [0, 1], [-60, 0]) : 0;

  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 16,
        opacity,
        transform: `translate(${translateX}px, ${translateY}px)`,
      }}
    >
      <div
        style={{
          width: "100%",
          aspectRatio: "3/4",
          borderRadius: 20,
          overflow: "hidden",
          border: label === "AI 결과" ? "4px solid #a855f7" : "2px solid #374151",
          boxShadow:
            label === "AI 결과"
              ? "0 0 32px rgba(168, 85, 247, 0.5)"
              : "0 4px 16px rgba(0,0,0,0.4)",
        }}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <div style={{ width: "100%", height: "100%", background: "#1f2937" }} />
        )}
      </div>

      <span
        style={{
          fontSize: 22,
          fontWeight: 700,
          color: label === "AI 결과" ? "#c084fc" : "#9ca3af",
          letterSpacing: 1,
        }}
      >
        {label}
      </span>
    </div>
  );
}

export function HairComparison({
  selfieUrl,
  styleUrl,
  resultUrl,
  score,
  mood,
}: CompositionProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleOpacity = interpolate(frame, [0, 10], [0, 1], {
    extrapolateRight: "clamp",
  });

  const feedbackProgress = spring({
    frame: frame - 65,
    fps,
    config: { damping: 14, stiffness: 100, mass: 1 },
  });
  const feedbackOpacity = interpolate(feedbackProgress, [0, 1], [0, 1]);
  const feedbackY = interpolate(feedbackProgress, [0, 1], [30, 0]);

  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(160deg, #0f172a 0%, #1a0a2e 100%)",
        fontFamily: "'Noto Sans KR', 'Apple SD Gothic Neo', sans-serif",
        padding: "40px 50px 36px",
        display: "flex",
        flexDirection: "column",
        gap: 28,
      }}
    >
      {/* 타이틀 */}
      <div
        style={{
          textAlign: "center",
          opacity: titleOpacity,
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: 36,
            fontWeight: 800,
            color: "#ffffff",
            letterSpacing: 2,
          }}
        >
          AI 헤어스타일 비교
        </h1>
      </div>

      {/* 3단 패널 */}
      <div
        style={{
          display: "flex",
          flex: 1,
          gap: 24,
          alignItems: "stretch",
        }}
      >
        <Panel imageUrl={selfieUrl} label="내 사진" delay={10} direction="left" />
        <Panel imageUrl={styleUrl} label="헤어 참고" delay={25} direction="up" />
        <Panel imageUrl={resultUrl} label="AI 결과" delay={40} direction="right" />
      </div>

      {/* 피드백 바 */}
      <div
        style={{
          opacity: feedbackOpacity,
          transform: `translateY(${feedbackY}px)`,
          background: "rgba(139, 92, 246, 0.15)",
          border: "1px solid rgba(139, 92, 246, 0.4)",
          borderRadius: 16,
          padding: "16px 28px",
          display: "flex",
          alignItems: "center",
          gap: 32,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
          <span style={{ fontSize: 24 }}>⭐</span>
          <span style={{ fontSize: 28, fontWeight: 800, color: "#c084fc" }}>
            {score}
          </span>
          <span style={{ fontSize: 18, color: "#9ca3af" }}>/100</span>
        </div>
        <div
          style={{ width: 1, height: 32, background: "rgba(139,92,246,0.4)", flexShrink: 0 }}
        />
        <span style={{ fontSize: 20, color: "#e5e7eb", fontWeight: 500 }}>{mood}</span>
      </div>
    </AbsoluteFill>
  );
}
