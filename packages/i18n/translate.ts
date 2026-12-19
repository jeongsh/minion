// Stored notifications and server actions can arrive already formatted in Korean.
// Match only complete system messages. Never scan the contents of posts or comments.
const formattedMessages: [RegExp, string][] = [
  [/^(.+) 예측 적중$/, "{0} 예측 적중"],
  [/^(.+) 예측 환급$/, "{0} 예측 환급"],
  [/^(.+) 예측 결과$/, "{0} 예측 결과"],
  [/^(.+) 승리를 맞혀 ([\d,]+ LP)를 받았어요\.$/, "{0} 승리를 맞혀 {1}를 받았어요."],
  [/^적중한 사람이 없어 ([\d,]+ LP)를 돌려받았어요\.$/, "적중한 사람이 없어 {0}를 돌려받았어요."],
  [/^(.+) 승리 예측이 빗나갔어요\.$/, "{0} 승리 예측이 빗나갔어요."],
  [/^(.+) (\d+)세트 평가 시작$/, "{0} {1}세트 평가 시작"],
  [/^(.+) 지금 시작합니다\.$/, "{0} 지금 시작합니다."],
  [/^(\d+)세트 평가가 열렸어요$/, "{0}세트 평가가 열렸어요"],
  [/^(\d+)세트$/, "{0}세트"],
  [/^비난양파는 (\d+)자까지만 남길 수 있어요\.$/, "비난양파는 {0}자까지만 남길 수 있어요."],
  [/^미니콘 패키지 (\d+)개를 사용할 수 있게 설정했습니다\.$/, "미니콘 패키지 {0}개를 사용할 수 있게 설정했습니다."],
  [/^미니콘은 (\d+)~(\d+)개를 등록해야 합니다\.$/, "미니콘은 {0}~{1}개를 등록해야 합니다."],
  [/^(.{1,60}) 미니콘 (\d+)개가 검토 대기열에 등록되었습니다\.$/, "{0} 미니콘 {1}개가 검토 대기열에 등록되었습니다."],
  [/^미니콘 (\d+)$/, "미니콘 {0}"],
  [/^서버 응답을 처리하지 못했습니다\. \(HTTP (\d+)\)$/, "서버 응답을 처리하지 못했습니다. (HTTP {0})"],
  [/^동영상은 (\d+)MB 이하만 첨부할 수 있습니다\.$/, "동영상은 {0}MB 이하만 첨부할 수 있습니다."],
];

type Messages = { has: (key: string) => boolean; raw: (key: string) => unknown };

export function translateCopy(messages: Messages, source: string, values?: readonly unknown[]) {
  const fallback = source.replace(/^(?:champion|game):/, "");
  if (!/[ㄱ-ㅎㅏ-ㅣ가-힣]/.test(source)) return fallback;
  let key = source.replaceAll(".", "．");
  if (!messages.has(key) && !values) {
    for (const [pattern, template] of formattedMessages) {
      const match = source.match(pattern);
      if (match) {
        key = template.replaceAll(".", "．");
        values = match.slice(1);
        break;
      }
    }
  }
  const message = messages.has(key) ? messages.raw(key) : fallback;
  if (typeof message !== "string") return fallback;
  return values ? message.replace(/\{(\d+)\}/g, (match, index) => String(values[Number(index)] ?? match)) : message;
}
