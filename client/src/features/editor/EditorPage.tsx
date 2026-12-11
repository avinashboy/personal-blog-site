// Editor /write/new and /write/:id: title, slug and Markdown text; save a draft, publish, update, unpublish, move to trash. The rail lists the writer's posts.
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';
import { WorkspaceLayout } from '../../layouts/WorkspaceLayout.tsx';
import { Alert, AlertIcon, Notice } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { FieldError } from '../../components/FormField.tsx';
import { NotFound } from '../../components/NotFound.tsx';
import { Prose } from '../../components/Prose.tsx';
import { Segmented } from '../../components/Segmented.tsx';
import { StatusMarker, postStatus } from '../../components/StatusMarker.tsx';
import { ApiError, GENERIC_ERROR, type FieldErrors } from '../../lib/api.ts';
import { shortDate, timeAgo } from '../../lib/dates.ts';
import { useNow } from '../../lib/useNow.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { useLogOut } from '../auth/useLogOut.ts';
import { MoveToTrashDialog } from '../posts/MoveToTrashDialog.tsx';
import { PostRail } from '../posts/PostRail.tsx';
import { createPost, getPost, publishPost, trashPost, unpublishPost, updatePost, type OwnPost } from '../posts/postsApi.ts';
import { useMyPosts } from '../posts/useMyPosts.ts';
import { afterSave, freshDoc, inputOf, isDirty, openedDoc, publishBlock, withSlug, withTitle, type EditorDoc } from './editorDoc.ts';
import { useLeaveGuard } from './useLeaveGuard.ts';

const MARKDOWN_MAX = 100_000;
const VIEWS = [{ value: 'write', label: 'Write' }, { value: 'preview', label: 'Preview' }] as const;
type View = (typeof VIEWS)[number]['value'];
type Save = { state: 'idle' | 'saving' } | { state: 'failed'; reason: string };

const postsIcon = (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
);

const hiddenIcon = (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor" />
  </svg>
);

