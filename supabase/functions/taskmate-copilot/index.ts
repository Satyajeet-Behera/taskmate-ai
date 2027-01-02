import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildUserContext } from './contextBuilder.ts';
import { runGeminiCopilot } from './geminiOrchestrator.ts';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Lightweight per-user rate limit (max 30 requests per 60s)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(userId);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(userId, { count: 1, resetAt: now + 60000 });
    return true;
  }
  if (bucket.count >= 30) return false;
  bucket.count += 1;
  return true;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: authError } = await supabase.auth.getUser();
    if (authError || !userData.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    const userId = userData.user.id;
    if (!checkRateLimit(userId)) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please wait a moment.' }), {
        status: 429,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const action = String(body.action || 'chat');

    if (action === 'chat') {
      const message = String(body.message || '').trim().slice(0, 2000);
      const conversationId = String(body.conversationId || '');
      if (!message || !conversationId) {
        return new Response(JSON.stringify({ error: 'message and conversationId are required' }), {
          status: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      const history = Array.isArray(body.history) ? body.history : [];
      const context = await buildUserContext(supabase, userId);

      const result = await runGeminiCopilot({
        message,
        history,
        context,
        supabase,
        userId,
        conversationId,
      });

      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'confirm_proposal') {
      const proposalId = String(body.proposalId || '');
      const { data: proposal, error: propErr } = await supabase
        .from('copilot_action_proposals')
        .select('*')
        .eq('id', proposalId)
        .eq('user_id', userId)
        .single();

      if (propErr || !proposal) {
        return new Response(JSON.stringify({ error: 'Proposal not found' }), {
          status: 404,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      if (proposal.status !== 'pending') {
        return new Response(JSON.stringify({ error: `Proposal already ${proposal.status}` }), {
          status: 409,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      if (new Date(proposal.expires_at).getTime() < Date.now()) {
        await supabase
          .from('copilot_action_proposals')
          .update({ status: 'expired' })
          .eq('id', proposalId)
          .eq('user_id', userId);
        return new Response(JSON.stringify({ error: 'Proposal has expired' }), {
          status: 410,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
      }

      const nowIso = new Date().toISOString();
      const payload = body.overridePayload || proposal.validated_payload;

      if (proposal.action_type === 'create_tasks') {
        const items = (Array.isArray(payload.tasks) ? payload.tasks : []).filter(
          (t: Record<string, unknown>) => t.selected !== false
        );
        if (items.length > 0) {
          const rows = items.map((t: Record<string, unknown>) => ({
            user_id: userId,
            title: String(t.title || 'Untitled Task').slice(0, 160),
            description: String(t.description || ''),
            priority: t.priority || 'medium',
            status: 'todo',
            due_date: t.dueDate || null,
            estimated_minutes: t.estimatedMinutes || null,
            category: t.category || 'General',
            project_id: t.projectId || null,
            goal_id: t.goalId || null,
          }));
          const { error: insErr } = await supabase.from('tasks').insert(rows);
          if (insErr) throw new Error(insErr.message);
        }
      } else if (proposal.action_type === 'create_schedule') {
        const blocks = Array.isArray(payload.blocks) ? payload.blocks : [];
        if (blocks.length > 0) {
          const rows = blocks.map((b: Record<string, unknown>) => ({
            user_id: userId,
            task_id: b.taskId || null,
            title: String(b.title || 'Study Session'),
            start_at: b.startAt,
            end_at: b.endAt,
            status: 'planned',
            source: 'copilot',
          }));
          const { error: insErr } = await supabase.from('schedule_blocks').insert(rows);
          if (insErr) throw new Error(insErr.message);
        }
      } else if (proposal.action_type === 'save_preference') {
        const { error: prefErr } = await supabase
          .from('copilot_preferences')
          .upsert({ user_id: userId, ...payload });
        if (prefErr) throw new Error(prefErr.message);
      }

      await supabase
        .from('copilot_action_proposals')
        .update({ status: 'executed', confirmed_at: nowIso, executed_at: nowIso })
        .eq('id', proposalId)
        .eq('user_id', userId);

      return new Response(JSON.stringify({ ok: true, status: 'executed' }), {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'reject_proposal') {
      const proposalId = String(body.proposalId || '');
      await supabase
        .from('copilot_action_proposals')
        .update({ status: 'rejected' })
        .eq('id', proposalId)
        .eq('user_id', userId)
        .eq('status', 'pending');

      return new Response(JSON.stringify({ ok: true, status: 'rejected' }), {
        status: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Unsupported action' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Internal server error';
    const status = msg === 'GEMINI_NOT_CONFIGURED' ? 503 : 500;
    return new Response(JSON.stringify({ error: msg }), {
      status,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }
});
