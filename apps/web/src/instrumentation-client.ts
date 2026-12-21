import { watchUncaughtErrors } from "@ampm/api-client/error-reporter";

import { errorReporter } from "@/features/errors/error-reporter";

// Next runs this file before the page starts: what no error boundary catches is reported (D-254).
watchUncaughtErrors(window, errorReporter);
