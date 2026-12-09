"""Resilient opaque-box Playwright helpers for SGITO Digital Campus OS E2E tests."""

from __future__ import annotations

import csv
import io
import json
import os
import re
from pathlib import Path
from typing import Any, Callable, Literal
from urllib.parse import urlparse

from playwright.sync_api import (
    Browser,
    Dialog,
    Error as PlaywrightError,
    Locator,
    Page,
    Playwright,
    Request,
    ConsoleMessage,
)

STORAGE_KEY = "sgito_campus_os_v1"

KANNADA_RE = re.compile(r"[\u0C80-\u0CFF]")

ROLE_PATTERNS: dict[str, re.Pattern[str]] = {
    "principal": re.compile(r"Principal(?:\s*[/]\s*Director)?", re.I),
    "clerk": re.compile(r"(?:Accounts\s*)?Clerk", re.I),
    "faculty": re.compile(r"(?:Clinical\s*)?Faculty", re.I),
    "student": re.compile(r"^(?!.*(?:Visiting|Admit|Add|New)).*\bStudent\b(?:\s*\(.*\))?$", re.I | re.S),
    "visiting": re.compile(r"Visiting\s*Student", re.I),
}

MODULE_PATTERNS: dict[str, re.Pattern[str]] = {
    "command": re.compile(r"Command\s*Center|ಕಮಾಂಡ್", re.I),
    "admissions": re.compile(
        r"Admissions(?:\s*&\s*Student\s*Master)?|Student\s*Master|ಪ್ರವೇಶ", re.I
    ),
    "fees": re.compile(r"Fees(?:\s*&\s*(?:Digital\s*)?Receipts)?|Digital\s*Receipts|ಶುಲ್ಕ", re.I),
    "clinical": re.compile(
        r"Clinical\s*Postings|INC(?:[/]KNC)?\s*(?:Digital\s*)?Logbook|ಕ್ಲಿನಿಕಲ್", re.I
    ),
    "attendance": re.compile(
        r"Attendance|Exam\s*Hall\s*Ticket|Hall\s*Ticket|ಹಾಜರಾತಿ", re.I
    ),
    "accounts": re.compile(r"Internal\s*Accounts|DC\s*Bills|ಆಂತರಿಕ\s*ಲೆಕ್ಕ", re.I),
    "hostel": re.compile(r"Hostel|Gate\s*Pass|Library|Skills\s*Lab|ಹಾಸ್ಟೆಲ್", re.I),
    "inspection": re.compile(r"Inspection|Compliance|NAAC|RGUHS|ತಪಾಸಣೆ", re.I),
}

_FONT_HOST_RE = re.compile(r"https?://fonts\.(?:googleapis|gstatic)\.com", re.I)


def _extract_revision(name: str) -> int:
    m = re.search(r"-(\d+)$", name)
    return int(m.group(1)) if m else 0


def _discover_cached_chromium_executables(headed: bool) -> list[tuple[str, Path]]:
    """Find cached Chromium / headless-shell executables in Playwright cache dirs."""
    roots: list[Path] = []
    env_path = os.environ.get("PLAYWRIGHT_BROWSERS_PATH")
    if env_path and env_path != "0":
        roots.append(Path(env_path))
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        roots.append(Path(local_app_data) / "ms-playwright")
    home_cache = Path.home() / ".cache" / "ms-playwright"
    if home_cache.exists():
        roots.append(home_cache)

    candidates: list[tuple[str, Path]] = []
    seen: set[Path] = set()

    for root in roots:
        if not root.exists():
            continue
        dirs = [d for d in root.iterdir() if d.is_dir()]
        headless_dirs = sorted(
            [d for d in dirs if d.name.startswith("chromium_headless_shell-")],
            key=lambda d: _extract_revision(d.name),
            reverse=True,
        )
        full_dirs = sorted(
            [d for d in dirs if d.name.startswith("chromium-")],
            key=lambda d: _extract_revision(d.name),
            reverse=True,
        )

        ordered_dirs = full_dirs if headed else (headless_dirs + full_dirs)
        for d in ordered_dirs:
            rel_paths = [
                Path("chrome-headless-shell-win64/chrome-headless-shell.exe"),
                Path("chrome-headless-shell-linux/chrome-headless-shell"),
                Path("chrome-win64/chrome.exe"),
                Path("chrome-win/chrome.exe"),
                Path("chrome-linux/chrome"),
            ]
            for rel in rel_paths:
                exe = d / rel
                if exe.is_file() and exe not in seen:
                    seen.add(exe)
                    candidates.append((f"cached:{d.name}", exe))
    return candidates


def launch_chromium(p: Playwright, headed: bool = False) -> tuple[Browser, str]:
    """4-step Chromium launch resolver for Windows & cross-revision caches.

    1. Default Playwright Chromium (`p.chromium.launch`)
    2. Cached `%LOCALAPPDATA%\\ms-playwright` (`chromium_headless_shell-*` / `chromium-*`)
    3. System Google Chrome (`channel="chrome"`)
    4. System Microsoft Edge (`channel="msedge"`)
    """
    attempts: list[str] = []

    # Step 1: Default Playwright launch
    try:
        browser = p.chromium.launch(headless=not headed)
        _ = browser.version
        return browser, "default"
    except Exception as exc:
        attempts.append(f"default: {exc}")

    # Step 2: Cached ms-playwright binaries
    for strategy, exe in _discover_cached_chromium_executables(headed=headed):
        try:
            browser = p.chromium.launch(executable_path=str(exe), headless=not headed)
            _ = browser.version
            return browser, strategy
        except Exception as exc:
            attempts.append(f"{strategy} ({exe}): {exc}")

    # Step 3: Chrome channel
    try:
        browser = p.chromium.launch(channel="chrome", headless=not headed)
        _ = browser.version
        return browser, "channel:chrome"
    except Exception as exc:
        attempts.append(f"channel:chrome: {exc}")

    # Step 4: Edge channel
    try:
        browser = p.chromium.launch(channel="msedge", headless=not headed)
        _ = browser.version
        return browser, "channel:msedge"
    except Exception as exc:
        attempts.append(f"channel:msedge: {exc}")

    joined = "\n  - ".join(attempts)
    raise RuntimeError(f"Unable to launch any Chromium browser:\n  - {joined}")


