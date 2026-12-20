import { DeskNav } from '@/components/desk-nav';
import { requireActor } from '@/lib/session';

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  return (
    <div className="app-shell min-h-screen xl:grid xl:grid-cols-[248px_minmax(0,1fr)]">
      <DeskNav role={actor.role} username={actor.username} />
      <div className="workspace-column min-w-0">
        <main className="page-main mx-auto max-w-[1480px] px-4 pt-6 pb-14 sm:px-7 sm:pt-8 lg:px-10 lg:pt-10 print:p-0">{children}</main>
      </div>
    </div>
  );
}
