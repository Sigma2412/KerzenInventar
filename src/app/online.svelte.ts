/**
 * Reaktiver Online-Status des Geräts.
 * Wird später auch vom Sync genutzt, um nach dem Wieder-online-Gehen zu synchronisieren.
 */
class OnlineState {
  online = $state(typeof navigator === 'undefined' ? true : navigator.onLine);

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', () => (this.online = true));
    window.addEventListener('offline', () => (this.online = false));
  }
}

export const onlineState = new OnlineState();
