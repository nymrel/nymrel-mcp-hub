import json
from pathlib import Path
import pytest

from nymrel_mcp_hub.server import MCPServer
from nymrel_mcp_hub.illustrative_tools import audit, quote

VECTORS = json.loads((Path(__file__).resolve().parents[1] / "test/fixtures/illustrative-truth-vectors.json").read_text())


@pytest.mark.parametrize("vector", VECTORS, ids=[x["name"] for x in VECTORS])
def test_illustrative_truth(vector):
    response = MCPServer().handle_request({"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                                           "params": {"name": vector["tool"], "arguments": vector["args"]}})
    assert "error" not in response
    raw = response["result"]["content"][0]["text"]
    value = json.loads(raw)
    assert value["status"] == vector["status"]
    assert value["purchaseAuthorized"] is False
    if vector["status"] == "estimate":
        assert not response["result"].get("isError", False)
        assert value["pricing"]["estimatedCost"] == vector["amount"]
        assert value["paymentTerms"] is None
        assert value["paymentPerformed"] is False
        assert value["leadCaptured"] is False
        assert value["durableReceipt"] is False
        assert value["quoteStatus"] == "ILLUSTRATIVE_ESTIMATE_NOT_A_BINDING_QUOTE"
    else:
        assert response["result"]["isError"] is True
        assert value["code"] == vector["code"] and value["retryable"] is False
        assert "pricing" not in value
        if vector["status"] == "unknown":
            if "target" in vector:
                assert value["target"] == vector["target"]
            assert value["overallScore"] is None and value["auditTimestamp"] is None
            assert value["networkFetchPerformed"] is False
            assert value["commerceReadiness"] == "NOT_ASSESSED_NO_PAGE_FETCH"
            assert len(value["findings"]) == 7 and all(x["status"] == "UNVERIFIED_TEMPLATE" for x in value["findings"])
            assert value["recommendations"] == []
    assert "READY_FOR_AUTONOMOUS_PURCHASING" not in raw and "fixture=not-real" not in raw


def test_nonfinite_and_local_identity():
    for num in [float("inf"), float("nan"), -float("inf")]:
        assert quote({"featuresCount": num})["isError"] is True
    a = json.loads(quote({"featuresCount": 0})["content"][0]["text"])
    b = json.loads(quote({"featuresCount": 0})["content"][0]["text"])
    c = json.loads(quote({})["content"][0]["text"])
    assert a["quoteId"] == b["quoteId"] != c["quoteId"]
    assert a["durableReceipt"] is False


def test_markup_not_returned(monkeypatch):
    import socket
    def forbidden(*_args, **_kwargs):
        pytest.fail("network forbidden")
    monkeypatch.setattr(socket, "create_connection", forbidden)
    result = audit({"html": "dummy-fixture-not-to-return"})
    assert result["isError"] is True
    assert "dummy-fixture-not-to-return" not in result["content"][0]["text"]
