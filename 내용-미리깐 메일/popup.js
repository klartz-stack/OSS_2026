const scanPreviewButton = document.getElementById("scan-preview-button");
const scanFullButton = document.getElementById("scan-full-button");
const statusElement = document.getElementById("status");
const resultsElement = document.getElementById("results");
const gmailApi = "https://gmail.googleapis.com/gmail/v1/users/me";
const maxMessages = 20;

function setStatus(message, isError) {
  statusElement.textContent = message;
  statusElement.classList.toggle("error", Boolean(isError));
}

function getActiveTab() {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
      } else if (!tabs[0] || !tabs[0].id) {
        reject(new Error("현재 탭을 찾을 수 없습니다."));
      } else {
        resolve(tabs[0]);
      }
    });
  });
}

function injectPreviewReader(tabId) {
  return new Promise((resolve, reject) => {
    chrome.scripting.executeScript(
      { target: { tabId }, files: ["scanner.js", "gmail-preview.js"] },
      () => {
        const error = chrome.runtime.lastError;
        if (error) {
          reject(new Error(error.message));
        } else {
          resolve();
        }
      },
    );
  });
}

function readVisiblePreviews(tabId) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, { type: "scan-visible-previews" }, (result) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
      } else if (!result || !Array.isArray(result.emails)) {
        reject(new Error("Gmail 미리보기 정보를 읽지 못했습니다."));
      } else {
        resolve(result);
      }
    });
  });
}

function getAccessToken() {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive: true }, (token) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
      } else if (!token) {
        reject(new Error("Google 인증 토큰을 받지 못했습니다."));
      } else {
        resolve(token);
      }
    });
  });
}

function requestGmailApiPermissions() {
  return new Promise((resolve, reject) => {
    chrome.permissions.request(
      {
        permissions: ["identity"],
        origins: ["https://gmail.googleapis.com/*"],
      },
      (granted) => {
        const error = chrome.runtime.lastError;
        if (error) {
          reject(new Error(error.message));
        } else if (!granted) {
          reject(new Error("Google API 권한을 허용하지 않아 검사를 시작하지 않았습니다."));
        } else {
          resolve();
        }
      },
    );
  });
}

async function gmailGet(path, token) {
  const response = await fetch(`${gmailApi}/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error && error.error.message
      ? error.error.message
      : `Gmail API 요청에 실패했습니다 (${response.status}).`);
  }
  return response.json();
}

function headerValue(headers, name) {
  const header = (headers || []).find(
    (item) => item.name.toLowerCase() === name.toLowerCase(),
  );
  return header ? header.value : "";
}

async function loadUnreadEmails(token) {
  const query = new URLSearchParams({
    q: "in:inbox is:unread",
    maxResults: String(maxMessages),
  });
  const list = await gmailGet(`messages?${query}`, token);
  const messages = list.messages || [];
  const emails = [];

  for (const message of messages) {
    const detail = await gmailGet(
      `messages/${encodeURIComponent(message.id)}?format=full`,
      token,
    );
    const headers = detail.payload ? detail.payload.headers : [];
    emails.push({
      sender: headerValue(headers, "From"),
      subject: headerValue(headers, "Subject") || "(제목 없음)",
      body: EmailScanner.extractBody(detail.payload || {}, detail.snippet),
      snippet: detail.snippet || "",
    });
  }

  return { emails, hasMore: Boolean(list.nextPageToken) };
}

function renderEmail(email) {
  const analysis = EmailScanner.analyzeEmail(email);
  const labels = {
    high: "위험 신호 많음",
    medium: "주의 신호 있음",
    low: "뚜렷한 신호 없음",
  };
  const article = document.createElement("article");
  article.className = `email-result ${analysis.level}`;

  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = `${labels[analysis.level]} · 점수 ${analysis.score}`;
  details.append(summary);

  const reasons = document.createElement("ul");
  reasons.className = "reasons";
  const displayedReasons = analysis.reasons.length > 0
    ? analysis.reasons
    : ["현재 규칙으로는 뚜렷한 의심 신호를 찾지 못했습니다."];
  for (const reason of displayedReasons) {
    const item = document.createElement("li");
    item.textContent = reason;
    reasons.append(item);
  }
  details.append(reasons);

  const sender = document.createElement("p");
  sender.className = "sender";
  sender.textContent = email.sender || "발신자 정보 없음";
  details.append(sender);

  const subject = document.createElement("p");
  subject.className = "subject";
  subject.textContent = email.subject;
  details.append(subject);

  if (email.snippet) {
    const snippet = document.createElement("p");
    snippet.className = "snippet";
    snippet.textContent = email.snippet;
    details.append(snippet);
  }

  article.append(details);
  resultsElement.append(article);
}

scanPreviewButton.addEventListener("click", async () => {
  scanPreviewButton.disabled = true;
  resultsElement.replaceChildren();
  setStatus("현재 탭의 Gmail 미리보기를 확인하고 있습니다.", false);

  try {
    const tab = await getActiveTab();
    if (!tab.url || !tab.url.startsWith("https://mail.google.com/")) {
      throw new Error("Gmail 받은편지함 탭을 열고 다시 시도하세요.");
    }
    await injectPreviewReader(tab.id);
    const { emails, unreadCount } = await readVisiblePreviews(tab.id);
    emails.forEach(renderEmail);
    if (emails.length === 0) {
      setStatus(
        unreadCount > 0
          ? "읽지 않은 메일은 찾았지만 미리보기 형식을 읽지 못했습니다. Gmail 화면이 변경되었을 수 있습니다."
          : "현재 화면에서 읽지 않은 메일 미리보기를 찾지 못했습니다.",
        false,
      );
    } else {
      setStatus(
        `${emails.length}개 미리보기를 검사했습니다. 현재 화면에 표시된 메일만 포함됩니다.`,
        false,
      );
    }
  } catch (error) {
    setStatus(`검사에 실패했습니다: ${error.message}`, true);
  } finally {
    scanPreviewButton.disabled = false;
  }
});

scanFullButton.addEventListener("click", async () => {
  resultsElement.replaceChildren();
  const manifest = chrome.runtime.getManifest();
  if (!manifest.oauth2 || !manifest.oauth2.client_id) {
    setStatus(
      "전체 본문 검사는 선택 기능입니다. 설정 도우미에서 Google API 설정을 완료하세요.",
      true,
    );
    return;
  }

  scanFullButton.disabled = true;
  setStatus("선택한 Google API 권한으로 읽지 않은 메일을 가져옵니다.", false);
  try {
    await requestGmailApiPermissions();
    const token = await getAccessToken();
    const { emails, hasMore } = await loadUnreadEmails(token);
    emails.forEach(renderEmail);
    if (emails.length === 0) {
      setStatus("검사할 읽지 않은 받은편지함 메일이 없습니다.", false);
    } else {
      const moreMessage = hasMore ? ` 최대 ${maxMessages}개까지만 표시합니다.` : "";
      setStatus(`${emails.length}개 메일 본문 검사를 마쳤습니다.${moreMessage}`, false);
    }
  } catch (error) {
    setStatus(`전체 본문 검사에 실패했습니다: ${error.message}`, true);
  } finally {
    scanFullButton.disabled = false;
  }
});
