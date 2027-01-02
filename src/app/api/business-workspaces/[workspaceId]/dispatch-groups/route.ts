import { z } from 'zod';
import { businessActor, businessBody, businessFailure, businessJson, businessLimit, BusinessHttpError } from '@/lib/business-workspaces/http';
import { dispatchGroupCommand, dispatchGroupData } from '@/lib/business-workspaces/dispatch-groups';
import { createSupabaseAdminClient } from '@/lib/supabase-adapter.js';

type Context = { params: Promise<{ workspaceId: string }> };
const query = z.object({
  page: z.string().regex(/^[1-9]\d{0,3}$/).default('1'),
  q: z.string().max(100).regex(/^[^\u0000-\u001f\u007f-\u009f]*$/u).default(''),
}).strict();

function invalid(): never {
  throw new BusinessHttpError(400, 'INVALID_BUSINESS_INPUT');
}

async function respond(request: Request, { params }: Context) {
  try {
    const actor = await businessActor(request);
    await businessLimit(actor, 'dispatch-groups', 90);
    const workspace = z.string().uuid().safeParse((await params).workspaceId);
    if (!workspace.success) invalid();
    const search = new URL(request.url).searchParams;
    const parsed = query.safeParse(Object.fromEntries(search));
    if (!parsed.success || search.size !== new Set(search.keys()).size) invalid();

    let command: unknown;
    if (request.method === 'POST') {
      if (search.size) invalid();
      const mutation = dispatchGroupCommand.safeParse(await businessBody(request));
      if (!mutation.success) invalid();
      command = mutation.data;
    } else {
      command = { action: 'LIST', page: Number(parsed.data.page), q: parsed.data.q.trim() };
    }
    const { data, error } = await createSupabaseAdminClient().rpc('business_dispatch_groups', {
      actor_user_id: actor, target_workspace_id: workspace.data, command: {...(command as Record<string, unknown>), withOperation: true},
    });
    if (error) {
      if (error.message === 'BUSINESS_FORBIDDEN') throw new BusinessHttpError(403, error.message);
      if (error.message === 'DISPATCH_GROUP_CONFLICT' || error.message === 'DISPATCH_GROUP_LIMIT') {
        throw new BusinessHttpError(409, error.message);
      }
      if (error.message === 'INVALID_BUSINESS_INPUT') invalid();
      throw Error('DISPATCH_GROUPS_UNAVAILABLE');
    }
    const result = dispatchGroupData.parse(data);
    if (result.workspaceId !== workspace.data.toLowerCase()) throw Error('DISPATCH_GROUPS_UNAVAILABLE');
    return businessJson({ ok: true, data: result });
  } catch (error) {
    return businessFailure(error);
  }
}

export const GET = respond;
export const POST = respond;
