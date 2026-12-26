/* Where the weddings stand and what is read of them hangs under, for the hooks the weddings' own stand on. */

export const WEDDINGS_PATH = "/projects-admin/weddings";
export const WEDDINGS_QUERY_KEY = ["projects-admin", "weddings"] as const;
/** What the create screen asks; outside WEDDINGS_QUERY_KEY, since an edit to a wedding changes none of it. */
export const WEDDING_SETUP_QUERY_KEY = ["projects-admin", "wedding-setup"] as const;
/** Its functions; each one's own, and what a new one may be, hang under it. */
export const functionsKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "functions"] as const;
/** What has to be right before a wedding's functions go live (D-401). */
export const readinessKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "readiness"] as const;
/** What happens when at its functions, and what the crew was sent of it (D-407). */
export const runOfShowKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "run-of-show"] as const;
/** Who of AMPM's is where at it, and when (D-409). */
export const rosterKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "roster"] as const;
/** Who is in the room at each of its functions, and whom they expect (D-422). */
export const checkInsKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "check-ins"] as const;
/** What goes wrong at it, and who has it (D-411). */
export const incidentsKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "incidents"] as const;
/** What phones sent of it that wasn't taken (D-415). */
export const phoneClashesKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "phone-clashes"] as const;
/** Who performs at its functions and what each stage needs; what an act is paid hangs under it (D-405). */
export const productionKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "production"] as const;
/** The rooms a wedding's hotels hold for it: read again too when those hotels change. */
export const roomBlocksKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "room-blocks"] as const;
/** The rooming board, who has no room yet and where each household sleeps hang under this (D-383). */
export const roomingKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "rooms"] as const;
/** The journeys of a wedding's guests, who has not said how they come, and each household's own hang under this (D-386). */
export const travelKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "travel"] as const;
/** What whoever meets the guests of each day has to know of them: the rooms change it too. */
export const arrivalsKey = (projectId: string) => [...travelKey(projectId), "arrivals"] as const;
/** Who of its guests has gone home, and who is still here (D-424): their rooms and their journeys change it too. */
export const departuresKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "departures"] as const;
/** What was found at it, and who took it back (D-425). */
export const lostPropertyKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "lost-property"] as const;
/** What it came to in the end (D-426). */
export const finalAccountKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "final-account"] as const;
/** What is settled before it is closed (D-427): the pages of its guests, vendors and money change it too. */
export const closingListKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "closing-list"] as const;
/** What becomes of it once it is closed (D-429). */
export const archivingKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "archiving"] as const;
/** Everything read about the tasks hangs under this. */
export const TASKS_QUERY_KEY = ["tasks"] as const;
export const taskKey = (taskId: string) => [...TASKS_QUERY_KEY, taskId] as const;
/** What is on today at the weddings somebody opens, with their own times (D-421). */
export const TEAM_TODAY_QUERY_KEY = [...WEDDINGS_QUERY_KEY, "today"] as const;
/** What is late on the weddings, which a task that is done changes too. */
export const LATE_QUERY_KEY = [...TASKS_QUERY_KEY, "late"] as const;
