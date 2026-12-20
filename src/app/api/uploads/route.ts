import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { first } from '@/lib/db';
import { authed, json, jsonError } from '@/lib/http';
import { canEdit } from '@/lib/session';
import { MAX_UPLOAD_BYTES, storageMode } from '@/lib/storage';
import { FEEDBACK_FILE_TYPES, TASK_FILE_TYPES } from '@/lib/types';

/**
 * Issues short-lived client tokens so the browser can upload a file straight
 * to the private Blob store. Only editors/admins, only to `feedback/<uuid>` or
 * `tasks/<existing task id>/<uuid>`, max 10 MB, allowed types only.
 * The file is linked to a record afterwards by the feedback / task-file routes,
 * which re-check size and type on the stored object.
 */
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

export const POST = authed(async ({ request, actor }) => {
  if (storageMode() !== 'blob') return jsonError('Direct uploads are not enabled', 400);
  if (!canEdit(actor)) return jsonError('Forbidden', 403);
  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async pathname => {
        let allowedContentTypes: string[];
        if (new RegExp(`^feedback/${UUID}$`).test(pathname)) allowedContentTypes = FEEDBACK_FILE_TYPES;
        else {
          const taskId = pathname.match(new RegExp(`^tasks/(\\d+)/${UUID}$`))?.[1];
          if (!taskId || !(await first('SELECT id FROM tasks WHERE id=?', [taskId]))) throw new Error('Invalid upload path');
          allowedContentTypes = TASK_FILE_TYPES;
        }
        return {
          allowedContentTypes,
          maximumSizeInBytes: MAX_UPLOAD_BYTES,
          addRandomSuffix: false,
          validUntil: Date.now() + 10 * 60 * 1000,
        };
      },
    });
    return json(result);
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Upload rejected', 400);
  }
});
