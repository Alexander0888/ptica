"""Recover a downloaded range if the previous worker ended before appending it."""
import re
import os

def append_verified(part,start,end,chunk,headers):
    if not chunk.is_file() or not headers.is_file():return 0
    ranges=re.findall(r'^content-range:\s*bytes (\d+)-(\d+)/(\d+)',headers.read_text().lower(),re.M)
    if not ranges:return 0
    a,b,total=map(int,ranges[-1])
    size=chunk.stat().st_size
    have=part.stat().st_size if part.is_file() else 0
    if not (start<=a<=start+have<=b<end<=total and 0<size<=b+1-a):return 0
    skip=start+have-a
    if skip>=size:return 0
    # An interrupted append can leave a prefix in both files. Check the
    # overlap before adding the tail, even if the HTTP service is offline.
    with chunk.open('rb') as src:
       if skip:
          with part.open('rb') as old:
             old.seek(a-start)
             if old.read(skip)!=src.read(skip):return 0
       with part.open('ab') as dst:
          dst.write(src.read(size-skip))
          dst.flush()
          os.fsync(dst.fileno())
    chunk.unlink()
    return size-skip
