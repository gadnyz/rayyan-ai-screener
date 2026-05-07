function extractTitle() {
  return document.querySelector('[data-testid="decisions-bar"] h2 p')?.innerText?.trim() || "";
}

function extractAbstract() {
  const rawAbstract = [...document.querySelectorAll("*")]
    .find((el) => el.innerText?.trim().startsWith("Abstract"))
    ?.innerText
    ?.trim();

  return rawAbstract
    ?.replace(/^Abstract:\s*/i, "")
    ?.split("Publication Types:")[0]
    ?.trim() || "";
}

function extractCurrentArticle() {
  return {
    title: extractTitle(),
    abstract: extractAbstract()
  };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "EXTRACT_CURRENT_ARTICLE") {
    return false;
  }

  try {
    sendResponse({ ok: true, article: extractCurrentArticle() });
  } catch (error) {
    sendResponse({
      ok: false,
      error: error instanceof Error ? error.message : "Unable to extract article."
    });
  }

  return true;
});
