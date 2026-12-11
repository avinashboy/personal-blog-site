// The "Move to trash?" question, the same on My posts and in the editor. Open while `post` is set.
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { TRASH_DAYS } from './postsApi.ts';

interface Props {
  post: { title: string } | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function MoveToTrashDialog({ post, onConfirm, onCancel }: Props) {
  return (
    <ConfirmDialog open={post !== null} title="Move to trash?" confirmLabel="Move to trash" onConfirm={onConfirm} onCancel={onCancel}>
      {`‘${post?.title || 'Untitled'}’ will leave your blog and go to the trash. You can restore it within ${TRASH_DAYS} days.`}
    </ConfirmDialog>
  );
}
