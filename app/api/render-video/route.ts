import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { readFileSync, unlinkSync } from "fs";
import { NextRequest, NextResponse } from "next/server";
import { tmpdir } from "os";
import path from "path";

export const maxDuration = 120;

let bundleCache: string | null = null;

async function getBundle(): Promise<string> {
  if (bundleCache) return bundleCache;

  const entryPoint = path.join(process.cwd(), "remotion", "index.tsx");
  bundleCache = await bundle({ entryPoint });
  return bundleCache;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      selfieUrl: string;
      styleUrl: string;
      resultUrl: string;
      score: number;
      mood: string;
    };

    const { selfieUrl, styleUrl, resultUrl, score, mood } = body;

    if (!selfieUrl || !resultUrl) {
      return NextResponse.json(
        { error: "selfieUrl과 resultUrl이 필요합니다." },
        { status: 400 },
      );
    }

    const serveUrl = await getBundle();

    const inputProps = { selfieUrl, styleUrl, resultUrl, score, mood };

    const composition = await selectComposition({
      serveUrl,
      id: "HairComparison",
      inputProps,
    });

    const outputPath = path.join(tmpdir(), `hair-${Date.now()}.mp4`);

    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      outputLocation: outputPath,
      inputProps,
    });

    const videoBuffer = readFileSync(outputPath);

    try {
      unlinkSync(outputPath);
    } catch {
      // 임시파일 삭제 실패는 무시
    }

    return new NextResponse(videoBuffer, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": 'attachment; filename="hairstyle-comparison.mp4"',
      },
    });
  } catch (error) {
    console.error("[render-video]", error);
    const message =
      error instanceof Error ? error.message : "영상 생성 중 오류가 발생했습니다.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
