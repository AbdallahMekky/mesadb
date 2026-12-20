import { ThemeToggle } from './theme-toggle';

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-page grid min-h-screen place-items-center bg-canvas p-4">
      <div className="auth-card w-full max-w-[440px] border border-line bg-surface p-7 shadow-card sm:p-9">
        <div className="mb-6 flex items-center justify-between">
          <small className="font-bold tracking-[0.2em] text-teal">MESA</small>
          <ThemeToggle />
        </div>
        {children}
      </div>
    </main>
  );
}
