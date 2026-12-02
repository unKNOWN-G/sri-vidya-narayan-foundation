# Conversation experience

## Design decisions

The conversation is the primary workspace. A compact sidebar provides new chat, search and recent history; the large photograph-led sidebar from the first version is replaced by a small authentic guide portrait in navigation. Rich teal, saffron and clean white create a stronger visual hierarchy. Text-heavy responses use a restrained reading width, 17px desktop text, 16px mobile text, deliberate paragraph spacing and compact Markdown headings.

The first screen places the composer beside the invitation to ask. After sending, the same composer moves to the bottom of the workspace. The newest exchange starts near the top so the beginning of an answer stays visible. Reading earlier messages suppresses automatic repositioning. A latest-response control appears when newer content is below the viewport.

Citations are inline buttons linked to the actual returned passage IDs. A source reader opens the selected excerpt without leaving the conversation. Native dialogs support Escape and restore focus. The phone sidebar uses an overlay, focus containment and an inert conversation workspace while open.

Copy, edit and regenerate controls stay near their messages. Editing or requesting another reflection creates a new conversation version, retaining the original. Errors offer retry in the affected exchange. Stop cancels waiting in the browser, preserves a draft and ignores a late response; the existing buffered AWS request can continue on the server. There is no simulated token stream.

## History and privacy

The browser retains up to 20 recent conversations, at most 60 exchanges each, plus the active draft. History search runs locally. Export downloads a Markdown copy; Delete removes the selected local conversation after confirmation. If browser storage is unavailable or full, the app remains usable and reports that saving failed. Shared-device users can delete local conversations or clear their site data. No conversation database was added to AWS.

## Answer presentation

The answer-length selector is functional: brief, thoughtful and deep map to validated backend modes with bounded generation limits. The generation instructions favour direct openings, short paragraphs, limited headings and evidence-backed applications. Markdown remains sanitized; source excerpts are inserted as text. Only returned source IDs become citation buttons.

## Research references

- [Carbon AI Chat UI customization](https://chat.carbondesignsystem.com/tag/latest/docs/documents/UI_customization.html): prompt line, home screen, response footers and custom panels.
- [Carbon AI Chat server communication](https://chat.carbondesignsystem.com/version/v1.19.0-rc.2/docs/documents/Server_communication.html): stable message identity, cancellation and regeneration patterns.
- [Carbon scrolling guidance](https://chat.carbondesignsystem.com/tag/latest/docs/interfaces/Type_reference.ChatInstance.html): pinning and preserving the reading position.
- [Claude appearance controls](https://support.claude.com/en/articles/8887527-customizing-your-appearance-settings): collapsible navigation and reading preferences.
- [ChatGPT search and versions](https://help.openai.com/en/articles/10056348-finding-your-chats-projects-and-files-in-chatgpt): finding previous questions and keeping earlier versions available.

These references informed this implementation’s interaction choices; it is a custom interface for the foundation.

## Verification

Seven backend tests include answer-mode bounds and invalid modes. Four browser security/formatting checks pass. A deterministic QA server, excluded from the public build, was used to test failure/retry, cancellation races, local persistence, search, edit versions and citation selection. Real Bedrock answers were separately checked. Desktop and 390px phone views were visually reviewed with no horizontal overflow.

## Response speed

Brief is the new default; an existing saved choice remains in effect. Brief and thoughtful modes send the top three retrieved passages to the model; deep mode sends five. Retrieval uses the knowledge base defaults for compatibility with AWS’s bundled SDK. Context is bounded to 10k, 16k and 24k characters respectively. Phase timings and token counts are logged without question text. The buffered API still returns the full answer at completion.
