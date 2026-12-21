import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { afterEach, expect, it } from 'vitest';

const html = readFileSync('public/basera.html', 'utf8');
const domHtml = html.replace(/<style>[\s\S]*?<\/style>/g, '');
let dom: JSDOM | null = null;

function openMarketplace() {
  dom = new JSDOM(domHtml, { url: 'http://localhost/basera.html', runScripts: 'outside-only' });
  const start = html.indexOf('<script>', html.indexOf('firebase-storage-compat.js'));
  const end = html.indexOf('</script>', start);
  const source = html.slice(start + '<script>'.length, end);
  const initCall = source.lastIndexOf('initFirebase();');
  expect(initCall).toBeGreaterThan(-1);
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  // The marketplace script is wrapped in a function; close it after cutting the startup call.
  dom.window.eval(source.slice(0, initCall) + source.slice(initCall + 'initFirebase();'.length));
  return dom.window.document;
}

afterEach(() => {
  dom?.window.close();
  dom = null;
});

it('keeps the active primary navigation tab in sync across all five screens', () => {
  const document = openMarketplace();
  const activeTab = () => document.querySelector('.bottomnav .nav-item.active')?.id;

  expect(activeTab()).toBe('homeNavBtn');

  document.querySelector<HTMLButtonElement>('#chatsNavBtn')!.click();
  expect(activeTab()).toBe('chatsNavBtn');
  expect(document.querySelector('#chatsListScreen')!.classList.contains('open')).toBe(true);

  document.querySelector<HTMLButtonElement>('#myAdsNavBtn')!.click();
  expect(activeTab()).toBe('myAdsNavBtn');
  expect(document.querySelector('#myAdsScreen')!.classList.contains('open')).toBe(true);

  document.querySelector<HTMLButtonElement>('#profileNavBtn')!.click();
  expect(activeTab()).toBe('profileNavBtn');
  expect(document.querySelector('#profileScreen')!.classList.contains('open')).toBe(true);

  document.querySelector<HTMLButtonElement>('#postNavBtn')!.click();
  expect(activeTab()).toBe('postNavBtn');
  expect(document.querySelector('#catPage')!.classList.contains('open')).toBe(true);

  document.querySelector<HTMLButtonElement>('#myAdsNavBtn')!.click();
  expect(activeTab()).toBe('myAdsNavBtn');
  expect(document.querySelector('#catPage')!.classList.contains('open')).toBe(false);
  expect(document.querySelector('#myAdsScreen')!.classList.contains('open')).toBe(true);
});

it('returns from Categories to the previous tab with the back arrow and never leaves Sell highlighted', () => {
  const document = openMarketplace();
  const activeTabs = () =>
    [...document.querySelectorAll('.bottomnav .nav-item.active')].map((item) => item.id);
  const click = (id: string) => document.querySelector<HTMLButtonElement>(id)!.click();
  const isOpen = (id: string) => document.querySelector(id)!.classList.contains('open');

  click('#postNavBtn');
  click('#catBack');
  expect(isOpen('#catPage')).toBe(false);
  expect(activeTabs()).toEqual(['homeNavBtn']);

  const tabs: Array<[string, string]> = [
    ['chatsNavBtn', '#chatsListScreen'],
    ['myAdsNavBtn', '#myAdsScreen'],
    ['profileNavBtn', '#profileScreen'],
  ];
  for (const [tab, screen] of tabs) {
    click('#' + tab);
    click('#postNavBtn');
    expect(activeTabs()).toEqual(['postNavBtn']);
    click('#catBack');
    expect(isOpen('#catPage')).toBe(false);
    expect(isOpen(screen)).toBe(true);
    expect(activeTabs()).toEqual([tab]);

    click('#postNavBtn');
    click('#homeNavBtn');
    expect(isOpen('#catPage')).toBe(false);
    expect(isOpen(screen)).toBe(false);
    expect(activeTabs()).toEqual(['homeNavBtn']);
  }
});
