(function (root) {
  const urgencyPattern =
    /긴급|즉시|지금\s*확인|계정.{0,12}(?:정지|차단|잠금)|24\s*시간|urgent|immediately|account.{0,20}(?:suspend|locked|disable)|act\s+now/i;
  const sensitiveInfoPattern =
    /비밀번호|인증\s*번호|인증번호|보안\s*코드|카드\s*정보|계좌\s*정보|개인\s*정보|password|one[- ]time\s+passcode|security\s+code|credit\s+card|bank\s+account|verify\s+(?:your\s+)?(?:identity|account)/i;
  const urlPattern = /https?:\/\/[^\s<>"')\]]+/gi;
  const shortenerPattern =
    /^(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|cutt\.ly|ow\.ly|buff\.ly)$/i;

  function getUrls(text) {
    return text.match(urlPattern) || [];
  }

  function hasSuspiciousUrl(url) {
    try {
      const hostname = new URL(url).hostname;
      return (
        hostname.startsWith("xn--") ||
        shortenerPattern.test(hostname) ||
        /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)
      );
    } catch {
      return false;
    }
  }

  function analyzeEmail(email) {
    const text = [email.sender, email.subject, email.body].join("\n");
    const urls = getUrls(text);
    const reasons = [];
    let score = 0;

    if (urgencyPattern.test(text)) {
      score += 2;
      reasons.push("긴급한 조치나 계정 정지를 암시하는 표현이 있습니다.");
    }
    if (sensitiveInfoPattern.test(text)) {
      score += 2;
      reasons.push("비밀번호·인증번호 등 민감한 정보를 요구하는 표현이 있습니다.");
    }
    if (urls.length > 0) {
      score += 1;
      reasons.push(`메일에 링크가 ${urls.length}개 포함되어 있습니다.`);
    }
    if (urls.some(hasSuspiciousUrl)) {
      score += 3;
      reasons.push("단축 주소, IP 주소 또는 퓨니코드 도메인 링크가 포함되어 있습니다.");
    }

    const level = score >= 4 ? "high" : score >= 2 ? "medium" : "low";
    return { level, score, reasons };
  }

  function decodeBase64Url(value) {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function htmlToText(html) {
    const withoutHiddenContent = html
      .replace(/<(script|style|head|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<(?:br|\/(?:p|div|li|tr|h[1-6]))(?=\s|>)[^>]*>/gi, "\n")
      .replace(/<[^>]*>/g, " ");
    return new DOMParser()
      .parseFromString(withoutHiddenContent, "text/html")
      .body.textContent.replace(/\s+/g, " ")
      .trim();
  }

  function collectTextParts(part, collected) {
    if (part.filename) {
      return;
    }

    if (part.mimeType === "text/plain" && part.body && part.body.data) {
      collected.plain.push(decodeBase64Url(part.body.data));
    } else if (part.mimeType === "text/html" && part.body && part.body.data) {
      collected.html.push(decodeBase64Url(part.body.data));
    }

    for (const child of part.parts || []) {
      collectTextParts(child, collected);
    }
  }

  function extractBody(payload, fallbackSnippet) {
    const collected = { plain: [], html: [] };
    collectTextParts(payload, collected);
    if (collected.plain.length > 0) {
      return collected.plain.join("\n");
    }
    if (collected.html.length > 0) {
      return collected.html.map(htmlToText).join("\n");
    }
    return fallbackSnippet || "";
  }

  const api = { analyzeEmail, decodeBase64Url, extractBody, getUrls };
  root.EmailScanner = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(globalThis);
