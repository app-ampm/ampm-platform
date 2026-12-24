/* Where the weddings stand and what is read of them hangs under, for the hooks the weddings' own stand on. */

export const WEDDINGS_PATH = "/projects-admin/weddings";
export const WEDDINGS_QUERY_KEY = ["projects-admin", "weddings"] as const;
/** What the create screen asks; outside WEDDINGS_QUERY_KEY, since an edit to a wedding changes none of it. */
export const WEDDING_SETUP_QUERY_KEY = ["projects-admin", "wedding-setup"] as const;
