"use client";

import { Copy, useCopy } from "@/components/i18n";
import { Download, LoaderCircle, Share2 } from "lucide-react";
import { useState } from "react";
import { toBlob } from "html-to-image";

const SNAPSHOT_ID = "rating-share-card";
const DEFAULT_IMAGE_WIDTH = 1080;
const DEFAULT_IMAGE_HEIGHT = 1350;

async function makeSnapshot(filename: string, imageWidth: number, imageHeight: number) {
  const node = document.getElementById(SNAPSHOT_ID);
  if (!node) throw new Error("공유 이미지를 찾을 수 없습니다.");
  const pixelRatio = imageWidth / node.clientWidth;

  const blob = await toBlob(node, {
    backgroundColor: "#07111f",
    pixelRatio,
  });

  if (!blob) throw new Error("이미지를 만들지 못했습니다.");
  const dimensions = new DataView(await blob.slice(16, 24).arrayBuffer());
  if (dimensions.getUint32(0) !== imageWidth || dimensions.getUint32(4) !== imageHeight) {
    throw new Error("공유 이미지 크기가 올바르게 생성되지 않았습니다.");
  }
  return new File([blob], filename, { type: "image/png" });
}

function downloadFile(file: File, filename: string) {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function SnapshotActions({ filename, imageWidth = DEFAULT_IMAGE_WIDTH, imageHeight = DEFAULT_IMAGE_HEIGHT }: { filename: string; imageWidth?: number; imageHeight?: number }) {
  const copyText = useCopy();
  const [working, setWorking] = useState<"save" | "share" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setWorking("save");
    setError(null);
    try {
      const file = await makeSnapshot(filename, imageWidth, imageHeight);
      downloadFile(file, filename);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "이미지 저장에 실패했습니다.");
    } finally {
      setWorking(null);
    }
  };

  const share = async () => {
    setWorking("share");
    setError(null);
    try {
      const file = await makeSnapshot(filename, imageWidth, imageHeight);
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "미니언 팬 평점",
          text: "오늘 경기 팬 평점을 공유해 보세요.",
        });
      } else {
        downloadFile(file, filename);
      }
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      setError(caught instanceof Error ? caught.message : "이미지 공유에 실패했습니다.");
    } finally {
      setWorking(null);
    }
  };

  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={save} disabled={working !== null} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[var(--ui-ink)] px-4 text-sm font-bold text-[var(--ui-surface)] disabled:opacity-55">
          {working === "save" ? <LoaderCircle className="animate-spin" size={17} /> : <Download size={17} />}
          {copyText("이미지 저장")}
        </button>
        <button type="button" onClick={share} disabled={working !== null} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] px-4 text-sm font-bold text-[var(--ui-ink)] disabled:opacity-55">
          {working === "share" ? <LoaderCircle className="animate-spin" size={17} /> : <Share2 size={17} />}
          {copyText("바로 공유")}
        </button>
      </div>
      {error ? <p className="text-center text-[13px] font-semibold text-red-500"><Copy source={error} /></p> : null}
      <p className="text-center text-[13px] text-[var(--ui-muted)]">{copyText("SNS 공유용")} {imageWidth} × {imageHeight}{copyText("px PNG로 저장됩니다.")}</p>
    </div>
  );
}
