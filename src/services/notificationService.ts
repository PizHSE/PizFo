import { db, generateId } from '../db/database';
import type { Member, NotificationEventType, NotificationLog } from '../types/models';

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'UNSUPPORTED'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'UNSUPPORTED';
  }
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function getBrowserNotificationStatus(): NotificationPermission | 'UNSUPPORTED' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'UNSUPPORTED';
  }
  return Notification.permission;
}

export interface DispatchNotificationInput {
  eventType: NotificationEventType;
  title: string;
  body: string;
  recipients: Member[];
}

export async function dispatchNotification(
  input: DispatchNotificationInput
): Promise<NotificationLog> {
  const settings = await db.departmentSettings.get('default');
  const webhookUrl = settings?.notificationWebhookUrl?.trim() ?? '';

  const emailRecipients: Member[] = [];
  const pushRecipients: Member[] = [];

  for (const m of input.recipients) {
    const pref = m.notificationPreference ?? 'BOTH';
    if (pref === 'EMAIL' || pref === 'BOTH') emailRecipients.push(m);
    if (pref === 'PUSH' || pref === 'BOTH') pushRecipients.push(m);
  }

  const channels: ('EMAIL' | 'PUSH')[] = [];
  if (pushRecipients.length > 0) channels.push('PUSH');
  if (emailRecipients.length > 0) channels.push('EMAIL');

  let status: NotificationLog['status'] = 'DELIVERED_LOCAL';

  // 1. Trigger native Web Push Notification via Service Worker or Notification API
  if (pushRecipients.length > 0 && typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') {
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && typeof reg.showNotification === 'function') {
            await reg.showNotification(input.title, {
              body: input.body,
              icon: './icon.svg',
              tag: `pizfo-${input.eventType}-${Date.now()}`,
            });
            status = 'PUSH_SENT';
          } else {
            new Notification(input.title, { body: input.body, icon: './icon.svg' });
            status = 'PUSH_SENT';
          }
        } else {
          new Notification(input.title, { body: input.body, icon: './icon.svg' });
          status = 'PUSH_SENT';
        }
      } catch {
        // Fallback to local log if browser blocks notification in non-secure context
      }
    }
  }

  // 2. Dispatch optional Email Webhook / Supabase Edge Function / Resend Relay
  if (emailRecipients.length > 0 && webhookUrl && typeof navigator !== 'undefined' && navigator.onLine) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'PizFö',
          eventType: input.eventType,
          title: input.title,
          body: input.body,
          recipients: emailRecipients.map((m) => ({
            name: `${m.firstName} ${m.lastName}`,
            badgeNumber: m.badgeNumber,
            email: m.email || `badge${m.badgeNumber}@department.local`,
          })),
          sentAt: new Date().toISOString(),
        }),
      });
      status = 'DISPATCHED_WEBHOOK';
    } catch {
      // Keep local log even if webhook is unreachable offline
    }
  }

  const recipientSummary =
    input.recipients.length === 0
      ? 'No eligible subscribers'
      : input.recipients.length <= 3
      ? input.recipients.map((m) => `${m.rank.split(' ')[0]} ${m.lastName}`).join(', ')
      : `${input.recipients.slice(0, 2).map((m) => m.lastName).join(', ')} +${
          input.recipients.length - 2
        } qualified crew`;

  const log: NotificationLog = {
    id: generateId('ntf'),
    eventType: input.eventType,
    recipientSummary,
    channels: channels.length > 0 ? channels : ['PUSH'],
    title: input.title,
    body: input.body,
    status,
    createdAt: new Date().toISOString(),
  };

  await db.notificationLogs.put(log);
  return log;
}
