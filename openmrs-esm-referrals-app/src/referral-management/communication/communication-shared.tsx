import React, { useEffect, useRef } from 'react';
import { Close } from '@carbon/react/icons';
import { useTranslation } from 'react-i18next';
import styles from './communication.scss';

export function PageHeader({ title, subtitle, children }: React.PropsWithChildren<{ title: string; subtitle: string }>) {
  const { t } = useTranslation();
  return (
    <header className={styles.heading}>
      <div>
        <small>{t('communicationPath', 'Workspace / Communication & Reports')} / {title}</small>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {children}
    </header>
  );
}

export function PanelDialog({ title, close, children }: React.PropsWithChildren<{ title: string; close: () => void }>) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className={styles.dialog} aria-label={title} onCancel={close}>
      <header className={styles.row}>
        <h2>{title}</h2>
        <button onClick={close} aria-label={t('close', 'Close')}><Close size={20} /></button>
      </header>
      {children}
    </dialog>
  );
}

export function Avatar({ name }: { name: string }) {
  const parts = name.trim().replace(/^dr\.?\s+/i, '').split(/\s+/);
  const initials = parts.length > 1 ? parts[0][0] + parts.at(-1)[0] : parts[0].slice(0, 2);
  return <span aria-hidden="true" className={styles.avatar}>{initials.toUpperCase()}</span>;
}

export function timeOfDay(date: number) {
  return new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
