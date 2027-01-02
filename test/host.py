"""Test a packaged VSIX in a fresh Code profile with no user extensions."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import time

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("kurumi", type=Path)
parser.add_argument("vsix", type=Path)
parser.add_argument("--code", default="code")
parser.add_argument("--discord", type=Path, required=True, help="Local Kurumi discord package")
args = parser.parse_args()

with tempfile.TemporaryDirectory(prefix="kurumi-host-") as tmp:
    base = Path(tmp)
    profile = base / "profile"
    runner = base / "runner"
    project = base / "project"
    for folder in (runner, project, profile / "User"):
        folder.mkdir(parents=True)
    (profile / "User/settings.json").write_text(json.dumps({
        "kurumi.executable": str(args.kurumi.resolve(strict=True)),
        "extensions.autoUpdate": False,
        "telemetry.telemetryLevel": "off",
        "update.mode": "none",
    }))
    (runner / "package.json").write_text(json.dumps({
        "name": "kurumi-test", "version": "0.0.1", "publisher": "local",
        "engines": {"vscode": "^1.85.0"}, "main": "./main.js",
    }))
    (runner / "main.js").write_text("exports.activate = () => {};")
    shutil.copyfile(Path(__file__).with_name("host.js"), runner / "host.js")
    (project / "kurumi.toml").write_text('[package]\nname = "app"\nentry = "main.krm"\n')
    (project / "main.krm").write_text(
        "fn twice(n: int) -> int { return n * 2 }\nfn main(){print(twice(21))}\n"
    )
    subprocess.run([args.kurumi.resolve(), "add", "discord", "--path", args.discord.resolve(strict=True)], cwd=project, check=True)
    (project / "alias.krm").write_text("type Count = int\nfn main() { let value: Count = 42\n print(value) }\n")
    (project / "sdk.krm").write_text("import discord.client.Cli")
    for index in range(2000):
        (project / f"module_{index}.krm").write_text(f"pub fn item_{index}() {{}}\n")
    code = [args.code, "--user-data-dir", profile, "--extensions-dir", base / "extensions"]
    subprocess.run([*code, "--install-extension", args.vsix.resolve(strict=True)], check=True, timeout=60)
    subprocess.run([*code, "--wait", "--disable-telemetry", "--disable-updates",
                    "--disable-gpu", "--disable-workspace-trust", "--skip-welcome",
                    "--skip-release-notes", f"--extensionDevelopmentPath={runner}",
                    f"--extensionTestsPath={runner / 'host.js'}", project], check=True, timeout=90)
    for _ in range(150):
        if (project / "host-passed.txt").exists():
            print("Kurumi host checks passed")
            break
        time.sleep(0.1)
    else:
        raise SystemExit("The extension host did not finish its provider checks")