class ErrorCollector:
    """Captures pageerror, console.error, and requestfailed with font-offline separation."""

    def __init__(self, page: Page, app_origin: str = "") -> None:
        self.page = page
        parsed = urlparse(app_origin) if app_origin else None
        self.app_origin = (
            f"{parsed.scheme}://{parsed.netloc}".lower()
            if parsed and parsed.scheme and parsed.netloc
            else app_origin.lower().rstrip("/")
        )
        self.page_errors: list[str] = []
        self.console_errors: list[str] = []
        self.failed_requests: list[str] = []
        self.font_warnings: list[str] = []
        self._closed = False

        page.on("pageerror", self._on_page_error)
        page.on("console", self._on_console)
        page.on("requestfailed", self._on_request_failed)

    def _is_font_url(self, url: str) -> bool:
        return bool(url and _FONT_HOST_RE.search(url))

    def _on_page_error(self, error: Exception) -> None:
        self.page_errors.append(str(error))

    def _on_console(self, msg: ConsoleMessage) -> None:
        if msg.type != "error":
            return
        loc = msg.location or {}
        loc_url = str(loc.get("url", "") or "")
        text = msg.text or ""
        if self._is_font_url(loc_url) or self._is_font_url(text):
            self.font_warnings.append(f"console.error ({loc_url or 'font'}): {text}")
            return
        # When Chromium fails to load an offline Google Font stylesheet/font file,
        # sometimes console.error only says "Failed to load resource: net::ERR_NAME_NOT_RESOLVED"
        # with loc_url matching the font URL; if loc_url is empty/app-origin, keep it fatal unless
        # we already recorded a matching font requestfailed.
        if (
            "Failed to load resource:" in text
            and any(_FONT_HOST_RE.search(w) for w in self.font_warnings)
            and not loc_url.startswith(self.app_origin or "http")
        ):
            self.font_warnings.append(f"console.error (font fallback): {text}")
            return
        self.console_errors.append(f"{text} [{loc_url}]".strip())

    def _on_request_failed(self, req: Request) -> None:
        url = req.url or ""
        failure = req.failure or "failed"
        if self._is_font_url(url):
            self.font_warnings.append(f"requestfailed ({failure}): {url}")
            return
        # Ignore benign ERR_ABORTED caused by intentional reloads/navigation
        if "ERR_ABORTED" in failure and not url.startswith("blob:"):
            return
        if not self.app_origin or url.lower().startswith(self.app_origin) or url.startswith("blob:"):
            self.failed_requests.append(f"requestfailed ({failure}): {url}")

    def assert_clean(self) -> None:
        problems: list[str] = []
        if self.page_errors:
            problems.append(f"pageerror({len(self.page_errors)}): {self.page_errors[:3]}")
        if self.console_errors:
            problems.append(f"console.error({len(self.console_errors)}): {self.console_errors[:3]}")
        if self.failed_requests:
            problems.append(
                f"requestfailed({len(self.failed_requests)}): {self.failed_requests[:3]}"
            )
        if problems:
            raise AssertionError("Runtime browser errors detected: " + " | ".join(problems))

    def summary(self) -> dict[str, int]:
        return {
            "page_errors": len(self.page_errors),
            "console_errors": len(self.console_errors),
            "failed_requests": len(self.failed_requests),
            "font_warnings": len(self.font_warnings),
        }


