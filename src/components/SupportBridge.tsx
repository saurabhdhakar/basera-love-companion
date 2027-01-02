import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  isSupportTopic,
  type SupportConversation,
  type SupportLoadResult,
  type SupportMessage,
  type SupportTopic,
} from '@/lib/support-chat';

export type BaseraSupportApi = {
  load: () => Promise<SupportLoadResult>;
  start: (topic: SupportTopic) => Promise<SupportConversation>;
  send: (conversationId: string, body: string) => Promise<SupportMessage>;
};

type SupportWindow = Window & { baseraSupport?: BaseraSupportApi };

const conversationColumns = 'id,user_id,topic,status,created_at,updated_at';
const messageColumns = 'id,conversation_id,author_id,author_role,body,created_at';

async function signedInUser() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error('We could not check your sign-in. Please try again.');
  return data.session?.user ?? null;
}

async function loadSupportChat(): Promise<SupportLoadResult> {
  const user = await signedInUser();
  if (!user) return { signedIn: false };

  const { data: conversations, error } = await supabase
    .from('support_conversations')
    .select(conversationColumns)
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(1);
  if (error) throw new Error('We could not load your support chat. Please try again.');

  const conversation = (conversations[0] ?? null) as SupportConversation | null;
  if (!conversation) return { signedIn: true, conversation: null, messages: [] };

  const { data: messages, error: messagesError } = await supabase
    .from('support_messages')
    .select(messageColumns)
    .eq('conversation_id', conversation.id)
    .order('created_at')
    .order('id');
  if (messagesError) throw new Error('We could not load your support messages. Please try again.');

  return {
    signedIn: true,
    conversation,
    messages: (messages ?? []) as SupportMessage[],
  };
}

async function startSupportConversation(topic: SupportTopic): Promise<SupportConversation> {
  if (!isSupportTopic(topic)) throw new Error('Please choose a support topic.');
  const user = await signedInUser();
  if (!user) throw new Error('Please sign in to chat with Basera Support.');

  const { data, error } = await supabase
    .from('support_conversations')
    .insert({ user_id: user.id, topic })
    .select(conversationColumns)
    .single();
  if (error) throw new Error('We could not start your support chat. Please try again.');
  return data as SupportConversation;
}

async function sendSupportMessage(conversationId: string, body: string): Promise<SupportMessage> {
  const text = body.trim();
  if (!text || text.length > 2000) throw new Error('Please enter a message between 1 and 2000 characters.');
  const user = await signedInUser();
  if (!user) throw new Error('Please sign in to chat with Basera Support.');

  const { data, error } = await supabase
    .from('support_messages')
    .insert({ conversation_id: conversationId, author_id: user.id, author_role: 'user', body: text })
    .select(messageColumns)
    .single();
  if (error) throw new Error('Your message could not be sent. Please try again.');

  // The message is already saved; an ordering-timestamp failure must not prompt a duplicate retry.
  await supabase
    .from('support_conversations')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', conversationId);
  return data as SupportMessage;
}

/** Gives the embedded marketplace a Cloud-authenticated support API without trusting Firebase identities. */
export function SupportBridge({ document: embeddedDocument }: { document: Document }) {
  useEffect(() => {
    const view = embeddedDocument.defaultView as SupportWindow | null;
    if (!view) return;
    const api: BaseraSupportApi = {
      load: loadSupportChat,
      start: startSupportConversation,
      send: sendSupportMessage,
    };
    view.baseraSupport = api;
    return () => {
      if (view.baseraSupport === api) delete view.baseraSupport;
    };
  }, [embeddedDocument]);
  return null;
}
