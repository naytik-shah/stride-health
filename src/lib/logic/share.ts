export interface ShareLink {
  expires_at: string;
  stopped_at: string | null;
}

/** A trainer link opens only while it is not stopped and not expired. */
export function linkIsOpen(link: ShareLink | undefined | null, now: Date): boolean {
  if (!link || link.stopped_at) return false;
  const expires = Date.parse(link.expires_at);
  return Number.isFinite(expires) && now.getTime() < expires;
}