def audit_layout(page: Page, width: int, height: int, label: str = "") -> None:
    """Audit horizontal overflow, clipped interactive controls, and severe overlap."""
    page.set_viewport_size({"width": width, "height": height})
    page.evaluate(
        "() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))"
    )
    page.wait_for_timeout(120)

    report = page.evaluate(
        """() => {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const docScrollW = document.documentElement.scrollWidth;
            const violations = [];

            if (docScrollW > vw + 1) {
                violations.push(`Horizontal overflow: scrollWidth=${docScrollW} > innerWidth=${vw}`);
            }

            const activeDialogs = Array.from(
                document.querySelectorAll('[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog[open]')
            ).filter(d => {
                const r = d.getBoundingClientRect();
                const cs = getComputedStyle(d);
                return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
            });
            const topDialog = activeDialogs.length ? activeDialogs[activeDialogs.length - 1] : null;

            const isVisible = (el) => {
                const cs = getComputedStyle(el);
                if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) {
                    return false;
                }
                // Detect sr-only / visually-hidden patterns
                if (cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath === 'inset(50%)') {
                    return false;
                }
                const rect = el.getBoundingClientRect();
                if (rect.width <= 1 || rect.height <= 1) return false;
                return true;
            };

            const hasHorizontalScrollAncestor = (el) => {
                let p = el.parentElement;
                while (p && p !== document.body && p !== document.documentElement) {
                    const cs = getComputedStyle(p);
                    if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && p.scrollWidth > p.clientWidth + 1) {
                        const pr = p.getBoundingClientRect();
                        if (pr.left >= -1 && pr.right <= vw + 1) {
                            return true;
                        }
                    }
                    p = p.parentElement;
                }
                return false;
            };

            const controls = Array.from(
                document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="tab"]')
            ).filter(el => {
                if (!isVisible(el)) return false;
                if (topDialog && !topDialog.contains(el)) return false;
                return true;
            });

            const checkedRects = [];
            for (const el of controls) {
                const rect = el.getBoundingClientRect();
                const cs = getComputedStyle(el);
                const text = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.tagName).trim().slice(0, 40);
                const inScrollWrapper = hasHorizontalScrollAncestor(el);

                if (!inScrollWrapper) {
                    if (rect.left < -1 || rect.right > vw + 1) {
                        violations.push(`Control outside viewport (${el.tagName} "${text}"): left=${rect.left.toFixed(1)}, right=${rect.right.toFixed(1)}, vw=${vw}`);
                    }
                }

                // Check clipping by overflow:hidden ancestors; update checkRect when crossing
                // an intentional horizontal scroll container so nested tables in rounded cards pass.
                let checkRect = rect;
                let anc = el.parentElement;
                while (anc && anc !== document.body && anc !== document.documentElement) {
                    const acs = getComputedStyle(anc);
                    if ((acs.overflowX === 'auto' || acs.overflowX === 'scroll') && anc.scrollWidth > anc.clientWidth + 1) {
                        checkRect = anc.getBoundingClientRect();
                        anc = anc.parentElement;
                        continue;
                    }
                    if (acs.overflowX === 'hidden' || acs.overflow === 'hidden') {
                        const ar = anc.getBoundingClientRect();
                        if (ar.width > 2 && ar.height > 2) {
                            if (checkRect.left < ar.left - 2 || checkRect.right > ar.right + 2) {
                                violations.push(`Control clipped by overflow:hidden ancestor (${el.tagName} "${text}"): el=[${checkRect.left.toFixed(1)},${checkRect.right.toFixed(1)}] anc=[${ar.left.toFixed(1)},${ar.right.toFixed(1)}]`);
                                break;
                            }
                        }
                    }
                    anc = anc.parentElement;
                }

                // Check button/link own text overflow if overflow-x: hidden
                if ((el.tagName === 'BUTTON' || el.tagName === 'A') && (cs.overflowX === 'hidden')) {
                    if (el.scrollWidth > el.clientWidth + 4 && el.clientWidth > 0) {
                        violations.push(`Control text clipped (${el.tagName} "${text}"): scrollWidth=${el.scrollWidth} > clientWidth=${el.clientWidth}`);
                    }
                }

                checkedRects.push({ el, rect, text });
            }

            // Check severe bounding-box overlap (> 0.35 of smaller element) among sibling controls
            for (let i = 0; i < checkedRects.length; i++) {
                const a = checkedRects[i];
                for (let j = i + 1; j < checkedRects.length; j++) {
                    const b = checkedRects[j];
                    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
                    const ix1 = Math.max(a.rect.left, b.rect.left);
                    const iy1 = Math.max(a.rect.top, b.rect.top);
                    const ix2 = Math.min(a.rect.right, b.rect.right);
                    const iy2 = Math.min(a.rect.bottom, b.rect.bottom);
                    if (ix2 > ix1 && iy2 > iy1) {
                        const inter = (ix2 - ix1) * (iy2 - iy1);
                        const areaA = a.rect.width * a.rect.height;
                        const areaB = b.rect.width * b.rect.height;
                        const minArea = Math.min(areaA, areaB);
                        if (minArea > 0 && (inter / minArea) > 0.35) {
                            // Ignore intentional overlap if one is inside a sticky/fixed bar while page is scrolled
                            const aPos = getComputedStyle(a.el).position;
                            const bPos = getComputedStyle(b.el).position;
                            if (aPos !== 'fixed' && bPos !== 'fixed') {
                                violations.push(`Severe overlap (${(inter / minArea).toFixed(2)}): "${a.text}" vs "${b.text}"`);
                            }
                        }
                    }
                }
            }

            return {
                vw,
                vh,
                docScrollW,
                controlsChecked: controls.length,
                violations,
            };
        }"""
    )

    if report["violations"]:
        tag = f" [{label}]" if label else ""
        detail = "\n  - ".join(report["violations"][:8])
        raise AssertionError(
            f"Layout audit failed at {width}x{height}{tag}:\n  - {detail}"
        )


def expect_and_verify_pdf(
    page: Page,
    trigger_fn: Callable[[], Any],
    filename_contains: str | None = None,
    timeout_ms: int = 10000,
) -> dict[str, Any]:
    """Trigger a PDF download, intercept it, and verify PDF magic bytes, size, and EOF."""
    with page.expect_download(timeout=timeout_ms) as dl_info:
        trigger_fn()
    dl = dl_info.value
    filename = dl.suggested_filename or ""
    assert filename.lower().endswith(".pdf"), f"Expected .pdf download, got: {filename!r}"
    if filename_contains:
        assert (
            filename_contains.lower() in filename.lower()
        ), f"Expected filename containing {filename_contains!r}, got {filename!r}"

    path = dl.path()
    assert path is not None, "Download path was None"
    data = Path(path).read_bytes()
    assert data[:5] == b"%PDF-", f"Invalid PDF magic bytes: {data[:16]!r}"
    assert len(data) > 1000, f"PDF too small ({len(data)} bytes); expected > 1000 bytes"
    assert b"%%EOF" in data[-256:], "Missing %%EOF marker near end of PDF"
    return {
        "filename": filename,
        "size": len(data),
        "header": data[:8].decode("ascii", errors="replace"),
    }


def expect_and_verify_csv(
    page: Page,
    trigger_fn: Callable[[], Any],
    filename_contains: str | None = None,
    required_headers: list[str] | None = None,
    min_data_rows: int = 1,
    timeout_ms: int = 10000,
) -> dict[str, Any]:
    """Trigger a CSV download, intercept it, and verify CSV headers and row counts."""
    with page.expect_download(timeout=timeout_ms) as dl_info:
        trigger_fn()
    dl = dl_info.value
    filename = dl.suggested_filename or ""
    assert filename.lower().endswith(".csv"), f"Expected .csv download, got: {filename!r}"
    if filename_contains:
        assert (
            filename_contains.lower() in filename.lower()
        ), f"Expected filename containing {filename_contains!r}, got {filename!r}"

    path = dl.path()
    assert path is not None, "CSV download path was None"
    raw_text = Path(path).read_text(encoding="utf-8-sig")
    rows = [r for r in csv.reader(io.StringIO(raw_text)) if any(cell.strip() for cell in r)]
    assert len(rows) >= 1 + min_data_rows, (
        f"Expected at least {1 + min_data_rows} non-empty CSV rows, got {len(rows)}"
    )
    headers = rows[0]
    if required_headers:
        lower_headers = [h.strip().lower() for h in headers]
        for req in required_headers:
            req_l = req.strip().lower()
            assert any(
                req_l == h or req_l in h for h in lower_headers
            ), f"Missing required CSV header {req!r} in {headers}"
    return {
        "filename": filename,
        "headers": headers,
        "rows": rows[1:],
        "row_count": len(rows) - 1,
        "raw_text": raw_text,
    }


