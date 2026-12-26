import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { afterEach, expect, it } from 'vitest';

const html = readFileSync('public/basera.html', 'utf8');
const domHtml = html.replace(/<style>[\s\S]*?<\/style>/g, '');
let dom: JSDOM | null = null;

function openGetVerified() {
  dom = new JSDOM(domHtml, { url: 'http://localhost/basera.html', runScripts: 'outside-only' });
  const start = html.indexOf('<script>', html.indexOf('firebase-storage-compat.js'));
  const end = html.indexOf('</script>', start);
  const source = html.slice(start + '<script>'.length, end);
  const initCall = source.lastIndexOf('initFirebase();');
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  dom.window.eval(source.slice(0, initCall) + source.slice(initCall + 'initFirebase();'.length));
  const document = dom.window.document;
  document.querySelector<HTMLElement>('#profileNavBtn')!.click();
  document.querySelector<HTMLElement>('#verifyRow')!.click();
  return document;
}
const el = (document: Document, id: string) => document.querySelector<HTMLElement>(id)!;
function chooseFile(document: Document, id: string, type: string) {
  const input = document.querySelector<HTMLInputElement>(id)!;
  const file = new dom!.window.File(['x'], 'photo', { type });
  Object.defineProperty(input, 'files', { configurable: true, value: [file] });
  input.dispatchEvent(new dom!.window.Event('change'));
}
const status = () => JSON.parse(dom!.window.localStorage.getItem('basera_verification') ?? '{}').status;

afterEach(() => {
  dom?.window.close();
  dom = null;
});

it('opens from the Account row and starts unverified', () => {
  const document = openGetVerified();
  expect(el(document, '#getVerifiedScreen').classList.contains('open')).toBe(true);
  expect(el(document, '#profileVerifiedBadge').hidden).toBe(true);
  expect(el(document, '#verifyRowStatus').textContent).toBe('Get Verified ›');
  expect(el(document, '#gvFormView').hidden).toBe(false);
});

it('needs a document type and an ID photo, but not a selfie, before submitting', () => {
  const document = openGetVerified();
  el(document, '#gvSubmit').click();
  expect(status()).toBeUndefined();
  expect(el(document, '#gvError').textContent).not.toBe('');

  el(document, '[data-doc="license"]').click();
  el(document, '#gvSubmit').click();
  expect(status()).toBeUndefined();

  chooseFile(document, '#gvIdFile', 'application/pdf');
  el(document, '#gvSubmit').click();
  expect(status()).toBeUndefined();

  chooseFile(document, '#gvIdFile', 'image/jpeg');
  el(document, '#gvSubmit').click();
  expect(status()).toBe('review');
  expect(el(document, '#gvReviewView').hidden).toBe(false);
  expect(el(document, '#gvFormView').hidden).toBe(true);
  expect(el(document, '#profileVerifiedBadge').hidden).toBe(true);
  expect(el(document, '#verifyRowStatus').textContent).toBe('Under Review');
  expect(dom!.window.localStorage.getItem('basera_verification')).not.toContain('data:');
});

it('shows the Verified User badge and "Verified ✓" only after approval', () => {
  const document = openGetVerified();
  el(document, '#gvSimulate').click();
  expect(status()).toBeUndefined();

  el(document, '[data-doc="aadhaar"]').click();
  chooseFile(document, '#gvIdFile', 'image/png');
  el(document, '#gvSubmit').click();
  el(document, '#gvSimulate').click();
  expect(status()).toBe('approved');
  expect(el(document, '#profileVerifiedBadge').hidden).toBe(false);
  expect(el(document, '#profileVerifiedBadge').textContent).toBe('Verified User');
  expect(el(document, '#verifyRowStatus').textContent).toBe('Verified ✓');
  expect(el(document, '#gvApprovedView').hidden).toBe(false);
});
