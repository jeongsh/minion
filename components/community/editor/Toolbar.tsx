"use client";

import { Copy, useCopy } from "@/components/i18n";
import { type Editor } from "@tiptap/react";
import { NodeSelection } from "@tiptap/pm/state";
import {
  BarChart3,
  Bold,
  Highlighter,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Redo,
  Share2,
  Sticker,
  Strikethrough,
  Type,
  Underline as UnderlineIcon,
  Undo,
  Video,
  X,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { FilterDropdown } from "@/components/match-filter-dropdown";
import { MiniconPickerPanel, rememberMiniconUse } from "@/components/community/minicon-picker";
import { useDismissOnOutside } from "@/components/ui/use-dismiss-on-outside";
import { getPostImageLimitMessage, POST_IMAGE_MAX_COUNT } from "@/lib/community/limits";
import type { MiniconItem, MiniconPack } from "@/lib/minicons/types";

import { soopInsertion } from "./extensions/EmbedExtension";
import { ColorPicker } from "./ColorPicker";
import { EDITOR_MEDIA_ACCEPT } from "./editor-image-upload";

interface Props {
  editor: Editor | null;
  allowMedia?: boolean;
  allowEmbeds?: boolean;
  maxImages?: number;
  miniconPacks?: MiniconPack[];
  uploadingImage: boolean;
  onUpload: (files: File[], position: number) => Promise<void>;
}

type OpenPanel = "format" | "video" | "sns" | "minicon" | null;
type SavedSelection = { from: number; to: number } | null;

export default function Toolbar({ editor, allowMedia = true, allowEmbeds = allowMedia, maxImages = POST_IMAGE_MAX_COUNT, miniconPacks = [], uploadingImage, onUpload }: Props) {
  const copyText = useCopy();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const embedPanelRef = useRef<HTMLDivElement>(null);
  const savedColorSelection = useRef<SavedSelection>(null);
  const savedHighlightSelection = useRef<SavedSelection>(null);
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);
  const [embedUrl, setEmbedUrl] = useState("");
  const [embedPanelLeft, setEmbedPanelLeft] = useState(8);
  const [tooltip, setTooltip] = useState<{ label: string; left: number; top: number; above: boolean } | null>(null);
  const tooltipOpen = tooltip !== null;

  const showTooltip = (target: EventTarget | null) => {
    const button = target instanceof Element ? target.closest<HTMLElement>("[data-tooltip]") : null;
    if (!button) { setTooltip(null); return; }
    const rect = button.getBoundingClientRect();
    const above = rect.top > 48;
    setTooltip({ label: button.dataset.tooltip!, left: Math.max(64, Math.min(window.innerWidth - 64, rect.left + rect.width / 2)), top: above ? rect.top - 6 : rect.bottom + 6, above });
  };

  useEffect(() => {
    if (!tooltipOpen) return;
    const dismiss = () => setTooltip(null);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [tooltipOpen]);

  useLayoutEffect(() => {
    if (openPanel !== "video" && openPanel !== "sns") return;

    const updatePosition = () => {
      const toolbar = toolbarRef.current;
      const panel = embedPanelRef.current;
      const trigger = Array.from(toolbar?.querySelectorAll<HTMLButtonElement>(`[data-embed-trigger="${openPanel}"]`) ?? [])
        .find((button) => button.getBoundingClientRect().width > 0);
      if (!toolbar || !panel || !trigger) return;

      const toolbarRect = toolbar.getBoundingClientRect();
      const triggerRect = trigger.getBoundingClientRect();
      const left = triggerRect.left - toolbarRect.left - toolbar.clientLeft;
      setEmbedPanelLeft(Math.max(8, Math.min(left, toolbar.clientWidth - panel.offsetWidth - 8)));
    };

    updatePosition();
    const observer = new ResizeObserver(updatePosition);
    if (toolbarRef.current) observer.observe(toolbarRef.current);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [openPanel]);

  // 툴바 밖을 누르면 서식·임베드·미니콘 패널을 닫는다. 포털로 뜬 색상 패널 안쪽은 제외한다.
  useDismissOnOutside(openPanel !== null, [toolbarRef], () => {
    setOpenPanel(null);
    setEmbedUrl("");
  }, "[data-editor-popover]");

  if (!editor) return null;

  const insertPoll = () => {
    const chain = editor.chain().focus();
    // A selected atomic block would otherwise be replaced by insertContent.
    if (editor.state.selection instanceof NodeSelection && editor.state.selection.node.isBlock) chain.createParagraphNear();
    chain.insertPoll().run();
  };

  const saveSelection = (ref: React.MutableRefObject<SavedSelection>) => {
    const { from, to } = editor.state.selection;
    ref.current = { from, to };
  };

  const applyWithSelection = (
    ref: React.MutableRefObject<SavedSelection>,
    command: (chain: ReturnType<Editor["chain"]>) => boolean,
  ) => {
    const saved = ref.current;
    const chain = editor.chain().focus();
    if (saved && saved.from !== saved.to) chain.setTextSelection(saved);
    command(chain);
  };

  const togglePanel = (panel: Exclude<OpenPanel, null>) => {
    setEmbedUrl("");
    setOpenPanel((current) => current === panel ? null : panel);
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    event.target.value = "";
    void onUpload(files, editor.state.selection.to);
  };

  const insertVideo = () => {
    const value = embedUrl.trim();
    const content = soopInsertion(value, editor);
    if (content) {
      editor.chain().focus().insertContent(content).run();
      closePanel();
      return;
    }
    const match = value.match(/(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/i);
    const videoId = match?.[1] ?? (value.length === 11 && !value.includes("/") ? value : "");
    if (!videoId) return;
    editor.chain().focus().setYoutubeVideo({ src: `https://www.youtube.com/embed/${videoId}` }).run();
    setEmbedUrl("");
    setOpenPanel(null);
  };

  const insertSns = () => {
    const url = embedUrl.trim();
    if (!url) return;
    let type = "generic";
    if (url.includes("twitter.com") || url.includes("x.com")) type = "twitter";
    if (url.includes("instagram.com")) type = "instagram";
    editor.chain().focus().insertContent({ type: "embed", attrs: { url, type } }).run();
    setEmbedUrl("");
    setOpenPanel(null);
  };

  const insertMinicon = (item: MiniconItem) => {
    let imageCount = 0;
    editor.state.doc.descendants((node) => {
      if (node.type.name === "image" || node.type.name === "imageResize") imageCount += 1;
    });
    if (imageCount >= maxImages) {
      alert(getPostImageLimitMessage(maxImages, 0, copyText));
      return;
    }
    editor.chain().focus().insertContent({
      type: "imageResize",
      attrs: {
        src: item.imageUrl,
        alt: `${item.packName} ${item.name} 미니콘`,
        width: 200,
        height: 200,
        containerStyle: "width: 200px; height: auto; cursor: pointer; margin: 0.5rem 0;",
        wrapperStyle: "display: flex; justify-content: flex-start; margin: 0;",
      },
    }).run();
    rememberMiniconUse(item.id);
    setOpenPanel(null);
  };

  const formatButtonClass = (active = false) =>
    `grid h-10 w-10 shrink-0 place-items-center rounded-lg transition ${active
      ? "bg-[var(--ui-ink)] text-[var(--ui-surface)]"
      : "text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)]"}`;

  const primaryButtonClass = (active = false) =>
    `inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl p-0 text-[13px] font-medium transition ${active
      ? "bg-[color-mix(in_srgb,var(--accent)_14%,var(--ui-surface))] text-[var(--accent)]"
      : "text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)]"}`;

  const fontSize = editor.getAttributes("textStyle").fontSize || "16px";
  const fontSizeOptions = ["13px", "14px", "16px", "18px", "20px", "24px", "32px"].map((value) => ({
    value,
    label: value.replace("px", ""),
  }));

  const closePanel = () => {
    setOpenPanel(null);
    setEmbedUrl("");
  };

  return (
    <div ref={toolbarRef}
      onPointerOver={event => { if (event.pointerType !== "touch") showTooltip(event.target); }}
      onPointerLeave={() => setTooltip(null)}
      onPointerDown={() => setTooltip(null)}
      onFocusCapture={event => showTooltip(event.target)}
      onBlurCapture={() => setTooltip(null)}
      onKeyDown={event => { if (event.key === "Escape") setTooltip(null); }}
      className="fixed inset-x-0 bottom-0 z-40 border-y border-[var(--ui-border)] bg-[var(--ui-surface)] pb-[env(safe-area-inset-bottom)] md:relative md:inset-auto md:order-first md:mb-2 md:rounded-lg md:border md:border-[var(--ui-border)] md:pb-0">
      {tooltip ? createPortal(<span role="tooltip" className="pointer-events-none fixed z-[1200] -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--ui-ink)] px-2 py-1 text-[13px] font-normal leading-5 text-[var(--ui-surface)]" style={{ left: tooltip.left, top: tooltip.top, transform: tooltip.above ? "translateY(-100%)" : undefined }}><Copy source={tooltip.label} /></span>, document.body) : null}
      {openPanel === "format" ? (
        <div className="absolute inset-x-2 bottom-[calc(100%+10px)] flex flex-wrap items-center gap-1 rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-2 sm:left-auto sm:right-2 sm:w-auto">
          <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={formatButtonClass(editor.isActive("bold"))} aria-label={copyText("굵게")}><Bold size={18} /></button>
          <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={formatButtonClass(editor.isActive("italic"))} aria-label={copyText("기울임")}><Italic size={18} /></button>
          <button type="button" onClick={() => editor.chain().focus().toggleUnderline().run()} className={formatButtonClass(editor.isActive("underline"))} aria-label={copyText("밑줄")}><UnderlineIcon size={18} /></button>
          <button type="button" onClick={() => editor.chain().focus().toggleStrike().run()} className={formatButtonClass(editor.isActive("strike"))} aria-label={copyText("취소선")}><Strikethrough size={18} /></button>
          <span className="mx-1 h-6 w-px bg-[var(--ui-border)]" aria-hidden="true" />
          <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()} className={formatButtonClass(editor.isActive("bulletList"))} aria-label={copyText("글머리 목록")}><List size={18} /></button>
          <button type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={formatButtonClass(editor.isActive("orderedList"))} aria-label={copyText("번호 목록")}><ListOrdered size={18} /></button>
          <ColorPicker value={editor.getAttributes("textStyle").color || "#000000"} onChange={(color) => applyWithSelection(savedColorSelection, (chain) => chain.setColor(color).run())} onBeforeCustomPick={() => saveSelection(savedColorSelection)} icon={<Type size={16} />} quickSetLabel={copyText("기본 글자색")} quickSetValue="#000000" />
          <ColorPicker value={editor.getAttributes("highlight").color || "transparent"} onChange={(color) => color === "transparent" ? applyWithSelection(savedHighlightSelection, (chain) => chain.unsetHighlight().run()) : applyWithSelection(savedHighlightSelection, (chain) => chain.setHighlight({ color }).run())} onBeforeCustomPick={() => saveSelection(savedHighlightSelection)} icon={<Highlighter size={16} />} quickSetLabel={copyText("배경색 제거")} quickSetValue="transparent" />
        </div>
      ) : null}

      {openPanel === "video" || openPanel === "sns" ? (
        <div ref={embedPanelRef} style={{ left: embedPanelLeft }} onKeyDown={(event) => { if (event.key === "Escape") closePanel(); }} className="absolute bottom-[calc(100%+10px)] z-10 w-[min(420px,calc(100%-16px))] rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 md:bottom-auto md:top-[calc(100%+10px)]">
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-[14px] font-medium text-[var(--ui-ink)]">{openPanel === "video" ? copyText("영상 넣기") : copyText("SNS 게시물 넣기")}</p>
            <button type="button" onClick={closePanel} className="grid h-8 w-8 place-items-center rounded-lg text-[var(--ui-muted)] hover:bg-[var(--ui-surface-muted)]" aria-label={copyText("닫기")}><X size={17} /></button>
          </div>
          <div className="flex gap-2">
            <input autoFocus value={embedUrl} onChange={(event) => setEmbedUrl(event.target.value)} onKeyDown={(event) => { if (event.key !== "Enter") return; event.preventDefault(); if (openPanel === "video") insertVideo(); else insertSns(); }} placeholder={openPanel === "video" ? copyText("YouTube 또는 SOOP 주소") : copyText("Instagram 또는 X URL을 붙여넣으세요")} className="min-w-0 flex-1 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 text-[14px] text-[var(--ui-ink)] outline-none focus:border-[var(--ui-muted)]" />
            <button type="button" onClick={openPanel === "video" ? insertVideo : insertSns} disabled={!embedUrl.trim()} className="h-10 rounded-xl bg-[var(--ui-ink)] px-4 text-[14px] font-medium text-[var(--ui-surface)] disabled:opacity-40">{copyText("넣기")}</button>
          </div>
        </div>
      ) : null}

      {openPanel === "minicon" ? (
        <MiniconPickerPanel packs={miniconPacks} onSelect={insertMinicon} placement="editor" showDoubleMode={false} />
      ) : null}

      <div className="flex min-h-12 items-center justify-center overflow-x-auto px-1.5 py-1 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
        {allowMedia ? (
          <>
            <button type="button" onClick={() => fileInputRef.current?.click()} data-tooltip={copyText("이미지 업로드")} disabled={uploadingImage} className={primaryButtonClass()} aria-label={uploadingImage ? copyText("업로드 중") : allowEmbeds ? copyText("사진, 동영상 첨부") : copyText("이미지 첨부")}><ImageIcon size={18} /></button>
            <input type="file" ref={fileInputRef} onChange={handleImageUpload} className="hidden" accept={allowEmbeds ? EDITOR_MEDIA_ACCEPT : "image/png,image/jpeg,image/webp,image/gif"} multiple={maxImages > 1 || allowEmbeds} />
            {allowEmbeds ? <><button type="button" data-embed-trigger="video" aria-expanded={openPanel === "video"} onClick={() => togglePanel("video")} className={primaryButtonClass(openPanel === "video")} aria-label={copyText("영상 넣기")} data-tooltip={copyText("영상 넣기")}><Video size={18} /></button><button type="button" data-embed-trigger="sns" aria-expanded={openPanel === "sns"} onClick={() => togglePanel("sns")} className={primaryButtonClass(openPanel === "sns")} aria-label={copyText("SNS 게시물 첨부")} data-tooltip="SNS"><Share2 size={18} /></button></> : null}
            <button type="button" onClick={insertPoll} className={primaryButtonClass()} aria-label={copyText("투표 추가")} data-tooltip={copyText("투표")}><BarChart3 size={18} /></button>
          </>
        ) : null}
        {miniconPacks.length > 0 ? <button type="button" onClick={() => togglePanel("minicon")} className={primaryButtonClass(openPanel === "minicon")} aria-label={copyText("미니콘 넣기")} data-tooltip={copyText("미니콘")}><Sticker size={18} /></button> : null}
        <button type="button" onClick={() => togglePanel("format")} className={primaryButtonClass(openPanel === "format")} aria-label={copyText("텍스트 서식")}><span className="text-[16px] font-medium leading-none">Aa</span></button>
        <span className="mx-1 h-6 w-px shrink-0 bg-[var(--ui-border)]" aria-hidden="true" />
        <button type="button" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} className={`${primaryButtonClass()} disabled:opacity-30`} aria-label={copyText("실행 취소")}><Undo size={18} /></button>
        <button type="button" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} className={`${primaryButtonClass()} disabled:opacity-30`} aria-label={copyText("다시 실행")}><Redo size={18} /></button>
      </div>

      <div className="hidden min-h-12 items-center gap-0.5 overflow-x-auto px-2 py-1 md:flex [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={formatButtonClass(editor.isActive("bold"))} aria-label={copyText("굵게")}><Bold size={18} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={formatButtonClass(editor.isActive("italic"))} aria-label={copyText("기울임")}><Italic size={18} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleUnderline().run()} className={formatButtonClass(editor.isActive("underline"))} aria-label={copyText("밑줄")}><UnderlineIcon size={18} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleStrike().run()} className={formatButtonClass(editor.isActive("strike"))} aria-label={copyText("취소선")}><Strikethrough size={18} /></button>
        <span className="mx-1 h-6 w-px shrink-0 bg-[var(--ui-border)]" aria-hidden="true" />
        <ColorPicker value={editor.getAttributes("textStyle").color || "#000000"} onChange={(color) => applyWithSelection(savedColorSelection, (chain) => chain.setColor(color).run())} onBeforeCustomPick={() => saveSelection(savedColorSelection)} icon={<Type size={16} />} quickSetLabel={copyText("기본 글자색")} quickSetValue="#000000" />
        <ColorPicker value={editor.getAttributes("highlight").color || "transparent"} onChange={(color) => color === "transparent" ? applyWithSelection(savedHighlightSelection, (chain) => chain.unsetHighlight().run()) : applyWithSelection(savedHighlightSelection, (chain) => chain.setHighlight({ color }).run())} onBeforeCustomPick={() => saveSelection(savedHighlightSelection)} icon={<Highlighter size={16} />} quickSetLabel={copyText("배경색 제거")} quickSetValue="transparent" />
        <div className="rounded-lg px-0.5">
          <FilterDropdown ariaLabel={copyText("글자 크기")} appearance="plain" options={fontSizeOptions} selected={fontSize} onSelect={(value) => editor.chain().focus().setFontSize(value).run()} triggerClassName="px-1.5 text-[13px] font-medium sm:text-[13px]" />
        </div>
        <span className="mx-1 h-6 w-px shrink-0 bg-[var(--ui-border)]" aria-hidden="true" />
        <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()} className={formatButtonClass(editor.isActive("bulletList"))} aria-label={copyText("글머리 목록")}><List size={18} /></button>
        <button type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={formatButtonClass(editor.isActive("orderedList"))} aria-label={copyText("번호 목록")}><ListOrdered size={18} /></button>

        {allowMedia ? (
          <>
            <span className="mx-1 h-6 w-px shrink-0 bg-[var(--ui-border)]" aria-hidden="true" />
            <button type="button" onClick={() => fileInputRef.current?.click()} data-tooltip={copyText("이미지 업로드")} disabled={uploadingImage} className={formatButtonClass()} aria-label={allowEmbeds ? copyText("사진, 동영상 첨부") : copyText("이미지 첨부")}><ImageIcon size={18} /></button>
            {allowEmbeds ? <><button type="button" data-embed-trigger="video" aria-expanded={openPanel === "video"} onClick={() => togglePanel("video")} className={formatButtonClass(openPanel === "video")} aria-label={copyText("영상 넣기")} data-tooltip={copyText("영상 넣기")}><Video size={18} /></button><button type="button" data-embed-trigger="sns" aria-expanded={openPanel === "sns"} onClick={() => togglePanel("sns")} className={formatButtonClass(openPanel === "sns")} aria-label={copyText("SNS 게시물 첨부")} data-tooltip="SNS"><Share2 size={18} /></button></> : null}
            <button type="button" onClick={insertPoll} className={formatButtonClass()} aria-label={copyText("투표 추가")} data-tooltip={copyText("투표")}><BarChart3 size={18} /></button>
          </>
        ) : null}
        {miniconPacks.length > 0 ? <button type="button" onClick={() => togglePanel("minicon")} className={formatButtonClass(openPanel === "minicon")} aria-label={copyText("미니콘 넣기")} data-tooltip={copyText("미니콘")}><Sticker size={18} /></button> : null}

        <div className="ml-auto flex shrink-0 items-center gap-1 pl-2">
          <button type="button" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} className={`${formatButtonClass()} disabled:opacity-30`} aria-label={copyText("실행 취소")}><Undo size={18} /></button>
          <button type="button" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} className={`${formatButtonClass()} disabled:opacity-30`} aria-label={copyText("다시 실행")}><Redo size={18} /></button>
        </div>
      </div>
    </div>
  );
}
