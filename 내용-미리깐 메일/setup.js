const extensionIdElement = document.getElementById("extension-id");
const clientIdInput = document.getElementById("client-id");
const snippetElement = document.getElementById("manifest-snippet");
const statusElement = document.getElementById("status");
const copySnippetButton = document.getElementById("copy-snippet");

extensionIdElement.textContent = chrome.runtime.id;

const existingClientId = chrome.runtime.getManifest().oauth2?.client_id;
if (existingClientId) {
  clientIdInput.value = existingClientId;
  statusElement.textContent = "manifest.json에 OAuth 설정이 감지되었습니다.";
}

async function copyText(text, successMessage) {
  try {
    await navigator.clipboard.writeText(text);
    statusElement.textContent = successMessage;
    statusElement.classList.remove("error");
  } catch (error) {
    statusElement.textContent = `복사하지 못했습니다. 직접 선택해 복사하세요. (${error.message})`;
    statusElement.classList.add("error");
  }
}

document.getElementById("copy-id").addEventListener("click", () => {
  copyText(chrome.runtime.id, "확장 프로그램 ID를 복사했습니다.");
});

document.getElementById("generate-snippet").addEventListener("click", () => {
  const clientId = clientIdInput.value.trim();
  try {
    const configured = SetupConfig.createConfiguredManifest(
      chrome.runtime.getManifest(),
      clientId,
    );
    snippetElement.value = configured.snippet;
    copySnippetButton.disabled = false;
    const blob = new Blob(
      [`${JSON.stringify(configured.manifest, null, 2)}\n`],
      { type: "application/json" },
    );
    const downloadUrl = URL.createObjectURL(blob);
    const downloadLink = document.createElement("a");
    downloadLink.href = downloadUrl;
    downloadLink.download = "manifest.json";
    downloadLink.click();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    statusElement.textContent =
      "설정된 manifest.json을 다운로드했습니다. 안내에 따라 확장 폴더의 파일을 교체하세요.";
    statusElement.classList.remove("error");
  } catch (error) {
    snippetElement.value = "";
    copySnippetButton.disabled = true;
    statusElement.textContent = error.message;
    statusElement.classList.add("error");
  }
});

copySnippetButton.addEventListener("click", () => {
  if (snippetElement.value) {
    copyText(snippetElement.value, "OAuth 설정 코드를 복사했습니다.");
  }
});
