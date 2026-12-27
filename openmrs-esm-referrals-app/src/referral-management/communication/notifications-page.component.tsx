import React, { useState } from 'react';
import { Button, Checkbox, InlineLoading } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { type ReferralAlert, useReferralInbox } from '../../resources/referral-conversations.resource';
import { markRecordsAsSeen } from '../../resources/seen-records.resource';
import styles from './communication.scss';

export default function NotificationsPage() {
  const { t } = useTranslation();
  const { alerts, unread, isLoading, error, mutate, userUuid } = useReferralInbox();
  const [onlyUnread, setOnlyUnread] = useState(false);
  const visible = onlyUnread ? unread : alerts;

  function title(alert: ReferralAlert) {
    switch (alert.kind) {
      case 'message':
        return t('messageFromProvider', 'New message from {{provider}}', { provider: alert.thread.provider });
      case 'incoming':
        return t('newIncomingReferral', 'New incoming referral');
      case 'counter':
        return alert.status === 'REVIEWED'
          ? t('counterReviewedAlert', 'Counter-referral reviewed')
          : t('counterReceivedAlert', 'Counter-referral received');
      case 'update': {
        const labels = {
          RECEIVED: t('statusAccepted', 'Accepted'),
          IN_PROGRESS: t('statusInProgress', 'In progress'),
          DECLINED: t('statusRejected', 'Rejected'),
          COMPLETED: t('statusCompleted', 'Completed'),
          ON_HOLD: t('statusOnHold', 'On hold'),
          EXCEPTION: t('statusException', 'Exception'),
        };
        return t('referralStatusAlert', 'Referral status: {{status}}', { status: labels[alert.status] });
      }
    }
  }

  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <div>
          <h1>{t('referralNotifications', 'Notifications')}</h1>
          <p>{t('notificationHint', 'Latest referral activity and messages for you.')}</p>
        </div>
        <Button size="md" kind="tertiary" onClick={() => void mutate()}>{t('refresh', 'Refresh')}</Button>
      </header>
      {isLoading && <InlineLoading description={t('loadingAlerts', 'Loading notifications…')} />}
      {error && <p role="alert">{t('inboxError', 'Could not load the referral inbox. Try refreshing.')}</p>}
      {!isLoading && !error && (
        <div className={styles.alerts}>
          <div className={styles.toolbar}>
            <Checkbox
              id="unread-only"
              labelText={t('onlyUnread', 'Unread only ({{total}})', { total: unread.length })}
              checked={onlyUnread}
              onChange={(_, { checked }) => setOnlyUnread(checked)}
            />
            <Button kind="ghost" size="sm" disabled={!unread.length} onClick={() => markRecordsAsSeen(userUuid, unread)}>
              {t('markAllRead', 'Mark all as read')}
            </Button>
          </div>
          {!visible.length && (
            <p className={styles.empty}>
              {onlyUnread ? t('noUnread', 'No unread notifications.') : t('noNotifications', 'No notifications yet.')}
            </p>
          )}
          {visible.map((alert) => (
            <div key={alert.uuid} className={styles.alertRow} data-unread={alert.unread}>
              <Link to={alert.path} onClick={() => markRecordsAsSeen(userUuid, [alert])}>
                <strong>{title(alert)}</strong>
                <span>{alert.thread.number} · {alert.thread.patient}</span>
                <small>
                  {alert.kind === 'update' && t('referralCreatedOn', 'Referral created on ')}
                  {new Date(alert.date).toLocaleString()}
                </small>
              </Link>
              {alert.unread && (
                <Button kind="ghost" size="sm" onClick={() => markRecordsAsSeen(userUuid, [alert])}>
                  {t('markRead', 'Mark as read')}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
