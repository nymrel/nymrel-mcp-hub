import json
from pathlib import Path
import pytest
from nymrel_mcp_hub.server import MCPServer

VECTORS = json.loads((Path(__file__).resolve().parents[1] / "test/fixtures/a2ui-card-vectors.json").read_text())


@pytest.mark.parametrize("vector", VECTORS, ids=[v["name"] for v in VECTORS])
def test_a2ui_card(vector):
    response = MCPServer().handle_request({"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                                           "params": {"name": "nymrel_a2ui_render", "arguments": vector["args"]}})
    assert "error" not in response
    r = response["result"]
    d = json.loads(r["content"][0]["text"])
    assert d["executionAuthorized"] is False and d["actionExecuted"] is False
    assert r.get("isError", False) is not vector["ok"]
    if not vector["ok"]:
        assert d["code"] == "INVALID_CARD_ARGUMENTS" and d["retryable"] is False and "actions" not in d
        return
    assert d["type"] == "a2ui.card.decision" and d["schemaVersion"] == "0.8.0"
    assert d["evidenceStatus"] == "CALLER_SUPPLIED_PRESENTATION_ONLY"
    assert d["header"]["title"] == vector["args"]["title"] and d["header"]["badge"] == vector["badge"]
    assert d["body"]["summary"] == vector["args"]["summary"] and d["body"]["attributes"] == vector["attributes"]
    assert [a["label"] for a in d["actions"]] == vector["actions"]
    assert [a["id"] for a in d["actions"]] == [f"act-{i + 1}" for i, _ in enumerate(vector["actions"])]
