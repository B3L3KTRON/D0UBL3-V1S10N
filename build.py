#!/usr/bin/env python3
"""Build index.html from src.html by inlining fx-worklet.js (fallback when the worklet file cannot be loaded)."""
from pathlib import Path
root = Path(__file__).parent
src = (root / "src.html").read_text(encoding="utf-8")
wk = (root / "fx-worklet.js").read_text(encoding="utf-8")
assert "</script" not in wk, "worklet must not contain </script"
(root / "index.html").write_text(src.replace("/*__WORKLET__*/", wk), encoding="utf-8")
print("index.html gebaut")
