function soopUrl(value: string) {
  const match = value.match(/^(?:https?:\/\/)?vod\.sooplive\.com\/player\/(\d+)(?:\/embed)?\/?(?:[?#][^\s"<>]*)?$/i);
  return match ? "https://vod.sooplive.com/player/" + match[1] : null;
}

export function soopNode(input: string) {
  const value = input.trim();
  const src = value.match(/^<iframe\b[^>]*?\ssrc\s*=\s*(["'])(.*?)\1[^>]*>\s*<\/iframe>$/i)?.[2];
  const url = soopUrl(src ?? value);
  return url ? { type: "embed", attrs: { type: "soop", url } } : null;
}

export function soopFrame(value: unknown) {
  const url = typeof value === "string" && soopUrl(value);
  return url ? {
    src: url + "/embed?showChat=true&autoPlay=true&mutePlay=false",
    title: "SOOP 영상",
    allow: "autoplay; clipboard-write; web-share; fullscreen",
  } : null;
}
