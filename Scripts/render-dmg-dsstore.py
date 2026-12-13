#!/usr/bin/env python3
"""重造 Packaging/DS_Store：窗口尺寸、背景 alias、两个图标的坐标。

旧文件是从 PCL.Mac 时代带过来的：图标坐标挂在 PCL.Mac.app 上、背景 alias 指向
PCL.Mac 卷（还嵌着上游生成器的磁盘映像 alias），CI 改名成 PCL.Swift 后全部失效。
这里解码旧 alias、只改卷名与碳路径、去掉嵌套映像引用，再纯内存写出新 DS_Store，
不挂载任何卷、不开 Finder。背景改用设计稿（Packaging/background.png，660×385），
窗口与图标坐标按设计稿的两个白色放置区对齐。

依赖：pip install ds_store mac_alias。
用法：python3 Scripts/render-dmg-dsstore.py
"""

import pathlib
import plistlib
import re
import struct
import sys

from ds_store import DSStore, DSStoreEntry
from mac_alias import Alias

ROOT = pathlib.Path(__file__).resolve().parent.parent
PACKAGING = ROOT / "Packaging"
VOLUME = "PCL.Swift"
APP_NAME = "PCL.Swift.app"
ALIAS_NAME = "将左边的 App 拖至此处"
WINDOW_BOUNDS = "{{10, 516}, {660, 385}}"
APP_POSITION = (144, 210)
ALIAS_POSITION = (488, 210)


def background_alias():
    data = (PACKAGING / "DS_Store").read_bytes()
    match = re.search(b"icvpblob", data)
    if not match:
        raise SystemExit("旧 DS_Store 里找不到 icvp 记录")
    length = int.from_bytes(data[match.start() + 8:match.start() + 12], "big")
    record = plistlib.loads(data[match.start() + 12:match.start() + 12 + length])
    alias = Alias.from_bytes(record["backgroundImageAlias"])
    alias.volume.name = VOLUME
    alias.volume.posix_path = f"/Volumes/{VOLUME}"
    alias.volume.disk_image_alias = None
    alias.target.carbon_path = f"{VOLUME}:.background:\x00background.png".encode("utf-8")
    alias.target.posix_path = "/.background/background.png"
    return alias.to_bytes()


def main():
    window = plistlib.dumps({
        "ShowStatusBar": False, "ShowToolbar": False, "ShowTabView": False,
        "ContainerShowSidebar": False, "ShowSidebar": False,
        "WindowBounds": WINDOW_BOUNDS,
    }, fmt=plistlib.FMT_BINARY)
    icon_view = plistlib.dumps({
        "backgroundType": 2, "backgroundImageAlias": background_alias(),
        "backgroundColorRed": 1.0, "backgroundColorGreen": 1.0, "backgroundColorBlue": 1.0,
        "iconSize": 64.0, "textSize": 16.0, "labelOnBottom": True,
        "showItemInfo": False, "showIconPreview": True, "arrangeBy": "none",
        "gridSpacing": 100.0, "gridOffsetX": 0.0, "gridOffsetY": 0.0,
        "viewOptionsVersion": 1,
    }, fmt=plistlib.FMT_BINARY)

    def iloc(position):
        return struct.pack(">II", *position) + b"\xff" * 8

    entries = [
        DSStoreEntry(".", b"bwsp", "blob", window),
        DSStoreEntry(".", b"icvp", "blob", icon_view),
        DSStoreEntry(APP_NAME, b"Iloc", "blob", iloc(APP_POSITION)),
        DSStoreEntry(ALIAS_NAME, b"Iloc", "blob", iloc(ALIAS_POSITION)),
    ]
    target = PACKAGING / "DS_Store"
    with DSStore.open(str(target), "w+", initial_entries=entries) as store:
        store.flush()
    print(f"已重写 {PACKAGING / 'DS_Store'}")


if __name__ == "__main__":
    sys.exit(main())
