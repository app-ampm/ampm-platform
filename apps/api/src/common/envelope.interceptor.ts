import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import type { ApiSuccess } from "@ampm/core";
import { map, type Observable } from "rxjs";

/** Every HTTP success leaves as `{ data }` (api.md); controllers return the view, nothing else. */
@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  intercept(
    context: ExecutionContext,
    next: CallHandler<unknown>,
  ): Observable<ApiSuccess<unknown> | unknown> {
    // A socket event answers with its own acknowledgement (chatSocketAck), not the HTTP envelope.
    if (context.getType() !== "http") return next.handle();
    return next.handle().pipe(map((data) => ({ data })));
  }
}
