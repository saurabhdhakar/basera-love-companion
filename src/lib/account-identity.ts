/** Who is signed in, reduced to what the embedded marketplace needs for its profile screens. */
export type AccountIdentity = {
  id: string;
  name: string;
  /** Sign-in email, empty when the account has none. */
  email: string;
  /** True only when the sign-in provider confirmed the address. */
  emailVerified: boolean;
  /** OTP-confirmed mobile number in +91XXXXXXXXXX form, empty otherwise. */
  phone: string;
};

type FirebaseLikeUser = {
  uid: string;
  isAnonymous?: boolean;
  displayName?: string | null;
  email?: string | null;
  emailVerified?: boolean;
  phoneNumber?: string | null;
  providerData?: ReadonlyArray<{ providerId?: string } | null>;
};

type CloudLikeUser = {
  id: string;
  email?: string | null | undefined;
  email_confirmed_at?: string | null | undefined;
  phone?: string | null | undefined;
  phone_confirmed_at?: string | null | undefined;
  user_metadata?: Record<string, unknown> | undefined;
};

export function identityFromFirebase(user: FirebaseLikeUser | null): AccountIdentity | null {
  if (!user || user.isAnonymous) return null;
  const email = user.email ?? "";
  const google = (user.providerData ?? []).some((entry) => entry?.providerId === "google.com");
  return {
    id: user.uid,
    name: user.displayName ?? "",
    email,
    emailVerified: email !== "" && (user.emailVerified === true || google),
    phone: user.phoneNumber ?? "",
  };
}

export function identityFromCloud(user: CloudLikeUser | null): AccountIdentity | null {
  if (!user) return null;
  const email = user.email ?? "";
  const metadata = user.user_metadata ?? {};
  const name = [metadata["full_name"], metadata["name"]].find((value) => typeof value === "string" && value.trim() !== "");
  const digits = user.phone_confirmed_at ? (user.phone ?? "").replace(/\D/g, "") : "";
  return {
    id: user.id,
    name: typeof name === "string" ? name.trim() : "",
    email,
    emailVerified: email !== "" && Boolean(user.email_confirmed_at),
    phone: digits ? `+${digits}` : "",
  };
}
