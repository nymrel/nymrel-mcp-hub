"""Local template/illustrative formula only; no provider, purchase or payment."""
import hashlib
import json
import re
import math
from datetime import datetime, timezone


def timestamp():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def _result(data, *, failed=False):
    result = {"content": [{"type": "text", "text": json.dumps(data, indent=2)}]}
    if failed:
        result["isError"] = True
    return result


def _error(code, message):
    return _result({"status": "error", "code": code, "message": message, "retryable": False,
                    "purchaseAuthorized": False, "paymentPerformed": False}, failed=True)


LAYERS = (
    ("discoveryCrawler", "1. Discovery & Crawler Posture"),
    ("entityGraph", "2. Entity Identity & Graph"),
    ("productSemantics", "3. Product & Offer Semantics"),
    ("machineNegotiation", "4. Machine Negotiation"),
    ("machinePayments", "5. Machine Payments (x402)"),
    ("contextOptimization", "6. Context Optimization"),
    ("deterministicTrust", "7. Deterministic Trust & Proofs"),
)


def audit(args):
    # Explicit shared whitespace/control policy; JS and Python disagree on \s.
    prohibited_url_chars = r"[\u0000-\u0020\u007f-\u009f\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]"
    if (not isinstance(args, dict) or set(args) - {"url", "html", "strictMode"}
            or ("url" in args and (not isinstance(args["url"], str)
                                   or re.search(prohibited_url_chars, args["url"])
                                   or not re.fullmatch(r"[hH][tT][tT][pP][sS]?://.+", args["url"])))
            or ("html" in args and not isinstance(args["html"], str))
            or ("strictMode" in args and type(args["strictMode"]) is not bool)):
        return _result({"status": "error", "code": "INVALID_ARGUMENTS", "retryable": False,
                        "message": "Provide only an optional HTTP(S) URL, HTML string, and boolean strictMode.",
                        "networkFetchPerformed": False, "purchaseAuthorized": False}, failed=True)
    url = args.get("url")
    root_label = url if isinstance(url, str) and re.fullmatch(r"[hH][tT][tT][pP][sS]?://[A-Za-z0-9.-]+/?", url) else None
    return _result({
        "status": "unknown", "code": "MEASUREMENT_NOT_AVAILABLE", "retryable": False,
        "target": root_label, "inputKind": "url_label" if "url" in args else "supplied_html" if "html" in args else "none",
        "templateGeneratedAt": timestamp(), "auditTimestamp": None,
        "auditStatus": "NOT_MEASURED_TEMPLATE_ONLY", "overallScore": None,
        "letterGrade": "NOT_ASSESSED", "commerceReadiness": "NOT_ASSESSED_NO_PAGE_FETCH",
        "layers": {key: None for key, _ in LAYERS},
        "findings": [{"layer": layer, "status": "UNVERIFIED_TEMPLATE", "details": "No site was fetched or measured."} for _, layer in LAYERS],
        "recommendations": [], "networkFetchPerformed": False, "purchaseAuthorized": False,
        "message": "This tool has no measured audit engine. Use an independently authorized measurement tool and verify current evidence before making a decision."
    }, failed=True)


MAX_SAFE_INTEGER = 9007199254740991


def quote(args):
    if not isinstance(args, dict) or set(args) - {"preset", "scope", "featuresCount", "rushDelivery", "currency"}:
        return _error("INVALID_ARGUMENTS", "Provide only supported quote fields.")
    preset = args.get("preset", "software")
    scope = args.get("scope", "medium")
    n = args.get("featuresCount", 3)
    rush = args.get("rushDelivery", False)
    currency = args.get("currency", "USD")
    if (not isinstance(preset, str) or preset not in ("software", "saas", "contractor")
            or not isinstance(scope, str) or scope not in ("small", "medium", "enterprise")
            or type(n) not in (int, float) or not 0 <= n <= MAX_SAFE_INTEGER
            or (type(n) is float and (not math.isfinite(n) or not n.is_integer()))
            or type(rush) is not bool or not isinstance(currency, str)):
        return _error("INVALID_OR_UNSUPPORTED_ARGUMENT", "Use a supported preset, scope, nonnegative whole count, boolean rushDelivery and USD.")
    if currency != "USD":
        return _error("UNSUPPORTED_CURRENCY", "The local formula is USD only; no FX or other currency prices are verified.")
    n = int(n)
    base, mult, days = {"software": (2500, 100, 14), "saas": (4500, 120, 21), "contractor": (1800, 90, 10)}[preset]
    sm, dm = {"small": (70, 60), "medium": (100, 100), "enterprise": (250, 220)}[scope]
    tier = (base * mult * sm + 5000) // 10000
    addon = n * 450
    total = ((tier + addon) * 135 + 50) // 100 if rush else tier + addon
    low, high = (total * 90 + 50) // 100, (total * 115 + 50) // 100
    if max(tier, addon, total, low, high) > MAX_SAFE_INTEGER:
        return _error("ESTIMATE_OUT_OF_RANGE", "The resulting price exceeds safe integer representation.")
    normal_days = (days * dm + 50) // 100
    estimate_days = max(3, (normal_days + 1) // 2) if rush else normal_days
    normalized = {"preset": preset, "scope": scope, "featuresCount": n, "rushDelivery": rush, "currency": currency}
    digest = hashlib.sha256(json.dumps(normalized, separators=(",", ":")).encode()).hexdigest()
    return _result({
        "status": "estimate", "quoteId": "quote-" + digest,
        "quoteStatus": "ILLUSTRATIVE_ESTIMATE_NOT_A_BINDING_QUOTE", "generatedAt": timestamp(),
        "preset": preset, "scope": scope, "currency": currency, "featuresCount": n,
        "pricing": {"estimatedCost": total, "range": {"min": low, "max": high}, "breakdown": {"baseTier": tier, "featuresAddon": addon, "rushMultiplier": "1.35x" if rush else "1.0x"}},
        "timeline": {"estimatedDeliveryDays": estimate_days, "rushAccelerated": rush},
        "paymentTerms": None, "designAesthetics": "Nymrel Warm Paper (#FAF8F2, #2A332E, #A8541F)", "purchaseAuthorized": False, "paymentPerformed": False, "leadCaptured": False,
        "receiptScope": "DETERMINISTIC_LOCAL_CALCULATION_ONLY", "durableReceipt": False
    })
