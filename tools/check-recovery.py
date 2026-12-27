"""Local interruption tests. Uses no network and no real download paths."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile,ZIP_DEFLATED
from partial import append_verified
from unpack import unpack

with TemporaryDirectory() as test:
    root=Path(test)
    part=root/'part'
    data=root/'chunk'
    headers=root/'headers'
    headers.write_text('HTTP/1.1 206 Partial Content\r\nContent-Range: bytes 103-110/122\r\n')
    for written in range(9):
        part.write_bytes(b'abcdefghijk'[:3+written])
        data.write_bytes(b'defghijk')
        assert append_verified(part,100,111,data,headers)==8-written
        assert part.read_bytes()==b'abcdefghijk'
        assert append_verified(part,100,111,data,headers)==0
    for incomplete in range(1,9):
        part.write_bytes(b'abc')
        data.write_bytes(b'defghijk'[:incomplete])
        assert append_verified(part,100,111,data,headers)==incomplete
        assert part.read_bytes()==b'abcdefghijk'[:3+incomplete]
    for wrong in [b'ab',b'abcdd',b'abcdeX']:
        part.write_bytes(wrong)
        data.write_bytes(b'defghijk')
        assert append_verified(part,100,111,data,headers)==0
        assert part.read_bytes()==wrong
    headers.write_text('HTTP/1.1 200 OK\r\n')
    part.write_bytes(b'abc')
    assert append_verified(part,100,111,data,headers)==0
    print('Recovered all HTTP partial writes. Invalid ranges and mismatched overlaps rejected.')
    archive=root/'sheet.zip'
    with ZipFile(archive,'w',compression=ZIP_DEFLATED) as z:
        z.writestr('BUILDING/B001/B001.bin',b'building geometry'*91)
        z.writestr('BUILDING/B001/B001.gltf',b'{"image":"test.jpg"}')
    whole=archive.read_bytes()
    dest=root/'models'
    for cut in range(len(whole)):
        archive.write_bytes(whole[:cut])
        unpack(archive,dest)
        if (dest/'B001/B001.bin').is_file():
           assert (dest/'B001/B001.bin').read_bytes()==b'building geometry'*91
        if (dest/'B001/B001.gltf').is_file():
           assert (dest/'B001/B001.gltf').read_bytes()==b'{"image":"test.jpg"}'
    (dest/'B001/B001.bin').write_bytes(b'building')
    archive.write_bytes(whole)
    unpack(archive,dest)
    assert (dest/'B001/B001.bin').read_bytes()==b'building geometry'*91
    print('All',len(whole),'archive cut points handled. Truncated model repaired.')
