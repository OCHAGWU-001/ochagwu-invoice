#!/usr/bin/env python3
"""Build OCHAGWU Invoice MSIX (from scratch; no template package) on Linux, MakeAppx-equivalent container.

Usage: python3 windows/build-msix.py [version]   e.g. 1.1.0.0

Why hand-rolled: a plain zipfile ZIP_DEFLATED package is NOT a valid MSIX.
MakeAppx writes:
  * ZIP64 end-of-central-directory + locator (sentinel values in the EOCD),
  * payload files compressed in independent 64 KiB blocks (raw DEFLATE
    level 6, Z_FULL_FLUSH after every block, Z_FINISH at the end adds the
    final 2 bytes), stored uncompressed when deflate would not shrink them,
  * AppxBlockMap.xml with each File's LfhSize (local-header size) and each
    compressed Block's Size (compressed segment length; omitted when the
    file is stored), SHA-256 of every uncompressed 64 KiB block.
This reproduces the Store-accepted v1.2 package entry-for-entry.
Unsigned: Microsoft Store re-signs on submission, so no AppxSignature.p7x
and no p7x content-type declaration.
Identity/assets/manifest are reused from the previous builds/*.msix;
the executable is builds/<Executable from manifest>.exe.
"""
import base64
import binascii
import glob
import hashlib
import os
import re
import struct
import sys
import zipfile
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERSION = sys.argv[1] if len(sys.argv) > 1 else "1.1.0.0"
BLOCK = 65536
DOS_DATE = 33  # 1980-01-01, as MakeAppx writes; time 0


def block_deflate(data):
    """Return (compressed_bytes, [compressed block segment lengths])."""
    comp = zlib.compressobj(6, zlib.DEFLATED, -15)
    segments = []
    for i in range(0, len(data), BLOCK):
        segments.append(comp.compress(data[i:i + BLOCK]) + comp.flush(zlib.Z_FULL_FLUSH))
    return b"".join(segments) + comp.flush(zlib.Z_FINISH), [len(s) for s in segments]


