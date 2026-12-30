import { watchUncaughtErrors } from "@ampm/api-client/uncaught-errors";

import { errorTeller } from "@/features/errors/tell";

// Next runs this file before the page starts: what no error boundary catches is reported (D-254). It is in every page's
// first files, so it holds nothing else (D-468).
watchUncaughtErrors(window, errorTeller);
