const DEFAULTS = {
  provider: "gemini",
  apiKey: "",
  model: "gemini-flash-latest",
  inclusionCriteria: [
    "Empirical studies reporting original model development and/or evaluation",
    "Experimental, observational, or retrospective studies using real health data",
    "Studies providing quantitative performance evaluation, e.g. AUROC, accuracy, C-index, RMSE",
    "Journal articles and peer-reviewed conference papers",
    "Published in English"
  ].join("\n"),
  exclusionCriteria: [
    "Narrative reviews, systematic reviews, meta-analyses",
    "Surveys, tutorials, perspectives, editorials, commentaries",
    "Conceptual frameworks or architecture proposals without empirical evaluation",
    "Simulation-only or synthetic-data-only studies",
    "Published in a language different from English"
  ].join("\n")
};

const DEFAULT_MODELS = {
  gemini: "gemini-flash-latest",
  openai: "gpt-4.1-mini"
};

const elements = {
  provider: document.getElementById("provider"),
  apiKey: document.getElementById("api-key"),
  model: document.getElementById("model"),
  inclusionCriteria: document.getElementById("inclusion-criteria"),
  exclusionCriteria: document.getElementById("exclusion-criteria"),
  saveSettings: document.getElementById("save-settings"),
  analyzeCurrentArticle: document.getElementById("analyze-current-article"),
  status: document.getElementById("status"),
  result: document.getElementById("result"),
  resultTitle: document.getElementById("result-title"),
  resultDecision: document.getElementById("result-decision"),
  resultReason: document.getElementById("result-reason")
};

document.addEventListener("DOMContentLoaded", initializePopup);
elements.provider.addEventListener("change", handleProviderChange);
elements.saveSettings.addEventListener("click", saveSettings);
elements.analyzeCurrentArticle.addEventListener("click", analyzeCurrentArticle);

async function initializePopup() {
  const settings = await loadSettings();
  renderSettings(settings);
  setStatus("");
}

async function loadSettings() {
  const stored = await chrome.storage.local.get(DEFAULTS);
  return {
    provider: stored.provider || DEFAULTS.provider,
    apiKey: stored.apiKey || "",
    model: stored.model || DEFAULT_MODELS[stored.provider] || DEFAULTS.model,
    inclusionCriteria: stored.inclusionCriteria || DEFAULTS.inclusionCriteria,
    exclusionCriteria: stored.exclusionCriteria || DEFAULTS.exclusionCriteria
  };
}

function renderSettings(settings) {
  elements.provider.value = settings.provider;
  elements.apiKey.value = settings.apiKey;
  elements.model.value = settings.model;
  elements.inclusionCriteria.value = settings.inclusionCriteria;
  elements.exclusionCriteria.value = settings.exclusionCriteria;
}

function getSettingsFromForm() {
  const provider = elements.provider.value;

  return {
    provider,
    apiKey: elements.apiKey.value.trim(),
    model: elements.model.value.trim() || DEFAULT_MODELS[provider],
    inclusionCriteria: elements.inclusionCriteria.value.trim(),
    exclusionCriteria: elements.exclusionCriteria.value.trim()
  };
}

function handleProviderChange() {
  const provider = elements.provider.value;
  elements.model.value = DEFAULT_MODELS[provider];
}

async function saveSettings() {
  const settings = getSettingsFromForm();
  await chrome.storage.local.set(settings);
  setStatus("Settings saved.", "success");
}

async function analyzeCurrentArticle() {
  hideResult();
  setBusy(true);
  setStatus("Preparing analysis...");

  try {
    const settings = getSettingsFromForm();
    validateSettings(settings);

    const tab = await getActiveTab();
    validateRayyanTab(tab);

    setStatus("Extracting article from Rayyan...");
    const article = await extractArticleFromTab(tab.id);
    validateArticle(article);

    setStatus("Sending article to AI provider...");
    const rawText = await callAiProvider(settings, article);

    setStatus("Reading AI response...");
    const decision = parseAiDecision(rawText);
    renderResult(article, decision);
    setStatus("Analysis complete.", "success");
  } catch (error) {
    setStatus(getReadableError(error), "error");
  } finally {
    setBusy(false);
  }
}

