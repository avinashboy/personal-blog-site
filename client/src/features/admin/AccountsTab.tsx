// Staff Accounts tab: find by username or email (on Enter), 50 a page, and suspend (after a question) or unsuspend.
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Alert } from '../../components/Alert.tsx';
import { Button, ButtonLink } from '../../components/Button.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { EmptyState } from '../../components/EmptyState.tsx';
import { Loading } from '../../components/Loading.tsx';
import { NotFound } from '../../components/NotFound.tsx';
import { Pager } from '../../components/Pager.tsx';
import { PastTheEnd } from '../../components/PastTheEnd.tsx';
import { ApiError, GENERIC_ERROR } from '../../lib/api.ts';
import { pageParam } from '../reading/readingApi.ts';
import { useLoad } from '../../lib/useLoad.ts';
import { listAccounts, suspendAccount, unsuspendAccount, type Account } from './adminApi.ts';
import { AccountsTable } from './AccountsTable.tsx';
import { SearchField } from './SearchField.tsx';

const FIRST_PAGE = '/admin';
const listHref = (q: string, page = 1) => {
  const params = new URLSearchParams({ ...(q && { q }), ...(page > 1 && { page: String(page) }) }).toString();
  return params ? `${FIRST_PAGE}?${params}` : FIRST_PAGE;
};

export function AccountsTab() {
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') ?? '').trim().toLowerCase();
  const page = pageParam(params.get('page'));
  const list = useLoad(() => listAccounts(page, q), `${page}:${q}`);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toSuspend, setToSuspend] = useState<Account | null>(null);

  async function change(account: Account, action: (id: string) => Promise<unknown>) {
    setBusyId(account.id);
    setActionError(null);
    try {
      await action(account.id);
      list.reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : GENERIC_ERROR);
    } finally {
      setBusyId(null);
      setToSuspend(null);
    }
  }

  if (list.status === 'not-found') return <NotFound />;
  return (
    <>
      <SearchField key={q} id="find" label="Find by username or email" hint="Matches the start of a username or email. Press Enter to search."
        initial={q} onSearch={(text) => setParams(text ? { q: text } : {})} />
      {list.status === 'loading' && <Loading label="Loading accounts" />}
      {list.status === 'error' && (
        <Alert action={<Button onClick={list.reload}>Try again</Button>}>Couldn&apos;t load the accounts. Check your connection and try again.</Alert>
      )}
      {list.status === 'ready' && list.data.total === 0 && (
        q ? (
          <EmptyState title={`No accounts start with “${q}”`} action={<ButtonLink to={FIRST_PAGE}>Clear search</ButtonLink>}>
            Search matches the start of a username or email. Check the spelling or try fewer characters.
          </EmptyState>
        ) : (
          <EmptyState title="No accounts yet">Accounts show here as people sign up.</EmptyState>
        )
      )}
      {list.status === 'ready' && list.data.total > 0 && (
        <>
          {actionError && <Alert>{actionError}</Alert>}
          {list.data.accounts.length > 0 ? (
            <AccountsTable accounts={list.data.accounts} busyId={busyId} onSuspend={setToSuspend} onUnsuspend={(a) => change(a, unsuspendAccount)} />
          ) : (
            <PastTheEnd firstPage={listHref(q)} />
          )}
          <Pager page={page} pageSize={list.data.pageSize} total={list.data.total} hrefFor={(p) => listHref(q, p)} />
        </>
      )}
      <ConfirmDialog
        open={toSuspend !== null} title={`Suspend ${toSuspend?.username ?? ''}?`} confirmLabel="Suspend account" busy={busyId !== null}
        onConfirm={() => toSuspend && change(toSuspend, suspendAccount)} onCancel={() => setToSuspend(null)}
      >
        They&apos;ll be logged out at once, can&apos;t log in, and their posts will show Not found.
      </ConfirmDialog>
    </>
  );
}
