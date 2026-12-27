import React, { useEffect, useRef, useState } from 'react';
import { Add, ArrowLeft, Attachment, Checkmark, Close, Information, Search, Send } from '@carbon/react/icons';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  type Conversation, type Message, downloadFile, isAllowedFile, lastActivity, maxMessageLength,
  sendMessage, useConversation, useReferralInbox,
} from '../../resources/referral-conversations.resource';
import { markRecordAsSeen } from '../../resources/seen-records.resource';
import { Avatar, PageHeader, PanelDialog, timeOfDay } from './communication-shared';
import styles from './communication.scss';

function Composer({ thread, onSent, disabled }: {
  thread: Conversation;
  onSent: (message: Message) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [file, setFile] = useState<File>();
  const [error, setError] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const fileHint = t('fileHint', 'Use a PDF, PNG or JPEG up to 1 MB with a simple filename.');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.trim() || sending || disabled) return;
    setSending(true);
    setError('');
    try {
      const sent = await sendMessage(thread, draft, file);
      setDraft('');
      setFile(undefined);
      onSent(sent);
    } catch {
      setError(t('messageFailed', 'Could not send. Your draft is here to retry.') + (file ? ' ' + fileHint : ''));
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className={styles.composer}>
      <label htmlFor="referral-message">{t('messageBody', 'Message')}</label>
      <textarea
        id="referral-message"
        placeholder={t('writeTo', 'Write a message to {{provider}}…', { provider: thread.provider })}
        value={draft}
        rows={2}
        maxLength={maxMessageLength}
        disabled={sending || disabled}
        onChange={(event) => setDraft(event.target.value)}
      />
      {error && <p role="alert">{error}</p>}
      <div className={styles.row}>
        <input hidden type="file" ref={picker} accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => {
          const selected = e.target.files?.[0];
          e.target.value = '';
          if (!selected) return;
          const valid = isAllowedFile(selected);
          setFile(valid ? selected : undefined);
          setError(valid ? '' : fileHint);
        }} />
        {file ? (
          <button type="button" disabled={sending} onClick={() => { setFile(undefined); setError(''); }}>
            {file.name}<Close aria-label={t('removeAttachment', 'Remove attachment')} />
          </button>
        ) : (
          <button type="button" disabled={sending || disabled} title={fileHint} onClick={() => picker.current?.click()}>
            <Attachment size={19} />{t('attachFile', 'Attach file')}
          </button>
        )}
        <button className={styles.primary} type="submit" disabled={!draft.trim() || sending || disabled}>
          <Send size={17} />{sending ? t('sendingMessage', 'Sending…') : t('sendMessage', 'Send Message')}
        </button>
      </div>
    </form>
  );
}