export function EditorPage() {
  const id = useParams().id ?? 'new';
  const navigate = useNavigate();
  const { user } = useAuth();
  const { onLogOut, error: logOutError } = useLogOut();
  const myPosts = useMyPosts();
  const now = useNow();
  const [doc, setDoc] = useState<EditorDoc>(() => freshDoc(id));
  const [save, setSave] = useState<Save>({ state: 'idle' });
  const [fields, setFields] = useState<FieldErrors>({});
  const [railOpen, setRailOpen] = useState(false);
  const [view, setView] = useState<View>('write');
  const [askTrash, setAskTrash] = useState(false);
  const [trashError, setTrashError] = useState<string | null>(null);

  // Another post (or New post) was opened: start over for it. After our own first save the address moves to
  // the new post's id, which only needs noting (the address can lag behind the save by a render).
  if (id !== doc.forId && id !== doc.saved?.id) {
    setDoc(freshDoc(id));
    setSave({ state: 'idle' });
    setFields({});
    setRailOpen(false);
    setView('write');
  } else if (id !== doc.forId) {
    setDoc((d) => ({ ...d, forId: id }));
  }

  useEffect(() => {
    if (doc.load !== 'loading' || doc.forId !== id) return;
    let live = true;
    getPost(id)
      .then((post) => live && setDoc(openedDoc(id, post)))
      .catch((err) => live && setDoc((d) => ({ ...d, load: err instanceof ApiError && err.status === 404 ? 'not-found' : 'error' })));
    return () => {
      live = false;
    };
  }, [id, doc.load, doc.forId]);

  const dirty = doc.load === 'ready' && isDirty(doc);
  useLeaveGuard(dirty);

  /** Saves what is on screen, then (for Publish post / Unpublish) changes the status. */
  async function onSave(then?: (id: string) => Promise<OwnPost>) {
    const sent = inputOf(doc);
    setSave({ state: 'saving' });
    try {
      let post = doc.saved ? await updatePost(doc.saved.id, sent) : await createPost(sent);
      setDoc((d) => afterSave(d, sent, post));
      if (!doc.saved) navigate(`/write/${post.id}`, { replace: true, state: { saved: true } });
      if (then) {
        post = await then(post.id);
        setDoc((d) => afterSave(d, sent, post));
      }
      setFields({});
      setSave({ state: 'idle' });
      myPosts.reload();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 400 || err.status === 409) && Object.keys(err.fields).length > 0) {
        setFields(err.fields);
        setSave({ state: 'idle' });
        return;
      }
      setSave({
        state: 'failed',
        reason: err instanceof ApiError && err.status === 401 ? 'Your login has expired. Log in again in another tab, then try again.' : 'Check your connection, then try again.',
      });
    }
  }

  /** Moves the saved post to the trash and goes to My posts; the question already said the post leaves, so no leave warning. */
  async function onTrash() {
    setAskTrash(false);
    if (!doc.saved) return;
    setSave({ state: 'saving' });
    setTrashError(null);
    try {
      await trashPost(doc.saved.id);
      navigate('/dashboard', { state: { saved: true } });
    } catch (err) {
      setTrashError(err instanceof ApiError ? err.message : GENERIC_ERROR);
      setSave({ state: 'idle' });
    }
  }

  const rail = <PostRail posts={myPosts} currentId={doc.saved?.id} onRetry={myPosts.reload} />;
  const frame = (main: ReactNode) => (
    <WorkspaceLayout username={user?.username ?? ''} staff={user?.role === 'admin'} onLogOut={onLogOut} rail={rail} railOpen={railOpen} ownMain
      className={['app-editor', view === 'preview' && 'is-preview'].filter(Boolean).join(' ')}>
      <main className="pane-editor">
        <div className="toolbar">
          <Button className="btn-posts" aria-expanded={railOpen} onClick={() => setRailOpen((o) => !o)}>{postsIcon}Posts</Button>
          {doc.load === 'ready' && <p className="status-line">{statusLine(doc, save, dirty, now)}</p>}
          {doc.load === 'ready' && <Segmented label="View" options={VIEWS} value={view} onChange={setView} className="view-toggle" />}
          {doc.load === 'ready' && <ToolbarActions doc={doc} busy={save.state === 'saving'} onSave={onSave} onTrash={() => setAskTrash(true)} />}
        </div>
        {logOutError && <Alert>{logOutError}</Alert>}
        {trashError && <Alert>{trashError}</Alert>}
        {doc.load === 'ready' && doc.saved?.hidden && (
          <Notice icon={hiddenIcon}><span className="msg-title">Hidden by staff.</span> Readers can&apos;t see this post. You can still edit, unpublish or delete it.</Notice>
        )}
        <MoveToTrashDialog post={askTrash ? doc.saved ?? null : null} onConfirm={onTrash} onCancel={() => setAskTrash(false)} />
        {main}
      </main>
      {doc.load === 'ready' && (
        <section className="preview" aria-labelledby="preview-h">
          <h2 className="preview-label" id="preview-h">Preview</h2>
          <Prose title={doc.title} titleLevel={2} byline={byline(user?.username ?? '', doc)} markdown={doc.markdown} />
        </section>
      )}
    </WorkspaceLayout>
  );

  if (doc.load === 'loading') {
    return frame(
      <div className="editor-body" role="status" aria-label="Loading the post">
        <h1 className="sr-only">Edit post</h1>
        <span className="skeleton" />
        <span className="skeleton" />
        <span className="skeleton" />
      </div>,
    );
  }
  if (doc.load === 'not-found') return frame(<div className="editor-body"><NotFound backTo="/dashboard" backLabel="Go to My posts" /></div>);
  if (doc.load === 'error') {
    return frame(
      <div className="editor-body">
        <h1 className="sr-only">Edit post</h1>
        <Alert action={<Button onClick={() => setDoc(freshDoc(id))}>Try again</Button>}>Couldn&apos;t load this post. Check your connection and try again.</Alert>
      </div>,
    );
  }

  const blocked = publishBlock(doc);
  const slugWarning = doc.saved?.status === 'published' && doc.slug !== doc.saved.slug;
  const describe = (field: string, extra?: string) => [fields[field] && `${field}-err`, extra].filter(Boolean).join(' ') || undefined;
  return frame(
    <>
      {save.state === 'failed' && (
        <Alert action={<Button onClick={() => onSave()}>Retry save</Button>}>
          <span className="msg-title">Couldn&apos;t save. Your text is still here.</span>
          <br />
          {save.reason}
        </Alert>
      )}
      <div className="editor-body">
        <h1 className="sr-only">{doc.saved ? 'Edit post' : 'New post'}</h1>
        <label className="sr-only" htmlFor="title">Title</label>
        <textarea
          className="field-title" id="title" rows={1} placeholder="Untitled" value={doc.title}
          aria-invalid={fields.title ? true : undefined} aria-describedby={describe('title')}
          onChange={(e) => setDoc((d) => withTitle(d, e.target.value.replace(/\n/g, ' ')))}
        />
        {fields.title && <FieldError id="title-err">{fields.title}</FieldError>}
        {!fields.title && blocked && <p className="hint" id="publish-hint">{blocked}</p>}
        <div className="slug-line">
          <label className="sr-only" htmlFor="slug">Link to the post</label>
          <span aria-hidden="true">{`${window.location.host}/@${user?.username ?? ''}/`}</span>
          <input
            className="field-slug" id="slug" value={doc.slug} placeholder="made-from-the-title" spellCheck={false} autoCapitalize="off"
            aria-invalid={fields.slug ? true : undefined} aria-describedby={describe('slug', slugWarning ? 'slug-warn' : undefined)}
            onChange={(e) => setDoc((d) => withSlug(d, e.target.value))}
          />
          {fields.slug && <FieldError id="slug-err">{fields.slug}</FieldError>}
        </div>
        {slugWarning && (
          <div className="notice" id="slug-warn">
            <AlertIcon />
            <p>Changing the link breaks the old one. Anyone with the old link will see Not found.</p>
          </div>
        )}
        <label className="sr-only" htmlFor="md">Post text in Markdown</label>
        <textarea
          className="field-md" id="md" value={doc.markdown}
          aria-invalid={fields.markdown ? true : undefined} aria-describedby={describe('markdown', 'count')}
          onChange={(e) => setDoc((d) => ({ ...d, markdown: e.target.value }))}
        />
        {fields.markdown && <FieldError id="markdown-err">{fields.markdown}</FieldError>}
        <div className="editor-foot">
          <span>Markdown</span>
          <span id="count" className="num">{doc.markdown.length.toLocaleString('en')} / {MARKDOWN_MAX.toLocaleString('en')} characters</span>
        </div>
      </div>
    </>,
  );
}