def first_visible_locator(candidates: list[Locator]) -> Locator | None:
    """Return the first candidate locator whose first matched element is visible."""
    for loc in candidates:
        try:
            cnt = loc.count()
            for i in range(cnt):
                item = loc.nth(i)
                if item.is_visible():
                    return item
        except PlaywrightError:
            continue
    return None


def topbar_scope(page: Page) -> Locator:
    """Locate the TopBar/header container scoping global controls."""
    header = page.locator("header").filter(
        has_text=re.compile(r"Verify\s*QR|Reset\s*Demo|Architect", re.I)
    )
    if header.count() > 0 and header.first.is_visible():
        return header.first
    banner_hdr = page.locator("header, [role='banner']").first
    if banner_hdr.count() > 0 and banner_hdr.is_visible():
        return banner_hdr
    return page.locator("body")


def main_scope(page: Page) -> Locator:
    """Locate the primary <main> content region."""
    main = page.locator("main")
    if main.count() > 0 and main.first.is_visible():
        return main.first
    return page.locator("body")


def wait_for_app_ready(page: Page, timeout_ms: int = 10000) -> None:
    """Wait until the SGITO Campus OS prototype shell is rendered and interactive."""
    banner = page.get_by_text(
        re.compile(r"CONCEPTUAL\s+ACADEMIC\s+PROTOTYPE", re.I)
    ).first
    banner.wait_for(state="visible", timeout=timeout_ms)
    # Wait for main content or role control
    page.locator("main, header").first.wait_for(state="visible", timeout=timeout_ms)


def assert_prototype_banner(page: Page) -> None:
    """Verify persistent prototype disclaimer banner text is visible."""
    banner_text = page.locator("body").inner_text()
    assert re.search(
        r"CONCEPTUAL\s+ACADEMIC\s+PROTOTYPE", banner_text, re.I
    ), "Prototype banner missing 'CONCEPTUAL ACADEMIC PROTOTYPE'"
    assert "Manoj Kumar V" in banner_text, "Prototype banner missing 'Manoj Kumar V'"
    assert re.search(
        r"Anonymized\s+Sample\s+Data", banner_text, re.I
    ), "Prototype banner missing 'Anonymized Sample Data'"


def assert_anonymized_data(page: Page) -> None:
    """Verify synthetic sample IDs/phones and zero leaked personal mobile numbers or render bugs."""
    main_text = main_scope(page).inner_text()
    for bad_token in ("undefined", "NaN", "Lorem ipsum", "[object Object]"):
        assert bad_token not in main_text, f"Broken render token {bad_token!r} found in <main>"

    raw_state = page.evaluate(
        "(k) => localStorage.getItem(k)", STORAGE_KEY
    )
    if raw_state:
        data = json.loads(raw_state)
        students = data.get("students", [])
        if students:
            regs = [str(s.get("registerNo", "")) for s in students]
            assert any(
                re.match(r"^26N01\d{2}$", r) for r in regs
            ), f"Expected fictional register numbers 26N01xx, got: {regs[:5]}"
            phones = [str(s.get("phone", "")) for s in students]
            assert any(
                re.search(r"90000\s*001\d{2}", p) for p in phones
            ), f"Expected synthetic +91 90000 001xx phones, got: {phones[:5]}"

            # Scan student/receipt JSON strings for non-synthetic Indian mobile numbers
            serialized = json.dumps(
                {"students": students, "receipts": data.get("receipts", [])}
            )
            for m in re.finditer(r"(?<!\d)([6-9]\d{9})(?!\d)", serialized):
                digits = m.group(1)
                if not digits.startswith("90000001"):
                    raise AssertionError(
                        f"Potential non-anonymized 10-digit mobile number found: {digits}"
                    )


def switch_role(page: Page, role_key: str) -> None:
    """Switch active role in TopBar using select, segmented buttons, or menu trigger."""
    key = role_key.strip().lower()
    if key not in ROLE_PATTERNS:
        raise ValueError(f"Unknown role_key: {role_key!r}")
    pattern = ROLE_PATTERNS[key]
    top = topbar_scope(page)

    # Strategy 1: <select> / combobox containing "Principal"
    selects = top.locator("select")
    for i in range(selects.count()):
        sel = selects.nth(i)
        if not sel.is_visible():
            continue
        options = sel.evaluate(
            "el => Array.from(el.options).map(o => ({value: o.value, text: o.text}))"
        )
        if any("principal" in o["text"].lower() for o in options):
            for opt in options:
                if pattern.search(opt["text"]) or pattern.search(opt["value"]):
                    sel.select_option(opt["value"])
                    page.wait_for_timeout(120)
                    return

    # Strategy 2: directly visible role pill buttons / tabs / radios in TopBar
    for role_name in ("button", "tab", "radio"):
        btns = top.get_by_role(role_name)
        for i in range(btns.count()):
            b = btns.nth(i)
            if not b.is_visible():
                continue
            txt = (b.inner_text() or "").strip()
            if pattern.search(txt):
                b.click()
                page.wait_for_timeout(120)
                return

    # Strategy 3: role dropdown trigger button opening menu/listbox
    trigger_re = re.compile(
        r"Role|Principal|Accounts\s*Clerk|Clinical\s*Faculty|Visiting\s*Student|Student",
        re.I,
    )
    triggers = top.get_by_role("button", name=trigger_re)
    for i in range(triggers.count()):
        trig = triggers.nth(i)
        if not trig.is_visible():
            continue
        trig.click()
        page.wait_for_timeout(100)
        for popup_role in ("menuitem", "menuitemradio", "option", "button"):
            items = page.get_by_role(popup_role)
            for j in range(items.count()):
                it = items.nth(j)
                if it.is_visible() and pattern.search((it.inner_text() or "").strip()):
                    it.click()
                    page.wait_for_timeout(120)
                    return

    raise AssertionError(f"Could not locate TopBar role switcher for role={role_key!r}")


