// Tabs: links between lists of one screen (Posts / Trash; Accounts / Posts); the open one is marked. See .tabs/.tab.
import { Link } from 'react-router';

export interface TabLink {
  to: string;
  label: string;
  current: boolean;
}

export function Tabs({ label, tabs }: { label: string; tabs: TabLink[] }) {
  return (
    <nav className="tabs" aria-label={label}>
      {tabs.map((t) => (
        <Link key={t.to} className="tab" to={t.to} aria-current={t.current ? 'page' : undefined}>{t.label}</Link>
      ))}
    </nav>
  );
}