function validateSettings(settings) {
  if (!settings.apiKey) {
    throw new Error("Please enter an API key before analyzing.");
  }

  if (!settings.inclusionCriteria) {
    throw new Error("Please enter inclusion criteria.");
  }

  if (!settings.exclusionCriteria) {
    throw new Error("Please enter exclusion criteria.");
  }
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    throw new Error("No active tab found.");
  }

  return tab;
}

function validateRayyanTab(tab) {
  if (!tab.url?.startsWith("https://new.rayyan.ai/")) {
    throw new Error("Open an article in Rayyan first, then run the analysis.");
  }
}

async function extractArticleFromTab(tabId) {
  try {
    const response = await chrome.tabs.sendMessage(tabId, {
      type: "EXTRACT_CURRENT_ARTICLE"
    });

    if (!response?.ok) {
      throw new Error(response?.error || "Rayyan article extraction failed.");
    }

    return response.article;
  } catch (error) {
    throw new Error(
      "Could not read the Rayyan page. Refresh Rayyan, open an article, and try again."
    );
  }
}

function validateArticle(article) {
  if (!article?.title) {
    throw new Error("Article title was not found on the Rayyan page.");
  }

  if (!article?.abstract) {
    throw new Error("Article abstract was not found on the Rayyan page.");
  }
}

function buildPrompt(settings, article) {
  return `You are screening articles for a systematic review.

INCLUSION CRITERIA:
${settings.inclusionCriteria}

EXCLUSION CRITERIA:
${settings.exclusionCriteria}

ARTICLE TITLE:
${article.title}

ABSTRACT:
${article.abstract}

Return ONLY valid JSON:
{
  "decision": "include" | "exclude" | "maybe",
  "reason": "short explanation"
}`;
}

async function callAiProvider(settings, article) {
  if (settings.provider === "gemini") {
    return callGemini(settings, article);
  }

  if (settings.provider === "openai") {
    return callOpenAI(settings, article);
  }

  throw new Error("Unknown AI provider.");
}

async function callGemini(settings, article) {
  const model = encodeURIComponent(settings.model || DEFAULT_MODELS.gemini);
  const apiKey = encodeURIComponent(settings.apiKey);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: buildPrompt(settings, article)
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0
      }
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(getProviderError("Gemini", data));
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return text;
}

async function callOpenAI(settings, article) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey}`
    },
    body: JSON.stringify({
      model: settings.model || DEFAULT_MODELS.openai,
      input: buildPrompt(settings, article),
      temperature: 0
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(getProviderError("OpenAI", data));
  }

  if (!data.output_text) {
    throw new Error("OpenAI returned an empty response.");
  }

  return data.output_text;
}

function getProviderError(provider, data) {
  const message = data?.error?.message || data?.error?.status || "request failed";
  return `${provider} error: ${message}`;
}

function parseAiDecision(rawText) {
  const cleaned = cleanJsonText(rawText);

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (error) {
    throw new Error("The AI response was not valid JSON. Try again or adjust the model.");
  }

  const decision = String(parsed.decision || "").toLowerCase().trim();
  if (!["include", "exclude", "maybe"].includes(decision)) {
    throw new Error("The AI response did not contain a valid decision.");
  }

  const reason = String(parsed.reason || "").trim();
  if (!reason) {
    throw new Error("The AI response did not contain a reason.");
  }

  return { decision, reason };
}

function cleanJsonText(text) {
  return String(text)
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();
}

function renderResult(article, decision) {
  elements.resultTitle.textContent = article.title;
  elements.resultDecision.textContent = decision.decision;
  elements.resultReason.textContent = decision.reason;
  elements.result.classList.remove("hidden");
}

function hideResult() {
  elements.result.classList.add("hidden");
  elements.resultTitle.textContent = "";
  elements.resultDecision.textContent = "";
  elements.resultReason.textContent = "";
}

function setStatus(message, type = "") {
  elements.status.textContent = message;
  elements.status.className = `status ${type}`.trim();
}

function setBusy(isBusy) {
  elements.saveSettings.disabled = isBusy;
  elements.analyzeCurrentArticle.disabled = isBusy;
}

function getReadableError(error) {
  return error instanceof Error ? error.message : "Unexpected error. Please try again.";
}
