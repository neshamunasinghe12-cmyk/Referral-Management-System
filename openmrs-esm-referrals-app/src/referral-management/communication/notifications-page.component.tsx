import React, { useState } from 'react';
import { ArrowDown, ArrowRight, Checkmark, CheckmarkDouble, Email, Notification, Warning } from '@carbon/react/icons';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { type Category, type ReferralAlert, categories, categoryOf, useReferralInbox } from '../../resources/referral-conversations.resource';
import { markRecordsAsSeen } from '../../resources/seen-records.resource';
import { PanelDialog, PageHeader } from './communication-shared';
import styles from './communication.scss';

function relativeTime(date: number) {
  const minutes = Math.trunc((date - Date.now()) / 60000);
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (Math.abs(minutes) < 1) return format.format(0, 'second');
  if (Math.abs(minutes) < 60) return format.format(minutes, 'minute');
  if (Math.abs(minutes) < 1440) return format.format(Math.trunc(minutes / 60), 'hour');
  return format.format(Math.trunc(minutes / 1440), 'day');
}

export default function NotificationsPage() {
  const { t } = useTranslation();
  const { alerts, unread, isLoading, error, mutate, userUuid, muted, savePreferences } = useReferralInbox();
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState<Category[]>();
  const [saveError, setSaveError] = useState(false);
  const visible = onlyUnread ? unread : alerts;
  const labels: Record<Category, string> = {
    incoming: t('incomingReferralsNav', 'Incoming referrals'),
    accepted: t('acceptedAlert', 'Referral accepted'),
    attention: t('attentionAlert', 'Needs attention'),
    completed: t('completedAlert', 'Referral completed'),
    message: t('referralMessages', 'Messages'),
    counter: t('counterReferrals', 'Counter-Referrals'),
    progress: t('progressAlert', 'Referral in progress'),
  };
  const preferences = t('notificationPreferences', 'Notification preferences');
  const total = (category: Category) => alerts.filter((alert) => categoryOf(alert) === category).length;

  function describe(alert: ReferralAlert) {
    switch (categoryOf(alert)) {
      case 'message':
        return [t('messageFromProvider', 'New message from {{provider}}', { provider: alert.thread.provider }),
          t('messageWaiting', 'Open the conversation to read the latest message.')];
      case 'incoming':
        return [t('newIncomingReferral', 'New incoming referral'), t('incomingAssigned', 'A new referral has been assigned to your receiving queue.')];
      case 'counter':
        return [alert.status === 'REVIEWED' ? t('counterReviewedAlert', 'Counter-referral reviewed') : t('counterReceivedAlert', 'Counter-referral received'),
          t('viewFeedback', 'Open the linked counter-referral to review the feedback.')];
      case 'accepted':
        return [labels.accepted, t('referralAcceptedBy', '{{provider}} accepted your referral.', { provider: alert.thread.provider })];
      case 'progress':
        return [labels.progress, t('referralInProgress', 'The receiving team is reviewing your referral.')];
      case 'completed':
        return [labels.completed, t('referralCompletedBy', 'The receiving team has completed your referral.')];
      case 'attention':
        return [labels.attention, alert.status === 'DECLINED' ? t('referralDeclined', 'The receiving team declined your referral.')
          : alert.status === 'ON_HOLD' ? t('referralHeld', 'Your referral is on hold.') : t('referralException', 'Contact the receiving clinician about this referral.')];
    }
  }

  return (
    <section className={styles.page}>
      <PageHeader title={t('referralNotifications', 'Notifications')} subtitle={t('notificationsIntro', 'Stay updated on your referral activities and messages.')} />
      {isLoading && <p>{t('loadingAlerts', 'Loading notifications…')}</p>}
      {error && <p role="alert">{t('inboxError', 'Could not load the referral inbox. Try refreshing.')} <button onClick={() => void mutate()}>{t('refresh', 'Refresh')}</button></p>}
      {!isLoading && !error && (
        <div className={styles.notifications}>
          <div className={styles.feed}>
            <header className={styles.toolbar}>
              <div>
                <h2>{t('allNotifications', 'All notifications')}</h2>
                <small>{t('recentUpdates', 'Recent updates from your workspace')}</small>
              </div>
              <button className={styles.outline} disabled={!unread.length} onClick={() => markRecordsAsSeen(userUuid, unread)}>
                <CheckmarkDouble size={18} />{t('markAllRead', 'Mark all as read')}
              </button>
            </header>
            <div className={styles.filters}>
              <button aria-pressed={!onlyUnread} onClick={() => setOnlyUnread(false)}>{t('all', 'All')}</button>
              <button aria-pressed={onlyUnread} onClick={() => setOnlyUnread(true)}>{t('unreadRecord', 'Unread')}</button>
            </div>
            <div className={styles.activity}>
              {!visible.length && <p className={styles.empty}>{onlyUnread ? t('noUnread', 'No unread notifications.') : t('noNotifications', 'No notifications yet.')}</p>}
              {visible.slice(0, expanded ? visible.length : 5).map((alert) => {
                const category = categoryOf(alert);
                const [title, description] = describe(alert);
                const Icon = { message: Email, incoming: ArrowDown, attention: Warning, progress: Notification,
                  counter: Notification, accepted: Checkmark, completed: CheckmarkDouble }[category];
                const when = new Date(alert.date).toLocaleString();
                return (
                  <div key={alert.uuid} className={styles.alertRow} data-unread={alert.unread} data-category={category}>
                    {alert.unread && <button className={styles.mark} title={t('markRead', 'Mark as read')} aria-label={t('markRead', 'Mark as read')}
                      onClick={() => markRecordsAsSeen(userUuid, [alert])}><span className={styles.dot} /></button>}
                    <span className={styles.avatar}><Icon size={21} /></span>
                    <div>
                      <strong>{title}</strong>
                      <p>{description}</p>
                      <small title={when}>
                        {alert.thread.destination || alert.thread.provider} · {alert.thread.number} · {' '}
                        {alert.kind === 'update' ? t('createdDate', 'Created {{date}}', { date: when }) : expanded ? when : relativeTime(alert.date)}
                      </small>
                    </div>
                    <Link className={styles.outline} to={alert.path} onClick={() => markRecordsAsSeen(userUuid, [alert])}
                      aria-label={t('viewActivity', 'View {{title}}', { title })}>{t('view', 'View')}</Link>
                  </div>
                );
              })}
            </div>
            <button className={styles.more} aria-expanded={expanded} onClick={() => { setExpanded(!expanded); setOnlyUnread(false); }}>
              {expanded ? t('showRecent', 'Show recent activity') : t('viewAllActivity', 'View all activity')} <ArrowRight size={18} />
            </button>
          </div>
          <aside className={styles.summary}>
            <h2>{t('summary', 'Summary')}</h2>
            <dl>
              {[
                [t('unreadRecord', 'Unread'), unread.length],
                [t('total', 'Total'), alerts.length],
                [t('referrals', 'Referrals'), alerts.filter((item) => item.kind === 'update' || item.kind === 'counter').length],
                [labels.message, total('message')],
              ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            <div className={styles.breakdown}>
              <h3>{t('byType', 'By type')}</h3>
              {categories.filter((key) => (key !== 'progress' && key !== 'counter') || total(key)).map((key) => (
                <div key={key} data-category={key}><span className={styles.dot} />{labels[key]}<strong>{total(key)}</strong></div>
              ))}
            </div>
            <div className={styles.preferences}>
              <strong><Notification size={18} />{preferences}</strong>
              <p>{t('chooseUpdates', 'Choose which referral and message updates you want to be notified about.')}</p>
              <button className={styles.outline} onClick={() => { setEditing(muted); setSaveError(false); }}>
                {t('managePreferences', 'Manage preferences')}
              </button>
            </div>
          </aside>
        </div>
      )}
      {editing && (
        <PanelDialog title={preferences} close={() => setEditing(undefined)}>
          <p>{t('preferenceScope', 'Show these alerts in this browser. Your message inbox stays available.')}</p>
          {categories.map((key) => (
            <label key={key}><input type="checkbox" checked={!editing.includes(key)} onChange={(e) =>
              setEditing(e.target.checked ? editing.filter((id) => id !== key) : [...editing, key])} />{labels[key]}</label>
          ))}
          {saveError && <p role="alert">{t('preferencesFailed', 'Could not save. Allow browser storage and try again.')}</p>}
          <button className={styles.primary} onClick={() => {
            if (savePreferences(editing)) setEditing(undefined);
            else setSaveError(true);
          }}>{t('savePreferences', 'Save preferences')}</button>
        </PanelDialog>
      )}
      <p className={styles.foot}>{t('notificationVisibility', "Notifications are visible to authorized users according to the application's access permissions.")}</p>
    </section>
  );
}
