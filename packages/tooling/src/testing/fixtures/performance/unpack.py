#!/usr/bin/env python3
import io
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import tarfile


def unpack(ipk, output):
    binary = ipk.read_bytes()
    assert binary[:8] == b"!<arch>\n"
    offset = 8
    while offset < len(binary):
        member = binary[offset:offset + 60]
        name = member[:16].strip().rstrip(b"/")
        size = int(member[48:58])
        if name == b"data.tar.gz":
            with tarfile.open(fileobj=io.BytesIO(binary[offset+60:offset+60+size])) as data:
                data.extractall(output, filter="data")
            break
        offset += 60 + size + (size % 2)
    entry, = output.rglob("index.html")
    app = entry.parent
    script = (app / "main.js").read_bytes()
    assert re.findall(rb"<script[^>]*>", entry.read_bytes()) == [b'<script defer src="./main.js">']
    assert len(list(app.rglob("*.js"))) == 1
    files = [file for file in app.rglob("*") if file.is_file()]
    photos = [file for file in files if file.suffix in {".jpg", ".jpeg", ".webp"}]
    inline = re.findall(rb"data:image/png;base64,[A-Za-z0-9+/=]+", script)
    references = re.findall(rb"[0-9a-f]{16}\.webp", script)
    result = dict(
        ipkBytes=len(binary),
        ipkSha256=hashlib.sha256(binary).hexdigest(),
        unpackedTvBytes=sum(file.stat().st_size for file in files),
        jsBytes=len(script),
        jsSha256=hashlib.sha256(script).hexdigest(),
        gzip9JsBytes=int(subprocess.check_output([
            "bun", "-e",
            "console.log(Bun.gzipSync(await Bun.file(Bun.argv[1]).bytes(), {level:9}).length)",
            str(app / "main.js"),
        ])),
        packagedPhotoBytes=sum(file.stat().st_size for file in photos),
        packagedPhotos=sorted(file.name for file in photos),
        inlinePreviewCount=len(inline),
        inlinePreviewBytes=sum(map(len, inline)),
        photoReferences=sorted(set(reference.decode() for reference in references)),
        compilerCacheCalls=len(re.findall(rb"\b[\w$]+\.c\(\d+\)", script)),
        appInfo=json.loads((app / "appinfo.json").read_text()),
    )
    assert result["gzip9JsBytes"] <= 256 * 1024
    return entry, result


if __name__ == "__main__":
    archive, output = map(pathlib.Path, sys.argv[1:])
    _, inventory = unpack(archive, output)
    print(json.dumps(inventory, indent=2))
