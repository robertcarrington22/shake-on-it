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
  /**
   * Dollar stakes, odds, sports spreads, and the Venmo pay button.
   * OFF since Nov 12, 2026: App Review rejected 1.0 under 5.3.4 (real-money gambling) because of these.
   * Stakes are things (dinner, a round, push-ups). Do NOT flip this back on over the air: that would be
   * shipping features App Review didn't see. Only with a licensed setup and a new review.
   */
  money: false,
} as const;