def _has_kannada_outside_toggle(page: Page) -> bool:
    """Detect Kannada Unicode characters in nav/aside/main outside language toggle buttons."""
    return bool(
        page.evaluate(
            """() => {
                const knRe = /[\\u0C80-\\u0CFF]/;
                const regions = document.querySelectorAll('main, nav, aside, h1, h2');
                for (const r of regions) {
                    const txt = r.innerText || '';
                    // Strip toggle label if somehow inside nav/main
                    const cleaned = txt.replace(/EN\\s*\\+?\\s*ಕನ್ನಡ/g, '').replace(/ಕನ್ನಡ/g, (m, offset) => {
                        return m;
                    });
                    if (knRe.test(cleaned)) return true;
                }
                return false;
            }"""
        )
    )


def set_language(page: Page, mode: Literal["en", "bilingual"]) -> None:
    """Idempotently switch language between 'en' and 'bilingual' (EN + ಕನ್ನಡ)."""
    top = topbar_scope(page)

    # Check if two distinct buttons exist (e.g. "EN" and "EN + ಕನ್ನಡ" / "ಕನ್ನಡ")
    en_btn = first_visible_locator(
        [top.get_by_role("button", name=re.compile(r"^EN$", re.I))]
    )
    kn_btn = first_visible_locator(
        [
            top.get_by_role(
                "button", name=re.compile(r"EN\s*\+\s*ಕನ್ನಡ|^ಕನ್ನಡ$|Bilingual", re.I)
            )
        ]
    )

    if en_btn is not None and kn_btn is not None:
        target_btn = kn_btn if mode == "bilingual" else en_btn
        target_btn.click()
        page.wait_for_timeout(150)
    else:
        # Single toggle button or switch
        toggle = first_visible_locator(
            [
                top.get_by_role(
                    "button",
                    name=re.compile(
                        r"ಕನ್ನಡ|[\u0C80-\u0CFF]|EN\s*[+/]|^EN$|Language|Bilingual", re.I
                    ),
                ),
                top.get_by_role(
                    "switch",
                    name=re.compile(r"ಕನ್ನಡ|[\u0C80-\u0CFF]|Language|Bilingual", re.I),
                ),
            ]
        )
        assert toggle is not None, "Could not locate EN / EN + ಕನ್ನಡ toggle in TopBar"
        currently_bilingual = _has_kannada_outside_toggle(page)
        if (mode == "bilingual") != currently_bilingual:
            toggle.click()
            page.wait_for_timeout(150)

    has_kn = _has_kannada_outside_toggle(page)
    if mode == "bilingual":
        assert has_kn, "Expected Kannada characters in UI after switching to bilingual mode"
    else:
        assert not has_kn, "Expected English-only UI (no Kannada outside toggle) in 'en' mode"


def _find_nav_container(page: Page) -> Locator | None:
    """Locate the visible navigation container holding module items."""
    candidates = [
        page.locator("aside, nav, [role='navigation']").filter(
            has_text=MODULE_PATTERNS["command"]
        ),
        page.get_by_role("dialog").filter(has_text=MODULE_PATTERNS["command"]),
    ]
    return first_visible_locator(candidates)


def navigate_module(page: Page, module_key: str) -> None:
    """Navigate to one of the 8 modules on both desktop (1440x900) and mobile (390x844)."""
    key = module_key.strip().lower()
    if key not in MODULE_PATTERNS:
        raise ValueError(f"Unknown module_key: {module_key!r}")
    pattern = MODULE_PATTERNS[key]

    nav = _find_nav_container(page)
    target_btn: Locator | None = None
    if nav is not None:
        target_btn = first_visible_locator(
            [
                nav.get_by_role("button", name=pattern),
                nav.get_by_role("link", name=pattern),
            ]
        )

    opened_mobile_drawer = False
    if target_btn is None:
        # Mobile viewport: open navigation drawer from header/topbar
        top = topbar_scope(page)
        menu_btn = first_visible_locator(
            [
                top.get_by_role(
                    "button", name=re.compile(r"menu|nav|sidebar|modules|open", re.I)
                ),
                page.get_by_role(
                    "button", name=re.compile(r"menu|nav|sidebar|modules|open", re.I)
                ),
                top.locator("button[aria-expanded], button[aria-controls]"),
                top.locator("button").first,
            ]
        )
        assert menu_btn is not None, f"Could not open mobile nav drawer for module {key!r}"
        menu_btn.click()
        opened_mobile_drawer = True
        page.wait_for_timeout(180)
        nav = _find_nav_container(page)
        assert nav is not None, "Navigation drawer did not become visible after clicking menu toggle"
        target_btn = first_visible_locator(
            [
                nav.get_by_role("button", name=pattern),
                nav.get_by_role("link", name=pattern),
            ]
        )

    assert target_btn is not None, f"Module navigation item not found for {module_key!r}"
    target_btn.click()
    page.wait_for_timeout(150)

    # Close mobile drawer if it remains open on mobile viewport
    vw = page.evaluate("() => window.innerWidth")
    if opened_mobile_drawer or vw < 1024:
        close_nav = first_visible_locator(
            [
                page.locator("aside, nav, [role='dialog']").get_by_role(
                    "button", name=re.compile(r"close|dismiss|×|✕", re.I)
                )
            ]
        )
        if close_nav is not None:
            close_nav.click()
            page.wait_for_timeout(120)


def open_dialog_or_drawer(
    page: Page, heading_regex: re.Pattern[str] | str | None = None, timeout_ms: int = 5000
) -> Locator:
    """Locate an open modal dialog or slide-over drawer."""
    pattern = (
        re.compile(heading_regex, re.I)
        if isinstance(heading_regex, str)
        else heading_regex
    )
    dialogs = page.get_by_role("dialog")
    if pattern is not None:
        filtered = dialogs.filter(has_text=pattern)
        try:
            filtered.last.wait_for(state="visible", timeout=timeout_ms)
            return filtered.last
        except PlaywrightError:
            pass
        fallback = page.locator("[aria-modal='true'], aside, div.fixed").filter(
            has=page.get_by_role("heading", name=pattern)
        )
        fallback.last.wait_for(state="visible", timeout=timeout_ms)
        return fallback.last

    dialogs.last.wait_for(state="visible", timeout=timeout_ms)
    return dialogs.last


