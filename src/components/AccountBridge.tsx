import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { firebaseConfigured, subscribeFirebaseSession } from '@/lib/firebase-auth';
import { identityFromCloud, identityFromFirebase, type AccountIdentity } from '@/lib/account-identity';

type AccountWindow = Window & { baseraAccountIdentity?: AccountIdentity | null };

/** Tells the embedded marketplace who is signed in, so its profile screens know which contact is verified. */
export function AccountBridge({ document: embeddedDocument }: { document: Document }) {
  useEffect(() => {
    let active = true;
    const publish = (identity: AccountIdentity | null) => {
      if (!active) return;
      // The marketplace reads the stored value on start, so a late listener still sees it.
      const view = embeddedDocument.defaultView as AccountWindow | null;
      if (view) view.baseraAccountIdentity = identity;
      embeddedDocument.dispatchEvent(new CustomEvent('basera-account', { detail: identity }));
    };
    if (firebaseConfigured) {
      const unsubscribe = subscribeFirebaseSession((user) => publish(identityFromFirebase(user)), () => publish(null));
      return () => { active = false; unsubscribe(); };
    }
    const { data } = supabase.auth.onAuthStateChange((_event, session) => publish(identityFromCloud(session?.user ?? null)));
    return () => { active = false; data.subscription.unsubscribe(); };
  }, [embeddedDocument]);
  return null;
}
