import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { supportTopicLabel, type SupportConversation, type SupportMessage } from '@/lib/support-chat';

export const Route = createFileRoute('/admin/support')({
  head: () => ({
    meta: [
      { title: 'Basera Admin — Support Inbox' },
      { name: 'description', content: 'Read and reply to Basera support conversations.' },
      { property: 'og:title', content: 'Basera Admin — Support Inbox' },
      { property: 'og:description', content: 'Read and reply to Basera support conversations.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
      { name: 'robots', content: 'noindex,nofollow' },
    ],
  }),
  component: AdminSupportPage,
});

const conversationColumns = 'id,user_id,topic,status,created_at,updated_at';
const messageColumns = 'id,conversation_id,author_id,author_role,body,created_at';

function AdminSupportPage() {
  const [access, setAccess] = useState<'loading' | 'signed-out' | 'denied' | 'allowed'>('loading');
  const [adminId, setAdminId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<SupportConversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function checkAccess() {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (!active) return;
      if (sessionError) {
        setError('We could not check your admin access. Please refresh and try again.');
        setAccess('denied');
        return;
      }
      const user = sessionData.session?.user;
      if (!user) {
        setAccess('signed-out');
        return;
      }
      const { data: isAdmin, error: roleError } = await supabase.rpc('has_role', { _user_id: user.id, _role: 'admin' });
      if (!active) return;
      if (roleError || !isAdmin) {
        setAccess('denied');
        return;
      }
      setAdminId(user.id);
      setAccess('allowed');
      const { data, error: loadError } = await supabase
        .from('support_conversations')
        .select(conversationColumns)
        .order('updated_at', { ascending: false })
        .limit(100);
      if (!active) return;
      if (loadError) {
        setError('The support inbox could not be loaded. Please refresh and try again.');
        return;
      }
      setConversations((data ?? []) as SupportConversation[]);
    }
    void checkAccess();
    return () => { active = false; };
  }, []);

  async function openConversation(id: string) {
    setSelectedId(id);
    setMessages([]);
    setError('');
    const { data, error: loadError } = await supabase
      .from('support_messages')
      .select(messageColumns)
      .eq('conversation_id', id)
      .order('created_at')
      .order('id');
    if (loadError) {
      setError('This conversation could not be loaded. Please try again.');
      return;
    }
    setMessages((data ?? []) as SupportMessage[]);
  }

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = reply.trim();
    if (!body || !selectedId || !adminId || busy) return;
    setBusy(true);
    setError('');
    const { data, error: sendError } = await supabase
      .from('support_messages')
      .insert({ conversation_id: selectedId, author_id: adminId, author_role: 'admin', body })
      .select(messageColumns)
      .single();
    if (sendError) {
      setError('Your reply could not be sent. Please try again.');
      setBusy(false);
      return;
    }
    const message = data as SupportMessage;
    setMessages((current) => [...current, message]);
    setReply('');
    const updatedAt = new Date().toISOString();
    await supabase.from('support_conversations').update({ updated_at: updatedAt }).eq('id', selectedId);
    setConversations((current) => current.map((item) => item.id === selectedId ? { ...item, updated_at: updatedAt } : item));
    setBusy(false);
  }

  if (access === 'loading') {
    return <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">Checking admin access…</main>;
  }
  if (access === 'signed-out') {
    return <main className="flex min-h-screen items-center justify-center bg-background p-6 text-center text-foreground"><div><h1 className="text-2xl font-bold">Sign in required</h1><p className="mt-3 text-muted-foreground">Sign in with an authorised Basera admin account to open the support inbox.</p><Link to="/" className="mt-6 inline-flex rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground">Go to Basera sign-in</Link></div></main>;
  }
  if (access === 'denied') {
    return <main className="flex min-h-screen items-center justify-center bg-background p-6 text-center text-foreground"><div><h1 className="text-2xl font-bold">Admin access required</h1><p className="mt-3 text-muted-foreground">{error || 'This account does not have permission to view support conversations.'}</p><Link to="/" className="mt-6 inline-flex rounded-lg border border-border px-5 py-3 font-semibold">Back to Basera</Link></div></main>;
  }

  const selected = conversations.find((item) => item.id === selectedId) ?? null;
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4">
          <div><p className="text-sm text-muted-foreground">Basera Admin Panel</p><h1 className="text-2xl font-bold">Support Inbox</h1></div>
          <Link to="/" className="rounded-lg border border-border px-4 py-2 text-sm font-semibold">Back to app</Link>
        </div>
      </header>
      {error && <p role="alert" className="mx-auto mt-4 max-w-7xl rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
      <div className="mx-auto grid max-w-7xl gap-5 p-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-xl border border-border bg-card" aria-label="Support conversations">
          <div className="border-b border-border px-4 py-3 font-semibold">Conversations</div>
          {conversations.length === 0 ? <p className="p-6 text-sm text-muted-foreground">No support conversations yet.</p> : (
            <div className="max-h-[70vh] overflow-y-auto">
              {conversations.map((conversation) => (
                <button key={conversation.id} type="button" onClick={() => void openConversation(conversation.id)} className={`w-full border-b border-border p-4 text-left last:border-0 ${selectedId === conversation.id ? 'bg-accent' : 'bg-card'}`}>
                  <span className="flex items-center justify-between gap-3"><strong className="text-sm">{supportTopicLabel(conversation.topic)}</strong><span className="rounded-full bg-muted px-2 py-1 text-xs capitalize">{conversation.status}</span></span>
                  <span className="mt-2 block break-all text-xs text-muted-foreground">User: {conversation.user_id}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{new Date(conversation.updated_at).toLocaleString('en-IN')}</span>
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="flex min-h-[60vh] flex-col overflow-hidden rounded-xl border border-border bg-card" aria-label="Selected support conversation">
          {!selected ? <div className="flex flex-1 items-center justify-center p-8 text-center text-muted-foreground">Select a conversation to read and reply.</div> : <>
            <div className="border-b border-border px-5 py-4"><h2 className="font-bold">{supportTopicLabel(selected.topic)}</h2><p className="mt-1 break-all text-xs text-muted-foreground">User ID: {selected.user_id}</p></div>
            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {messages.length === 0 ? <p className="text-sm text-muted-foreground">No messages in this conversation yet.</p> : messages.map((message) => (
                <div key={message.id} className={`max-w-[85%] rounded-xl px-4 py-3 text-sm ${message.author_role === 'admin' ? 'ml-auto bg-primary text-primary-foreground' : 'bg-muted text-foreground'}`}>
                  <p className="whitespace-pre-wrap break-words">{message.body}</p><time className="mt-1 block text-xs opacity-70">{new Date(message.created_at).toLocaleString('en-IN')}</time>
                </div>
              ))}
            </div>
            <form onSubmit={(event) => void sendReply(event)} className="flex gap-3 border-t border-border p-4">
              <label htmlFor="adminSupportReply" className="sr-only">Reply to this support conversation</label>
              <textarea id="adminSupportReply" value={reply} onChange={(event) => setReply(event.target.value)} maxLength={2000} rows={2} placeholder="Write a support reply…" className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:border-ring" />
              <button type="submit" disabled={busy || !reply.trim()} className="self-end rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy ? 'Sending…' : 'Reply'}</button>
            </form>
          </>}
        </section>
      </div>
    </main>
  );
}