def close_dialog(page: Page, dialog: Locator | None = None) -> None:
    """Close an open modal dialog or drawer cleanly and wait for it to hide."""
    target = dialog if dialog is not None else page.get_by_role("dialog").last
    close_btn = first_visible_locator(
        [
            target.get_by_role(
                "button", name=re.compile(r"close|dismiss|cancel|done|×|✕", re.I)
            ),
            target.locator("button[aria-label*='close' i]"),
        ]
    )
    if close_btn is not None:
        close_btn.click()
    else:
        page.keyboard.press("Escape")
    try:
        target.wait_for(state="hidden", timeout=4000)
    except PlaywrightError:
        page.keyboard.press("Escape")
        target.wait_for(state="hidden", timeout=4000)


def open_verify_qr(page: Page) -> Locator:
    """Open the global Verify QR modal from TopBar."""
    top = topbar_scope(page)
    btn = top.get_by_role("button", name=re.compile(r"Verify\s*QR", re.I)).first
    btn.click()
    return open_dialog_or_drawer(page, r"Verify\s*QR|Authenticity|Receipt\s*Verification")


def open_architect_drawer(page: Page) -> Locator:
    """Open the Architect & Roadmap drawer from TopBar."""
    top = topbar_scope(page)
    btn = top.get_by_role(
        "button", name=re.compile(r"Architect(?:\s*&\s*Roadmap)?|Roadmap", re.I)
    ).first
    btn.click()
    return open_dialog_or_drawer(page, r"Architect|Manoj\s*Kumar|Roadmap")


def reset_demo(page: Page) -> None:
    """Click TopBar Reset Demo (handling optional confirm dialog) and wait for ready state."""
    top = topbar_scope(page)
    btn = top.get_by_role("button", name=re.compile(r"Reset\s*Demo", re.I)).first

    def _accept_once(d: Dialog) -> None:
        d.accept()

    page.once("dialog", _accept_once)
    btn.click()
    page.wait_for_timeout(150)

    # Remove listener if no native dialog fired
    try:
        page.remove_listener("dialog", _accept_once)
    except Exception:
        pass

    # Handle optional in-app confirmation modal
    confirm_dlg = first_visible_locator(
        [
            page.get_by_role("dialog").filter(
                has_text=re.compile(r"Reset\s*Demo|Restore", re.I)
            )
        ]
    )
    if confirm_dlg is not None:
        confirm_btn = first_visible_locator(
            [
                confirm_dlg.get_by_role(
                    "button", name=re.compile(r"Confirm|Reset|Yes", re.I)
                )
            ]
        )
        if confirm_btn is not None:
            confirm_btn.click()
            page.wait_for_timeout(150)

    wait_for_app_ready(page)


def reset_clean_state(page: Page, url: str | None = None) -> None:
    """Clear localStorage state (`sgito_campus_os_v1`) and reload to clean seed state."""
    page.evaluate("(k) => localStorage.removeItem(k)", STORAGE_KEY)
    if url:
        page.goto(url, wait_until="domcontentloaded")
    else:
        page.reload(wait_until="domcontentloaded")
    wait_for_app_ready(page)


def get_local_storage_state(page: Page, key: str = STORAGE_KEY) -> dict[str, Any] | None:
    """Read and parse persisted JSON state from localStorage."""
    raw = page.evaluate("(k) => localStorage.getItem(k)", key)
    if not raw:
        return None
    return json.loads(raw)


def find_control_near_label(
    scope: Locator | Page,
    label_regex: re.Pattern[str] | str,
    control_selector: str = "input, select, textarea",
) -> Locator:
    """Locate an input/select/textarea semantically via label, placeholder, or DOM proximity."""
    pattern = (
        re.compile(label_regex, re.I)
        if isinstance(label_regex, str)
        else label_regex
    )

    # 1. Standard accessible label
    by_label = scope.get_by_label(pattern)
    for i in range(by_label.count()):
        item = by_label.nth(i)
        try:
            if item.is_visible():
                tag = item.evaluate("el => el.tagName.toLowerCase()")
                if tag in ("input", "select", "textarea"):
                    return item
        except PlaywrightError:
            pass

    # 2. Placeholder
    by_ph = scope.get_by_placeholder(pattern)
    for i in range(by_ph.count()):
        item = by_ph.nth(i)
        try:
            if item.is_visible():
                return item
        except PlaywrightError:
            pass

    # 3. Scoped proximity inside React/Tailwind field wrappers (prefer innermost wrapper)
    containers = scope.locator("div, fieldset, td, label, section").filter(
        has_text=pattern
    )
    cnt = containers.count()
    # Iterate innermost (reverse DOM order) to avoid picking outer form container
    for i in range(cnt - 1, -1, -1):
        wrapper = containers.nth(i)
        try:
            if not wrapper.is_visible():
                continue
            controls = wrapper.locator(control_selector)
            c_cnt = controls.count()
            if c_cnt == 1 and controls.first.is_visible():
                return controls.first
            if c_cnt > 1:
                # Only accept if the wrapper's own direct label child matches
                labels = wrapper.locator("> label, > span, > div > label").filter(
                    has_text=pattern
                )
                if labels.count() > 0:
                    for j in range(c_cnt):
                        if controls.nth(j).is_visible():
                            return controls.nth(j)
        except PlaywrightError:
            continue

    raise AssertionError(f"Could not find form control matching label {pattern.pattern!r}")


def find_record_container(
    scope: Locator | Page, text_pattern: re.Pattern[str] | str
) -> Locator:
    """Find a table row (`role='row'`) or mobile card containing `text_pattern`."""
    pattern = (
        re.compile(text_pattern, re.I)
        if isinstance(text_pattern, str)
        else text_pattern
    )

    rows = scope.get_by_role("row").filter(has_text=pattern)
    for i in range(rows.count()):
        r = rows.nth(i)
        if r.is_visible():
            return r

    cards = scope.locator("article, li, [role='listitem'], div").filter(
        has_text=pattern
    )
    cnt = cards.count()
    # Reverse order selects innermost visible card container rather than page wrapper
    best_fallback: Locator | None = None
    for i in range(cnt - 1, -1, -1):
        c = cards.nth(i)
        try:
            if not c.is_visible():
                continue
            if best_fallback is None:
                best_fallback = c
            # Prefer a container that includes an action button or badge/status
            if c.locator("button, a, span").count() > 0:
                box = c.bounding_box()
                if box and box["height"] < 500:
                    return c
        except PlaywrightError:
            continue

    if best_fallback is not None:
        return best_fallback
    raise AssertionError(f"Record container not found for pattern {pattern.pattern!r}")


