import { Module } from "@nestjs/common";

import { CopyRenewal } from "./copy-renewal.service.js";
import { MediaAdoptionRepository } from "./media-adoption.repository.js";
import { MediaAdoptionService } from "./media-adoption.service.js";
import { MediaController } from "./media.controller.js";
import { MediaRepository } from "./media.repository.js";
import { MediaIntakeRepository } from "./media-intake.repository.js";
import { MediaIntakePurgeService } from "./media-intake-purge.service.js";
import { MediaIntakeService } from "./media-intake.service.js";
import { MediaUploadService } from "./media-upload.service.js";
import { MediaService } from "./media.service.js";
import { PhotoStore } from "./photo-store.service.js";
import { RecordPhotos } from "./record-photos.service.js";
import { RecordPicturesRepository } from "./record-pictures.repository.js";
import { RecordPictures } from "./record-pictures.service.js";

/**
 * Module N — gallery media. Owns `media_assets` and its staff-management surface (feature 9.3). Exports
 * the service so Module C (hotel discovery) can read a hotel's gallery through it, never by querying the
 * table directly (architecture §5, the downward C→N dependency). The storage, scan and download paths
 * arrive in slice 3b.
 */
@Module({
  controllers: [MediaController],
  // The storage adapter, the AV scanner and the image processor are global (StorageModule): ClamAV in
  // production (AV_PROVIDER), and sharp for the metadata-stripped derivatives (feature 9.3c), one image at
  // a time for the whole process (D-187).
  providers: [
    CopyRenewal,
    MediaIntakePurgeService,
    MediaService,
    MediaUploadService,
    PhotoStore,
    MediaIntakeService,
    MediaRepository,
    MediaIntakeRepository,
    MediaAdoptionService,
    MediaAdoptionRepository,
    RecordPictures,
    RecordPicturesRepository,
    RecordPhotos,
  ],
  // MediaIntakeService keeps the hotel form's photos for their request (D-197 §3); MediaAdoptionService
  // moves the adopted ones onto their hotel (D-200); RecordPictures keeps a record's own, which are shown to a
  // family when the record is and never one by one (D-336); RecordPhotos keeps what the team takes for itself (D-416).
  exports: [
    MediaService,
    MediaIntakeService,
    MediaAdoptionService,
    MediaIntakePurgeService,
    RecordPictures,
    RecordPhotos,
  ],
})
export class MediaModule {}
