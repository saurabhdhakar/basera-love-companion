import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { afterEach, expect, it } from 'vitest';

const html = readFileSync('public/basera.html', 'utf8');
const domHtml = html.replace(/<style>[\s\S]*?<\/style>/g, '');
let dom: JSDOM | null = null;

type Identity = { id: string; name: string; email: string; emailVerified: boolean; phone: string };
function openEditProfile(identity?: Identity) {
  dom = new JSDOM(domHtml, { url: 'http://localhost/basera.html', runScripts: 'outside-only' });
  const start = html.indexOf('<script>', html.indexOf('firebase-storage-compat.js'));
  const end = html.indexOf('</script>', start);
  const source = html.slice(start + '<script>'.length, end);
  const initCall = source.lastIndexOf('initFirebase();');
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  dom.window.eval(source.slice(0, initCall) + source.slice(initCall + 'initFirebase();'.length));
  const document = dom.window.document;
  if (identity) {
    (dom.window as unknown as { baseraAccountIdentity: Identity }).baseraAccountIdentity = identity;
    document.dispatchEvent(new dom.window.CustomEvent('basera-account'));
  }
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

const badgeHidden = (document: Document, id: string) => document.querySelector<HTMLElement>(id)!.hidden;
const save = (document: Document) => document.querySelector<HTMLElement>('#epSave')!.click();
const contactLine = (document: Document) => document.querySelector('#profileContact')!.textContent;
const google: Identity = { id: 'g-1', name: 'Saurabh', email: 'saurabh@gmail.com', emailVerified: true, phone: '' };
const phoneUser: Identity = { id: 'p-1', name: '', email: '', emailVerified: false, phone: '+919876543210' };

it('without sign-in keeps both contacts editable and shows no verified badge', () => {
  const document = openEditProfile();
  expect(isOpen(document)).toBe(true);
  expect(field(document, '#epPhone').readOnly).toBe(false);
  expect(field(document, '#epEmail').readOnly).toBe(false);
  expect(badgeHidden(document, '#epVerified')).toBe(true);
  expect(badgeHidden(document, '#epEmailVerified')).toBe(true);
});

it('Google sign-in locks the email as verified and lets the mobile number be added to the same profile', () => {
  const document = openEditProfile(google);
  expect(contactLine(document)).toBe('saurabh@gmail.com · ✓ Verified');
  expect(field(document, '#epEmail').readOnly).toBe(true);
  expect(field(document, '#epEmail').value).toBe('saurabh@gmail.com');
  expect(badgeHidden(document, '#epEmailVerified')).toBe(false);
  expect(field(document, '#epPhone').readOnly).toBe(false);
  expect(badgeHidden(document, '#epVerified')).toBe(true);

  field(document, '#epPhone').value = '12345';
  save(document);
  expect(isOpen(document)).toBe(true);

  field(document, '#epPhone').value = '98765 43210';
  save(document);
  expect(isOpen(document)).toBe(false);
  expect(JSON.parse(dom!.window.localStorage.getItem('basera_profile')!)).toMatchObject({
    account: 'g-1', phone: '+919876543210', email: 'saurabh@gmail.com',
  });
  expect(contactLine(document)).toBe('+91 98765 43210 · ✓ Verified');
});

it('phone sign-in locks the mobile number as verified and lets the email be added', () => {
  const document = openEditProfile(phoneUser);
  expect(contactLine(document)).toBe('+91 98765 43210 · ✓ Verified');
  expect(field(document, '#epPhone').readOnly).toBe(true);
  expect(badgeHidden(document, '#epVerified')).toBe(false);
  expect(field(document, '#epEmail').readOnly).toBe(false);
  expect(badgeHidden(document, '#epEmailVerified')).toBe(true);

  field(document, '#epName').value = 'Saurabh';
  field(document, '#epEmail').value = 'me@example.com';
  save(document);
  expect(JSON.parse(dom!.window.localStorage.getItem('basera_profile')!)).toMatchObject({
    account: 'p-1', phone: '+919876543210', email: 'me@example.com',
  });
});

it('shows a saved contact as not verified when nothing is verified, and never reuses another account\'s profile', () => {
  const document = openEditProfile();
  field(document, '#epName').value = 'Guest';
  field(document, '#epPhone').value = '9876543210';
  save(document);
  expect(contactLine(document)).toBe('+91 98765 43210 · Not verified');

  dom!.window.localStorage.setItem('basera_profile', JSON.stringify({ account: 'someone-else', name: 'Other', phone: '+919999999999', email: '' }));
  (dom!.window as unknown as { baseraAccountIdentity: Identity }).baseraAccountIdentity = google;
  document.dispatchEvent(new dom!.window.CustomEvent('basera-account'));
  expect(contactLine(document)).toBe('saurabh@gmail.com · ✓ Verified');
  expect(document.querySelector('#profileName')!.textContent).toBe('Saurabh');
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
  save(document);
  expect(isOpen(document)).toBe(true);
  expect(dom!.window.localStorage.getItem('basera_profile')).toBeNull();

  field(document, '#epName').value = 'Saurabh';
  field(document, '#epEmail').value = 'not-an-email';
  save(document);
  expect(isOpen(document)).toBe(true);
  expect(document.querySelector('#epError')!.textContent).not.toBe('');

  field(document, '#epEmail').value = '';
  save(document);
  expect(isOpen(document)).toBe(false);
});
