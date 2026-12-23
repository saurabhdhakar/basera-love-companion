import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { afterEach, expect, it } from 'vitest';

const html = readFileSync('public/basera.html', 'utf8');
const domHtml = html.replace(/<style>[\s\S]*?<\/style>/g, '');
let dom: JSDOM | null = null;

function openMarketplace(savedChats: string) {
  dom = new JSDOM(domHtml, { url: 'http://localhost/basera.html', runScripts: 'outside-only' });
  dom.window.localStorage.setItem('basera_chats_v1', savedChats);
  const start = html.indexOf('<script>', html.indexOf('firebase-storage-compat.js'));
  const end = html.indexOf('</script>', start);
  const source = html.slice(start + '<script>'.length, end);
  const call = source.lastIndexOf('initFirebase();');
  expect(call).toBeGreaterThan(-1);
  const script = source.slice(0, call) + source.slice(call + 'initFirebase();'.length);
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  dom.window.eval(script);
  dom.window.document.querySelector<HTMLButtonElement>('#chatsNavBtn')!.click();
  return dom.window.document;
}

afterEach(() => {
  dom?.window.close();
  dom = null;
});

it('shows the empty state instead of a blank list when saved chat data is null', () => {
  const document = openMarketplace('null');

  expect(document.querySelector('#chatsListScreen')!.classList.contains('open')).toBe(true);
  expect(document.querySelector('#chatEmptyAction')!.textContent).toBe('Explore Properties');
});

it('opens a legacy chat whose saved record has no messages array', () => {
  const document = openMarketplace(JSON.stringify({
    'legacy-room': { title: 'Old room', price: 5000, ownerName: 'Previous Owner' },
  }));

  const row = document.querySelector<HTMLElement>('[data-cid="legacy-room"]')!;
  expect(row.textContent).toContain('Previous Owner · Old room');
  row.click();
  document.querySelector<HTMLButtonElement>('#continueChatBtn')!.click();

  expect(document.querySelector('#chatDetailScreen')!.classList.contains('open')).toBe(true);
  expect(document.querySelector('#chatHeaderName')!.textContent).toBe('Previous Owner');
});

it('keeps valid saved messages visible in the chat list', () => {
  const document = openMarketplace(JSON.stringify({
    room1: {
      listingId: 'room1', title: 'Sunshine Room', price: 6500, ownerName: 'Asha',
      messages: [{ from: 'them', text: 'Is the room available?', time: 1760000000000 }],
    },
  }));

  expect(document.querySelector('[data-cid="room1"] .cr-preview')!.textContent).toBe('Is the room available?');
});

function openRoom(savedChats: string, id: string) {
  const document = openMarketplace(savedChats);
  document.querySelector<HTMLElement>(`[data-cid="${id}"]`)!.click();
  document.querySelector<HTMLButtonElement>('#continueChatBtn')!.click();
  return document;
}

it('shows the empty state in a chatroom with no messages and adds no invented ones', () => {
  const document = openRoom(JSON.stringify({ room1: { title: 'Sunshine Room', price: 6500, ownerName: 'Asha', messages: [] } }), 'room1');

  expect(document.querySelector('#chatMessages')!.textContent).toBe('No messages yet. Start the conversation!');
  expect(document.querySelector('#chatHeaderName')!.textContent).toBe('Asha');
  expect(document.querySelector('#chatListingBar')!.textContent).toContain('Sunshine Room');
  expect(document.querySelector('#chatListingBar')!.textContent).toContain('₹6,500');
});

it('sends a quick reply as one outgoing message', () => {
  const document = openRoom(JSON.stringify({ room1: { title: 'Sunshine Room', price: 6500, ownerName: 'Asha', messages: [] } }), 'room1');
  const pills = [...document.querySelectorAll<HTMLButtonElement>('#chatQuickReplies button')];
  expect(pills.map((pill) => pill.textContent)).toEqual(['Is it still available?', 'When can I visit?', 'Is rent negotiable?']);

  pills[1]!.click();

  const bubbles = document.querySelectorAll('#chatMessages .cr-msg');
  expect(bubbles).toHaveLength(1);
  expect(bubbles[0]!.classList.contains('me')).toBe(true);
  expect(bubbles[0]!.textContent).toContain('When can I visit?');
  expect(document.querySelector('#chatMessages .cr-date')!.textContent).toBe('Today');
});

it('returns from a chatroom to the Chats list with the back arrow', () => {
  const document = openRoom(JSON.stringify({ room1: { title: 'Sunshine Room', price: 6500, ownerName: 'Asha', messages: [] } }), 'room1');

  document.querySelector<HTMLButtonElement>('#chatDetailBack')!.click();

  expect(document.querySelector('#chatDetailScreen')!.classList.contains('open')).toBe(false);
  expect(document.querySelector('#chatsListScreen')!.classList.contains('open')).toBe(true);
});
