import React, { useEffect, useRef, useState } from 'react';
import { Button, InlineLoading, Search, TextArea } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import {
  type Conversation,
  lastActivity,
  maxMessageLength,
  sendMessage,
  useConversation,
  useReferralInbox,
} from '../../resources/referral-conversations.resource';
import { markRecordAsSeen } from '../../resources/seen-records.resource';
import styles from './communication.scss';

interface ThreadProps {
  thread: Conversation;
  userUuid: string;
  refreshInbox: () => void;
}

function MessageThread({ thread, userUuid, refreshInbox }: ThreadProps) {
  const { t } = useTranslation();
  const { data: messages, error, isLoading, mutate } = useConversation(userUuid, thread);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const latest = messages?.at(-1)?.uuid;
  const received = messages?.filter((message) => !message.mine).at(-1)?.uuid;

  useEffect(() => {
    if (log.current) {
      log.current.scrollTop = log.current.scrollHeight;
    }
  }, [latest]);

  useEffect(() => {
    // Only acknowledge messages actually loaded in this conversation.
    if (received) {
      markRecordAsSeen(userUuid, received, 'MESSAGE');
    }
  }, [userUuid, received]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.trim() || sending) {
      return;
    }
    setSending(true);
    setFailed(false);
    try {
      const sent = await sendMessage(thread, draft);
      setDraft('');
      void mutate((current = []) => [...current.filter((item) => item.uuid !== sent.uuid), sent], { revalidate: true });
      refreshInbox();
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className={styles.thread}>
      <header className={styles.threadHeader}>
        <Link className={styles.back} to="/messages">{t('allConversations', 'All conversations')}</Link>
        <h2>{thread.provider}</h2>
        <p>{thread.number} · {thread.patient}</p>
      </header>
      <div className={styles.history} role="log" aria-label={t('referralMessages', 'Messages')} ref={log}>
        {isLoading && <InlineLoading description={t('loadingMessages', 'Loading messages…')} />}
        {error && (
          <p role="alert">
            {t('historyError', 'Could not load messages.')}
            <Button kind="ghost" size="sm" onClick={() => void mutate()}>{t('refresh', 'Refresh')}</Button>
          </p>
        )}
        {!error && messages?.length === 0 && (
          <p className={styles.empty}>{t('startThread', 'No messages yet. Send the first message about this referral.')}</p>
        )}
        {messages?.map((message) => (
          <div key={message.uuid} className={message.mine ? styles.mine : styles.theirs}>
            <small>{message.mine ? t('messageYou', 'You') : thread.provider} · {new Date(message.sentAt).toLocaleString()}</small>
            <p>{message.body}</p>
          </div>
        ))}
      </div>
      <form onSubmit={submit} className={styles.composer}>
        <TextArea
          id="referral-message"
          labelText={t('messageBody', 'Message')}
          placeholder={t('messagePlaceholder', 'Write a message about this referral')}
          value={draft}
          rows={3}
          maxLength={maxMessageLength}
          enableCounter
          disabled={sending || !messages}
          onChange={(event) => setDraft(event.target.value)}
        />
        <div className={styles.actions}>
          {failed && <span role="alert">{t('messageFailed', 'Could not send. Your draft is here to retry.')}</span>}
          <Button size="md" type="submit" disabled={!draft.trim() || sending || !messages || !!error}>
            {sending ? t('sendingMessage', 'Sending…') : t('sendMessage', 'Send message')}
          </Button>
        </div>
      </form>
    </section>
  );
}

export default function MessagesPage() {
  const { t } = useTranslation();
  const { uuid } = useParams();
  const { threads, unreadThreads, isLoading, error, mutate, userUuid, refresh } = useReferralInbox();
  const [query, setQuery] = useState('');
  const selected = threads.find((thread) => thread.uuid === uuid);
  const filtered = threads.filter(({ number, patient, provider }) =>
    [number, patient, provider].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <div>
          <h1>{t('referralMessages', 'Messages')}</h1>
          <p>{t('messagesHint', 'Select a referral to contact the other provider.')}</p>
        </div>
        <Button size="md" kind="tertiary" onClick={() => refresh(selected)}>{t('refresh', 'Refresh')}</Button>
      </header>
      {isLoading && <InlineLoading description={t('loadingMessages', 'Loading messages…')} />}
      {error && <p role="alert">{t('inboxError', 'Could not load the referral inbox. Try refreshing.')}</p>}
      {!isLoading && !error && !threads.length && (
        <p className={styles.empty}>{t('noConversations', 'No referrals with two assigned providers are available to you.')}</p>
      )}
      {!!threads.length && (
        <div className={styles.split} data-selected={!!selected}>
          <aside className={styles.sidebar}>
            <Search
              id="search-conversations"
              labelText={t('searchConversations', 'Search conversations')}
              placeholder={t('conversationSearchHint', 'Patient, provider or referral number')}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onClear={() => setQuery('')}
            />
            <div className={styles.list}>
              {filtered.map((thread) => (
                <Link
                  key={thread.uuid}
                  className={styles.choice}
                  to={`/messages/${encodeURIComponent(thread.uuid)}`}
                  aria-current={thread.uuid === uuid ? 'page' : undefined}
                >
                  <strong>{thread.provider}</strong>
                  <span>{thread.number} · {thread.patient}</span>
                  <small>
                    {thread.lastSent || thread.lastReceived
                      ? new Date(lastActivity(thread)).toLocaleString()
                      : t('startConversation', 'Start conversation')}
                    {unreadThreads.has(thread.uuid) && <b className={styles.badge}>{t('unreadRecord', 'Unread')}</b>}
                  </small>
                </Link>
              ))}
              {!filtered.length && <p className={styles.empty}>{t('noThreadMatches', 'No matching conversations.')}</p>}
            </div>
          </aside>
          {selected ? (
            <MessageThread key={userUuid + selected.uuid + selected.providerUuid} thread={selected} userUuid={userUuid} refreshInbox={() => void mutate()} />
          ) : (
            <p className={styles.empty}>
              {uuid ? t('threadUnavailable', 'This conversation is unavailable.') : t('chooseThread', 'Choose a conversation to view messages.')}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
