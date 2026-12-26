import { expect, it } from 'vitest';
import { identityFromCloud, identityFromFirebase } from '@/lib/account-identity';

it('treats a Google email as verified and an unconfirmed password email as not verified', () => {
  expect(identityFromFirebase({ uid: 'a', email: 'a@gmail.com', emailVerified: false, providerData: [{ providerId: 'google.com' }] }))
    .toMatchObject({ id: 'a', email: 'a@gmail.com', emailVerified: true, phone: '' });
  expect(identityFromFirebase({ uid: 'b', email: 'b@example.com', emailVerified: false, providerData: [{ providerId: 'password' }] }))
    .toMatchObject({ email: 'b@example.com', emailVerified: false });
});

it('carries an OTP phone number and ignores anonymous sessions', () => {
  expect(identityFromFirebase({ uid: 'c', phoneNumber: '+919876543210', providerData: [{ providerId: 'phone' }] }))
    .toMatchObject({ id: 'c', phone: '+919876543210', email: '', emailVerified: false });
  expect(identityFromFirebase({ uid: 'd', isAnonymous: true })).toBeNull();
});

it('reads a Cloud account, counting a phone only once it is confirmed', () => {
  expect(identityFromCloud({ id: 'e', email: 'e@gmail.com', email_confirmed_at: '2026-01-01', phone: '919876543210', user_metadata: { full_name: ' Saurabh ' } }))
    .toEqual({ id: 'e', name: 'Saurabh', email: 'e@gmail.com', emailVerified: true, phone: '' });
  expect(identityFromCloud({ id: 'f', phone: '919876543210', phone_confirmed_at: '2026-01-01' }))
    .toMatchObject({ phone: '+919876543210', email: '' });
});
