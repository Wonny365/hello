/**
 * 보내기 전 필터 (PRD: 욕설, 전화번호·SNS 아이디·주소·실명 패턴 차단)
 *
 * 서버 액션에서 톡을 저장하기 직전에 실행한다. 학생에게는 어떤 종류의 말이 걸렸는지만 알려 주고,
 * 대신 고쳐 주지는 않는다. 책 속 문장에 흔한 말(예: "불이 꺼져", "허리띠를 졸라")은 막지 않도록
 * 뜻이 겹치는 낱말은 앞뒤 문맥 규칙으로만 잡는다. 예시 목록은 filter.test.ts에 있다.
 */

export type FilterCategory = "profanity" | "phone" | "sns" | "address" | "identity" | "custom";

export type FilterResult = { ok: true } | { ok: false; category: FilterCategory; message: string };

export const FILTER_MESSAGES: Record<FilterCategory, string> = {
  profanity: "친구에게 상처가 될 수 있는 말이 들어 있어요. 받는 친구는 어떤 기분일까요? 다른 말로 바꿔 보세요.",
  phone: "전화번호처럼 보이는 숫자가 있어요. 연락처는 톡에 쓰지 않기로 약속했어요.",
  sns: "SNS 아이디나 인터넷 주소는 보낼 수 없어요. 우리는 톡서실에서만 이야기해요.",
  address: "사는 곳을 알 수 있는 주소는 보낼 수 없어요.",
  identity: "진짜 이름이나 학교는 '가면 벗는 날'까지 비밀이에요.",
  custom: "선생님이 정한 금지어가 들어 있어요.",
};

/** 띄어쓰기·문장부호·숫자를 끼워 넣어 피하는 것을 막기 위해 한글/영문만 남긴 형태 */
function compact(text: string): string {
  return text.toLowerCase().replace(/[^a-z가-힣ㄱ-ㅎㅏ-ㅣ]/g, "");
}

// 다른 뜻으로 쓰일 일이 거의 없는 말: 띄어 쓰거나 기호를 섞어도 잡는다.
const PROFANITY_COMPACT = [
  "씨발", "씨빨", "씨바", "씨팔", "시발", "시빨", "쓰발", "쓰벌", "씹",
  "병신", "븅신", "빙신", "좆", "존나", "졸라게", "존니", "개새끼", "개새기", "개색",
  "개세끼", "새끼야", "지랄", "니애미", "느금", "니미럴", "애미뒤", "엠창",
  "엿먹", "미친놈", "미친년", "미친새", "또라이", "돌아이", "찐따", "썅", "닥쳐라", "뒤져라", "디져라",
  "ㅅㅂ", "ㅆㅂ", "ㅂㅅ", "ㅈㄴ", "ㅈㄹ", "ㅄ", "ㅗ",
  "fuck", "fuk", "shit", "bitch", "asshole",
];

// 책에서도 쓰이는 말과 겹치는 것: 문맥 규칙으로만 잡는다.
const PROFANITY_RAW: RegExp[] = [
  /닥쳐(?!\s*(오|올|온|왔|와|들|서|있))/, // "위험이 닥쳐오다"는 허용
  /꺼져(?!\s*(있|버|가|서|요|져|도|라도|갔|간|가는|가고))/, // "불이 꺼져 있었다"는 허용
  /(^|[^가-힣])등신(?!대)/, // "등신대"는 허용
  /(^|\s)병\s*신(\s|$|아|이|같)/,
  /f+\W*u+\W*c+\W*k/i,
];

const PHONE: RegExp[] = [
  /0\s*1\s*[016789][\s.\-·]*\d{3,4}[\s.\-·]*\d{4}/, // 휴대전화 (띄어쓰기·하이픈 포함)
  /0\d{1,2}[\s.\-·]+\d{3,4}[\s.\-·]+\d{4}/, // 지역번호 일반전화
  /(공|영)\s*(일|1)\s*(공|영|0)[\s\-]*([공영일이삼사오육륙칠팔구0-9][\s\-]*){7,8}/, // "공일공 일이삼사 ..."
];

const SNS: RegExp[] = [
  /(^|[^a-z0-9_.])@[a-z0-9_.]{2,}/i, // @아이디
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i, // 이메일
  /https?:\/\/|www\.|[a-z0-9-]+\.(com|net|kr|co|me|io|gg|tv|link|ly)\b/i, // 인터넷 주소
  /인스타|insta|ig\s*아이디|페북|페이스북|facebook|틱톡|tiktok|스냅챗|snapchat|디스코드|discord|트위터|twitter|스레드\s*아이디/i,
  /오픈\s*(채팅|톡|카톡)|오픈챗|카톡\s*(아이디|id|친추|추가|주소|해|하자|할래|있어|알려)|카카오\s*(아이디|id)|라인\s*아이디|디엠|\bdm\b|친추/i,
  /(아이디|계정|id)\s*(가|는|이|을|를)?\s*(뭐|알려|줘|좀|공유|있어|있니)/i,
  /유튜브\s*(채널|계정|아이디)|구독\s*해/,
];

const ADDRESS: RegExp[] = [
  /[가-힣0-9]+(로|길)\s*\d+\s*(번\s*길)?/, // 도로명 주소 "○○로 12"
  /\d+\s*동\s*\d+\s*호/, // "101동 1203호"
  /(아파트|빌라|오피스텔)\s*\d+\s*동/,
  /[가-힣]+(시|군|구)\s+[가-힣]+(동|읍|면|리)\s*\d+/, // "○○구 ○○동 12"
  /(우리\s*집|사는\s*곳|집)\s*주소|주소\s*(가|는|를|좀)?\s*(뭐|알려|줘)/,
];

const IDENTITY: RegExp[] = [
  /본명|실명|진짜\s*이름|실제\s*이름|원래\s*이름|real\s*name/i,
  /[가-힣]{1,8}(초등학교|중학교)/,
  /(무슨|어느|어떤|어디)\s*(초|학교)|학교\s*(이름|어디)|몇\s*학년\s*몇\s*반/,
  /전화\s*번호|전번|폰\s*번호|핸드폰\s*번호|번호\s*(좀|알려|줘|뭐야|교환)/,
];

function firstMatch(text: string, rules: RegExp[]) {
  return rules.some((r) => r.test(text));
}

export function checkMessage(text: string, bannedWords: string[] = []): FilterResult {
  const raw = text.normalize("NFC");
  const lower = raw.toLowerCase();
  const flat = compact(raw);
  const block = (category: FilterCategory): FilterResult => ({ ok: false, category, message: FILTER_MESSAGES[category] });

  if (PROFANITY_COMPACT.some((w) => flat.includes(w)) || firstMatch(lower, PROFANITY_RAW)) return block("profanity");
  if (firstMatch(raw, PHONE) || /\d{9,}/.test(raw.replace(/[\s.\-·()]/g, ""))) return block("phone");
  if (firstMatch(lower, SNS)) return block("sns");
  if (firstMatch(raw, ADDRESS)) return block("address");
  if (firstMatch(lower, IDENTITY)) return block("identity");

  const custom = bannedWords.map((w) => compact(w)).filter((w) => w.length > 0);
  if (custom.some((w) => flat.includes(w))) return block("custom");

  return { ok: true };
}

/** 금지어 입력란(쉼표·줄바꿈 구분)을 배열로 */
export function parseBannedWords(input: string): string[] {
  return [...new Set(input.split(/[,\n]/).map((w) => w.trim()).filter(Boolean))].slice(0, 200);
}
