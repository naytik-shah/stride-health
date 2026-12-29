// The app's name and other fixed choices live here. Change the name once and it changes everywhere.
export const APP = {
  name: "stride.health",
  tagline: "Say your sets and meals the way you talk. Your trainer gets the summary on WhatsApp.",
  defaultTimeZone: "Asia/Kolkata",
  /** Recording stops by itself here. Sarvam accepts at most 30 seconds. */
  maxRecordingSeconds: 25,
  shareLinkDays: 7,
  /** Where friends are sent from a group invite. */
  liveLink: "https://stride-health-two.vercel.app",
} as const;
