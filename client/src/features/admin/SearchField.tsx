// A staff list's search box: one labelled field that searches when Enter is pressed. See .table-tools.
import { useState } from 'react';
import { FormField } from '../../components/FormField.tsx';

interface Props {
  id: string;
  label: string;
  hint?: string;
  initial: string;
  /** Called with the trimmed, lowercase text (usernames and emails are lowercase). */
  onSearch: (text: string) => void;
}

export function SearchField({ id, label, hint, initial, onSearch }: Props) {
  const [text, setText] = useState(initial);
  return (
    <form className="table-tools" role="search" onSubmit={(e) => {
      e.preventDefault();
      onSearch(text.trim().toLowerCase());
    }}>
      <FormField id={id} label={label} hint={hint} type="search" autoComplete="off" maxLength={254} value={text} onChange={(e) => setText(e.target.value)} />
    </form>
  );
}
