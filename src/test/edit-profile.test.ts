import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { afterEach, expect, it } from 'vitest';

const html = readFileSync('public/basera.html', 'utf8');
const domHtml = html.replace(/<style>[\s\S]*?<\/style>/g, '');
let dom: JSDOM | null = null;

function openEditProfile() {
  dom = new JSDOM(domHtml, { url: 'http://localhost/basera.html', runScripts: 'outside-only' });
  const start = html.indexOf('<script>', html.indexOf('firebase-storage-compat.js'));
  const end = html.indexOf('</script>', start);
  const source = html.slice(start + '<script>'.length, end);
  const initCall = source.lastIndexOf('initFirebase();');
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  dom.window.eval(source.slice(0, initCall) + source.slice(initCall + 'initFirebase();'.length));
  const document = dom.window.document;
  document.querySelector<HTMLElement>('#profileNavBtn')!.click();
  document.querySelector<HTMLElement>('#editProfileLink')!.click();
  return document;
}
const field = (document: Document, id: string) => document.querySelector<HTMLInputElement>(id)!;
const isOpen = (document: Document) => document.querySelector('#editProfileScreen')!.classList.contains('open');

afterEach(() => {
  dom?.window.close();
  dom = null;
});

it('opens Edit Profile with a read-only mobile number and no verified badge without a verified number', () => {
  const document = openEditProfile();
  expect(isOpen(document)).toBe(true);
  expect(field(document, '#epPhone').readOnly).toBe(true);
  expect(document.querySelector<HTMLElement>('#epVerified')!.hidden).toBe(true);
});

it('saves the name, updates the Account screen and confirms', () => {
  const document = openEditProfile();
  field(document, '#epName').value = '  Saurabh   Dhakar ';
  document.querySelector<HTMLElement>('#epSave')!.click();
  expect(isOpen(document)).toBe(false);
  expect(document.querySelector('#profileName')!.textContent).toBe('Saurabh Dhakar');
  expect(document.querySelector('#toast')!.classList.contains('show')).toBe(true);
  expect(JSON.parse(dom!.window.localStorage.getItem('basera_profile')!).name).toBe('Saurabh Dhakar');
});

it('refuses an empty name or an invalid email, and accepts an empty email', () => {
  const document = openEditProfile();
  const save = () => document.querySelector<HTMLElement>('#epSave')!.click();
  save();
  expect(isOpen(document)).toBe(true);
  expect(dom!.window.localStorage.getItem('basera_profile')).toBeNull();

  field(document, '#epName').value = 'Saurabh';
  field(document, '#epEmail').value = 'not-an-email';
  save();
  expect(isOpen(document)).toBe(true);
  expect(document.querySelector('#epError')!.textContent).not.toBe('');

  field(document, '#epEmail').value = '';
  save();
  expect(isOpen(document)).toBe(false);
});