def prepare(name, data):
    """Return dict with zip method, stored bytes and blockmap block sizes."""
    compressed, seg_sizes = block_deflate(data) if data else (b"", [])
    if data and len(compressed) < len(data):
        return {"name": name, "data": data, "method": 8,
                "stored": compressed, "block_sizes": seg_sizes}
    return {"name": name, "data": data, "method": 0,
            "stored": data, "block_sizes": [None] * max(1, -(-len(data) // BLOCK))}


def blockmap_xml(entries):
    lines = ['<?xml version="1.0" encoding="UTF-8" standalone="no"?>',
             '<BlockMap xmlns="http://schemas.microsoft.com/appx/2010/blockmap" '
             'HashMethod="http://www.w3.org/2001/04/xmlenc#sha256">']
    for e in entries:
        name = e["name"].replace("/", "\\")
        lfh_size = 30 + len(e["name"].encode())
        lines.append(f'  <File Name="{name}" Size="{len(e["data"])}" LfhSize="{lfh_size}">')
        blocks = [e["data"][i:i + BLOCK] for i in range(0, len(e["data"]), BLOCK)] or [b""]
        for block, seg_size in zip(blocks, e["block_sizes"]):
            digest = base64.b64encode(hashlib.sha256(block).digest()).decode()
            size_attr = f' Size="{seg_size}"' if seg_size is not None else ""
            lines.append(f'    <Block Hash="{digest}"{size_attr}/>')
        lines.append("  </File>")
    lines.append("</BlockMap>")
    return ("\r\n".join(lines) + "\r\n").encode()


def write_msix(path, entries):
    """entries: prepared dicts in final order; writes ZIP64 container."""
    out = bytearray()
    central = []
    for e in entries:
        name = e["name"].encode()
        crc = binascii.crc32(e["data"]) & 0xFFFFFFFF
        offset = len(out)
        out += struct.pack("<IHHHHHIIIHH", 0x04034B50, 20, 0, e["method"],
                           0, DOS_DATE, crc, len(e["stored"]), len(e["data"]),
                           len(name), 0)
        out += name
        out += e["stored"]
        central.append(struct.pack(
            "<IHHHHHHIIIHHHHHII", 0x02014B50, 45, 20, 0, e["method"],
            0, DOS_DATE, crc, len(e["stored"]), len(e["data"]),
            len(name), 0, 0, 0, 0, 0, offset) + name)
    cd_offset = len(out)
    cd = b"".join(central)
    out += cd
    zip64_offset = len(out)
    out += struct.pack("<IQHHIIQQQQ", 0x06064B50, 44, 45, 45, 0, 0,
                       len(entries), len(entries), len(cd), cd_offset)
    out += struct.pack("<IIQI", 0x07064B50, 0, zip64_offset, 1)
    out += struct.pack("<IHHHHIIH", 0x06054B50, 0, 0, 0xFFFF, 0xFFFF,
                       0xFFFFFFFF, 0xFFFFFFFF, 0)
    with open(path, "wb") as fh:
        fh.write(out)
    return len(out)


def main():
    manifest = f"""<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10" xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10" xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities" IgnorableNamespaces="uap rescap">
<Identity Name="OCHAGWU.OCHAGWUInvoice" Publisher="CN=842A765F-A754-4A08-90F0-3826F04445FE" Version="{VERSION}" ProcessorArchitecture="x64"/>
<Properties><DisplayName>OCHAGWU Invoice</DisplayName><PublisherDisplayName>OCHAGWU</PublisherDisplayName><Logo>Assets\\StoreLogo.png</Logo></Properties>
<Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.17763.0" MaxVersionTested="10.0.26100.0"/></Dependencies>
<Resources><Resource Language="en-us"/></Resources>
<Applications><Application Id="OchagwuInvoice" Executable="OchagwuInvoice.exe" EntryPoint="Windows.FullTrustApplication">
<uap:VisualElements DisplayName="OCHAGWU Invoice" Description="Invoices, quotations and receipts for Nigeria and the whole world. Offline PDF, WhatsApp share, VAT and bank details." BackgroundColor="transparent" Square150x150Logo="Assets\\Square150x150Logo.png" Square44x44Logo="Assets\\Square44x44Logo.png">
<uap:DefaultTile Wide310x150Logo="Assets\\Wide310x150Logo.png" Square310x310Logo="Assets\\Square310x310Logo.png"/>
<uap:LockScreen Notification="badge" BadgeLogo="Assets\\LockScreenLogo.png"/></uap:VisualElements></Application></Applications>
<Capabilities><rescap:Capability Name="runFullTrust"/></Capabilities></Package>
"""
    content_types = """<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="exe" ContentType="application/x-msdownload"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="xml" ContentType="application/vnd.ms-appx.manifest+xml"/>
  <Override PartName="/AppxManifest.xml" ContentType="application/vnd.ms-appx.manifest+xml"/>
  <Override PartName="/AppxBlockMap.xml" ContentType="application/vnd.ms-appx.blockmap+xml"/>
</Types>
"""
    payload = {"AppxManifest.xml": manifest.encode(),
               "OchagwuInvoice.exe": open(os.path.join(ROOT, "builds", "OchagwuInvoice.exe"), "rb").read()}
    for name in ["StoreLogo.png", "Square44x44Logo.png", "Square150x150Logo.png",
                 "Square310x310Logo.png", "Wide310x150Logo.png", "LockScreenLogo.png"]:
        payload[f"Assets/{name}"] = open(os.path.join(ROOT, "store", name), "rb").read()
    payload_entries = [prepare(name, payload[name]) for name in sorted(payload)]
    entries = payload_entries + [
        prepare("[Content_Types].xml", content_types.encode()),
        prepare("AppxBlockMap.xml", blockmap_xml(payload_entries)),
    ]
    for e in entries[-2:]:
        e.update(method=0, stored=e["data"])
    out = os.path.join(ROOT, "builds", f"OchagwuInvoice_{VERSION}_x64.msix")
    size = write_msix(out, entries)
    print(out, size, "(unsigned; Store re-signs)")

if __name__ == "__main__":
    main()
