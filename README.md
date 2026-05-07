# Rayyan AI Screener

Chrome Manifest V3 extension for screening the currently opened article in Rayyan with an LLM provider selected by the user: Gemini or OpenAI.

The extension extracts the article title and abstract from `https://new.rayyan.ai/*`, sends them with inclusion and exclusion criteria to the selected provider, then displays a simple decision:

```json
{
  "decision": "include | exclude | maybe",
  "reason": "short explanation"
}
```

## Features

- Works as an unpacked Chrome extension.
- Uses vanilla JavaScript, HTML, and CSS.
- Supports Gemini and OpenAI.
- Lets the user enter their own API key.
- Lets the user choose or edit the model.
- Saves provider, API key, model, and criteria in `chrome.storage.local`.
- Extracts the current Rayyan article through a content script.
- Displays one clear result with title, decision, and reason.
- Opens as a pinned Chrome side panel on the right.
- Does not auto-click Rayyan decisions.

## Default Models

- Gemini: `gemini-flash-latest`
- OpenAI: `gpt-4.1-mini`

## Files

```text
rayyan-ai-screener/
|-- manifest.json
|-- background.js
|-- popup.html
|-- popup.js
|-- content.js
|-- styles.css
`-- README.md
```

## Installation

1. Open `chrome://extensions`.
2. Enable `Developer mode`.
3. Click `Load unpacked`.
4. Select the `rayyan-ai-screener` folder.
5. Open `https://new.rayyan.ai/`.
6. Open an article in Rayyan.
7. Pin the Rayyan AI Screener extension icon in the Chrome toolbar if needed.
8. Click the Rayyan AI Screener extension icon to open the right side panel.
9. Select the provider.
10. Enter the API key.
11. Click `Save settings`.
12. Click `Analyze current article`.

## Usage

1. Open an article in Rayyan.
2. Open the extension side panel.
3. Confirm the provider, model, and screening criteria.
4. Click `Analyze current article`.
5. Read the displayed result:
   - `Title`
   - `Decision`
   - `Reason`

## Permissions

The extension uses:

- `storage`: save settings locally.
- `activeTab`: read the current active tab.
- `sidePanel`: open the extension as a fixed right-side Chrome panel.

Host permissions:

- `https://new.rayyan.ai/*`
- `https://generativelanguage.googleapis.com/*`
- `https://api.openai.com/*`

## Notes

- API keys are entered by the user and saved locally in Chrome extension storage.
- API keys are not printed to the console or shown in the result.
- The extension currently analyzes one currently opened article at a time.
- The extension does not apply Include, Maybe, or Exclude decisions inside Rayyan yet.
- Batch screening and CSV export are not implemented yet.

## Troubleshooting

If analysis fails:

- Make sure the active tab is on `https://new.rayyan.ai/`.
- Make sure a Rayyan article is open.
- Refresh Rayyan and try again.
- Check that the API key is valid.
- Check that the selected model is available for your API account.
- If the article title or abstract cannot be found, Rayyan may have changed its page structure.

## Future Work

Planned extension points:

- Apply Include.
- Apply Maybe.
- Apply Exclude.
- Export CSV.
- Batch screening.
- More robust Rayyan DOM extraction fallbacks.
