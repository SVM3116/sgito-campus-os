"""CLI runner for the independent SGITO Digital Campus OS Playwright E2E suite."""

from __future__ import annotations

import argparse
import json
import sys
import time
import traceback
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

E2E_DIR = Path(__file__).resolve().parent
if str(E2E_DIR) not in sys.path:
    sys.path.insert(0, str(E2E_DIR))

from playwright.sync_api import sync_playwright  # noqa: E402

import helpers  # noqa: E402
import tier1_features  # noqa: E402
import tier2_boundaries  # noqa: E402
import tier3_cross_feature  # noqa: E402
import tier4_scenarios  # noqa: E402


TIER_MODULES = {
    "1": ("Tier 1", tier1_features),
    "2": ("Tier 2", tier2_boundaries),
    "3": ("Tier 3", tier3_cross_feature),
    "4": ("Tier 4", tier4_scenarios),
}


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run opaque-box Playwright E2E suite for SGITO Digital Campus OS."
    )
    parser.add_argument(
        "--url",
        default="http://127.0.0.1:4173",
        help="Target live preview URL (default: http://127.0.0.1:4173)",
    )
    parser.add_argument(
        "--tier",
        choices=["all", "1", "2", "3", "4"],
        default="all",
        help="Select all tiers or a single tier (1..4)",
    )
    parser.add_argument(
        "--headed",
        action="store_true",
        default=False,
        help="Launch visible Chromium browser window",
    )
    parser.add_argument(
        "--report",
        default=None,
        help="Optional JSON report output file path",
    )
    parser.add_argument(
        "--timeout-ms",
        type=int,
        default=10000,
        help="Default Playwright action/download timeout in milliseconds (default: 10000)",
    )
    args = parser.parse_args(argv)
    args.url = args.url.rstrip("/")
    parsed = urlparse(args.url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        parser.error(f"Invalid --url: {args.url!r}")
    if args.timeout_ms <= 0:
        parser.error("--timeout-ms must be positive")
    return args


def check_url_reachable(url: str, timeout_s: float = 3.0) -> None:
    """Verify preview server responds before launching browser."""
    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout_s) as resp:
            if resp.status >= 500:
                raise RuntimeError(f"HTTP {resp.status} returned by {url}")
    except (urllib.error.URLError, TimeoutError, OSError, RuntimeError) as exc:
        print(
            f"[ERROR] Preview server unreachable at {url} ({exc}). "
            "Run 'npm run build && npm run preview' first.",
            file=sys.stderr,
        )
        sys.exit(2)


