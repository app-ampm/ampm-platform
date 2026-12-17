import { Module } from "@nestjs/common";

import { CommentsRepository } from "./comments.repository.js";

/**
 * Module I comments (data-model §11, D-228): the one polymorphic `comments` table. An owning module (the
 * hotel-proposal thread first, CP-10) reads and writes its threads through this repository, never by
 * querying the table itself.
 */
@Module({
  providers: [CommentsRepository],
  exports: [CommentsRepository],
})
export class CommentsModule {}
