import { localizedMetadata } from "@/i18n/server";
import { useCopy } from "@/components/use-copy";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import type { Metadata } from "next";

import { PolicyPage } from "@/components/policy/policy-page";
import { siteContactEmail } from "@/lib/site";

const PRIVACY_POLICY_EFFECTIVE_DATE = "2026년 11월 4일";

const metadata: Metadata = {
  title: "개인정보처리방침",
  description: "MINION 개인정보처리방침입니다.",
};

export function generateMetadata() {
  return localizedMetadata(metadata);
}

export default function PrivacyPage() {
  const copyText = useCopy();
  const email = siteContactEmail();

  return (
    <PolicyPage title="개인정보처리방침" description="MINION은 필요한 범위에서만 개인정보를 처리하고, 이용자의 권리를 존중합니다." effectiveDate={PRIVACY_POLICY_EFFECTIVE_DATE}>
      <section>
        <h2>{copyText("1. 처리하는 개인정보와 이용 목적")}</h2>

          <Table>
            <TableHeader><TableRow><TableHead>{copyText("구분")}</TableHead><TableHead>{copyText("처리 항목")}</TableHead><TableHead>{copyText("목적")}</TableHead></TableRow></TableHeader>
            <TableBody>
              <TableRow><TableCell>{copyText("회원가입·인증")}</TableCell><TableCell>{copyText("이메일 주소, 암호화된 비밀번호, 회원 식별자, 인증·세션 정보")}</TableCell><TableCell>{copyText("회원 식별, 로그인, 계정 보안, 문의 대응")}</TableCell></TableRow>
              <TableRow><TableCell>{copyText("소셜 로그인")}</TableCell><TableCell>{copyText("Apple, Google, Kakao, Naver에서 이용자 동의를 거쳐 전달받는 소셜 계정 식별자, 이메일 주소(Apple의 비공개 릴레이 주소 포함), 이름 또는 닉네임, 프로필 이미지")}</TableCell><TableCell>{copyText("회원가입과 로그인, 계정 연결, 탈퇴 시 연결 해지")}</TableCell></TableRow>
              <TableRow><TableCell>{copyText("프로필")}</TableCell><TableCell>{copyText("닉네임, 선택 입력한 프로필 이미지, LP·티어")}</TableCell><TableCell>{copyText("프로필 표시, 커뮤니티와 랭킹 기능 제공")}</TableCell></TableRow>
              <TableRow><TableCell>{copyText("서비스 활동")}</TableCell><TableCell>{copyText("게시글·댓글·업로드 이미지, 평가·투표·신고·예측·팔로우·출석 기록 및 관련 시각")}</TableCell><TableCell>{copyText("커뮤니티, 팬 평가, 승부예측, 개인화 기능과 부정 이용 방지")}</TableCell></TableRow>
              <TableRow><TableCell>{copyText("모바일 앱·알림")}</TableCell><TableCell>{copyText("앱 설치 식별자, 기기 운영체제, Expo push token, 알림 허용 상태와 알림 종류별 설정")}</TableCell><TableCell>{copyText("앱 요청 식별과 부정 이용 방지, 로그인 중계, 이용자가 선택한 푸시 알림 전송")}</TableCell></TableRow>
              <TableRow><TableCell>{copyText("자동 생성 정보")}</TableCell><TableCell>{copyText("IP 주소, 접속 기록, 브라우저·기기 정보, 쿠키 및 광고 식별 정보")}</TableCell><TableCell>{copyText("서비스 안정성, 보안, 오류 분석, 이용 통계 및 광고 제공")}</TableCell></TableRow>
              <TableRow><TableCell>{copyText("모바일 앱 광고")}</TableCell><TableCell>{copyText("Google AdMob SDK가 처리하는 IP 주소, 광고 식별자와 앱 설치 관련 식별자, 광고 상호작용 및 진단 정보")}</TableCell><TableCell>{copyText("광고 제공, 광고 성과 측정 및 부정 이용 방지")}</TableCell></TableRow>
              <TableRow><TableCell>{copyText("문의")}</TableCell><TableCell>{copyText("이메일 주소와 문의 내용, 첨부 자료")}</TableCell><TableCell>{copyText("문의 확인과 답변, 분쟁 처리")}</TableCell></TableRow>
            </TableBody>
          </Table>

        <p>{copyText("서비스는 만 14세 미만 아동을 대상으로 하지 않으며, 만 14세 미만 아동의 회원가입을 받지 않습니다.")}</p>
      </section>

      <section>
        <h2>{copyText("2. 처리 및 보유 기간")}</h2>
        <ul>
          <li>{copyText("회원·프로필·활동 기록: 회원 탈퇴 시까지. 다만 법령상 보존 의무, 분쟁 처리 또는 부정 이용 방지를 위해 필요한 정보는 해당 목적 달성 시까지 별도 보관할 수 있습니다.")}</li>
          <li>{copyText("게시글과 댓글: 이용자가 삭제하거나 운영자가 삭제할 때까지 보관할 수 있습니다. 탈퇴 시 작성자 식별 정보는 분리 또는 삭제되며, 공개된 콘텐츠는 서비스의 연속성과 다른 이용자와의 관계를 위해 익명 상태로 남을 수 있습니다.")}</li>
          <li>{copyText("업로드 이미지: 게시물 삭제, 회원 탈퇴 후 정리 또는 이용자의 삭제 요청 처리 시까지 보관합니다.")}</li>
          <li>{copyText("푸시 토큰: 로그아웃, 회원 탈퇴, 알림 토큰 만료 또는 이용자의 알림 철회 시까지 보관합니다. 앱 설치 식별자는 해당 설치에서 재발급되거나 부정 이용 방지 목적이 끝날 때까지 보관할 수 있습니다.")}</li>
          <li>{copyText("문의 기록: 답변 완료 후 3년 또는 분쟁 종료 시까지 보관할 수 있습니다.")}</li>
          <li>{copyText("접속·보안 기록: 수집일로부터 최대 1년을 원칙으로 하되, 보안 사고 조사에 필요한 경우 해당 조사 종료 시까지 보관할 수 있습니다.")}</li>
        </ul>
        <p>{copyText("보유 기간이 끝난 정보는 복구하기 어려운 방법으로 지체 없이 삭제합니다.")}</p>
      </section>

      <section>
        <h2>{copyText("3. 개인정보의 제3자 제공")}</h2>
        <p>{copyText("MINION은 이용자의 개인정보를 판매하지 않으며, 원칙적으로 제3자에게 제공하지 않습니다. 다만 이용자가 사전에 동의했거나 법령에 근거가 있는 경우, 생명·신체의 급박한 위험 보호 등 법이 허용하는 경우에는 예외로 합니다.")}</p>
      </section>

      <section>
        <h2>{copyText("4. 처리 위탁 및 국외 이전")}</h2>
        <p>{copyText("서비스 제공을 위해 다음 외부 서비스를 이용합니다. 외부 사업자는 각자의 개인정보처리방침과 계약에 따라 정보를 처리합니다.")}</p>

          <Table>
            <TableHeader><TableRow><TableHead>{copyText("사업자·서비스")}</TableHead><TableHead>{copyText("업무와 이전 항목")}</TableHead><TableHead>{copyText("이전 국가·시점·기간")}</TableHead></TableRow></TableHeader>
            <TableBody>
              <TableRow><TableCell>Supabase, Inc.</TableCell><TableCell>{copyText("회원 인증, 데이터베이스, 파일 저장. 회원·프로필·활동 정보와 인증 로그")}</TableCell><TableCell>{copyText("프로젝트 리전 일본(ap-northeast-1) 등 서비스 제공 국가 / 서비스 이용 시 네트워크 전송 / 탈퇴 또는 위탁 종료 시까지")}</TableCell></TableRow>
              <TableRow><TableCell>Vercel Inc.</TableCell><TableCell>{copyText("웹사이트 호스팅, 전송, 보안 로그. IP 주소, 요청 정보와 브라우저 정보")}</TableCell><TableCell>{copyText("미국 등 서비스 제공 국가 / 페이지 요청 시 / 계약 및 로그 보관 정책에 따른 기간")}</TableCell></TableRow>
              <TableRow><TableCell>Expo(650 Industries, Inc.), Apple Inc., Google LLC</TableCell><TableCell>{copyText("모바일 푸시 알림 전송. 푸시 토큰, 기기 운영체제와 알림 제목·내용·이동 경로")}</TableCell><TableCell>{copyText("미국 등 각 사업자가 처리하는 국가 / 이용자가 푸시 알림을 허용하고 알림을 전송할 때 / 알림 전송 및 각 사업자 정책에 따른 기간")}</TableCell></TableRow>
              <TableRow><TableCell>Google LLC</TableCell><TableCell>{copyText("YouTube 임베드, 웹 AdSense 및 모바일 앱 AdMob 광고 제공과 측정. 쿠키, IP 주소, 기기 및 광고 식별 정보, 광고 상호작용과 진단 정보")}</TableCell><TableCell>{copyText("미국 등 Google이 처리하는 국가 / 콘텐츠 및 광고 SDK 로드 시 / Google 정책에 따른 기간")}</TableCell></TableRow>
              <TableRow><TableCell>OpenAI, L.L.C.</TableCell><TableCell>{copyText("커뮤니티 게시글·댓글의 유해 콘텐츠 자동 검수. 검수 대상 글의 제목과 본문(작성자 닉네임, 이메일 등 계정 정보는 전송하지 않음)")}</TableCell><TableCell>{copyText("미국 / 게시글·댓글 작성 및 수정 시 / OpenAI API 정책에 따른 기간(서비스 개선 학습에 사용되지 않으며 오남용 모니터링을 위해 최대 30일 보관)")}</TableCell></TableRow>
              <TableRow><TableCell>Apple Inc., Google LLC, Kakao Corp., NAVER Corp.</TableCell><TableCell>{copyText("소셜 로그인 인증. 로그인 요청과 인증 결과, 소셜 계정 식별자와 이용자가 동의한 프로필 정보")}</TableCell><TableCell>{copyText("미국·대한민국 등 각 사업자가 처리하는 국가 / 소셜 로그인 및 탈퇴 시 / 각 사업자 정책에 따른 기간")}</TableCell></TableRow>
              <TableRow><TableCell>Meta Platforms, Inc.</TableCell><TableCell>{copyText("Instagram 임베드 제공. 쿠키, IP 주소, 기기·이용 정보")}</TableCell><TableCell>{copyText("미국 등 Meta가 처리하는 국가 / 임베드 로드 시 / Meta 정책에 따른 기간")}</TableCell></TableRow>
            </TableBody>
          </Table>

        <p>{copyText("국외 이전을 원하지 않는 경우 외부 임베드가 포함된 페이지 이용을 중단하거나 브라우저에서 제3자 쿠키를 차단할 수 있습니다. 회원 인증·저장 인프라 이전을 거부하면 회원 기능 이용이 어려울 수 있습니다.")}</p>
      </section>

      <section>
        <h2>{copyText("5. 쿠키·광고 및 선택권")}</h2>
        <p>{copyText("로그인 상태 유지에 필요한 인증 쿠키를 사용하며, 테마 설정은 브라우저 로컬 저장소에 보관합니다. Google AdSense가 활성화되면 Google과 그 파트너가 이전 방문 기록 등에 기반한 광고를 제공하기 위해 쿠키 또는 유사 기술을 사용할 수 있습니다.")}</p>
        <ul>
          <li>{copyText("Google 광고 설정:")} <a href="https://adssettings.google.com/" target="_blank" rel="noreferrer">{copyText("맞춤 광고 관리")}</a></li>
          <li>{copyText("브라우저 설정: 쿠키 저장 거부 또는 기존 쿠키 삭제")}</li>
          <li>{copyText("유럽경제지역·영국·스위스 이용자: Google의 인증된 동의 관리 화면에서 광고 목적별 동의 선택")}</li>
        </ul>
        <p>{copyText("필수 쿠키를 차단하면 로그인 등 일부 기능이 정상 동작하지 않을 수 있습니다.")}</p>
        <p>{copyText("Android 앱은 Google AdMob을 통해 비맞춤 광고를 요청합니다. 비맞춤 광고에도 광고 제공과 측정, 부정 이용 방지를 위한 기기 정보가 처리될 수 있습니다. 동의가 필요한 지역에서는 광고 요청 전에 Google 동의 화면을 표시하며, 동의 설정 변경이 필요한 경우 앱 하단의 광고 개인정보 설정에서 선택을 변경할 수 있습니다. Android 시스템의 광고 설정에서 광고 식별자를 재설정하거나 삭제할 수 있습니다.")}</p>
        <p>{copyText("모바일 푸시 알림은 이용자가 기기에서 직접 허용한 경우에만 전송합니다. 앱의 알림 설정에서 종류별 수신 여부를 바꾸고, 기기 시스템 설정에서 푸시 알림 권한을 언제든 철회할 수 있습니다.")}</p>
      </section>

      <section>
        <h2>{copyText("6. 이용자의 권리와 행사 방법")}</h2>
        <p>{copyText("이용자는 자신의 개인정보에 대한 열람, 정정, 삭제, 처리 정지, 동의 철회 및 회원 탈퇴를 요청할 수 있습니다. 프로필 정보는 로그인 후 직접 수정할 수 있고, 회원 탈퇴는 웹 또는 앱의 내 정보 > 회원 탈퇴에서 직접 진행할 수 있습니다. 탈퇴하면 계정 정보가 즉시 삭제됩니다. 그 밖의 요청은")} <a href={`mailto:${email}`}>{email}</a>{copyText("로 보내주세요. 본인 확인 후 관계 법령이 정한 기간 안에 처리합니다.")}</p>
      </section>

      <section>
        <h2>{copyText("7. 안전성 확보 조치")}</h2>
        <p>{copyText("접근 권한 제한, 인증 기반 접근 통제, 전송 구간 암호화, 비밀번호의 인증 제공자 내 암호화 처리, 데이터베이스 행 수준 보안, 업로드 파일 형식·용량 제한과 접속 기록 점검 등 합리적인 보호조치를 시행합니다.")}</p>
      </section>

      <section>
        <h2>{copyText("8. 개인정보 보호 문의")}</h2>
        <p>{copyText("개인정보 보호책임자: MINION 운영자")}<br />{copyText("이메일:")} <a href={`mailto:${email}`}>{email}</a></p>
        <p>{copyText("개인정보 침해에 대한 상담이 필요한 경우 개인정보침해신고센터(국번 없이 118), 개인정보분쟁조정위원회(1833-6972), 경찰청(182) 등 관계 기관에 도움을 요청할 수 있습니다.")}</p>
      </section>

      <section>
        <h2>{copyText("9. 방침 변경")}</h2>
        <p>{copyText("법령, 서비스 또는 외부 사업자 변경에 따라 이 방침을 수정할 수 있습니다. 중요한 변경은 시행 전에 서비스 내 공지하며, 이전 버전은 요청 시 확인할 수 있도록 관리합니다.")}</p>
      </section>
    </PolicyPage>
  );
}
