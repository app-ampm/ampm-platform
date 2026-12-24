import { promisify } from "node:util";
import { crc32, deflateRaw } from "node:zlib";

/*
 * A ZIP archive with nothing in it that an Office file does not need: every part deflated, one disk, no comment
 * (APPNOTE 4.3). Written here because Node has the compression and not the container, and one small file is less to
 * keep up to date than a library (D-343).
 */

const deflated = promisify(deflateRaw);

/** One file of the archive. */
export interface ZipPart {
  /** Plain letters, digits, dots and slashes: "xl/workbook.xml". */
  readonly name: string;
  readonly text: string;
}

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
/** The version of the format a reader needs, 2.0, and the way each part is packed, "deflated". */
const VERSION = 20;
const DEFLATED = 8;
/** 1 January 1980, the first day the format knows: the same rows then always make the same file. */
const FIRST_DAY = 0x0021;

interface Packed {
  readonly name: Buffer;
  readonly bytes: Buffer;
  readonly crc: number;
  readonly size: number;
}

/** What a part's own header and its line in the directory both say, from "version needed" to "extra length". */
function described({ name, bytes, crc, size }: Packed): Buffer {
  const fields = Buffer.alloc(26);
  fields.writeUInt16LE(VERSION, 0);
  fields.writeUInt16LE(DEFLATED, 4);
  fields.writeUInt16LE(FIRST_DAY, 8);
  fields.writeUInt32LE(crc, 10);
  fields.writeUInt32LE(bytes.length, 14);
  fields.writeUInt32LE(size, 18);
  fields.writeUInt16LE(name.length, 22);
  return fields;
}

function signed(signature: number): Buffer {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32LE(signature, 0);
  return bytes;
}

function directoryLine(part: Packed, offset: number): Buffer {
  const madeBy = Buffer.alloc(2);
  madeBy.writeUInt16LE(VERSION, 0);
  // Comment length, disk and attributes are all zero; then where the part begins.
  const rest = Buffer.alloc(14);
  rest.writeUInt32LE(offset, 10);
  return Buffer.concat([signed(CENTRAL), madeBy, described(part), rest, part.name]);
}

function endOf(count: number, size: number, offset: number): Buffer {
  const end = Buffer.alloc(22);
  end.writeUInt32LE(END, 0);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(offset, 16);
  return end;
}

async function packed({ name, text }: ZipPart): Promise<Packed> {
  const plain = Buffer.from(text, "utf8");
  const bytes = await deflated(plain);
  return { name: Buffer.from(name, "ascii"), bytes, crc: crc32(plain), size: plain.length };
}

/**
 * These parts as one archive, in the order given.
 *
 * @example
 * const bytes = await zipOf([{ name: "xl/workbook.xml", text: "<workbook/>" }]);
 */
export async function zipOf(parts: readonly ZipPart[]): Promise<Buffer> {
  const files: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  for (const part of await Promise.all(parts.map(packed))) {
    const file = Buffer.concat([signed(LOCAL), described(part), part.name, part.bytes]);
    directory.push(directoryLine(part, offset));
    files.push(file);
    offset += file.length;
  }
  const lines = Buffer.concat(directory);
  return Buffer.concat([...files, lines, endOf(parts.length, lines.length, offset)]);
}
