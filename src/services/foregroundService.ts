import i18n from 'i18next';
import { Platform } from 'react-native';
import notifee, {
  AndroidForegroundServiceType,
  AndroidImportance,
  EventType,
  type Event,
} from 'react-native-notify-kit';

import { appLog } from '../util/logger';
import { loopbackAudio } from './loopbackAudio';

const CHANNEL_ID = 'mic-live';
const NOTIFICATION_ID = 'mic-live';
const STOP_ACTION_ID = 'stop';

const stopStreaming = async () => {
  await loopbackAudio.stop();
  await notifee.stopForegroundService();
};

const handleNotificationEvent = async (event: Event) => {
  if (event.type !== EventType.ACTION_PRESS || event.detail.pressAction?.id !== STOP_ACTION_ID)
    return;
  appLog.info('Loopback stop requested from the notification');
  await stopStreaming();
};

export const registerForegroundService = () => {
  notifee.registerForegroundService(() => {
    loopbackAudio.start().catch(e => appLog.error('Foreground service restart failed', e));
    return new Promise<void>(() => {
      appLog.info('Foreground service started');
    });
  });
  notifee.onBackgroundEvent(handleNotificationEvent);
  notifee.onForegroundEvent(handleNotificationEvent);
};

export const foregroundService = {
  async start() {
    await notifee.requestPermission().catch(e => appLog.warn('Notification permission failed', e));
    const { speakerName } = await loopbackAudio.getAudioOutputInfo();
    await notifee.createChannel({
      id: CHANNEL_ID,
      name: i18n.t('notification:channel'),
      importance: AndroidImportance.LOW,
    });
    await notifee.displayNotification({
      id: NOTIFICATION_ID,
      title: i18n.t('notification:mic-live'),
      body: speakerName
        ? i18n.t('notification:streaming', { speaker: speakerName })
        : i18n.t('notification:streaming-no-speaker'),
      android: {
        channelId: CHANNEL_ID,
        asForegroundService: true,
        ongoing: true,
        importance: AndroidImportance.LOW,
        actions: [{ title: i18n.t('notification:stop'), pressAction: { id: STOP_ACTION_ID } }],
        ...(Number(Platform.Version) >= 34 && {
          foregroundServiceTypes: [AndroidForegroundServiceType.FOREGROUND_SERVICE_TYPE_MICROPHONE],
        }),
      },
    });
  },
  stop() {
    return notifee.stopForegroundService();
  },
};