def print_summary_table(
    results: list[dict[str, Any]],
    *,
    browser_label: str,
    total_page_errors: int,
    total_console_errors: int,
    total_font_warnings: int,
) -> None:
    """Print an aligned ASCII summary table of test results."""
    tier_w = 8
    name_w = max(46, min(64, max((len(r["name"]) for r in results), default=20)))
    status_w = 7
    dur_w = 10

    sep = f"+-{'-' * tier_w}-+-{'-' * name_w}-+-{'-' * status_w}-+-{'-' * dur_w}-+-{'-' * 44}-+"
    header = (
        f"| {'Tier':<{tier_w}} | {'Test Case':<{name_w}} | {'Status':<{status_w}} | "
        f"{'Time (ms)':>{dur_w}} | {'Notes / Failure':<44} |"
    )
    print("\n" + sep)
    print(header)
    print(sep)
    for r in results:
        nm = r["name"][:name_w]
        note = (r.get("note") or "").replace("\n", " ")[:44]
        print(
            f"| {r['tier']:<{tier_w}} | {nm:<{name_w}} | {r['status']:<{status_w}} | "
            f"{r['duration_ms']:>{dur_w}.1f} | {note:<44} |"
        )
    print(sep)

    passed = sum(1 for r in results if r["status"] == "PASS")
    failed = len(results) - passed
    print(
        f"Total: {len(results)} | Passed: {passed} | Failed: {failed} | "
        f"PageErrors: {total_page_errors} | ConsoleErrors: {total_console_errors} | "
        f"FontWarnings: {total_font_warnings} | Browser: {browser_label}"
    )


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    check_url_reachable(args.url)

    selected_keys = ["1", "2", "3", "4"] if args.tier == "all" else [args.tier]
    tests_to_run: list[tuple[str, str, Any]] = []
    for k in selected_keys:
        tier_label, mod = TIER_MODULES[k]
        for name, fn in mod.get_tests():
            tests_to_run.append((tier_label, name, fn))

    results: list[dict[str, Any]] = []
    total_page_errors = 0
    total_console_errors = 0
    total_font_warnings = 0
    launch_strategy = "unknown"
    browser_version = "unknown"

    with sync_playwright() as p:
        try:
            browser, launch_strategy = helpers.launch_chromium(p, headed=args.headed)
            browser_version = browser.version
        except Exception as exc:
            print(f"[ERROR] Failed to launch Chromium browser: {exc}", file=sys.stderr)
            return 2

        cfg = {"url": args.url, "timeout_ms": args.timeout_ms}

        try:
            for tier_label, test_name, test_fn in tests_to_run:
                t0 = time.perf_counter()
                context = browser.new_context(
                    viewport={"width": 1440, "height": 900},
                    accept_downloads=True,
                )
                page = context.new_page()
                page.set_default_timeout(args.timeout_ms)
                collector = helpers.ErrorCollector(page, app_origin=args.url)

                status = "PASS"
                note = "OK"
                error_detail = ""
                try:
                    page.goto(args.url, wait_until="domcontentloaded")
                    helpers.wait_for_app_ready(page, timeout_ms=args.timeout_ms)
                    test_fn(page, cfg)
                    collector.assert_clean()
                except AssertionError as exc:
                    status = "FAIL"
                    note = str(exc).splitlines()[0] if str(exc) else "Assertion failed"
                    error_detail = traceback.format_exc()
                except Exception as exc:
                    status = "ERROR"
                    note = f"{type(exc).__name__}: {str(exc).splitlines()[0] if str(exc) else ''}"
                    error_detail = traceback.format_exc()
                finally:
                    err_summary = collector.summary()
                    total_page_errors += err_summary["page_errors"]
                    total_console_errors += err_summary["console_errors"]
                    total_font_warnings += err_summary["font_warnings"]
                    try:
                        context.close()
                    except Exception:
                        pass

                duration_ms = (time.perf_counter() - t0) * 1000.0
                results.append(
                    {
                        "tier": tier_label,
                        "name": test_name,
                        "status": status,
                        "duration_ms": round(duration_ms, 2),
                        "note": note,
                        "error_detail": error_detail,
                        "errors": err_summary,
                        "font_warnings": collector.font_warnings,
                    }
                )
        finally:
            try:
                browser.close()
            except Exception:
                pass

    browser_label = f"{launch_strategy} (Chromium {browser_version})"
    print_summary_table(
        results,
        browser_label=browser_label,
        total_page_errors=total_page_errors,
        total_console_errors=total_console_errors,
        total_font_warnings=total_font_warnings,
    )

    passed = sum(1 for r in results if r["status"] == "PASS")
    failed = len(results) - passed

    if args.report:
        report_path = Path(args.report)
        report_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "run_metadata": {
                "timestamp_utc": datetime.now(timezone.utc).isoformat(),
                "url": args.url,
                "tier": args.tier,
                "headed": args.headed,
                "timeout_ms": args.timeout_ms,
                "launch_strategy": launch_strategy,
                "browser_version": browser_version,
            },
            "summary": {
                "total": len(results),
                "passed": passed,
                "failed": failed,
                "page_errors": total_page_errors,
                "console_errors": total_console_errors,
                "font_warnings": total_font_warnings,
            },
            "results": results,
        }
        report_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    return 0 if failed == 0 and total_page_errors == 0 and total_console_errors == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