def select_tab(scope: Locator | Page, tab_regex: re.Pattern[str] | str) -> None:
    """Click a tab via ARIA role='tab' or fallback button matching tab_regex."""
    pattern = re.compile(tab_regex, re.I) if isinstance(tab_regex, str) else tab_regex
    btn = first_visible_locator(
        [
            scope.get_by_role("tab", name=pattern),
            scope.get_by_role("button", name=pattern),
        ]
    )
    assert btn is not None, f"Tab not found matching {pattern.pattern!r}"
    btn.click()
    page_obj = scope.page if hasattr(scope, "page") else scope  # type: ignore[union-attr]
    page_obj.wait_for_timeout(120)


def void_receipt(
    page: Page,
    receipt_ref: str | Locator,
    reason: str,
    scope: Locator | None = None,
) -> None:
    """Void a receipt, handling both native window.prompt and custom role='dialog'."""
    target_scope = scope if scope is not None else main_scope(page)
    container = (
        receipt_ref
        if isinstance(receipt_ref, Locator)
        else find_record_container(target_scope, re.escape(receipt_ref))
    )
    void_btn = container.get_by_role("button", name=re.compile(r"^Void", re.I)).first

    prompt_handled = False

    def _on_dialog(d: Dialog) -> None:
        nonlocal prompt_handled
        prompt_handled = True
        d.accept(reason)

    page.once("dialog", _on_dialog)
    void_btn.click()
    page.wait_for_timeout(150)

    try:
        page.remove_listener("dialog", _on_dialog)
    except Exception:
        pass

    if not prompt_handled:
        dlg = first_visible_locator(
            [
                page.get_by_role("dialog").filter(
                    has_text=re.compile(r"Void|Reason", re.I)
                )
            ]
        )
        if dlg is not None:
            field = first_visible_locator(
                [
                    dlg.locator("textarea"),
                    dlg.locator("input[type='text']"),
                    dlg.get_by_role("textbox"),
                ]
            )
            assert field is not None, "Void dialog opened without a reason text field"
            field.fill(reason)
            confirm = first_visible_locator(
                [
                    dlg.get_by_role(
                        "button", name=re.compile(r"Confirm|Void|Submit", re.I)
                    )
                ]
            )
            assert confirm is not None, "Void dialog missing confirm button"
            confirm.click()
            page.wait_for_timeout(150)


def select_option_matching(select_loc: Locator, pattern: re.Pattern[str] | str) -> str:
    """Select first option in a <select> whose label or value matches pattern."""
    regex = re.compile(pattern, re.I) if isinstance(pattern, str) else pattern
    options = select_loc.evaluate(
        "el => Array.from(el.options).map(o => ({value: o.value, text: o.text}))"
    )
    for opt in options:
        if regex.search(opt["text"]) or regex.search(opt["value"]):
            select_loc.select_option(opt["value"])
            return opt["text"]
    raise AssertionError(
        f"No option matching {regex.pattern!r} in {[o['text'] for o in options]}"
    )


def verify_persists_across_reload(
    page: Page, module_key: str, expected_text: re.Pattern[str] | str
) -> None:
    """Verify state is saved in localStorage and still rendered after page reload."""
    state = get_local_storage_state(page)
    assert state is not None, f"Expected {STORAGE_KEY!r} to be populated in localStorage"
    page.reload(wait_until="domcontentloaded")
    wait_for_app_ready(page)
    navigate_module(page, module_key)
    pattern = (
        re.compile(expected_text, re.I)
        if isinstance(expected_text, str)
        else expected_text
    )
    txt = main_scope(page).inner_text()
    assert pattern.search(txt), (
        f"Expected {pattern.pattern!r} in module {module_key!r} after reload"
    )



def find_seeded_receipt(
    page: Page,
    *,
    status: str | None = None,
    has_utr: bool | None = None,
    reconciliation_status: str | None = None,
    other_college: bool | None = None,
) -> dict[str, Any] | None:
    """Inspect persisted seed receipts in localStorage for precondition discovery."""
    state = get_local_storage_state(page)
    if not state:
        return None
    for r in state.get("receipts", []):
        if status and str(r.get("status", "")).lower() != status.lower():
            continue
        utr = str(r.get("utrNumber") or "").strip()
        if has_utr is True and not utr:
            continue
        if has_utr is False and utr:
            continue
        if reconciliation_status and (
            str(r.get("reconciliationStatus", "")).lower()
            != reconciliation_status.lower()
        ):
            continue
        is_other = bool(r.get("otherCollegeName")) or (
            "other college" in str(r.get("program", "")).lower()
        )
        if other_college is True and not is_other:
            continue
        if other_college is False and is_other:
            continue
        return r
    return None


def find_seeded_student(page: Page, condition: str = "any") -> dict[str, Any] | None:
    """Inspect persisted students + attendance in localStorage to find test subjects."""
    state = get_local_storage_state(page)
    if not state:
        return None
    students = state.get("students", [])
    att_map = {a.get("studentId"): a for a in state.get("attendance", [])}

    for s in students:
        sid = s.get("id")
        att = att_map.get(sid, {})
        th_tot = att.get("theoryTotal", 0) or 0
        th_att = att.get("theoryAttended", 0) or 0
        cl_tot = att.get("clinicalTotalHours", 0) or 0
        cl_att = att.get("clinicalCompletedHours", 0) or 0
        th_pct = (th_att / th_tot * 100.0) if th_tot > 0 else 100.0
        cl_pct = (cl_att / cl_tot * 100.0) if cl_tot > 0 else 100.0
        bal = float(s.get("balanceDue", 0) or 0)

        if condition == "any":
            return s
        if condition == "eligible":
            if th_pct >= 75.0 and cl_pct >= 100.0 and bal <= 0:
                return s
        elif condition == "theory_shortage":
            if th_pct < 75.0:
                return s
        elif condition == "clinical_shortage":
            if th_pct >= 75.0 and cl_pct < 100.0:
                return s
        elif condition == "fee_pending":
            if th_pct >= 75.0 and cl_pct >= 100.0 and bal > 0:
                return s
    return None


