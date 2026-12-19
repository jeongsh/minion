# MINION 모바일 앱 작업 안내

이 디렉터리가 모바일 앱 개발의 **현재 기준**이다. 과거 `native-mobile-phase-*` 문서는 짧은 이력만 남기며 실행 지시로 사용하지 않는다.

전체 0~6단계 로드맵과 인증·푸시·배포 순서는 [`native-mobile-app-strategy.md`](../native-mobile-app-strategy.md#단계별-실행-계획)에 있다.

## 현재 플랫폼 작업 방침

- 2026-10-23부터 iOS도 작업 대상으로 포함한다. 기존 웹 복제 기준과 공통 기술 경계는 iOS에도 동일하게 적용한다.
- Android는 사업자 문제로 당분간 배포를 보류한다. 사용자가 Android 빌드를 명시적으로 요청하거나 재개를 지시하기 전까지 로컬 빌드와 EAS Build 모두 실행하지 않는다. APK/AAB 생성, 검증 목적의 Android 빌드와 스토어 제출도 자동으로 진행하지 않는다.
- 2026-11-04: App Store 1.2 대응으로 iOS는 첫 실행 시 이용약관에 한 번 동의해야 앱을 쓸 수 있다(`components/ios-terms-gate.tsx`, 루트 `_layout.tsx`). 닫을 수 없는 바텀시트에 App Store 정책 안내, 무관용·24시간 조치 요약, 만 14세·이용약관·개인정보처리방침 동의 문구와 `동의하고 시작` 버튼을 두고, 동의는 AsyncStorage에 저장한다. 이전 빌드 로그인 화면 동의 키(`minion-auth-consent-v1`)가 있으면 다시 묻지 않는다. 이 동의가 iOS 로그인·소셜 가입·비회원 글·댓글 작성 동의를 대신하므로 해당 화면의 별도 동의 UI는 두지 않는다. 이메일 회원가입의 개별 동의 체크는 유지한다. 알림 권한 요청은 동의 뒤에 띄운다. 웹과 Android 흐름은 유지한다.
- 일반적인 모바일 구현, 수정이나 검증 요청은 Android 빌드 재개 지시로 해석하지 않는다. 빌드 없이 가능한 타입 검사, 린트와 계약 검증은 계속 수행한다.
- 아래 Android 실기기 검증과 배포 완료 조건은 유지한다. 새 Android 빌드가 필요한 검증은 보류하고 미실행으로 기록하며, iOS 검증 결과와 구분한다.

## 필수 진입 규칙

웹 화면이나 기능을 모바일 앱으로 복제하는 모든 작업은 **구현 전에 반드시 이 문서를 처음부터 끝까지 확인하고, 아래 규칙을 작업 전 과정에 적용해야 한다.** 작업자, 에이전트와 변경 크기에 관계없이 예외는 없다.

- 이 문서를 읽지 않은 상태에서는 웹 복제 구현을 시작하지 않는다.
- 작업을 나누거나 다른 작업자·에이전트에게 넘길 때도 이 문서를 먼저 읽고 준수하도록 명시한다.
- 디자인 캡처만 보고 구현하지 않는다. 웹 원본 코드와 실제 실행 결과를 모두 확인한 뒤 구현한다.
- 이 문서의 복제 기준과 충돌하는 임의 단순화, 재설계, 구조 변경은 완료로 인정하지 않는다.

## 절대 규칙: 웹 모바일 복제

앱은 새 디자인이나 유사 구현이 아니다. **현재 웹 모바일의 화면·동작·코드 구조·데이터 흐름을 가능한 한 원본 그대로 정확하게 복제**하는 것이 목표다. React Native와 서버 런타임 차이 때문에 문법이나 플랫폼 API를 바꿔야 하는 경우에만 그 차이를 허용하며, 결과와 책임 분리는 원본과 같아야 한다.

- 웹의 실제 JSX, CSS/Tailwind, computed style, 사용 자산과 조건 분기를 먼저 확인한다.
- 렌더링된 HTML/DOM의 요소 계층, 시맨틱 구조, 컴포넌트 경계, 속성, 이벤트 연결을 확인하고 앱의 뷰 계층과 컴포넌트 구조에 동일하게 반영한다.
- 프런트엔드의 상태 모델, 훅, 데이터 가공, 검증, 로딩·오류 처리, 캐시, 요청 순서와 화면 전환 로직을 원본 코드 기준으로 추적해 복제한다.
- 연결된 API route, 서버 액션, 서비스 계층, 데이터베이스 쿼리, 인증·권한 검사, 응답 변환과 오류 계약까지 확인한다. 앱 전용 API가 필요하면 이름만 비슷한 새 구현을 만들지 말고 웹 백엔드의 책임 분리와 동작을 정확히 옮긴다.
- 상수, 계산식, 정렬·필터 조건, 기본값, 요청·응답 필드와 예외 처리도 추측하거나 축약하지 않는다. 원본 코드와 동일한 근거를 사용한다.
- 콘텐츠 순서, 표시 조건, 문구, 스크롤·스와이프, 모달, 이동 결과를 동일하게 만든다.
- 폰트 파일·weight·size·line-height, 색상·투명도, 좌표·크기·간격·border·radius를 추측하지 않는다.
- 웹이 SVG/실제 로고를 쓰면 같은 자산을 쓴다. 웹과 다른 아이콘으로 대체하지 않는다.
- 390×844 라이트·다크에서 같은 데이터·상태로 나란히 캡처해 비교한다.
- 레이아웃 좌표와 크기의 차이는 반올림을 포함해 최대 1px이다. 누적 오차나 눈에 보이는 차이는 실패다.
- 플랫폼 글꼴 래스터링 차이는 허용하되 동일한 폰트 파일, weight, size, line-height를 사용해야 한다.
- 디자인만 비슷한 화면, mock 데이터에만 맞춘 구현, 백엔드 동작을 생략한 UI, 임의 개선, 임시 카드, 데이터만 먼저 연결한 UI는 완료로 보지 않는다.

## 현재 상태와 잠금 영역

완료되어 잠긴 영역:

- `mobile/app/(tabs)/index.tsx`: 홈 전체와 Footer
- `mobile/components/minion-screen.tsx`: 헤더·로컬 내비게이션·스크롤 시 헤더 동작
- `mobile/components/minion-dock.tsx`: 독바와 팬 탭 동작
- `mobile/components/home/home-calendar-dialog.tsx`: 홈 캘린더
- 폰트·로고·팀 자산, 테마 provider, 팀 선택 sheet

### 승인된 통합 변경 기록

- 2026-12-13: 사용자가 허용한 영어와 중국어 간체 통합으로 웹 `app-shell.tsx`, `mobile-navigation.tsx`, 홈 및 공용 언어 사전을 기준으로 앱 헤더에 언어 선택을 연결하고 잠금 홈, 독바, 캘린더, 팀 선택과 토스트의 표시 문구를 번역한다. 팬톡 원문, 라우트, iOS 승부예측 제외, 테마와 계정 데이터는 유지한다.

- 2026-11-22: 사용자 요청으로 잠금 파일 `mobile/components/minion-screen.tsx`의 기본 헤더에 웹 `app-shell.tsx`와 `MessageIndicator`의 봉투 및 읽지 않은 개수 표시를 연결하고, 기존 앱 테마 전환을 달과 해 아이콘으로 제공한다. 쪽지함에서 보이는 받은 쪽지를 읽음 처리하도록 공용 가상 목록의 가시성 콜백을 연결한다. 신규 `/api/mobile/v1/messages`는 인증된 계정의 쪽지함과 개수를 조회하고 발송 및 상태 변경을 처리한다. 웹과 동일한 쪽지 서비스를 사용하며 응답은 캐시하지 않는다. Expo Web 390×844 라이트와 다크에서 헤더, 색상 전환, 읽음, 답장, 삭제와 뒤로가기를 격리된 데이터로 확인했다. 390·768·1440px에서 헤더 가로 넘침이 없었으며, 실기기 및 로그인 상태의 웹과 앱 1px 비교는 미실행이다.

- 2026-11-18: 사용자가 현재 모바일 웹 내비게이션을 앱에도 동일하게 적용하도록 요청했다. 웹 `components/layout/mobile-navigation.tsx`, `app-shell.tsx`, `components/ui/tabs.tsx`, `components/fan/fan-channel-navigation.tsx`를 근거로 잠금 `minion-screen.tsx`와 `minion-dock.tsx`의 구역별 메뉴, 15px 글자와 44px 높이, 균등 배치와 글자 너비 밑줄, 팀 모달 진입, 팬페이지 팀 헤더 및 상세 뒤로가기를 통합 변경한다. 소셜과 영상은 미디어 메뉴 안에서 전환하며 헤더에서 빠진 테마 전환은 마이 화면으로 옮긴다. 기존 API와 팀 선택 시트의 데이터 계약, iOS 승부예측 제외, 폰트 자산과 홈 본문은 유지한다. Android 빌드는 실행하지 않는다. 검증: 앱 타입 검사와 린트(오류 없음, 기존 경고 2건), 웹과 앱의 18개 경로 및 iOS 제외 조건, 최애팀 유무에 따른 독바 동작을 확인했다. 390×844 라이트와 다크 Expo Web에서 상단 높이, 글자 크기, 줄 높이와 가로 배치를 비교하고 팀 선택창, 미디어 전환과 상세 뒤로가기를 확인했다. 실기기 및 화면 전체의 1px 캡처 비교는 미실행이다.

- 2026-11-18: 사용자 선택에 따라 잠금 팀 선택 시트는 웹의 팀 이름 순서, 최애팀과 팔로우 우선 배치, 로고 테두리와 5열 구조를 따른다.

- 2026-11-18: 사용자 요청으로 웹과 앱 공용 모달 헤더의 최소 높이를 제거하고 닫기 버튼을 32로 통일한다. 모달 내용의 16 이상 글꼴을 14로 낮추며 잠금 홈 캘린더 파일에서는 모달 안의 월 표시만 변경한다.

- 2026-11-18: 사용자 요청으로 웹과 앱의 모든 모달을 모바일 웹 선수평가의 좌우 16px, 본문 상단 8px, 하단 16px + 안전 영역 기준으로 공용화한다. 잠금 home-calendar-dialog.tsx와 team-picker-sheet.tsx는 본문 및 마지막 콘텐츠의 중복 여백을 제거하고 팀 선택의 중첩 스크롤은 공용 시트로 모은다. 공용 BottomSheet는 모달 내부 SafeAreaProvider로 안전 영역을 측정하고 하단 공간을 축소되지 않는 별도 영역으로 확보한다. 데이터, 자산, 홈 구성과 제출 로직은 유지한다.

- 2026-11-16: 사용자가 앱의 토스트와 알럿 문구를 웹과 모두 맞추도록 요청했다. 웹 `components/ui/toast.tsx`를 근거로 잠금 파일 `mobile/providers/minion-shell-provider.tsx`의 `ToastCopy`에만 Pretendard medium 제목과 줄바꿈을 적용한다. 중복 제목은 호출부에서 제거하고, LP 금액과 최애팀 변경 제한은 웹과 같은 제목 및 설명으로 표시한다. 테마, 상태, 자산, 위치와 나머지 잠금 영역은 유지한다.

- 2026-11-08: 사용자가 웹 홈 상단 간격·모바일 제목 크기 조정과 스토브리그 배너의 슬라이드 통합을 앱에도 반영하도록 요청했다. 웹 `home-dashboard.tsx`는 매치·한줄평·이벤트 배너 슬라이드·광고를 `gap-4 sm:gap-5` 한 묶음으로 두고, 스토브리그를 `CelebrationBanner`의 `extraSlides`로 축하 카드 뒤에 붙인다. 섹션 간격은 `mt-8 sm:mt-10`, 인사이트는 `mt-8 lg:mt-10`, 캘린더 버튼은 `mt-2`다. `globals.css`는 640px 미만 `.hub-home`에서 섹션 제목 18px, 전체보기 링크 위아래 -8.5px로 제목 줄을 27px로 맞춘다. 배너 아랫줄 Paperozi는 `text-sm sm:text-base`다. 잠금 파일 `mobile/app/(tabs)/index.tsx`에는 상단 묶음 gap(640 미만 16, 이상 20), 스토브리그 슬라이드 전달과 640 이상 가운데 정렬 변형, 섹션·인사이트 간격과 캘린더 8px만 바꾸고 카드 구조·문구·순서는 유지한다. `home-celebration-carousel.tsx`는 `extraSlides`를 받고, `home-section-heading.tsx`·`home-news-section.tsx`·`home-loading-skeleton.tsx`는 같은 수치를 따른다. 앱 타입 검사·린트(기존 경고 2건, 오류 없음)와 Expo Web 390×844 다크에서 웹과 위치 일치를 확인했다. 라이트 캡처, 실기기와 1px 캡처 비교는 미실행이다.

- 2026-11-08: 사용자가 홈 첫 경기 섹션에서 끝난 경기를 예정 경기와 구분하도록 요청했다. 웹 `components/domain/home-match-card.tsx`는 `status === "completed"`일 때 카드 배경은 그대로 두고 내용(대회 메타, 팀·스코어, 예측 바)만 `opacity-60`으로 흐리게 한다(hover 시 100%는 앱에 없음). 잠금 파일 `mobile/app/(tabs)/index.tsx`의 `HomeMatchCard`에는 세 내용 행에 `opacity: 0.6` 스타일만 추가하고 카드 구조·배경·문구·간격은 유지한다. 앱 타입 검사·린트로 확인했고, 실기기와 390×844 캡처 비교는 미실행이다.

- 2026-11-08: 사용자가 태블릿 가로·세로에서 선수·챔피언 목록과 홈 슬라이드가 비거나 지나치게 커 보이는 문제의 수정을 요청했다. 앱은 웹의 모바일 값만 고정 복제하고 있었으므로 웹 원본의 반응형 기준을 그대로 옮긴다. 홈 매치 스와이퍼는 웹 `home-match-swiper.tsx`, POM·대회 메타·선수 빌드는 `home-pom-swiper.tsx`·`home-insights.tsx`의 `slidesPerView`·`spaceBetween`·window 폭 `breakpoints`를 `mobile/lib/swiper-layout.ts`로 계산한다. 잠금 파일 `mobile/app/(tabs)/index.tsx`에는 카드 폭·간격 계산식과 간격 전달만 바꾸고 카드 구조·문구·순서는 유지한다. 선수 목록은 웹 `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5`·간격 10px, 챔피언 목록은 웹 `repeat(auto-fill, minmax(clamp(3.5rem, 15vw, 4rem), 1fr))`와 `sm:` 이상 이미지 56px·세로 패딩 8px·행 간격 12px을 따른다. 390px 폭의 값은 기존과 같다. 웹 md 이상의 좌측 필터 사이드바는 옮기지 않고 기존 필터 시트를 유지한다. Expo Web 390·834·1194px에서 열 수와 카드 폭을 확인했고, iPad 실기기와 캡처 비교는 미실행이다.

- 2026-11-04: App Store 1.2 재심사 대응으로 사용자가 차단한 작성자의 글을 홈 최신글에서도 즉시 숨기도록 요청했다. 홈 API는 공개 CDN 캐시라 사용자별 차단을 반영할 수 없으므로, 잠금 파일 `mobile/app/(tabs)/index.tsx`의 `CommunitySection`에는 `useVisibleHomePosts` 연결 두 줄만 추가한다. 로그인 사용자만 `GET /api/mobile/v1/community/hidden-posts?ids=`로 차단 작성자 글 ID를 받아 제외하고, 차단 성공 시 `community`/`home` 캐시 무효화로 다시 불러온다. 레이아웃, 문구, 비로그인 동작과 홈 API 계약은 유지한다. iOS 로그인 약관 동의는 이후 첫 실행 동의(`ios-terms-gate.tsx`)로 옮겼다. 실기기 검증은 미실행이다.

- 2026-10-31: 사용자가 광고 유지, 화면 밖 광고 지연 로딩과 앱 전반 성능 점검을 요청했다. 잠금 `mobile/components/minion-screen.tsx`에는 기존 스크롤 및 콘텐츠 크기 이벤트의 광고 위치 확인 알림만 연결한다. 홈 지면, 헤더, 독바, clipping과 레이아웃은 유지한다. 같은 화면의 스크롤에서는 광고를 보존하고, 화면 이탈 및 앱 배경 전환에서는 네이티브 광고를 해제한다. 범위와 검증 결과는 `app-performance-2026-10-31.md`에 기록한다.

- 2026-10-29: 사용자 요청으로 iOS에서만 승부예측 메뉴와 참여 화면을 제외한다. 웹 원본 `components/layout/app-shell.tsx`의 `/predictions` 메뉴와 기존 앱 `mobile/app/(tabs)/predictions.tsx`의 참여 흐름은 웹 및 Android에서 유지한다. 잠금 파일 `mobile/components/minion-screen.tsx`는 iOS의 허브 메뉴에서 `/predictions` 항목만 제외하는 통합 변경으로 한정한다. iOS 전용 `predictions.ios.tsx`는 예측 데이터 조회 및 참여 컴포넌트를 불러오지 않고, 경로 또는 딥링크 접근 시 시스템 알림으로 미제공 사실을 안내한 뒤 확인을 누르면 홈으로 이동한다. 프로필 LP와 등급, 홈 및 경기 상세의 조회용 비율은 유지한다.
  검증: 앱 타입 검사 통과, 린트 오류 없음(기존 경고 2건). 설치된 Expo Router의 실제 경로 해석기로 iOS 전용 경로와 Android 및 웹의 기존 경로 선택을 확인했다. 플랫폼별 메뉴 필터, 시스템 알림 중복 방지, 확인 시 홈 이동 및 재진입을 모의 실행으로 검증했다. iPhone 및 Android 실기기, 라이트 및 다크 캡처 비교는 미실행이며 빌드와 배포는 실행하지 않았다.

- 2026-10-28 추가: 사용자가 광고 개수 불일치, 스크롤 시 소실 및 실패 동작의 전체 수정을 요청했다. 웹 `home-dashboard.tsx` 기준으로 잠금 홈 파일에 팀 채널 뒤와 빌드 뒤 광고를 추가해 3곳으로 맞춘다. 잠금 `minion-screen.tsx`의 일반 ScrollView에는 네이티브 광고 뷰의 화면 밖 분리를 방지하는 `removeClippedSubviews={false}`를 적용한다. 공용 배너는 100px 고정 지면의 inline adaptive 크기를 사용하고 별도 텍스트 라벨, 좌표 폴링과 투명도 제어를 제거한다. 상세 지면 및 검증은 `ad-banner-stability.md`를 따른다.

- 2026-10-28: 사용자 요청으로 모바일웹 광고 지면을 앱에 맞춘다. 잠금 파일 `mobile/components/minion-screen.tsx`에는 가상 목록의 콘텐츠 뒤 광고를 위한 선택적 `listFooter`만 추가한다. 선수 및 챔피언 목록에서 사용하며 기존 헤더, 독바와 일반 스크롤 경로는 유지한다. 팬톡 앞뒤, 일정 앞뒤, 챔피언 상세 앞뒤, 이적시장 앞뒤 및 대회 콘텐츠 뒤 광고는 웹 원본 AdSlot 위치를 따른다. Android 공용 배너의 화면 판정은 실제 광고 크기와 safe area로 계산한다. 실기기 광고 및 캡처 비교는 미실행이다.

- 2026-10-14: 사용자 요청으로 현재 웹의 이적시장과 홈 구성을 앱에 반영한다. 잠금 파일 `mobile/app/(tabs)/index.tsx`는 웹 `components/domain/home-dashboard.tsx`를 근거로 뉴스와 영상을 숨기고 스토브리그 배너, 대회 현황, 대회 메타와 선수 빌드를 같은 순서로 연결한다. `mobile/components/minion-screen.tsx`는 웹 `components/layout/app-shell.tsx`와 함께 이적시장 메뉴와 글자 너비에 따른 로컬 메뉴를 적용한다. 모바일 스토브리그 배너는 생일 배너의 36px 이미지, 12px 세로 패딩, 16px 가로 패딩, 16px/20px 줄 높이를 따르고 본문 14px은 이번 사용자 요청을 적용한다. 공개 이적시장 API는 웹 데이터 서비스를 재사용하고 순수 이적 계산은 contracts에 공유한다. 홈 API에는 웹 서비스가 만든 대회 요약과 메타/빌드를 추가하며 기존 v1 필드는 유지한다. 검증 결과와 미확인 실기기 조건은 `web-sync-2026-10-14.md`에 기록한다.

- 2026-10-10: 사용자 요청으로 주요 콘텐츠 화면에 AdMob 배너를 통합한다. 잠금 파일 `mobile/app/(tabs)/index.tsx`는 웹 `components/domain/home-dashboard.tsx`의 뉴스 아래 지면을 근거로 임시 광고 두 곳을 실제 배너 한 곳으로 교체한다. 홈 영상 아래 중복 지면은 제거한다. 실제 앱 광고는 웹 AdSense와 별도 네이티브 SDK를 사용한다. 팬톡 목록, 게시글 본문 뒤, 일정 목록 아래, 매치 세트 요약 뒤, 팀 다음 경기 뒤와 선수 시즌 요약 뒤에 화면당 한 지면을 배치한다. 요청은 Android의 포커스된 화면 및 광고 동의 허용 상태에서만 시작하며 키보드와 하단 조작 영역을 피한다. 웹과 iOS, Expo Go는 광고를 표시하지 않는다. 검증 및 남은 배포 조건은 `admob-integration.md`에 기록한다.

- 2026-09-19: 사용자 요청으로 테마 전환 중 연속 탭을 차단한다. 웹 `components/layout/app-shell.tsx`의 `toggleDarkMode`는 DOM 테마를 즉시 적용하지만 앱은 전체 테마 소비자의 렌더링과 네이티브 배경색 적용을 기다려야 한다. 잠금 파일 `mobile/providers/minion-shell-provider.tsx`에 즉시 재진입 방지와 전환 중 상태를 추가하고, `mobile/components/minion-screen.tsx`의 테마 버튼에 비활성·접근성 상태를 연결하는 통합 변경으로 한정한다. 기존 색상·아이콘·레이아웃·폰트와 저장 키는 유지한다. 앱 타입 검사·린트(기존 경고 2건, 오류 없음), 실제 콜백을 추출한 모의 실행의 연속 20회 입력·저장/배경색 대기·두 프레임 후 해제·실패 시 해제·언마운트 정리를 검증했다. 실기기 및 390×844 캡처 비교는 미실행이다.

- 2026-09-13: 사용자 요청으로 승부예측·대회 페이지에서 하단 독바의 매치 탭이 활성화되는 오류를 수정했다. 웹 원본 `components/layout/app-shell.tsx`의 `isGlobalNavActive`와 잠금 파일 `mobile/components/minion-dock.tsx`의 `isActive`에서 매치 활성 경로에 포함된 `/predictions`, `/tournaments`만 제외했다. 기존 일정·매치 상세 경로의 활성 상태와 독바 이동·레이아웃·타이포그래피는 유지했다. 웹·앱 활성 판정 함수 각각 10개 경로 검사, 양쪽 타입 검사, 웹 타이포그래피 검사·변경 파일 ESLint, 앱 lint(기존 경고 2건, 오류 없음)를 통과했다. 390×844 라이트·다크 웹 실행에서 승부예측·대회(리다이렉트 후 상세 경로 포함)는 비활성, 일정은 활성임을 확인했다. 앱 실기기 및 웹/앱 1px 캡처 비교는 미실행이다.

- 2026-09-13: 사용자가 성능 재검증에서 발견한 문제와 폰트 전달 방식의 수정을 요청해, 잠금 영역 `mobile/providers/minion-shell-provider.tsx`의 **Expo Web 폰트 등록만** 통합 변경한다. 웹 원본 `app/globals.css`와 Expo Web `mobile/app/+html.tsx`는 Pretendard/Paperozi CSS 글꼴을 사용하지만 기존 provider는 브라우저에서도 네이티브 별칭 TTF 5개를 등록해 preload와 별도 다운로드를 만들었다. 웹에서는 `useFonts`에 빈 맵을 전달하고, Android/iOS의 기존 `require` 폰트 맵·별칭·자산·스플래시 처리·테마 동작은 유지한다. 같은 Pretendard 버전의 문자 분할과 누락 문자 fallback을 웹과 Expo Web에 공유한다. 네이티브 폰트 config plugin은 추가하지 않는다. 검증 근거는 `artifacts/performance-fixes-2026-09-13/fonts`에 기록하며, 실기기 검증 여부는 완료 보고에서 별도로 명시한다.

- 2026-09-09: 사용자가 앱·웹 전반 성능 감사의 개선 실행을 승인해, 긴 선수·챔피언 목록의 네이티브 View 생성을 줄이는 통합 작업을 진행한다. 웹 원본은 `app/players/page.tsx`, `components/players/player-directory.tsx`, `app/champions/page.tsx`, `components/champions/champion-directory.tsx`의 동일 순서·필터·격자·상세 이동이다. 잠금 파일 `mobile/components/minion-screen.tsx`에는 이 두 목록에서만 사용하는 가상 행 스크롤 경로를 추가하고 기존 헤더·로컬 내비게이션·푸터·스크롤 이벤트 및 다른 화면의 ScrollView 경로는 유지한다. 통합 검증 결과는 `entry-performance.md`에 추가한다. 이후 사용자 요청에 따라 별도로 추가했던 네이티브 폰트 config plugin과 런타임 별칭 변경은 원복했다.

- 2026-08-22: 홈 최초 로딩을 공통 스피너형 placeholder에서 실제 홈 구조를 따르는 전용 skeleton으로 교체했다. 데이터가 준비된 뒤의 홈 레이아웃과 동작은 변경하지 않았으며, `mobile/app/(tabs)/index.tsx` 변경은 이 로딩 상태 연결 한 줄로 제한했다.
- 2026-08-29: 웹 전역·팀 로컬 내비게이션의 `/community` 표시명을 `팬톡`으로 변경한 것에 맞춰 앱 헤더의 허브·팀 로컬 내비게이션 라벨도 `팬톡`으로 통합했다. 허브 순서는 웹과 앱 모두 `메인 → 팬톡 → 승부예측 → 대회 → 선수 → 챔피언`으로 맞췄으며 경로, 레이아웃, 헤더 동작은 변경하지 않았다.
- 2026-08-31: 웹·앱 모바일 독바의 `뉴스` 자리를 `팬톡`으로 교체했다. 최애팀이 있으면 해당 팀의 `/fan/{team}/community`, 없으면 LCK `/community`로 이동하며, 뉴스는 허브 상단 로컬 내비게이션으로 옮겼다. 이 요청을 위해 잠금 파일 `mobile/components/minion-dock.tsx`와 `mobile/components/minion-screen.tsx`의 내비게이션 항목 및 활성 상태 판정만 통합 변경했다.
- 2026-08-31: 독바 변경 과정에서 함께 조정했던 내비게이션 타이포그래피는 기존 디자인으로 복원하고, 독바와 중복되는 허브 상단 `팬톡` 항목은 웹·앱에서 제거했다. 팀 팬페이지 내부의 로컬 `팬톡` 항목은 유지한다.
- 2026-09-04: Android 배포 빌드에서 헤더 프로필 진입 시 `router.navigate('/me')`가 기존 루트 스택을 되감는 과정에서 앱이 종료되는 문제를 피하도록, 웹 원본의 `/me` 링크 목적지는 유지하면서 앱 헤더의 로그인 사용자 프로필 이동만 `router.push('/me')`로 변경했다. 이미 `/me`에 있을 때는 중복 push하지 않는다.
- 2026-09-09: 사용자 요청으로 홈 최신글의 `news`, `analysis` 등 영문 말머리 노출을 수정했다. 웹 `components/domain/home-board-carousel.tsx`가 `lib/community/boards.ts`의 `boardLabel`로 한글을 표시하는 것에 맞춰, 잠금 파일 `mobile/app/(tabs)/index.tsx`의 오래된 `BOARD_LABELS`만 제거하고 앱 공용 `community-utils.ts`의 `boardLabel`을 연결했다. 변경 범위는 import와 말머리 변환식이며, API 계약·레이아웃·타이포그래피는 유지했다. 타입 검사와 린트(기존 경고 2건, 오류 없음), 허브 전체 7개 말머리 및 미등록 값 fallback의 웹 일치 검증을 통과했다. 390×844 라이트·다크의 웹/Expo Web 실행에서 동일한 실제 게시글 6개의 말머리와 13px 크기를 확인했다. iPhone·Android Expo Go 실기기 및 네이티브 1px 비교는 미실행이다.

위 파일은 일반 화면 작업에서 임의 수정하지 않는다. 변경이 꼭 필요하면 작업을 멈추고 변경 이유와 웹 근거를 기록한 뒤 별도 통합 작업으로 처리한다.

나머지 라우트 UI는 `RouteCanvas`만 표시하는 제로베이스 상태다. API 계약·클라이언트·캐시는 유지돼 있다.

## 공통 기술 경계

- Expo SDK 54 + React Native + Expo Router를 유지한다.
- 앱은 공개 조회를 `/api/mobile/v1/*`로 호출한다. Supabase 테이블을 화면에서 직접 조립하지 않는다.
- 서버 비밀키는 앱에 넣지 않는다.
- 웹 컴포넌트를 그대로 import하지 않는다. 구조·수치·상태 규칙을 React Native로 정확히 번역한다.
- 공용 컴포넌트가 필요하면 해당 기능 영역 내부에 먼저 두고, 여러 기능이 실제로 함께 사용할 때만 공용 경계로 분리한다.

## 키보드와 하단 입력 UI

- 키보드가 필요한 화면은 `mobile/components/keyboard-aware-view.tsx`의 `KeyboardAwareView`와 `mobile/hooks/use-keyboard-layout.ts`의 `useKeyboardLayout`만 사용한다.
- 공용 파일 밖에서 `KeyboardAvoidingView`, `Keyboard.addListener` 또는 키보드 높이 보정 로직을 직접 추가하지 않는다.
- 하단 입력창과 툴바의 safe area는 `useKeyboardLayout`이 반환하는 `bottomInset`을 사용한다. 키보드가 열리면 시스템 bottom inset을 다시 더하지 않는다.
- 키보드가 닫히면 회피 레이아웃을 비활성화해 최초 화면 높이로 복원한다. 키보드 열기·닫기를 3회 반복한 뒤 최초 위치와 같은지 Android와 iPhone에서 확인한다.
- 변경 후 모바일 타입 검사와 린트를 실행하고, 공용 키보드 처리 우회 여부와 위 실기기 반복 검증 조건을 확인한다.

## 변경 범위와 충돌 방지

1. 요청 범위 밖의 파일은 수정하지 않는다.
2. 공용 API/타입 변경이 필요하면 영향 범위와 변경 계약을 먼저 기록한다.
3. 한 커밋에는 한 화면 또는 한 묶음만 담는다.
4. 완료 화면의 웹/앱 라이트·다크 캡처와 차이 점검표를 함께 남긴다.
5. 병합 전 `npm.cmd --prefix mobile run typecheck`와 `npm.cmd --prefix mobile run lint`를 모두 통과한다.

## 완료 판정

기능 연결이나 번들 성공만으로 완료가 아니다. 다음을 모두 만족해야 한다.

- 웹과 정보·상태·상호작용이 동일함
- 웹 원본의 DOM/컴포넌트 계층, 상태·데이터 가공 로직, API 요청·응답 계약과 백엔드 동작이 앱 환경에 빠짐없이 대응됨
- 390×844 라이트·다크 비교에서 1px 기준 통과
- iPhone과 Android Expo Go에서 스크롤, safe area, 키보드, 뒤로가기 확인
- 로딩·빈 상태·오류 상태도 웹과 동일
- 잠금 파일 변경 없음

## 로딩 UX 기준

- 최초 데이터가 없을 때는 화면 전체를 빈 상태로 막지 않고 실제 콘텐츠의 크기와 순서를 따르는 skeleton을 표시한다.
- 캐시 데이터가 있으면 기존 콘텐츠를 즉시 유지하고 새 데이터는 백그라운드에서 갱신한다.
- 이미지와 영상은 데이터 화면을 막지 않으며, 정해진 크기의 placeholder 안에서 개별적으로 로드한다.
- skeleton은 실제 레이아웃과 같은 폭·높이를 사용해 콘텐츠 표시 시 레이아웃 점프가 발생하지 않아야 한다.
- 오류 상태와 재시도 동작은 skeleton과 분리한다.
