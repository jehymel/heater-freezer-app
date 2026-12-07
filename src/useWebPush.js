// src/useWebPush.js
// Client hook & event dispatcher for lock-screen Web Push notifications.

import { useState, useEffect, useCallback, useRef } from 'react';
import { auth } from './firebase';

const PREFS_STORAGE_KEY = 'hf_push_prefs_v1';

export const DEFAULT_PUSH_PREFS = {
  trashTalk: true,
  highlights: true,
  closeouts: true,
  commissioner: true,
};

function loadStoredPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PUSH_PREFS };
    const parsed = JSON.parse(raw);
    return {
      trashTalk: parsed.trashTalk !== false,
      highlights: parsed.highlights !== false,
      closeouts: parsed.closeouts !== false,
      commissioner: parsed.commissioner !== false,
    };
  } catch {
    return { ...DEFAULT_PUSH_PREFS };
  }
}

function saveStoredPrefs(prefs) {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buf) {
  if (!buf) return '';
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function getAuthHeaders(forceRefresh = false) {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  const idToken = await currentUser.getIdToken(forceRefresh);
  return {
    'X-Firebase-Auth': idToken,
    'Content-Type': 'application/json',
  };
}

async function authedPushFetch(url, payload) {
  let headers = await getAuthHeaders(false);
  if (!headers) {
    return { res: null, data: { error: 'Still signing in — wait a moment and try again.' } };
  }
  let res = await fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers,
    body: JSON.stringify(payload),
  });
  if (res.status === 401) {
    headers = await getAuthHeaders(true);
    if (headers) {
      res = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify(payload),
      });
    }
  }
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

let cachedPushConfig = null;
async function fetchPushConfig(force = false) {
  if (cachedPushConfig && !force) return cachedPushConfig;
  const res = await fetch('/api/push/config', { credentials: 'same-origin' });
  if (!res.ok) throw new Error('Could not load notification config');
  const data = await res.json();
  cachedPushConfig = data;
  return data;
}

export async function dispatchEventPush({
  eventId,
  category,
  title,
  body,
  url = '/',
  tag,
  includeSelf = false,
}) {
  if (!eventId || !category || !title || !body) {
    return { ok: false, sent: 0, error: 'Missing alert details' };
  }
  try {
    const { res, data } = await authedPushFetch('/api/push/send', {
      eventId,
      category,
      title: String(title).slice(0, 80),
      body: String(body).slice(0, 240),
      url,
      tag,
      includeSelf,
    });
    if (!res || !res.ok) {
      return {
        ok: false,
        sent: 0,
        error: data?.error || (res ? `Alert request failed (${res.status})` : 'Not signed in yet'),
      };
    }
    return data;
  } catch {
    return { ok: false, sent: 0, error: 'Could not reach the notification server' };
  }
}

