import { Node, mergeAttributes } from "@tiptap/core";

import { soopFrame, soopNode } from "@/lib/community/soop";

export function soopInsertion(input: string, editor: import("@tiptap/core").Editor) {
  const node = soopNode(input);
  if (!node) return null;
  // 마지막 영상 뒤에서 바로 본문을 이어 쓰거나 다음 영상을 붙여넣을 수 있게 한다.
  const { $to } = editor.state.selection;
  return $to.parentOffset === $to.parent.content.size ? [node, { type: "paragraph" }] : node;
}

export const EmbedExtension = Node.create({
  name: "embed",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      url: {
        default: null,
      },
      type: {
        default: "generic",
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div[data-embed-url]",
        getAttrs: (element) => {
          if (typeof element === "string") return null;
          return {
            url: element.getAttribute("data-embed-url"),
            type: element.getAttribute("data-embed-type"),
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const baseAttrs = {
      "data-embed-url": HTMLAttributes.url,
      "data-embed-type": HTMLAttributes.type,
    };

    if (HTMLAttributes.type === "soop") {
      const frame = soopFrame(HTMLAttributes.url);
      return frame
        ? ["div", baseAttrs, ["iframe", { ...frame, allowfullscreen: "", class: "my-4 rounded" }]]
        : ["div", {}, "잘못된 SOOP 영상 주소입니다."];
    }

    if (HTMLAttributes.type === "twitter") {
      const attrs = mergeAttributes(HTMLAttributes, {
        ...baseAttrs,
        class: "embed-block embed-loading my-4",
      });

      return [
        "div",
        attrs,
        ["blockquote", { class: "twitter-tweet" }, ["a", { href: HTMLAttributes.url }, HTMLAttributes.url || "X post"]],
      ];
    }

    if (HTMLAttributes.type === "instagram") {
      const attrs = mergeAttributes(HTMLAttributes, {
        ...baseAttrs,
        class: "embed-block embed-loading my-4",
      });
      return [
        "div",
        attrs,
        [
          "blockquote",
          {
            class: "instagram-media",
            "data-instgrm-permalink": HTMLAttributes.url,
            "data-instgrm-version": "14",
          },
          ["a", { href: HTMLAttributes.url }, HTMLAttributes.url || "Instagram post"],
        ],
      ];
    }

    const attrs = mergeAttributes(HTMLAttributes, {
      ...baseAttrs,
      class: "embed-block my-4 rounded border border-border bg-surface-muted p-3",
    });

    return [
      "div",
      attrs,
      ["a", { href: HTMLAttributes.url, target: "_blank", rel: "noopener noreferrer" }, HTMLAttributes.url || "Embedded link"],
    ];
  },
});
