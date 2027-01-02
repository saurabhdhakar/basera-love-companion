CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE TABLE public.support_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  topic text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT support_conversations_topic_check CHECK (topic IN ('fake_listing', 'account_verification', 'payment_membership', 'app_bug_other')),
  CONSTRAINT support_conversations_status_check CHECK (status IN ('open', 'closed'))
);

CREATE INDEX support_conversations_user_updated_idx
ON public.support_conversations (user_id, updated_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.support_conversations TO authenticated;
GRANT ALL ON public.support_conversations TO service_role;

ALTER TABLE public.support_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users and admins can read support conversations"
ON public.support_conversations
FOR SELECT
TO authenticated
USING (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'))
);

CREATE POLICY "Users can start their own support conversations"
ON public.support_conversations
FOR INSERT
TO authenticated
WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Users and admins can update support conversations"
ON public.support_conversations
FOR UPDATE
TO authenticated
USING (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'))
)
WITH CHECK (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'))
);

CREATE TABLE public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.support_conversations(id) ON DELETE CASCADE,
  author_id uuid,
  author_role text NOT NULL,
  body text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT support_messages_author_role_check CHECK (author_role IN ('user', 'admin')),
  CONSTRAINT support_messages_body_check CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000)
);

CREATE INDEX support_messages_conversation_created_idx
ON public.support_messages (conversation_id, created_at);

GRANT SELECT, INSERT ON public.support_messages TO authenticated;
GRANT ALL ON public.support_messages TO service_role;

ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users and admins can read support messages"
ON public.support_messages
FOR SELECT
TO authenticated
USING (
  conversation_id IN (
    SELECT id FROM public.support_conversations
    WHERE user_id = (select auth.uid())
  )
  OR (select public.has_role((select auth.uid()), 'admin'))
);

CREATE POLICY "Users and admins can send support messages"
ON public.support_messages
FOR INSERT
TO authenticated
WITH CHECK (
  (
    author_role = 'user'
    AND author_id = (select auth.uid())
    AND conversation_id IN (
      SELECT id FROM public.support_conversations
      WHERE user_id = (select auth.uid())
    )
  )
  OR
  (
    author_role = 'admin'
    AND author_id = (select auth.uid())
    AND (select public.has_role((select auth.uid()), 'admin'))
  )
);