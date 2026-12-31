/**
 * The UI package's default copy, in one place. The apps replace it through their i18n layer when
 * i18next lands (sprint 2); until then every component takes the same strings as props, and these are
 * only the fallbacks. No other file in packages/ui holds user-facing text.
 */
export const uiCopy = {
  close: "Close",
  cancel: "Cancel",
  dismiss: "Dismiss",
  retry: "Try again",
  loadMore: "Load more",
  loadMoreRetry: "Couldn't load more. Tap to try again",
  required: "required",
  callout: {
    indicative: "Indicative",
    requested: "Requested",
    verified: "Verified",
    "awaiting-confirmation": "Awaiting confirmation",
    offline: "You are offline",
    "pending-sync": "Changes pending sync",
    info: "Note",
    success: "Done",
    warning: "Check this",
    danger: "Something needs attention",
  },
  offline: {
    title: "No signal",
    description: "This opens as soon as you're back online.",
  },
  // A form in a sheet, about to close with changes in it.
  unsaved: {
    title: "Leave without saving?",
    description: "What you filled in here will be lost.",
    leave: "Leave it",
    stay: "Stay here",
  },
  error: {
    title: "We couldn’t load this",
    description: "It's us, not you. Try again, and tell the AMPM team if it keeps happening.",
  },
  // Each component owns its section; strings are fallbacks for props.
  offlineBanner: {
    title: "No signal",
    // What is safe comes first; the title is spoken before it.
    queued: (count: number) =>
      count === 1 ? "1 update saved on this phone" : `${count} updates saved on this phone`,
    description: "They send themselves when you're back online.",
    // With nothing queued yet, "They" has nothing to refer to.
    idleDescription: "What you do is saved on this phone and sent when you're back online.",
  },
  internalPanel: {
    label: "Only the team sees this",
    figure: (words: string): string => `${words}, only the team sees this`,
  },
  screenHeader: {
    back: "Back",
  },
  pictureViewer: {
    zoomIn: "Make it larger",
    zoomOut: "Show all of it",
  },
  stat: {
    summary: (label: string, value: string, caption?: string) =>
      caption ? `${label}: ${value} ${caption}` : `${label}: ${value}`,
  },
  avatar: {
    overflow: (count: number) => `+${count}`,
    group: (names: readonly string[], more: number) =>
      (more > 0 ? [...names, `${more} more`] : names).join(", "),
  },
  tabBar: {
    label: "Main navigation",
    locked: "Locked",
    badge: (count: number) => `${count} waiting`,
  },
  navRail: {
    label: "Workspace navigation",
    collapse: "Close the menu",
    expand: "Open the menu",
    // The arrow at an end of a menu longer than the window.
    more: { start: "Earlier in the menu", end: "More of the menu" },
    badge: (count: number) => `${count} waiting`,
  },
  pageMenu: {
    // The second step of the team's menu: the pages of the place that is open.
    label: (place: string) => `Pages of ${place}`,
    hide: "Hide this list",
    show: "Show the list",
  },
  link: {
    // Spoken after an external link's words.
    external: "Opens in your browser",
  },
  otp: {
    // One labelled field: the cells are drawn for sight and hidden from screen readers.
    label: "Verification code",
  },
  stepper: {
    done: "done",
    current: "current step",
    upcoming: "not started",
  },
  progress: {
    label: "Progress",
    steps: (filled: number, total: number) => `${filled} of ${total}`,
  },
  photo: {
    // A drawing stands for the place, never for a hotel.
    illustration: (place: string) => `Illustration of ${place}`,
  },
  garland: {
    count: (done: number, steps: number) => `${done} of ${steps} done`,
  },
  rating: {
    given: (count: number, of: number) => `${count} out of ${of}`,
  },
  moneyText: {
    // Spoken form of "₹16,000–24,000": screen readers read an en dash inconsistently.
    range: (low: string, high: string) => `${low} to ${high}`,
  },
  chat: {
    message: "Message",
    send: "Send",
    typing: (name: string) => `${name} is typing`,
    someoneTyping: "Typing",
  },
  badge: {
    capped: (max: number) => `${max}+`,
    cappedSpoken: (max: number) => `More than ${max}`,
  },
  foodMark: { veg: "Veg", non_veg: "Non-veg" },
  filterChip: {
    spokenWithCount: (label: string, count: number) => `${label}, ${count}`,
  },
  segmentedControl: {
    withBadge: (label: string, badge: number | string) => `${label}, ${badge}`,
    // The arrow at an end of a scrolling strip.
    arrow: { start: "Earlier tabs", end: "More tabs" },
  },
  select: {
    placeholder: "Select…",
    search: "Search",
    empty: "No options",
    noMatches: "No matches",
  },
  phoneInput: {
    country: "Country of the number",
    search: "Search countries",
  },
  calendar: {
    placeholder: "Choose a date",
    open: "choose from a calendar",
    earlier: "Earlier month",
    later: "Later month",
    today: "today",
    clear: "Clear this date",
  },
  time: { placeholder: "e.g. 19:30" },
  dateRange: {
    custom: "Custom range",
    from: "From",
    to: "To",
    invalidDate: "Enter a whole date, like 12 Feb 2027.",
    apply: "Apply range",
    orderError: "The end date is before the start date.",
    presets: {
      all: "All time",
      last_7: "Last 7 days",
      last_30: "Last 30 days",
      last_90: "Last 90 days",
      this_month: "This month",
      this_year: "This year",
    },
  },
  queryError: {
    // A session that has ended; screens name what the sign-in is for ("Sign in to view leads").
    signIn: {
      title: "Sign in to continue",
      action: "Sign in",
    },
    // Refused, or not there for this account (the API answers both the same way): trying again never
    // helps, so it says so instead of offering a retry.
    // AMPM's server is ahead of this app (D-462): trying again can't help, a newer app does.
    outdated: {
      title: "Update AMPM to see this",
      description: "AMPM has changed since you last updated it.",
      action: "Update AMPM",
    },
    notOpen: {
      title: "This isn’t open to you",
      description: "Your account doesn’t include it. If you think it should, ask the AMPM team.",
    },
  },
} as const;
