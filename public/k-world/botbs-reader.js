// K World also runs in a same-origin iframe. Open the reader in the full tab.
export function openBotbsReader() {
  const page = window.top || window;
  page.location.href = 'https://botbs-private-reader.nman111.chatgpt.site/';
}
