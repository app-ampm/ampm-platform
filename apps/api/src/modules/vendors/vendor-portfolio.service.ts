import { Injectable } from "@nestjs/common";
import {
  errors,
  type MediaAssetView,
  type MediaRemovedResponse,
  type VendorClientView,
  type VendorMediaCreateRequest,
  type VendorMediaItem,
  type VendorMediaPage,
  type VendorMediaQuery,
  type VendorMediaUpdateRequest,
} from "@ampm/core";

import { staffId, type Principal } from "../../policy/principal.types.js";
import type { MediaReach } from "../media/media.repository.js";
import { MediaService } from "../media/media.service.js";
import { toVendorClientView, toVendorMediaItem } from "./vendor-portfolio.view.js";
import { VendorsRepository } from "./vendors.repository.js";

const portfolioOf = (vendorId: string) =>
  ({ ownerType: "vendor", ownerId: vendorId }) as const satisfies MediaReach;

/**
 * Pictures and film of a vendor's work, and the vendor as a family is shown it (TW-61, D-329). The media module
 * keeps the files, checks them and holds back what AMPM may not use yet (GP-20); this says whose they are, so a
 * picture is reached through its own vendor and no other.
 */
@Injectable()
export class VendorPortfolio {
  constructor(
    private readonly vendors: VendorsRepository,
    private readonly media: MediaService,
  ) {}

  async list(vendorId: string, query: VendorMediaQuery): Promise<VendorMediaPage> {
    const owner = await this.of(vendorId);
    const { items, nextCursor } = await this.media.list({ ...query, ...owner }, owner);
    return { items: await this.withLinks(vendorId, items), nextCursor };
  }

  async add(
    principal: Principal,
    vendorId: string,
    request: VendorMediaCreateRequest,
  ): Promise<VendorMediaItem> {
    const owner = await this.of(vendorId);
    const added = await this.media.create({ ...request, ...owner }, staffId(principal), owner);
    return toVendorMediaItem(added, null);
  }

  async upload(
    principal: Principal,
    vendorId: string,
    mediaId: string,
    bytes: Buffer,
  ): Promise<VendorMediaItem> {
    const owner = await this.of(vendorId);
    return this.withLink(
      vendorId,
      await this.media.uploadBytes(mediaId, bytes, staffId(principal), owner),
    );
  }

  async update(
    principal: Principal,
    vendorId: string,
    mediaId: string,
    request: VendorMediaUpdateRequest,
  ): Promise<VendorMediaItem> {
    const owner = await this.of(vendorId);
    return this.withLink(
      vendorId,
      await this.media.update(mediaId, request, staffId(principal), owner),
    );
  }

  async remove(
    principal: Principal,
    vendorId: string,
    mediaId: string,
  ): Promise<MediaRemovedResponse> {
    return this.media.remove(mediaId, staffId(principal), await this.of(vendorId));
  }

  /** The vendor as a family is shown it, whatever AMPM thinks of it or wherever it stands with it. */
  async clientView(vendorId: string): Promise<VendorClientView> {
    const row = await this.vendors.find(vendorId);
    if (!row) throw errors.notFound();
    const [gallery, videos] = await Promise.all([
      this.media.clientGallery("vendor", vendorId, "client"),
      this.media.clientVideos("vendor", vendorId, "client"),
    ]);
    return toVendorClientView(row, gallery, videos);
  }

  /** The vendor's own pictures; 404 when there is no such vendor. */
  private async of(vendorId: string) {
    if (!(await this.vendors.exists(vendorId))) throw errors.notFound();
    return portfolioOf(vendorId);
  }

  private async withLinks(
    vendorId: string,
    items: readonly MediaAssetView[],
  ): Promise<VendorMediaItem[]> {
    const ids = items.map(({ id }) => id);
    const links = await this.media.ownedThumbnailUrls("vendor", vendorId, ids);
    return items.map((item) => toVendorMediaItem(item, links.get(item.id) ?? null));
  }

  private async withLink(vendorId: string, item: MediaAssetView): Promise<VendorMediaItem> {
    const links = await this.media.ownedThumbnailUrls("vendor", vendorId, [item.id]);
    return toVendorMediaItem(item, links.get(item.id) ?? null);
  }
}
