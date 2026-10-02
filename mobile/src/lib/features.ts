/**
 * Launch with the basics; switch the rest on once people get the app as it is.
 * Everything below is built and tested. Flip a flag to true to show it.
 * (Seasons also need the server timer back on: cron job 'shake-on-it-seasons', every hour at :05.)
 */
export const FEATURES = {
  /** Pick'em and over/under for a whole group. */
  pools: false,
  /** Monthly/quarterly group seasons, champions, crowns on profiles. */
  seasons: false,
  /** "Up to 2/3/5" takers on an open bet. Off = first to shake takes it. */
  multiTakers: false,
  /** The per-person "Settle up" summary on a group page. */
  groupSettleUp: false,
} as const;
