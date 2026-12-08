// 게시판 트랙 전용 타입.
// lib/types.ts 의 CommunityPost(읽기 전용 요약)와 별개로,
// 작성자/명예/리폿/댓글 등 쓰기·상세 흐름에 필요한 필드를 포함한다.

import type { BoardScope } from "@/lib/community/boards";
import type { CommentMinicon } from "@/lib/minicons/types";
import type { Tier } from "@/lib/rank/config";

/** 리액션 종류. honor=명예(좋아요), dislike=싫어요(디스). */
export type ReactionKind = "honor" | "dislike";
/** 블라인드 주체. ai=정화봇 자동 차단, report=신고 누적, admin=운영자 수동. */
export type BlindSource = "ai" | "report" | "admin";
/** 리액션 대상. */
export type ReactionTarget = "post" | "comment";
/** 현재 사용자의 대상에 대한 stance. 상호 배타(둘 중 하나 또는 없음). */
export type ReactionState = ReactionKind | null;

/** 프로필 옆 응원팀 마크에 필요한 최소 팀 정보(최애팀 기준, 1개만). */
export type CommunityAuthorTeam = {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  logoUrl: string;
  logoWhiteUrl: string;
  useWhiteLogoOnDark?: boolean;
  primaryColor: string;
};

export type CommunityPostDetail = {
  id: string;
  boardType: string;
  siteScope: BoardScope;
  teamId: string | null;
  title: string;
  content: string;
  authorId: string | null;
  /** 목록/카드에 표시할 작성자 닉네임. 탈퇴 계정은 null. */
  authorName: string | null;
  /** 공개 프로필 이미지. 없으면 UI에서 서비스 기본 아바타를 사용한다. */
  authorImageUrl: string | null;
  /** 작성자의 현재 유효 티어. */
  authorTier: Tier;
  /** 작성자의 최애팀(설정한 경우만). 프로필 옆 응원팀 마크에 사용. */
  authorTeam: CommunityAuthorTeam | null;
  /** 비회원 IP에서 파생한 공개 식별자. 로그인 작성자는 null. */
  guestKey: string | null;
  /** 공개 화면에 표시하는 축약 IP(예: 123.45.*.*). */
  guestIpLabel: string | null;
  likeCount: number;
  dislikeCount: number;
  commentCount: number;
  viewCount: number;
  reportCount: number;
  createdAt: string;
  /** 인기글 등재 시각(스냅샷). null 이면 인기글 아님. 등재 후에는 유지된다. */
  hotAt: string | null;
  /** 공지 고정 여부(운영자 설정). 목록 최상단에 고정 노출. */
  isNotice: boolean;
  isGlobalNotice?: boolean;
  /** 신고 누적/운영자 조치로 블라인드된 시각. null 이면 정상 노출. */
  blindedAt: string | null;
  /** 블라인드 주체(문구 구분용). blindedAt 이 있을 때만 의미 있다. */
  blindedSource: BlindSource | null;
  /** 소프트 삭제 시각. 일반 목록/상세에서는 제외되고 어드민에서만 보인다. */
  deletedAt: string | null;
  /** 갤러리 보기용 대표 썸네일(본문 첫 이미지). 없으면 null. */
  thumbnailUrl: string | null;
  /** 갤러리 카드 보조 텍스트(본문 평문 일부). */
  excerpt: string;
};

export type CommunityCommentItem = {
  id: string;
  postId: string;
  parentId: string | null;
  authorId: string | null;
  authorName: string | null;
  authorImageUrl: string | null;
  /** 작성자의 현재 유효 티어. */
  authorTier: Tier;
  /** 작성자의 최애팀(설정한 경우만). 프로필 옆 응원팀 마크에 사용. */
  authorTeam: CommunityAuthorTeam | null;
  guestKey: string | null;
  guestIpLabel: string | null;
  contentKind: "text" | "minicon";
  content: string;
  minicons: CommentMinicon[];
  likeCount: number;
  dislikeCount: number;
  createdAt: string;
  /** 신고 누적/운영자 조치로 블라인드된 시각. 본문은 UI에서 접힌다. */
  blindedAt: string | null;
  /** 블라인드 주체(문구 구분용). */
  blindedSource: BlindSource | null;
  /** 소프트 삭제 시각. 본문은 데이터 계층에서 비워져 내려온다. */
  deletedAt: string | null;
};

export type CommunityAuthorCommentItem = CommunityCommentItem & {
  postTitle: string;
  postSiteScope: BoardScope;
  postTeamId: string | null;
};

// 서버 액션 결과(폼 상태). 비로그인/검증 실패 등을 UI에 전달.
export type ActionResult =
  | { ok: true; message?: string; comment?: CommunityCommentItem }
  | { ok: false; error: string; requiresLogin?: boolean };
