'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { Role } from '@/lib/types';
import { ThemeToggle } from './theme-toggle';

type NavItem = { href: string; label: string; icon: string; show?: (role: Role) => boolean };
type NavGroup = { label: string; items: NavItem[] };

const GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { href: '/', label: 'Overview', icon: 'home' },
      { href: '/analytics', label: 'Analytics', icon: 'chart' },
      { href: '/countries', label: 'Suppliers', icon: 'globe' },
      { href: '/compliance', label: 'Compliance', icon: 'document' },
      { href: '/feedback', label: 'Feedback', icon: 'chat' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { href: '/assistant', label: 'Ask MESA', icon: 'sparkle' },
      { href: '/tasks', label: 'Task tracker', icon: 'checklist' },
      { href: '/quotation', label: 'Quotations', icon: 'quote', show: role => role !== 'viewer' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { href: '/accounts', label: 'Accounts', icon: 'people', show: role => role === 'admin' },
      { href: '/password', label: 'Password', icon: 'key' },
    ],
  },
];

const ICON_PATHS: Record<string, string> = {
  home: 'M3 9.5 10 4l7 5.5V17a1 1 0 0 1-1 1h-4v-5H8v5H4a1 1 0 0 1-1-1V9.5Z',
  chart: 'M3 17.5h14M5.5 14V9M10 14V4M14.5 14V7',
  globe: 'M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM2 10h16M10 2a12 12 0 0 1 0 16M10 2a12 12 0 0 0 0 16',
  document: 'M5 2.8h7l4 4V17a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3.8a1 1 0 0 1 1-1ZM12 3v4h4M7 11h6M7 14h6',
  chat: 'M3 4.5A1.5 1.5 0 0 1 4.5 3h11A1.5 1.5 0 0 1 17 4.5v7a1.5 1.5 0 0 1-1.5 1.5H9l-4.5 3v-3H4.5A1.5 1.5 0 0 1 3 11.5v-7Z',
  sparkle: 'm10 2 1.6 5.4L17 9l-5.4 1.6L10 16l-1.6-5.4L3 9l5.4-1.6L10 2ZM16.5 13l.8 2.7L20 16.5l-2.7.8-.8 2.7-.8-2.7-2.7-.8 2.7-.8.8-2.7Z',
  checklist: 'M4 4h12v14H4zM7 8l1.2 1.2L10.5 7M12 8h2M7 13l1.2 1.2 2.3-2.2M12 13h2',
  quote: 'M5 2.8h7l4 4V17a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3.8a1 1 0 0 1 1-1ZM12 3v4h4M7 11h6M7 14h4',
  people: 'M13 18v-1.5a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3V18M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM14 4.2a3 3 0 0 1 0 5.8M17 13.5a3 3 0 0 1 2 3V18',
  key: 'M13.5 6.5a4 4 0 1 1-7.7 1.6 4 4 0 0 1 7.7-1.6ZM10 10l7 7M14 14l2-2M16 16l2-2',
};

function NavIcon({ name }: { name: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-[18px] shrink-0">
      <path d={ICON_PATHS[name]} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Brand() {
  return (
    <Link href="/" className="sidebar-wordmark">
      <span className="sidebar-mark" aria-hidden="true">M</span>
      <span className="flex flex-col leading-tight">
        <b className="text-[0.98rem] tracking-[0.01em] text-white">MESA</b>
        <span className="mt-1 text-[0.63rem] font-semibold tracking-[0.12em] text-white/55 uppercase">Supplier Desk</span>
      </span>
    </Link>
  );
}

function SidebarContent({ role, username, pathname, onNavigate }: { role: Role; username: string; pathname: string; onNavigate?: () => void }) {
  return (
    <>
      <div className="sidebar-brand"><Brand /></div>
      <nav aria-label="Main navigation" className="sidebar-nav">
        {GROUPS.map(group => {
          const items = group.items.filter(item => !item.show || item.show(role));
          if (!items.length) return null;
          return (
            <section key={group.label} className="sidebar-nav-group">
              <h2 className="sidebar-group-label">{group.label}</h2>
              <div className="grid gap-1">
                {items.map(item => {
                  const active = item.href === '/' ? pathname === '/' : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      onClick={onNavigate}
                      className="sidebar-link"
                    >
                      <NavIcon name={item.icon} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </nav>
      <div className="sidebar-account">
        <div className="sidebar-avatar">{username.slice(0, 1).toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-white">{username}</div>
          <div className="mt-0.5 text-xs capitalize text-white/50">{role}</div>
        </div>
        <ThemeToggle className="theme-toggle-dark" />
        <a href="/logout" className="sidebar-logout" aria-label="Sign out" title="Sign out">
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-[18px]">
            <path d="M8 3H4.5A1.5 1.5 0 0 0 3 4.5v11A1.5 1.5 0 0 0 4.5 17H8M12 6l4 4-4 4M7 10h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </div>
    </>
  );
}

export function DeskNav({ role, username }: { role: Role; username: string }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <>
      <aside className="desktop-sidebar print:hidden">
        <SidebarContent role={role} username={username} pathname={pathname} />
      </aside>

      <header className="mobile-appbar print:hidden">
        <Brand />
        <div className="flex items-center gap-1">
          <ThemeToggle className="theme-toggle-dark" />
          <button
            type="button"
            className="mobile-menu-button"
            aria-expanded={menuOpen}
            aria-controls="mobile-sidebar"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen(open => !open)}
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="size-5">
              {menuOpen
                ? <path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                : <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />}
            </svg>
          </button>
        </div>
      </header>

      {menuOpen && (
        <div className="mobile-sidebar-overlay">
          <button type="button" className="sidebar-scrim" aria-label="Close navigation menu" onClick={() => setMenuOpen(false)} />
          <aside id="mobile-sidebar" aria-label="Mobile navigation" className="mobile-sidebar">
            <SidebarContent role={role} username={username} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}
    </>
  );
}
