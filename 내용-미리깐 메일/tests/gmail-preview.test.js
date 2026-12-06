const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function loadPreviewReader(rows) {
  let messageListener;
  const context = {
    window: {},
    document: {
      querySelectorAll: () => rows,
    },
    chrome: {
      runtime: {
        onMessage: {
          addListener: (listener) => {
            messageListener = listener;
          },
        },
      },
    },
  };
  const source = fs.readFileSync(
    require.resolve("../gmail-preview.js"),
    "utf8",
  );
  vm.runInNewContext(source, context);
  return (message) => new Promise((resolve) => {
    messageListener(message, {}, resolve);
  });
}

function makeRow({ unread, sender, address, subject, snippet }) {
  return {
    classList: {
      contains: (className) => className === "zE" && unread,
    },
    getAttribute: () => "",
    querySelector: (selector) => {
      const values = {
        "[email]": { textContent: sender, getAttribute: () => address },
        ".bog": { textContent: subject },
        ".y2": { textContent: snippet },
      };
      return values[selector] || null;
    },
  };
}

test("extracts only unread rows and returns their visible preview", async () => {
  const respond = loadPreviewReader([
    makeRow({
      unread: true,
      sender: "Support",
      address: "notice@example.com",
      subject: "계정 확인",
      snippet: "즉시 비밀번호를 확인하세요",
    }),
    makeRow({
      unread: false,
      sender: "Friend",
      address: "friend@example.com",
      subject: "안녕하세요",
      snippet: "읽은 메일은 제외됩니다",
    }),
  ]);

  const result = await respond({ type: "scan-visible-previews" });
  assert.equal(result.unreadCount, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(result.emails)), [
    {
      sender: "Support <notice@example.com>",
      subject: "계정 확인",
      body: "즉시 비밀번호를 확인하세요",
      snippet: "즉시 비밀번호를 확인하세요",
    },
  ]);
});
