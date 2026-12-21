import { Module } from "@nestjs/common";

import { ErrorReportsController } from "./error-reports.controller.js";
import { ErrorReportsService } from "./error-reports.service.js";

/** The app's and the website's own errors, told to the tracker (W8 slice 8d-2, D-254). */
@Module({ controllers: [ErrorReportsController], providers: [ErrorReportsService] })
export class ErrorReportsModule {}
