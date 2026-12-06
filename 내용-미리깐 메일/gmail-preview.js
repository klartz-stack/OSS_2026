(function () {
  const sentinel = "__mailPreviewScannerInstalled";
  if (window[sentinel]) {
    return;
  }
  window[sentinel] = true;

  function isUnread(row) {
    const label = row.getAttribute("aria-label") || "";
    return row.classList.contains("zE") || /unread|읽지\s*않음/i.test(label);
  }

  function textOf(element) {
    return element ? element.textContent.replace(/\s+/g, " ").trim() : "";
  }

  function readPreviews() {
    const rows = Array.from(document.querySelectorAll("tr.zA")).filter(isUnread);
    const emails = [];

    for (const row of rows) {
      const senderElement = row.querySelector("[email]");
      const subjectElement = row.querySelector(".bog");
      const snippetElement = row.querySelector(".y2");
      const emailAddress = senderElement
        ? senderElement.getAttribute("email") || ""
        : "";
      const senderName = textOf(senderElement);
      const sender = emailAddress && senderName
        ? `${senderName} <${emailAddress}>`
        : emailAddress || senderName;
      const subject = textOf(subjectElement);
      const snippet = textOf(snippetElement);

      if (!subject && !snippet) {
        continue;
      }
      emails.push({
        sender,
        subject: subject || "(제목 미리보기 없음)",
        body: snippet,
        snippet,
      });
    }

    return { emails, unreadCount: rows.length };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === "scan-visible-previews") {
      sendResponse(readPreviews());
    }
  });
})();
