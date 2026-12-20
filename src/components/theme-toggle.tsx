'use client';

export function ThemeToggle({ className = '' }: { className?: string }) {
  function toggleTheme() {
    const root = document.documentElement;
    const currentTheme = root.dataset.theme
      || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = nextTheme;
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `mesa-theme=${nextTheme}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  }

  return (
    <button
      type="button"
      className={`theme-toggle ${className}`}
      onClick={toggleTheme}
      aria-label="Toggle light and dark theme"
      title="Toggle light and dark theme"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="theme-icon-sun size-[18px]">
        <circle cx="10" cy="10" r="3.3" stroke="currentColor" strokeWidth="1.5" />
        <path d="M10 1.8v1.7m0 13v1.7m8.2-8.2h-1.7m-13 0H1.8m14-5.8-1.2 1.2m-9.2 9.2-1.2 1.2m11.6 0-1.2-1.2m-9.2-9.2L4.2 4.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="theme-icon-moon size-[18px]">
        <path d="M16.8 12.2A7.2 7.2 0 0 1 7.8 3.2 7.5 7.5 0 1 0 16.8 12.2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
