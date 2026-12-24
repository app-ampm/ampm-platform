import { Controller, Get, UseGuards } from "@nestjs/common";
import { booksQuery, type BooksFile, type BooksQuery, type BooksSummary } from "@ampm/core";
import { BOOKS_KEY } from "@ampm/policy";

import { ZodQuery } from "../../../common/zod.js";
import { CurrentPrincipal, RequirePermission } from "../../../policy/decorators.js";
import type { Principal } from "../../../policy/principal.types.js";
import { WeddingsFeatureGuard } from "../../../policy/weddings-feature.guard.js";
import { BooksService } from "./books.service.js";

/** AMPM's books for its accountant (architecture §10, D-343): what some days come to, and the Excel file of them. */
@Controller("projects-admin/books")
@UseGuards(WeddingsFeatureGuard)
export class BooksController {
  constructor(private readonly books: BooksService) {}

  @Get()
  @RequirePermission(BOOKS_KEY)
  summary(
    @ZodQuery(booksQuery) days: BooksQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<BooksSummary> {
    return this.books.summary(principal, days);
  }

  @Get("export")
  @RequirePermission(BOOKS_KEY)
  file(
    @ZodQuery(booksQuery) days: BooksQuery,
    @CurrentPrincipal() principal: Principal,
  ): Promise<BooksFile> {
    return this.books.file(principal, days);
  }
}
