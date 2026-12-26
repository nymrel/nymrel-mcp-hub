"""Exercise only locally installed entry points and deterministic synthetic inputs."""

import argparse
import json
import os
import pathlib
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--engine", choices=["node", "python"], required=True)
parser.add_argument("--entrypoint", type=pathlib.Path, required=True)
options = parser.parse_args()
entrypoint = options.entrypoint.resolve(strict=True)
if not entrypoint.is_file():
    parser.error("entrypoint must be an installed executable file")
work = tempfile.TemporaryDirectory(prefix="nymrel-installed-smoke-")
meta = {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientInfo": {"name": "installed-smoke", "version": "1.0.0"},
    "io.modelcontextprotocol/clientCapabilities": {},
}
client = {"name": "installed-smoke", "version": "1.0.0"}
tools = [
    (
        "website_card",
        "nymrel_a2ui_render",
        {
            "title": "Synthetic website card",
            "summary": "Local fixture; no action is taken.",
            "category": "confirmation",
            "fields": [{"label": "Website", "value": "https://example.invalid/"}],
            "actions": ["Close"],
        },
    ),
    (
        "card_defaults",
        "nymrel_a2ui_render",
        {"title": "Default synthetic card", "summary": "No supplied evidence."},
    ),
    (
        "card_invalid",
        "nymrel_a2ui_render",
        {"title": "Invalid", "summary": "Unknown field", "authorize": True},
    ),
    ("audit", "nymrel_ucp_audit", {"url": "https://example.invalid/"}),
    ("quote_default", "nymrel_headless_quote", {}),
    ("quote_zero", "nymrel_headless_quote", {"featuresCount": 0}),
    ("quote_invalid", "nymrel_headless_quote", {"featureCount": 0}),
]
cmds = {options.engine: entrypoint}
checks = []
for engine, cmd in cmds.items():
    assert cmd.exists()
    for mode in ("legacy", "modern"):
        modern = mode == "modern"
        initial = (
            ("server/discover", {"_meta": meta})
            if modern
            else (
                "initialize",
                {"protocolVersion": "2025-11-25", "clientInfo": client, "capabilities": {}},
            )
        )
        reqs = [
            {"jsonrpc": "2.0", "id": 1, "method": initial[0], "params": initial[1]},
            {
                "jsonrpc": "2.0",
                "id": 2,
                "method": "tools/list",
                "params": {"_meta": meta} if modern else {},
            },
        ]
        for label, name, args in tools:
            params = {"name": name, "arguments": args}
            if modern:
                params["_meta"] = meta
            reqs.append(
                {"jsonrpc": "2.0", "id": len(reqs) + 1, "method": "tools/call", "params": params}
            )
        wire = (
            reqs
            if modern
            else [reqs[0], {"jsonrpc": "2.0", "method": "notifications/initialized"}, *reqs[1:]]
        )
        env = {k: os.environ[k] for k in ["PATH", "SystemRoot", "WINDIR"] if k in os.environ}
        out = subprocess.run(
            [str(cmd), "--stdio"],
            cwd=work.name,
            env=env,
            input="".join(json.dumps(x) + "\n" for x in wire),
            text=True,
            capture_output=True,
            timeout=30,
            check=True,
        )
        res = {x["id"]: x for x in map(json.loads, out.stdout.splitlines())}
        assert set(res) == set(x["id"] for x in reqs)
        d = res[1]["result"]
        found = res[2]["result"]
        assert all("error" not in x for x in res.values())

        def record(name, passed, kind=None):
            checks.append(
                {
                    "engine": engine,
                    "mode": mode,
                    "check": name,
                    "pass": bool(passed),
                    "observed": kind,
                }
            )

        record(
            "handshake",
            ("2026-07-28" in d.get("supportedVersions", []))
            if modern
            else d.get("protocolVersion") == "2025-11-25",
        )
        record(
            "tools_list", all(name in {x["name"] for x in found["tools"]} for _, name, _ in tools)
        )
        for i, (label, name, args) in enumerate(tools, 3):
            r = res[i]["result"]
            data = json.loads(r["content"][0]["text"])
            proper = (r.get("resultType") == "complete") if modern else "resultType" not in r
            if label == "website_card":
                ok = (
                    data.get("executionAuthorized") is False
                    and data.get("actionExecuted") is False
                    and data.get("evidenceStatus") == "CALLER_SUPPLIED_PRESENTATION_ONLY"
                    and not r.get("isError", False)
                    and data.get("type") == "a2ui.card.decision"
                    and data.get("header", {}).get("title") == args["title"]
                    and data.get("body", {}).get("summary") == args["summary"]
                    and data.get("actions", [{}])[0].get("label") == "Close"
                )
            elif label == "card_defaults":
                ok = (
                    not r.get("isError", False)
                    and data.get("executionAuthorized") is False
                    and data.get("actionExecuted") is False
                    and data.get("evidenceStatus") == "CALLER_SUPPLIED_PRESENTATION_ONLY"
                    and data.get("body", {}).get("attributes") == []
                )
            elif label == "card_invalid":
                ok = (
                    r.get("isError") is True
                    and data.get("code") == "INVALID_CARD_ARGUMENTS"
                    and data.get("executionAuthorized") is False
                    and data.get("actionExecuted") is False
                )
            elif label == "audit":
                ok = (
                    r.get("isError") is True
                    and data.get("status") == "unknown"
                    and data.get("code") == "MEASUREMENT_NOT_AVAILABLE"
                    and data.get("overallScore", "missing") is None
                    and data.get("networkFetchPerformed") is False
                    and data.get("purchaseAuthorized") is False
                )
            elif label == "quote_invalid":
                ok = r.get("isError") is True and data.get("status") == "error"
            else:
                ok = (
                    not r.get("isError", False)
                    and data.get("status") == "estimate"
                    and data.get("pricing", {}).get("estimatedCost")
                    == (2500 if label == "quote_zero" else 3850)
                    and data.get("paymentTerms", "missing") is None
                    and all(
                        data.get(k) is False
                        for k in [
                            "purchaseAuthorized",
                            "paymentPerformed",
                            "leadCaptured",
                            "durableReceipt",
                        ]
                    )
                )
            record(label, proper and ok, data.get("type", data.get("status")))
print(
    json.dumps(
        {"checks": checks, "passed": sum(x["pass"] for x in checks), "total": len(checks)}, indent=2
    )
)
work.cleanup()
raise SystemExit(not all(x["pass"] for x in checks))
