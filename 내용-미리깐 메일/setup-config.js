(function (root) {
  function isGoogleOAuthClientId(value) {
    return /^[A-Za-z0-9-]+\.apps\.googleusercontent\.com$/.test(value);
  }

  function createOAuthManifestSnippet(clientId) {
    if (!isGoogleOAuthClientId(clientId)) {
      throw new Error("Google OAuth 클라이언트 ID 형식이 올바르지 않습니다.");
    }

    return [
      '"oauth2": {',
      `  "client_id": "${clientId}",`,
      '  "scopes": [',
      '    "https://www.googleapis.com/auth/gmail.readonly"',
      '  ]',
      '},',
    ].join("\n");
  }

  function createConfiguredManifest(manifest, clientId) {
    const snippet = createOAuthManifestSnippet(clientId);
    const configuredManifest = JSON.parse(JSON.stringify(manifest));
    configuredManifest.oauth2 = {
      client_id: clientId,
      scopes: ["https://www.googleapis.com/auth/gmail.readonly"],
    };
    return { manifest: configuredManifest, snippet };
  }

  const api = {
    createConfiguredManifest,
    createOAuthManifestSnippet,
    isGoogleOAuthClientId,
  };
  root.SetupConfig = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(globalThis);
