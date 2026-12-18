#!/usr/bin/env python3
"""Start the bundled console using its own virtual environment when present."""

import argparse
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import time
from urllib.request import urlopen
import webbrowser

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description="启动本地 Notion 工作台；Ctrl+C 停止")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--no-open", action="store_true")
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("端口必须为 1-65535。")
    with socket.socket() as probe:
        if probe.connect_ex(("127.0.0.1", args.port)) == 0:
            print("[FAIL] 端口已占用。先核对现有服务所属目录，或使用 --port 8766。")
            return 1
    local_python = ROOT / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    executable = str(local_python) if local_python.exists() else sys.executable
    url = f"http://127.0.0.1:{args.port}"
    process = subprocess.Popen(
        [executable, str(ROOT / "program/manage_server.py"), "--host", "127.0.0.1", "--port", str(args.port)],
        cwd=ROOT / "program",
    )
    try:
        for _ in range(40):
            if process.poll() is not None:
                print("[FAIL] 服务未启动。检查上方输出、Python 依赖和 Notion 配置。")
                return 1
            try:
                with urlopen(f"{url}/api/health", timeout=1) as response:
                    healthy = json.load(response).get("service") == "xhs-notion-management-console"
                if healthy:
                    break
            except (OSError, ValueError):
                pass
            time.sleep(0.25)
        else:
            print("[FAIL] 服务启动超时。")
            return 1
        print(f"[OK] 收藏页: {url}/", flush=True)
        print(f"[OK] 素材页: {url}/materials.html", flush=True)
        print("[INFO] 保持此终端打开，Ctrl+C 停止；Notion 连通性另运行 check_workbench.py。", flush=True)
        if not args.no_open:
            webbrowser.open(url)
        return process.wait()
    except KeyboardInterrupt:
        return 0
    finally:
        if process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()


if __name__ == "__main__":
    raise SystemExit(main())
