import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import { DEVICE_ID_HEADER } from "@ampm/core";
import type { Response } from "express";
import { type Observable, tap } from "rxjs";

import { requestContext } from "../../common/request-context.js";

/**
 * Hands a device id the sign-in made (D-232) back in the `x-ampm-device` response header, so the app keeps
 * it and sends it from then on. The API makes the id, not the app: a phone has no secure random source
 * without another package. Set only on the sign-in controllers, and only when an id was made.
 */
@Injectable()
export class IssuedDeviceIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler<unknown>): Observable<unknown> {
    return next.handle().pipe(
      tap(() => {
        const issued = requestContext.get()?.issuedDeviceId;
        if (issued)
          context.switchToHttp().getResponse<Response>().setHeader(DEVICE_ID_HEADER, issued);
      }),
    );
  }
}
