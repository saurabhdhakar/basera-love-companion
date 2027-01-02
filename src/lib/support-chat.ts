export const SUPPORT_TOPICS = ['fake_listing', 'account_verification', 'payment_membership', 'app_bug_other'] as const;

export type SupportTopic = (typeof SUPPORT_TOPICS)[number];

export type SupportConversation = {
  id: string;
  user_id: string;
  topic: SupportTopic;
  status: 'open' | 'closed';
  created_at: string;
  updated_at: string;
};

export type SupportMessage = {
  id: string;
  conversation_id: string;
  author_id: string | null;
  author_role: 'user' | 'admin';
  body: string;
  created_at: string;
};

export type SupportChatSnapshot = {
  conversation: SupportConversation | null;
  messages: SupportMessage[];
};

export type SupportLoadResult =
  | { signedIn: false }
  | ({ signedIn: true } & SupportChatSnapshot);

export function supportTopicLabel(topic: SupportTopic): string {
  const labels: Record<SupportTopic, string> = {
    fake_listing: 'Report Fake Listing / Broker',
    account_verification: 'Account & Verification',
    payment_membership: 'Payment & Membership',
    app_bug_other: 'App Bug / Other',
  };
  return labels[topic];
}

export function isSupportTopic(value: string): value is SupportTopic {
  return (SUPPORT_TOPICS as readonly string[]).includes(value);
}
