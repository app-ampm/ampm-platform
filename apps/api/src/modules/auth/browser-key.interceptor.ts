import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import type { Request, Response } from "express";
import type { Observable } from "rxjs";

import { browserKeyCookie, browserKeyOf, isFromBrowser } from "../../identity/browser-key.js";

/**
 * Gives a browser its key on the way to a sign-in (D-473): each answer of the sign-in controllers sets the cookie, or
 * renews it. The token is tied to it only once the browser sent it back (`SignInGrants`), so one that takes no cookies
 * signs in all the same. The phone app gets none.
 */
@Injectable()
export class BrowserKeyInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler<unknown>): Observable<unknown> {
    const http = context.switchToHttp();
    const { headers } = http.getRequest<Request>();
    if (isFromBrowser(headers)) {
      http.getResponse<Response>().setHeader("set-cookie", browserKeyCookie(browserKeyOf(headers)));
    }
    return next.handle();
  }
}
