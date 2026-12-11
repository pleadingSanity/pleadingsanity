/**
 * public/js/plain-messages.js
 * Plain-language message mapper & accessible status helper for Pleading Sanity.
 * Zero dependencies, global window.PSPlainMessages namespace.
 */
(function (global) {
  'use strict';

  var MESSAGE_MAP = {
    rate_limit:
      'Arron is catching his breath after a busy spell. Give it a few seconds and try again.',
    image_cooldown:
      'Picture creation needs a short 45-second breather between images so it stays free for everyone.',
    image_unavailable:
      'The picture maker is resting right now. Your chat with Arron still works as normal.',
    offline:
      'You appear to be offline. Your local journal notes and the free 24/7 crisis lines at the bottom of this page still work.',
    provider_spare:
      'Arron is online using a free sanctuary spare mind — calm, free, and still here with you.',
    provider_primary:
      'Arron is online · AI companion, not a therapist or emergency service.',
    provider_local:
      'Arron is running in offline sanctuary mode. For urgent human support, use the free 24/7 lines below.',
    storage_full:
      'Your browser storage is nearly full. You can download a copy of your notes before clearing older items.',
    generic_error:
      'Something hiccupped on the connection. Your words are still in the box — tap Send to try again.',
  };

  function toPlainMessage(codeOrError) {
    if (!navigator.onLine) {
      return MESSAGE_MAP.offline;
    }

    if (!codeOrError) {
      return MESSAGE_MAP.generic_error;
    }

    if (typeof codeOrError === 'string' && MESSAGE_MAP[codeOrError]) {
      return MESSAGE_MAP[codeOrError];
    }

    var raw =
      typeof codeOrError === 'string'
        ? codeOrError
        : String(codeOrError.message || codeOrError.status || '');

    if (/\b429\b|rate.?limit|quota|cooling/i.test(raw)) {
      return MESSAGE_MAP.rate_limit;
    }
    if (/402|pace|45.?sec/i.test(raw)) {
      return MESSAGE_MAP.image_cooldown;
    }
    if (/network|fetch|offline|failed to fetch|timeout|502|503|504/i.test(raw)) {
      return MESSAGE_MAP.offline;
    }
    if (/quotaexceeded|storage/i.test(raw)) {
      return MESSAGE_MAP.storage_full;
    }

    return MESSAGE_MAP.generic_error;
  }

  /**
   * Updates an element with role="status" aria-live="polite" safely.
   */
  function announceStatus(elementId, messageKeyOrText) {
    var el = document.getElementById(elementId);
    if (!el) return;
    var text = toPlainMessage(messageKeyOrText);
    if (el.textContent !== text) {
      el.textContent = text;
    }
  }

  /**
   * Reads X-PS-Model-Tier from an Arron fetch() Response and updates the status bar.
   */
  function syncTierFromResponse(response, statusElementId) {
    if (!response || !response.headers) return;
    var tier = (response.headers.get('X-PS-Model-Tier') || '').toLowerCase();
    if (tier === 'spare') {
      announceStatus(statusElementId || 'arron-status', 'provider_spare');
    } else if (tier === 'local') {
      announceStatus(statusElementId || 'arron-status', 'provider_local');
    } else if (tier === 'primary') {
      announceStatus(statusElementId || 'arron-status', 'provider_primary');
    }
  }

  global.PSPlainMessages = {
    MESSAGES: MESSAGE_MAP,
    toPlainMessage: toPlainMessage,
    announceStatus: announceStatus,
    syncTierFromResponse: syncTierFromResponse,
  };
})(typeof window !== 'undefined' ? window : this);
