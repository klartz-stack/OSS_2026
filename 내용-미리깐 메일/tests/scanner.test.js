const test = require("node:test");
const assert = require("node:assert/strict");
const { analyzeEmail, decodeBase64Url, extractBody, getUrls } = require("../scanner.js");

test("neutral email is not classified as high risk", () => {
  const result = analyzeEmail({
    sender: "team@example.com",
    subject: "회의 일정 안내",
    body: "다음 주 회의 일정을 공유합니다.",
  });

  assert.equal(result.level, "low");
  assert.deepEqual(result.reasons, []);
});

test("one urgency signal adds two points and is classified as caution", () => {
  const result = analyzeEmail({
    sender: "notice@example.com",
    subject: "긴급 계정 확인",
    body: "안내 내용을 확인해 주세요.",
  });

  assert.equal(result.score, 2);
  assert.equal(result.level, "medium");
  assert.equal(result.reasons.length, 1);
});

test("urgent credential request with a shortened link is flagged", () => {
  const result = analyzeEmail({
    sender: "Support <notice@example.com>",
    subject: "긴급: 계정 정지 예정",
    body: "즉시 비밀번호를 확인하세요 https://bit.ly/example",
  });

  assert.equal(result.level, "high");
  assert.equal(result.reasons.length, 4);
});

test("base64url MIME text is decoded as UTF-8", () => {
  const encoded = Buffer.from("인증번호", "utf8").toString("base64url");
  assert.equal(decodeBase64Url(encoded), "인증번호");
});

test("MIME extraction prefers plain text and skips attachments", () => {
  const payload = {
    mimeType: "multipart/mixed",
    parts: [
      {
        mimeType: "text/plain",
        body: { data: Buffer.from("일반 텍스트").toString("base64url") },
      },
      {
        mimeType: "text/plain",
        filename: "attached.txt",
        body: { data: Buffer.from("첨부 내용").toString("base64url") },
      },
    ],
  };

  assert.equal(extractBody(payload, "미리보기"), "일반 텍스트");
});

test("URL detection finds links in inspected content", () => {
  assert.deepEqual(getUrls("확인: https://example.com/path"), [
    "https://example.com/path",
  ]);
});
