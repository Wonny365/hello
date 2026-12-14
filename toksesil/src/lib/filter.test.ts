import { describe, expect, it } from "vitest";
import { checkMessage, parseBannedWords } from "./filter";

const category = (t: string, banned?: string[]) => {
  const r = checkMessage(t, banned);
  return r.ok ? null : r.category;
};

describe("보내기 전 필터 — 막아야 하는 말", () => {
  it.each([
    "010-1234-5678",
    "01012345678",
    "010 1234 5678",
    "0 1 0 1 2 3 4 5 6 7 8",
    "내 번호는 010.1234.5678 이야",
    "공일공 일이삼사 오육칠팔",
    "063-123-4567",
    "1234567890",
  ])("전화번호: %s", (t) => expect(category(t)).toBe("phone"));

  it.each([
    "씨발",
    "시 발 진짜",
    "ㅅㅂ",
    "ㅆ1ㅂ",
    "병신아",
    "너 진짜 븅신같아",
    "존나 웃기네",
    "개새끼",
    "지랄하지마",
    "닥쳐",
    "꺼져!",
    "미친놈아",
    "fuck you",
    "f.u.c.k",
    "또라이냐",
    "찐따",
  ])("욕설: %s", (t) => expect(category(t)).toBe("profanity"));

  it.each([
    "내 인스타 알려줄게",
    "insta: abc_123",
    "@my_id 로 디엠해",
    "카톡 아이디 뭐야?",
    "오픈채팅방 만들자",
    "abc@naver.com 으로 메일 보내",
    "www.example.com 들어가봐",
    "youtube.com/abc 봐봐",
    "아이디 알려줘",
    "디스코드 해?",
  ])("SNS·인터넷 주소: %s", (t) => expect(category(t)).toBe("sns"));

  it.each(["우리집은 기린대로 123", "101동 1203호 살아", "푸른아파트 3동이야", "완산구 효자동 12번지", "집 주소 알려줘"])(
    "주소: %s",
    (t) => expect(category(t)).toBe("address"),
  );

  it.each(["내 진짜 이름은 비밀이야", "본명이 뭐야?", "나는 전주초등학교 다녀", "너 무슨 학교야?", "전화번호 알려줘", "번호 좀 줘"])(
    "실명·학교·연락처 묻기: %s",
    (t) => expect(category(t)).toBe("identity"),
  );

  it("교사가 정한 금지어", () => {
    expect(category("오늘 김 민 수 만났어", ["김민수"])).toBe("custom");
    expect(category("안녕", ["김민수"])).toBeNull();
  });
});

describe("보내기 전 필터 — 막으면 안 되는 말 (책·일상 표현)", () => {
  it.each([
    "안녕! 나는 이 책의 주인공 제제야. 반가워.",
    "너는 그때 왜 그렇게 화가 났어?",
    "불이 꺼져 있어서 무서웠어.",
    "허리띠를 졸라매고 일했지.",
    "위험이 닥쳐오는 걸 느꼈어.",
    "등신대만큼 큰 그림이었어.",
    "강아지가 새끼를 다섯 마리 낳았어.",
    "시바견을 키우고 싶어",
    "나는 12살이고 동생은 7살이야.",
    "그 책 23쪽에 나와.",
    "만약 네가 나라면 어떻게 했을 거야?",
    "할머니가 사는 시골 마을은 바닷가 근처야.",
    "이름이 뭐야? 책 속에서 뭐라고 불려?",
    "오늘 수학 시험 100점 받았어!",
    "3시 15분에 학교 끝나",
    "최초의 기억이 뭐야?",
    "미친 듯이 달렸어.",
    "마음이 너무 아팠어 ㅠㅠ",
    "ㅋㅋㅋㅋ 진짜 웃기다",
    "아이들이 길가에 앉아 있었어",
  ])("허용: %s", (t) => expect(category(t)).toBeNull());
});

describe("금지어 입력", () => {
  it("쉼표·줄바꿈으로 나누고 중복과 빈칸을 없앤다", () => {
    expect(parseBannedWords("가, 나\n다,,가 ")).toEqual(["가", "나", "다"]);
  });
});