export function useWebPush({ eventId, playerId = '', playerName = '' } = {}) {
  const [isSupported, setIsSupported] = useState(false);
  const [needsIOSHomeScreen, setNeedsIOSHomeScreen] = useState(false);
  const [permission, setPermission] = useState('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [prefs, setPrefs] = useState(loadStoredPrefs);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const currentEndpointRef = useRef('');

  const syncSubscriptionWithServer = useCallback(
    async (subscription, nextPrefs) => {
      if (!subscription || !eventId) return false;
      const jsonSub = subscription.toJSON();
      const { res } = await authedPushFetch('/api/push/subscribe', {
        subscription: {
          endpoint: jsonSub.endpoint,
          keys: jsonSub.keys,
        },
        eventId,
        playerId: playerId || '',
        playerName: playerName || '',
        prefs: nextPrefs,
      });
      return Boolean(res && res.ok);
    },
    [eventId, playerId, playerName]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const ua = window.navigator.userAgent || '';
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    const supported =
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;

    setNeedsIOSHomeScreen(isIOS && !isStandalone);
    setIsSupported(supported);

    if (!supported) return undefined;

    setPermission(Notification.permission);

    let cancelled = false;

    async function inspectExistingSubscription() {
      try {
        const reg = await navigator.serviceWorker.ready;
        let existing = await reg.pushManager.getSubscription();
        if (cancelled) return;

        if (existing) {
          const config = await fetchPushConfig().catch(() => null);
          const existingServerKey = existing.options?.applicationServerKey
            ? arrayBufferToBase64Url(existing.options.applicationServerKey)
            : '';

          // If the server rotated VAPID keys and permission is already granted, silently re-subscribe.
          if (
            config?.publicKey &&
            existingServerKey &&
            existingServerKey !== config.publicKey &&
            Notification.permission === 'granted'
          ) {
            try {
              await existing.unsubscribe();
              existing = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(config.publicKey),
              });
            } catch {
              existing = null;
            }
          }
        }

        if (cancelled) return;

        if (existing) {
          currentEndpointRef.current = existing.endpoint;
          setIsSubscribed(true);
          if (eventId && auth.currentUser) {
            await syncSubscriptionWithServer(existing, loadStoredPrefs()).catch(() => {});
          }
        } else {
          currentEndpointRef.current = '';
          setIsSubscribed(false);
        }
      } catch {
        // Ignore transient SW startup errors
      }
    }

    inspectExistingSubscription();
    return () => {
      cancelled = true;
    };
  }, [eventId, playerId, playerName, syncSubscriptionWithServer]);

  const enablePush = useCallback(async () => {
    setErrorMessage('');
    setStatusMessage('');

    if (!isSupported) {
      setErrorMessage('Lock-screen alerts are not supported on this browser.');
      return false;
    }
    if (!eventId) {
      setErrorMessage('Select an active tournament first.');
      return false;
    }

    setIsBusy(true);
    try {
      const nextPermission = await Notification.requestPermission();
      setPermission(nextPermission);
      if (nextPermission !== 'granted') {
        setErrorMessage(
          nextPermission === 'denied'
            ? 'Notifications are blocked in your phone or browser settings.'
            : 'Notification permission was dismissed.'
        );
        return false;
      }

      const config = await fetchPushConfig(true);
      if (!config?.publicKey) {
        setErrorMessage('Push notifications are temporarily unavailable.');
        return false;
      }

      const reg = await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();
      if (subscription) {
        const existingKey = subscription.options?.applicationServerKey
          ? arrayBufferToBase64Url(subscription.options.applicationServerKey)
          : '';
        if (existingKey && existingKey !== config.publicKey) {
          await subscription.unsubscribe();
          subscription = null;
        }
      }

      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(config.publicKey),
        });
      }

      const saved = await syncSubscriptionWithServer(subscription, prefs);
      if (!saved) {
        setErrorMessage('Could not register this device for alerts. Try again in a moment.');
        return false;
      }

      currentEndpointRef.current = subscription.endpoint;
      setIsSubscribed(true);
      setStatusMessage('Lock-screen alerts enabled on this device.');
      return true;
    } catch (err) {
      console.error('Enable push error:', err);
      setErrorMessage('Could not enable lock-screen alerts on this device.');
      return false;
    } finally {
      setIsBusy(false);
    }
  }, [eventId, isSupported, prefs, syncSubscriptionWithServer]);

  const disablePush = useCallback(async () => {
    setErrorMessage('');
    setStatusMessage('');
    setIsBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const endpoint = existing?.endpoint || currentEndpointRef.current;

      if (endpoint) {
        await authedPushFetch('/api/push/unsubscribe', { endpoint }).catch(() => {});
      }

      if (existing) {
        await existing.unsubscribe();
      }

      currentEndpointRef.current = '';
      setIsSubscribed(false);
      setStatusMessage('Lock-screen alerts turned off for this device.');
      return true;
    } catch (err) {
      console.error('Disable push error:', err);
      setErrorMessage('Could not turn off alerts.');
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const updatePref = useCallback(
    async (key, value) => {
      const nextPrefs = { ...prefs, [key]: Boolean(value) };
      setPrefs(nextPrefs);
      saveStoredPrefs(nextPrefs);
      setErrorMessage('');

      if (!isSubscribed) return;
      try {
        const reg = await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          await syncSubscriptionWithServer(existing, nextPrefs);
        }
      } catch {
        // Ignore transient sync error
      }
    },
    [isSubscribed, prefs, syncSubscriptionWithServer]
  );

  const sendTestAlert = useCallback(async () => {
    setErrorMessage('');
    setStatusMessage('');
    setIsBusy(true);
    try {
      const { res, data } = await authedPushFetch('/api/push/test', {
        endpoint: currentEndpointRef.current || undefined,
      });
      if (!res || !res.ok) {
        setErrorMessage(data?.error || 'Could not send test alert.');
        return false;
      }
      setStatusMessage('Test alert sent — check your phone notification tray!');
      return true;
    } catch {
      setErrorMessage('Could not reach notification service.');
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  return {
    isSupported,
    needsIOSHomeScreen,
    permission,
    isSubscribed,
    isBusy,
    prefs,
    statusMessage,
    errorMessage,
    enablePush,
    disablePush,
    updatePref,
    sendTestAlert,
  };
}