function MessageThread({ thread, userUuid, refreshInbox }: {
  thread: Conversation;
  userUuid: string;
  refreshInbox: () => void;
}) {
  const { t } = useTranslation();
  const { data: messages, error, isLoading, mutate } = useConversation(userUuid, thread);
  const [showInfo, setShowInfo] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  const latest = messages?.at(-1)?.uuid;
  const received = messages?.filter((message) => !message.mine).at(-1)?.uuid;
  const info = t('conversationInfo', 'Conversation Info');

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [latest]);

  useEffect(() => {
    if (received) markRecordAsSeen(userUuid, received, 'MESSAGE');
  }, [userUuid, received]);

  return (
    <section className={styles.thread}>
      <header className={styles.threadHeader}>
        <Link className={styles.back} aria-label={t('allConversations', 'All conversations')} to="/messages"><ArrowLeft /></Link>
        <Avatar name={thread.provider} />
        <div>
          <h2>{thread.provider}</h2>
          <small>{thread.department || thread.number} · {t('clinician', 'Clinician')}</small>
        </div>
        <button className={styles.outline} onClick={() => setShowInfo(true)} aria-label={info}>
          <Information size={18} /><span>{info}</span>
        </button>
      </header>
      {showInfo && (
        <PanelDialog title={info} close={() => setShowInfo(false)}>
          <p><strong>{thread.provider}</strong> · {thread.department || t('clinician', 'Clinician')}</p>
          <p>{thread.number} · {thread.patient}</p>
          <p>{thread.incoming ? t('incomingThread', 'Incoming referral') : t('sentThread', 'Sent referral')}
            {' · '}{new Date(thread.activated).toLocaleDateString()}</p>
          <p>{t('threadPrivacy', 'Only the referring and receiving clinicians can access this conversation.')}</p>
          {thread.incoming && <Link to={`/incoming-referrals/${encodeURIComponent(thread.uuid)}`}>{t('openReferral', 'Open referral')}</Link>}
        </PanelDialog>
      )}
      <div className={styles.history} role="log" aria-label={t('referralMessages', 'Messages')} ref={log}>
        {isLoading && <p>{t('loadingMessages', 'Loading messages…')}</p>}
        {error && <p role="alert">{t('historyError', 'Could not load messages.')} <button onClick={() => void mutate()}>{t('refresh', 'Refresh')}</button></p>}
        {!error && messages?.length === 0 && (
          <p className={styles.empty}>{t('startThread', 'No messages yet. Send the first message about this referral.')}</p>
        )}
        {messages?.map((message, index) => {
          const day = new Date(message.sentAt).toDateString();
          const newDay = index === 0 || day !== new Date(messages[index - 1].sentAt).toDateString();
          return (
            <React.Fragment key={message.uuid}>
              {newDay && <small className={styles.day}>
                {day === new Date().toDateString() ? t('today', 'Today') : new Date(message.sentAt).toLocaleDateString()}
              </small>}
              <div className={message.mine ? styles.mine : styles.theirs}>
                {!message.mine && <Avatar name={thread.provider} />}
                <div>
                  <small>{message.mine ? t('messageYou', 'You') : thread.provider} · {timeOfDay(message.sentAt)}</small>
                  <p>{message.body}</p>
                  {message.fileName && (
                    <button onClick={async () => {
                      setDownloadError(false);
                      try { await downloadFile(thread, message); } catch { setDownloadError(true); }
                    }}><Attachment />{message.fileName}</button>
                  )}
                  {message.mine && <small className={styles.sent}><Checkmark />{t('sentMessages', 'Sent')}</small>}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
      {downloadError && <p role="alert">{t('downloadFailed', 'Could not download this attachment.')}</p>}
      <Composer thread={thread} disabled={!messages || !!error} onSent={(sent) => {
        void mutate((current = []) => [...current.filter((item) => item.uuid !== sent.uuid), sent], { revalidate: true });
        refreshInbox();
      }} />
    </section>
  );
}

function matches(thread: Conversation, query: string) {
  return [thread.number, thread.patient, thread.provider, thread.department].join(' ').toLowerCase().includes(query.trim().toLowerCase());
}

export default function MessagesPage() {
  const { t } = useTranslation();
  const { uuid } = useParams();
  const navigate = useNavigate();
  const { threads, unreadThreads, isLoading, error, mutate, userUuid } = useReferralInbox(true);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [creating, setCreating] = useState(false);
  const [recipient, setRecipient] = useState('');
  const selected = threads.find((thread) => thread.uuid === uuid);
  const inbox = threads.filter((thread) => thread.lastReceived || thread.lastSent || thread.uuid === uuid);
  const filtered = inbox.filter((thread) => matches(thread, query) &&
    (filter === 'all' || (filter === 'unread' ? unreadThreads.has(thread.uuid) : !!thread.lastSent)));
  const newMessage = t('newMessage', 'New Message');
  const search = t('searchClinicians', 'Search clinicians…');

  return (
    <section className={styles.page}>
      <PageHeader title={t('referralMessages', 'Messages')} subtitle={t('messagesIntro', 'Send and receive messages with other clinicians.')}>
        <button className={styles.primary} disabled={!threads.length} onClick={() => { setRecipient(''); setCreating(true); }}>
          <Add size={20} />{newMessage}
        </button>
      </PageHeader>
      {creating && (
        <PanelDialog title={newMessage} close={() => setCreating(false)}>
          <p>{t('chooseRecipient', 'Select the clinician and referral to start or reopen a conversation.')}</p>
          <input type="search" aria-label={search} placeholder={search} value={recipient} onChange={(e) => setRecipient(e.target.value)} />
          {threads.filter((thread) => matches(thread, recipient)).map((thread) => (
            <button className={styles.recipient} key={thread.uuid} onClick={() => {
              setCreating(false);
              setFilter('all');
              setQuery('');
              navigate(`/messages/${encodeURIComponent(thread.uuid)}`);
            }}>
              <Avatar name={thread.provider} />
              <span>{thread.provider} · {thread.department}<br /><small>{thread.number} · {thread.patient}</small></span>
            </button>
          ))}
          {!threads.some((thread) => matches(thread, recipient)) && <p>{t('noRecipients', 'No matching referrals.')}</p>}
        </PanelDialog>
      )}
      {isLoading && <p>{t('loadingMessages', 'Loading messages…')}</p>}
      {error && <p role="alert">{t('inboxError', 'Could not load the referral inbox. Try refreshing.')} <button onClick={() => void mutate()}>{t('refresh', 'Refresh')}</button></p>}
      {!isLoading && !error && !threads.length && (
        <p className={styles.empty}>{t('noConversations', 'No referrals with two assigned providers are available to you.')}</p>
      )}
      {!!threads.length && (
        <div className={styles.split} data-selected={!!selected}>
          <aside className={styles.sidebar}>
            <div className={styles.inboxTop}>
              <h2>{t('inbox', 'Inbox')} <span className={styles.count}>{inbox.length}</span></h2>
              <label className={styles.search}>
                <Search size={18} />
                <input type="search" aria-label={search} placeholder={search} value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
              <div className={styles.filters}>
                {Object.entries({ all: t('all', 'All'), unread: t('unreadRecord', 'Unread'), sent: t('sentMessages', 'Sent') }).map(([key, label]) => (
                  <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>
                ))}
              </div>
            </div>
            <div className={styles.list}>
              {filtered.map((thread) => (
                <Link key={thread.uuid} className={styles.choice} to={`/messages/${encodeURIComponent(thread.uuid)}`}
                  aria-current={thread.uuid === uuid ? 'page' : undefined}>
                  <Avatar name={thread.provider} />
                  <div>
                    <strong>{thread.provider}</strong>
                    <span>{thread.department || thread.number} · {thread.department ? thread.number : thread.patient}</span>
                    <small>{thread.preview || thread.patient}</small>
                  </div>
                  <div className={styles.stamp}>
                    <small>{timeOfDay(lastActivity(thread))}</small>
                    {unreadThreads.has(thread.uuid) && <span className={styles.dot} role="img" aria-label={t('unreadRecord', 'Unread')} />}
                  </div>
                </Link>
              ))}
              {!filtered.length && <p className={styles.empty}>{!inbox.length ? t('emptyInbox', 'Choose New Message to start a conversation.') : t('noThreadMatches', 'No matching conversations.')}</p>}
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
      <p className={styles.foot}>{t('messageVisibility', "Messages are visible to authorized users according to the application's access permissions.")}</p>
    </section>
  );
}
