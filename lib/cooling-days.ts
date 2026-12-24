/**
 * How long a disconnected social account waits before a different SocialMate
 * account can connect it. The person who disconnected it can reconnect it any
 * time. 45 days until Dec 23, 2026, when Joshua asked for about a month.
 *
 * On its own so a page can show the number: lib/platform-jail.ts is server-only.
 */
export const COOLING_DAYS = 30