interface ToolbarProps {
  doc: EditorDoc;
  busy: boolean;
  onSave: (then?: (id: string) => Promise<OwnPost>) => void;
  onTrash: () => void;
}

/**
 * A draft: Save draft and Publish post. A published post: Unpublish and Update post. Publish and Update need a title and text.
 * A saved post can also be moved to the trash.
 */
function ToolbarActions({ doc, busy, onSave, onTrash }: ToolbarProps) {
  const blocked = publishBlock(doc);
  const trash = doc.saved && <Button variant="plain" onClick={onTrash} disabled={busy}>Move to trash</Button>;
  if (doc.saved?.status === 'published') {
    return (
      <div className="toolbar-actions">
        {trash}
        <Button variant="plain" onClick={() => onSave(unpublishPost)} disabled={busy}>Unpublish</Button>
        <Button variant="primary" onClick={() => onSave()} disabled={busy || blocked !== null}
          aria-describedby={blocked ? 'publish-hint' : undefined}>Update post</Button>
      </div>
    );
  }
  return (
    <div className="toolbar-actions">
      {trash}
      <Button variant="plain" onClick={() => onSave()} disabled={busy}>Save draft</Button>
      <Button variant="primary" onClick={() => onSave(publishPost)} disabled={busy || blocked !== null}
        aria-describedby={blocked ? 'publish-hint' : undefined}>Publish post</Button>
    </div>
  );
}

function byline(username: string, doc: EditorDoc) {
  const published = doc.saved?.status === 'published' && doc.saved.firstPublishedAt;
  return `${username} · ${published ? shortDate(published) : 'Draft, not published yet'}`;
}

function statusLine(doc: EditorDoc, save: Save, dirty: boolean, now: number) {
  const status = doc.saved ? postStatus(doc.saved) : 'draft';
  let words: string;
  if (save.state === 'saving') words = 'Saving…';
  else if (save.state === 'failed' || !doc.saved) words = 'Not saved';
  else if (dirty) words = 'Unsaved changes';
  else words = `${doc.saved.status === 'published' ? 'Updated' : 'Saved'} ${timeAgo(doc.saved.updatedAt, now)}`;
  return <><StatusMarker status={status} /> · {words}</>;
}
