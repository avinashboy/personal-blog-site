// The Posts / Trash tabs of My posts, also at the top of the editor's rail.
import { Tabs } from '../../components/Tabs.tsx';

export function PostListTabs({ current }: { current: 'posts' | 'trash' }) {
  return (
    <Tabs
      label="Post lists"
      tabs={[
        { to: '/dashboard', label: 'Posts', current: current === 'posts' },
        { to: '/dashboard/trash', label: 'Trash', current: current === 'trash' },
      ]}
    />
  );
}
