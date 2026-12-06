const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createConfiguredManifest,
  createOAuthManifestSnippet,
  isGoogleOAuthClientId,
} = require("../setup-config.js");

test("accepts a Google OAuth client ID and creates manifest configuration", () => {
  const clientId = "123456789-example.apps.googleusercontent.com";

  assert.equal(isGoogleOAuthClientId(clientId), true);
  assert.equal(
    createOAuthManifestSnippet(clientId),
    [
      '"oauth2": {',
      `  "client_id": "${clientId}",`,
      '  "scopes": [',
      '    "https://www.googleapis.com/auth/gmail.readonly"',
      '  ]',
      '},',
    ].join("\n"),
  );
});

test("adds OAuth settings to a copy of the manifest without changing other fields", () => {
  const manifest = {
    manifest_version: 3,
    name: "내용-미리깐 메일",
    action: { default_popup: "popup.html" },
  };
  const clientId = "123456789-example.apps.googleusercontent.com";
  const result = createConfiguredManifest(manifest, clientId);

  assert.equal(manifest.oauth2, undefined);
  assert.equal(result.manifest.name, manifest.name);
  assert.deepEqual(result.manifest.action, manifest.action);
  assert.equal(result.manifest.oauth2.client_id, clientId);
  assert.deepEqual(result.manifest.oauth2.scopes, [
    "https://www.googleapis.com/auth/gmail.readonly",
  ]);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(result.manifest)));
});

test("rejects malformed or empty client IDs", () => {
  assert.equal(isGoogleOAuthClientId("not-a-client-id"), false);
  assert.throws(() => createOAuthManifestSnippet(""), /클라이언트 ID 형식/);
});
