export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-canvas p-4">
      <div className="w-full max-w-[420px] border-t-[5px] border-brand bg-white p-9 shadow-[0_8px_28px_rgb(20_43_53/0.12)]">
        <small className="font-bold tracking-[0.2em] text-teal">MESA</small>
        {children}
      </div>
    </main>
  );
}