def verify_qr_lookup(page: Page, query_text: str, dialog: Locator | None = None) -> str:
    """Enter a receipt number, hash, or QR JSON into Verify QR modal and return result text."""
    dlg = dialog if dialog is not None else open_verify_qr(page)
    inp = first_visible_locator(
        [
            dlg.get_by_placeholder(re.compile(r"Receipt|Hash|QR|SGITO|JSON", re.I)),
            dlg.locator("textarea"),
            dlg.locator("input[type='text']"),
            dlg.get_by_role("textbox"),
        ]
    )
    assert inp is not None, "Verify QR input field not found inside modal"
    inp.fill(query_text)
    verify_btn = first_visible_locator(
        [
            dlg.get_by_role("button", name=re.compile(r"^Verify|Check|Scan", re.I)),
        ]
    )
    if verify_btn is not None:
        verify_btn.click()
    page.wait_for_timeout(150)
    return dlg.inner_text()


def fill_fee_heads(scope: Locator | Page, head_amounts: dict[str, int | float]) -> None:
    """Fill any subset of the 6 fee head numeric inputs in Module 3 Tab 1."""
    head_patterns = {
        "admission": r"^Admission(?:\s*Fee)?",
        "tuition": r"^Tuition(?:\s*Fee)?",
        "examination": r"^Exam(?:ination)?(?:\s*Fee)?",
        "clinicalPosting": r"Clinical\s*Posting(?:\s*Fee)?",
        "university": r"^University(?:\s*Fee)?",
        "miscellaneous": r"Misc(?:ellaneous)?(?:\s*Fee)?",
    }
    for key, val in head_amounts.items():
        pat = head_patterns.get(key, key)
        ctrl = find_control_near_label(scope, pat, "input")
        ctrl.fill(str(val))
        ctrl.dispatch_event("change")


def issue_fee_receipt(
    page: Page,
    *,
    student_match: str | None = None,
    other_college_name: str | None = None,
    fee_heads: dict[str, int | float] | None = None,
    payment_mode: str = "Online / UPI",
    utr: str = "",
    bank_name: str = "SBI",
    download_pdf: bool = True,
    timeout_ms: int = 10000,
) -> dict[str, Any]:
    """Fill and submit Module 3 Issue Receipt form; optionally capture 1-step or 2-step PDF."""
    main = main_scope(page)

    if other_college_name:
        # Toggle or select Other College (Clinical Posting)
        other_btn = first_visible_locator(
            [
                main.get_by_role(
                    "button", name=re.compile(r"Other\s*College", re.I)
                ),
                main.get_by_role(
                    "radio", name=re.compile(r"Other\s*College", re.I)
                ),
                main.get_by_label(re.compile(r"Other\s*College", re.I)),
            ]
        )
        if other_btn is not None:
            other_btn.click()
        else:
            payer_sel = find_control_near_label(
                main, r"Student|Payer|Category|Type", "select"
            )
            select_option_matching(payer_sel, r"Other\s*College")
        page.wait_for_timeout(120)
        college_inp = find_control_near_label(
            main, r"Visiting\s*College|College\s*Name|Institution", "input"
        )
        college_inp.fill(other_college_name)
    elif student_match:
        stu_sel = find_control_near_label(main, r"Student", "select")
        select_option_matching(stu_sel, re.escape(student_match))
        page.wait_for_timeout(100)

    if fee_heads is not None:
        # Reset defaults first if user supplied explicit heads
        fill_fee_heads(main, fee_heads)

    # Select payment mode
    mode_pat = re.escape(payment_mode).replace("/", "[/]")
    mode_btn = first_visible_locator(
        [
            main.get_by_role("button", name=re.compile(mode_pat, re.I)),
            main.get_by_role("radio", name=re.compile(mode_pat, re.I)),
        ]
    )
    if mode_btn is not None:
        mode_btn.click()
    else:
        mode_sel = find_control_near_label(main, r"Payment\s*Mode|Mode", "select")
        select_option_matching(mode_sel, mode_pat)
    page.wait_for_timeout(100)

    if utr is not None:
        try:
            utr_inp = find_control_near_label(
                main, r"UTR|Transaction\s*Ref|Ref\s*No", "input"
            )
            utr_inp.fill(utr)
        except AssertionError:
            if utr:
                raise

    if bank_name:
        try:
            bank_inp = find_control_near_label(main, r"Bank(?:\s*Name)?", "input")
            bank_inp.fill(bank_name)
        except AssertionError:
            pass

    page.wait_for_timeout(120)

    before_receipts = {
        r.get("receiptNo")
        for r in (get_local_storage_state(page) or {}).get("receipts", [])
    }

    submit_btn = first_visible_locator(
        [
            main.get_by_role(
                "button",
                name=re.compile(
                    r"Issue\s*(?:&|and)?\s*Download|Issue\s*(?:Digital\s*)?Receipt|Generate\s*Receipt",
                    re.I,
                ),
            ),
            main.locator("button[type='submit']"),
        ]
    )
    assert submit_btn is not None, "Issue Receipt submit button not found"

    pdf_info: dict[str, Any] | None = None
    if download_pdf:
        try:
            pdf_info = expect_and_verify_pdf(
                page, lambda: submit_btn.click(), timeout_ms=min(timeout_ms, 3000)
            )
        except PlaywrightError:
            # 2-step UI: submit creates receipt, then a Download PDF button appears
            dl_btn = first_visible_locator(
                [
                    main.get_by_role(
                        "button", name=re.compile(r"Download.*PDF|Print\s*Receipt", re.I)
                    )
                ]
            )
            if dl_btn is not None:
                pdf_info = expect_and_verify_pdf(
                    page, lambda: dl_btn.click(), timeout_ms=timeout_ms
                )
    else:
        submit_btn.click()

    page.wait_for_timeout(200)
    after_receipts = (get_local_storage_state(page) or {}).get("receipts", [])
    created = [
        r for r in after_receipts if r.get("receiptNo") not in before_receipts
    ]
    return {
        "created_receipt": created[0] if created else None,
        "pdf": pdf_info,
    }
