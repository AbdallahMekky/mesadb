import type { Metadata } from 'next';
import Link from 'next/link';
import { LocalTime } from '@/components/local-time';
import { PageHeading } from '@/components/ui';
import { canEdit, requireActor } from '@/lib/session';
import { storageMode } from '@/lib/storage';
import { supplierData } from '@/lib/suppliers';
import { getTaskDetail, listTasks } from '@/lib/tasks';
import { STAGE_NAMES } from '@/lib/types';
import { RequestForm } from './request-form';
import { TaskDetailView } from './task-detail';

export const metadata: Metadata = { title: 'Task tracker' };

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const actor = await requireActor();
  const { id } = await searchParams;
  const editable = canEdit(actor);

  if (typeof id === 'string' && /^\d+$/.test(id)) {
    const [detail, directory] = await Promise.all([getTaskDetail(id), supplierData()]);
    if (!detail) return <div className="card text-brand-dark">Task not found. <Link href="/tasks" className="link">Back to all tasks</Link></div>;
    return (
      <TaskDetailView
        key={detail.task.id}
        detail={detail}
        suppliers={directory.suppliers.map(s => ({
          id: s.id,
          name: s.name,
          contact_name: s.contact_name,
          contact_email: s.contact_email,
          contact_phone: s.contact_phone,
        }))}
        editable={editable}
        directUpload={storageMode() === 'blob'}
      />
    );
  }

  const tasks = await listTasks();
  return (
    <div>
      <PageHeading kicker="Operations workflow" title="Task tracker">
        Track each request from intake through supplier costing, quotation, approval and task start.
      </PageHeading>
      {editable && <RequestForm mode="create" username={actor.username} />}
      <h2 className="mt-8 mb-3">Tasks</h2>
      <div className="grid gap-2.5">
        {!tasks.length && <div className="card text-muted">No tasks recorded yet.</div>}
        {tasks.map(t => (
          <Link key={t.id} href={`/tasks?id=${t.id}`} className="card block no-underline hover:border-brand">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <strong>{t.reference} · {t.client}</strong>
              <span className="pill bg-soft text-navy-800">{STAGE_NAMES[t.stage] || t.stage}</span>
            </div>
            <p className="mt-1 text-sm text-muted">
              {t.request.countries.join(', ')} · {t.request.cities.join(', ')} · Received <LocalTime iso={t.request.received_at} /> · Updated <LocalTime iso={t.updated_at} />
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
