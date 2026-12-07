const encoder = new TextEncoder();

function write16(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value, true);
}

function write32(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value >>> 0, true);
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  name: string;
  content: string;
}

export function createZipArchive(entries: ZipEntry[]): Uint8Array {
  if (!entries.length) throw new Error("Cannot create an empty CNC export archive.");
  if (entries.length > 0xffff) throw new Error("The CNC export archive contains too many files.");
  const localRecords: Uint8Array[] = [];
  const centralRecords: Uint8Array[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    if (!entry.name || entry.name.includes("/") || entry.name.includes("\\") || entry.name.includes("..")) {
      throw new Error(`Invalid CNC archive filename: ${entry.name}`);
    }
    const name = encoder.encode(entry.name);
    const content = encoder.encode(entry.content);
    if (name.length > 0xffff || content.length > 0xffffffff) throw new Error(`CNC archive entry is too large: ${entry.name}`);
    const crc = crc32(content);

    const local = new Uint8Array(30 + name.length + content.length);
    const localView = new DataView(local.buffer);
    write32(localView, 0, 0x04034b50);
    write16(localView, 4, 20);
    write16(localView, 6, 0x0800);
    write16(localView, 8, 0);
    write32(localView, 14, crc);
    write32(localView, 18, content.length);
    write32(localView, 22, content.length);
    write16(localView, 26, name.length);
    local.set(name, 30);
    local.set(content, 30 + name.length);
    localRecords.push(local);

    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    write32(centralView, 0, 0x02014b50);
    write16(centralView, 4, 20);
    write16(centralView, 6, 20);
    write16(centralView, 8, 0x0800);
    write16(centralView, 10, 0);
    write32(centralView, 16, crc);
    write32(centralView, 20, content.length);
    write32(centralView, 24, content.length);
    write16(centralView, 28, name.length);
    write32(centralView, 42, localOffset);
    central.set(name, 46);
    centralRecords.push(central);
    localOffset += local.length;
  }

  const centralSize = centralRecords.reduce((sum, record) => sum + record.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  write32(endView, 0, 0x06054b50);
  write16(endView, 8, entries.length);
  write16(endView, 10, entries.length);
  write32(endView, 12, centralSize);
  write32(endView, 16, localOffset);

  const archive = new Uint8Array(localOffset + centralSize + end.length);
  let offset = 0;
  for (const record of localRecords) {
    archive.set(record, offset);
    offset += record.length;
  }
  for (const record of centralRecords) {
    archive.set(record, offset);
    offset += record.length;
  }
  archive.set(end, offset);
  return archive;
}
