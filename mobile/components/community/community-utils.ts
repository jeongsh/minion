import { localizedElapsedTime } from '@/lib/schedule-dates';
import type { MobileCommunityPostSummary, TiptapDocument, TiptapNode } from '@/lib/api-client';

export const HUB_BOARDS = [
  { label: '중계', slug: 'live' },
  { label: '분석', slug: 'analysis' },
  { label: '토론', slug: 'discussion' },
  { label: '소식', slug: 'news' },
  { label: '전략', slug: 'strategy' },
  { label: '질문', slug: 'question' },
  { label: '자유', slug: 'free' },
] as const;

export const TEAM_BOARDS = [
  { label: '중계', slug: 'live' },
  { label: '토론', slug: 'discussion' },
  { label: '소식', slug: 'news' },
  { label: '팬아트', slug: 'fanart' },
  { label: '직관', slug: 'onsite' },
  { label: '자유', slug: 'free' },
] as const;

export type CommunityScope = 'hub' | 'team';

export function boardsForScope(scope: CommunityScope) {
  return scope === 'team' ? TEAM_BOARDS : HUB_BOARDS;
}

export const COMMENT_MAX_LENGTH = 200;
export const POST_TEXT_MAX_LENGTH = 60_000;
export const POST_TITLE_MAX_LENGTH = 100;

export function boardLabel(slug: string, scope: CommunityScope = 'hub') {
  return boardsForScope(scope).find((board) => board.slug === slug)?.label ?? slug;
}

export function displayAuthor(author: MobileCommunityPostSummary['author']) {
  return author.nickname ?? author.guestIpLabel ?? '작성자 없음';
}

export function formatCommunityDate(value: string, locale: string) {
  if (locale !== 'ko') return localizedElapsedTime(value, locale);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const elapsed = Date.now() - date.getTime();
  if (elapsed >= 0 && elapsed < 60_000) return '방금 전';
  if (elapsed >= 0 && elapsed < 60 * 60_000) return `${Math.floor(elapsed / 60_000)}분 전`;
  if (elapsed >= 0 && elapsed < 24 * 60 * 60_000) return `${Math.floor(elapsed / (60 * 60_000))}시간 전`;
  return `${date.getFullYear()}. ${String(date.getMonth() + 1).padStart(2, '0')}. ${String(date.getDate()).padStart(2, '0')}.`;
}

export function emptyTiptapDocument(): TiptapDocument {
  return { type: 'doc', content: [{ type: 'paragraph' }] };
}

export function tiptapTextLength(document: TiptapDocument) {
  let length = 0;
  const visit = (node: TiptapNode) => {
    if (node.type === 'text' && node.text) length += node.text.length;
    node.content?.forEach(visit);
  };
  document.content?.forEach(visit);
  return length;
}

export function isTiptapEmpty(document: TiptapDocument) {
  let content = false;
  const visit = (node: TiptapNode) => {
    if (node.type === 'text' && node.text?.trim()) content = true;
    if (['image', 'imageResize', 'video', 'youtube', 'embed', 'poll'].includes(node.type)) content = true;
    node.content?.forEach(visit);
  };
  document.content?.forEach(visit);
  return !content;
}
