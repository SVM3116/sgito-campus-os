"""Tier 2: Boundary, Guard & Error-Handling E2E Tests (13 tests)."""

from __future__ import annotations

import json
import re
from typing import Any, Callable

from playwright.sync_api import Dialog, Page

from helpers import (
    STORAGE_KEY,
    assert_prototype_banner,
    close_dialog,
    fill_fee_heads,
    find_control_near_label,
    find_record_container,
    find_seeded_receipt,
    find_seeded_student,
    first_visible_locator,
    get_local_storage_state,
    issue_fee_receipt,
    main_scope,
    navigate_module,
    open_dialog_or_drawer,
    open_verify_qr,
    select_option_matching,
    select_tab,
    switch_role,
    verify_qr_lookup,
    wait_for_app_ready,
)


def _attempt_issue_and_expect_blocked(page: Page, main) -> int:
    """Try clicking Issue Receipt and verify receipt count does NOT increase."""
    before_count = len((get_local_storage_state(page) or {}).get("receipts", []))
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
    assert submit_btn is not None, "Issue Receipt button not found"
    if submit_btn.is_enabled():
        submit_btn.click()
        page.wait_for_timeout(150)
    after_count = len((get_local_storage_state(page) or {}).get("receipts", []))
    assert after_count == before_count, (
        f"Expected blocked receipt submission, but count grew {before_count} -> {after_count}"
    )
    return after_count


def test_t2_01_utr_duplicate_exact_active_block(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-01: Exact UTR from an active Issued receipt blocks submission with warning."""
    active_rec = find_seeded_receipt(page, status="Issued", has_utr=True)
    assert active_rec is not None, "Seed data must contain an Issued receipt with UTR"
    active_utr = str(active_rec["utrNumber"]).strip()

    switch_role(page, "clerk")
    navigate_module(page, "fees")
    main = main_scope(page)
    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")

    fill_fee_heads(main, {"tuition": 5000})
    mode_btn = first_visible_locator(
        [main.get_by_role("button", name=re.compile(r"Online\s*[/]?\s*UPI", re.I))]
    )
    if mode_btn is not None:
        mode_btn.click()
    else:
        select_option_matching(find_control_near_label(main, r"Mode", "select"), r"Online|UPI")

    utr_inp = find_control_near_label(main, r"UTR|Transaction\s*Ref", "input")
    utr_inp.fill(active_utr)
    page.wait_for_timeout(150)

    _attempt_issue_and_expect_blocked(page, main)
    txt = main.inner_text()
    assert re.search(r"Duplicate|already\s*(?:used|exists|issued)|conflict", txt, re.I), (
        "Expected real-time UTR duplicate guard warning message"
    )
    assert active_rec["receiptNo"] in txt, "Duplicate warning should reference conflicting receipt number"


def test_t2_02_utr_whitespace_and_case_normalization_block(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-02: Whitespace/case-mutated copy of active UTR is normalized and still blocked."""
    active_rec = find_seeded_receipt(page, status="Issued", has_utr=True)
    assert active_rec is not None
    raw_utr = str(active_rec["utrNumber"]).strip()
    mutated_utr = f"  {raw_utr[:4].lower()} {raw_utr[4:8]} {raw_utr[8:].lower()}  "

    switch_role(page, "clerk")
    navigate_module(page, "fees")
    main = main_scope(page)
    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")

    fill_fee_heads(main, {"tuition": 5000})
    mode_btn = first_visible_locator(
        [main.get_by_role("button", name=re.compile(r"Online\s*[/]?\s*UPI", re.I))]
    )
    if mode_btn is not None:
        mode_btn.click()
    else:
        select_option_matching(find_control_near_label(main, r"Mode", "select"), r"Online|UPI")

    find_control_near_label(main, r"UTR|Transaction\s*Ref", "input").fill(mutated_utr)
    page.wait_for_timeout(150)

    _attempt_issue_and_expect_blocked(page, main)
    assert re.search(r"Duplicate|already|conflict", main.inner_text(), re.I)


def test_t2_03_utr_voided_reuse_allowed(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-03: UTR belonging exclusively to a Voided receipt can be reused cleanly."""
    voided = find_seeded_receipt(page, status="Voided", has_utr=True)
    assert voided is not None, "Seed data must contain a Voided receipt with UTR"
    reusable_utr = str(voided["utrNumber"]).strip()

    switch_role(page, "clerk")
    navigate_module(page, "fees")
    main = main_scope(page)
    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")

    stu = find_seeded_student(page, "any")
    assert stu is not None
    res = issue_fee_receipt(
        page,
        student_match=stu["registerNo"],
        fee_heads={"admission": 0, "tuition": 3000, "examination": 0, "clinicalPosting": 0, "university": 0, "miscellaneous": 0},
        payment_mode="Online / UPI",
        utr=reusable_utr,
        bank_name="SBI",
        download_pdf=True,
        timeout_ms=cfg["timeout_ms"],
    )
    assert res["created_receipt"] is not None, "Reusing a Voided receipt UTR should succeed"
    assert res["pdf"] is not None, "Expected PDF download on reused voided UTR receipt"


def test_t2_04_utr_short_upi_blocked_and_cash_allowed(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-04: <12 char UPI UTR blocked; Cash mode without UTR succeeds."""
    switch_role(page, "clerk")
    navigate_module(page, "fees")
    main = main_scope(page)
    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")

    fill_fee_heads(main, {"tuition": 2000})
    mode_btn = first_visible_locator(
        [main.get_by_role("button", name=re.compile(r"Online\s*[/]?\s*UPI", re.I))]
    )
    if mode_btn is not None:
        mode_btn.click()
    else:
        select_option_matching(find_control_near_label(main, r"Mode", "select"), r"Online|UPI")

    find_control_near_label(main, r"UTR|Transaction\s*Ref", "input").fill("12345678901")
    page.wait_for_timeout(120)
    _attempt_issue_and_expect_blocked(page, main)
    assert re.search(r"12|UTR|invalid|character|digit", main.inner_text(), re.I)

    stu = find_seeded_student(page, "any")
    assert stu is not None
    cash_res = issue_fee_receipt(
        page,
        student_match=stu["registerNo"],
        fee_heads={"admission": 0, "tuition": 2000, "examination": 0, "clinicalPosting": 0, "university": 0, "miscellaneous": 0},
        payment_mode="Cash",
        utr="",
        download_pdf=False,
        timeout_ms=cfg["timeout_ms"],
    )
    assert cash_res["created_receipt"] is not None
    assert cash_res["created_receipt"].get("reconciliationStatus") == "Cash Desk"


def test_t2_05_zero_fee_total_and_empty_void_reason_blocked(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-05: Zero fee total blocks issue; empty/whitespace void reason keeps receipt Issued."""
    switch_role(page, "clerk")
    navigate_module(page, "fees")
    main = main_scope(page)
    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")

    fill_fee_heads(
        main,
        {
            "admission": 0,
            "tuition": 0,
            "examination": 0,
            "clinicalPosting": 0,
            "university": 0,
            "miscellaneous": 0,
        },
    )
    page.wait_for_timeout(100)
    _attempt_issue_and_expect_blocked(page, main)

    # Attempt to void an Issued receipt with whitespace reason
    issued = find_seeded_receipt(page, status="Issued")
    assert issued is not None
    rec_no = issued["receiptNo"]

    select_tab(main, r"Ledger|Receipts")
    row = find_record_container(main, re.escape(rec_no))
    void_btn = row.get_by_role("button", name=re.compile(r"^Void", re.I)).first

    prompt_fired = False

    def _blank_prompt(d: Dialog) -> None:
        nonlocal prompt_fired
        prompt_fired = True
        d.accept("   ")

    page.once("dialog", _blank_prompt)
    void_btn.click()
    page.wait_for_timeout(150)
    try:
        page.remove_listener("dialog", _blank_prompt)
    except Exception:
        pass

    if not prompt_fired:
        dlg = first_visible_locator(
            [page.get_by_role("dialog").filter(has_text=re.compile(r"Void|Reason", re.I))]
        )
        if dlg is not None:
            field = first_visible_locator([dlg.locator("textarea, input[type='text']")])
            if field is not None:
                field.fill("   ")
            confirm = first_visible_locator(
                [dlg.get_by_role("button", name=re.compile(r"Confirm|Void|Submit", re.I))]
            )
            if confirm is not None and confirm.is_enabled():
                confirm.click()
                page.wait_for_timeout(120)
            if dlg.is_visible():
                close_dialog(page, dlg)

    state = get_local_storage_state(page)
    match = [r for r in (state or {}).get("receipts", []) if r.get("receiptNo") == rec_no]
    assert match and match[0]["status"] == "Issued", "Receipt must remain Issued when void reason is blank"


def test_t2_06_sbi_csv_auto_reconcile_exact_and_mismatch_safety(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-06: SBI Auto-Reconcile matches Pending Bank Match receipts and ignores unmatched UTRs."""
    pending_seed = find_seeded_receipt(page, status="Issued", reconciliation_status="Pending Bank Match")
    assert pending_seed is not None, "Seed data must have >=1 Pending Bank Match receipt"

    switch_role(page, "clerk")
    navigate_module(page, "fees")
    main = main_scope(page)

    # Issue an unmatched UPI receipt first
    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")
    stu = find_seeded_student(page, "any")
    assert stu is not None
    unmatched = issue_fee_receipt(
        page,
        student_match=stu["registerNo"],
        fee_heads={"admission": 0, "tuition": 5123, "examination": 0, "clinicalPosting": 0, "university": 0, "miscellaneous": 0},
        payment_mode="Online / UPI",
        utr="999988887777",
        bank_name="HDFC",
        download_pdf=False,
        timeout_ms=cfg["timeout_ms"],
    )
    unmatched_no = unmatched["created_receipt"]["receiptNo"]

    select_tab(main, r"Bank|Reconcil")
    reconcile_btn = main.get_by_role("button", name=re.compile(r"Auto[- ]?Reconcile|Run\s*Reconcil", re.I)).first
    reconcile_btn.click()
    page.wait_for_timeout(180)

    state = get_local_storage_state(page)
    by_no = {r["receiptNo"]: r for r in (state or {}).get("receipts", [])}
    assert by_no[pending_seed["receiptNo"]]["reconciliationStatus"] == "Verified", (
        "Seeded Pending Bank Match receipt should reconcile to Verified"
    )
    assert by_no[unmatched_no]["reconciliationStatus"] == "Pending Bank Match", (
        "Unmatched UTR receipt must stay Pending Bank Match"
    )


def test_t2_07_hall_ticket_theory_below_75_hold(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-07: Student with <75% Theory evaluates to Hold: Attendance Shortage & blocks PDF."""
    short_stu = find_seeded_student(page, "theory_shortage")
    assert short_stu is not None, "Seed data must contain >=1 student with <75% theory attendance"

    switch_role(page, "faculty")
    navigate_module(page, "attendance")
    row = find_record_container(main_scope(page), re.escape(short_stu["registerNo"]))
    assert re.search(r"Hold:\s*Attendance\s*Shortage", row.inner_text(), re.I)

    ht_btn = first_visible_locator(
        [row.get_by_role("button", name=re.compile(r"Hall\s*Ticket|Download.*PDF", re.I))]
    )
    assert ht_btn is None or ht_btn.is_disabled(), (
        "Hall Ticket PDF download must be disabled/absent for <75% theory shortage"
    )


def test_t2_08_hall_ticket_clinical_below_100_hold(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-08: Student with >=75% Theory but <100% Clinical evaluates to Hold: Attendance Shortage."""
    clin_short = find_seeded_student(page, "clinical_shortage")
    assert clin_short is not None, (
        "Seed data must contain >=1 student with >=75% theory and <100% clinical attendance"
    )

    switch_role(page, "faculty")
    navigate_module(page, "attendance")
    row = find_record_container(main_scope(page), re.escape(clin_short["registerNo"]))
    assert re.search(r"Hold:\s*Attendance\s*Shortage", row.inner_text(), re.I)

    ht_btn = first_visible_locator(
        [row.get_by_role("button", name=re.compile(r"Hall\s*Ticket|Download.*PDF", re.I))]
    )
    assert ht_btn is None or ht_btn.is_disabled(), (
        "Hall Ticket PDF download must be disabled/absent when clinical hours < 100%"
    )


def test_t2_09_hall_ticket_fee_pending_and_role_guard(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-09: Fee balance > 0 yields Hold: Fee Pending and non-Principal cannot Override."""
    fee_stu = find_seeded_student(page, "fee_pending")
    assert fee_stu is not None, "Seed data must contain >=1 student with fee balanceDue > 0"

    switch_role(page, "clerk")
    navigate_module(page, "attendance")
    row = find_record_container(main_scope(page), re.escape(fee_stu["registerNo"]))
    assert re.search(r"Hold:\s*Fee\s*Pending", row.inner_text(), re.I)

    ht_btn = first_visible_locator(
        [row.get_by_role("button", name=re.compile(r"Hall\s*Ticket|Download.*PDF", re.I))]
    )
    assert ht_btn is None or ht_btn.is_disabled()

    override_btn = first_visible_locator(
        [row.get_by_role("button", name=re.compile(r"Override", re.I))]
    )
    assert override_btn is None or override_btn.is_disabled(), (
        "Non-Principal role must not be able to activate Principal Override"
    )


def test_t2_10_verify_qr_not_found_and_tampered_json(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-10: Verify QR rejects unknown hash/receipt (NOT FOUND) and tampered QR JSON."""
    issued = find_seeded_receipt(page, status="Issued")
    assert issued is not None

    dlg = open_verify_qr(page)
    res_unknown = verify_qr_lookup(page, "SGITO-HASH-DEADBEEF", dialog=dlg)
    assert re.search(r"NOT\s*FOUND|INVALID", res_unknown, re.I)
    assert not re.search(r"\bVALID\b", res_unknown, re.I)

    tampered_payload = json.dumps(
        {
            "doc": "RECEIPT",
            "no": issued["receiptNo"],
            "amt": 1,
            "hash": issued["verificationHash"],
        }
    )
    res_tampered = verify_qr_lookup(page, tampered_payload, dialog=dlg)
    assert not re.search(r"\bVALID\b", res_tampered, re.I), (
        f"Tampered QR JSON must NOT report VALID! Got: {res_tampered}"
    )
    close_dialog(page, dlg)


def test_t2_11_cross_module_empty_and_invalid_form_guards(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-11: Empty/invalid inputs rejected across Modules 2, 4, 6, 7, 8 without corrupting store."""
    switch_role(page, "principal")

    # 1. Module 2: Blank Admit Student
    navigate_module(page, "admissions")
    before_stu = len((get_local_storage_state(page) or {}).get("students", []))
    main_scope(page).get_by_role("button", name=re.compile(r"Admit\s*(?:New\s*)?Student", re.I)).first.click()
    admit_dlg = open_dialog_or_drawer(page, r"Admit")
    admit_submit = admit_dlg.get_by_role("button", name=re.compile(r"Admit|Save|Submit|Add", re.I)).first
    if admit_submit.is_enabled():
        admit_submit.click()
        page.wait_for_timeout(120)
    assert len((get_local_storage_state(page) or {}).get("students", [])) == before_stu
    if admit_dlg.is_visible():
        close_dialog(page, admit_dlg)

    # 2. Module 4: Logbook with 0 hours
    navigate_module(page, "clinical")
    main4 = main_scope(page)
    before_logs = len((get_local_storage_state(page) or {}).get("clinicalLogs", []))
    find_control_near_label(main4, r"Procedure|Skill|Activity", "input, textarea").fill("")
    find_control_near_label(main4, r"Hours|Duration", "input").fill("0")
    add_log = main4.get_by_role("button", name=re.compile(r"Add\s*Log|Submit\s*Log|Log\s*Entry", re.I)).first
    if add_log.is_enabled():
        add_log.click()
        page.wait_for_timeout(120)
    assert len((get_local_storage_state(page) or {}).get("clinicalLogs", [])) == before_logs

    # 3. Module 6: Internal Accounts voucher with 0 amount
    navigate_module(page, "accounts")
    main6 = main_scope(page)
    before_v = len((get_local_storage_state(page) or {}).get("vouchers", []))
    find_control_near_label(main6, r"Payee|Vendor|Party", "input").fill("")
    find_control_near_label(main6, r"Amount", "input").fill("0")
    add_v = main6.get_by_role("button", name=re.compile(r"Create|Add|Submit", re.I)).first
    if add_v.is_enabled():
        add_v.click()
        page.wait_for_timeout(120)
    assert len((get_local_storage_state(page) or {}).get("vouchers", [])) == before_v

    # 4. Module 7: Hostel outpass empty reason
    navigate_module(page, "hostel")
    main7 = main_scope(page)
    before_out = len((get_local_storage_state(page) or {}).get("outpasses", []))
    find_control_near_label(main7, r"Reason|Purpose", "input, textarea").fill("")
    req_out = main7.get_by_role("button", name=re.compile(r"Request\s*Outpass|Submit\s*Outpass|Request\s*Gate\s*Pass", re.I)).first
    if req_out.is_enabled():
        req_out.click()
        page.wait_for_timeout(120)
    assert len((get_local_storage_state(page) or {}).get("outpasses", [])) == before_out

    # 5. Module 8: Grievance empty summary
    navigate_module(page, "inspection")
    main8 = main_scope(page)
    before_g = len((get_local_storage_state(page) or {}).get("grievances", []))
    find_control_near_label(main8, r"Summary|Description|Grievance|Issue", "input, textarea").fill("")
    sub_g = main8.get_by_role("button", name=re.compile(r"Submit\s*Grievance|Log\s*Grievance|Submit", re.I)).first
    if sub_g.is_enabled():
        sub_g.click()
        page.wait_for_timeout(120)
    assert len((get_local_storage_state(page) or {}).get("grievances", [])) == before_g


def test_t2_12_empty_search_and_non_principal_sanction_guard(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-12: Empty search results render cleanly; Clerk cannot trigger Principal Sanction."""
    switch_role(page, "clerk")

    navigate_module(page, "admissions")
    m2 = main_scope(page)
    s2 = first_visible_locator([m2.get_by_placeholder(re.compile(r"Search", re.I)), find_control_near_label(m2, r"Search", "input")])
    assert s2 is not None
    s2.fill("ZZZZ-NONEXISTENT-999")
    page.wait_for_timeout(120)
    assert re.search(r"No\s*(?:matching\s*)?students|0\s*result|empty|no\s*records", m2.inner_text(), re.I)

    navigate_module(page, "fees")
    m3 = main_scope(page)
    select_tab(m3, r"Ledger|Receipts")
    s3 = first_visible_locator([m3.get_by_placeholder(re.compile(r"Search", re.I)), find_control_near_label(m3, r"Search", "input")])
    if s3 is not None:
        s3.fill("ZZZZ-NONEXISTENT-999")
        page.wait_for_timeout(120)
        assert re.search(r"No\s*(?:matching\s*)?receipts|0\s*result|empty|no\s*records", m3.inner_text(), re.I)

    navigate_module(page, "accounts")
    m6 = main_scope(page)
    verified_row = find_record_container(m6, r"Accounts\s*Verified")
    sanction_btn = first_visible_locator(
        [verified_row.get_by_role("button", name=re.compile(r"Sanction|Principal", re.I))]
    )
    assert sanction_btn is None or sanction_btn.is_disabled(), (
        "Accounts Clerk must NOT be able to execute Principal Sanctioned step"
    )


def test_t2_13_corrupted_local_storage_recovery(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T2-13: Corrupted JSON in sgito_campus_os_v1 recovers cleanly to seedData without crash."""
    page.evaluate("(k) => localStorage.setItem(k, '{corrupted_json!!!')", STORAGE_KEY)
    page.reload(wait_until="domcontentloaded")
    wait_for_app_ready(page)
    assert_prototype_banner(page)
    state = get_local_storage_state(page)
    assert state is not None and len(state.get("students", [])) >= 10, (
        "Expected clean seed recovery after corrupted localStorage"
    )


def get_tests() -> list[tuple[str, Callable[[Page, dict[str, Any]], None]]]:
    return [
        ("E2E-T2-01 UTR Duplicate Guard (Exact Active UTR)", test_t2_01_utr_duplicate_exact_active_block),
        ("E2E-T2-02 UTR Duplicate Guard (Whitespace & Case)", test_t2_02_utr_whitespace_and_case_normalization_block),
        ("E2E-T2-03 UTR Duplicate Guard (Voided UTR Reuse)", test_t2_03_utr_voided_reuse_allowed),
        ("E2E-T2-04 UTR Format (<12 Chars UPI vs Cash)", test_t2_04_utr_short_upi_blocked_and_cash_allowed),
        ("E2E-T2-05 Zero Fee Total & Empty Void Reason Blocked", test_t2_05_zero_fee_total_and_empty_void_reason_blocked),
        ("E2E-T2-06 SBI Bank CSV Auto-Reconcile & Mismatch Safety", test_t2_06_sbi_csv_auto_reconcile_exact_and_mismatch_safety),
        ("E2E-T2-07 Hall Ticket Gate (<75% Theory Shortage)", test_t2_07_hall_ticket_theory_below_75_hold),
        ("E2E-T2-08 Hall Ticket Gate (<100% Clinical Shortage)", test_t2_08_hall_ticket_clinical_below_100_hold),
        ("E2E-T2-09 Hall Ticket Gate (Fee Pending & Role Guard)", test_t2_09_hall_ticket_fee_pending_and_role_guard),
        ("E2E-T2-10 Verify QR (NOT FOUND & Tampered JSON)", test_t2_10_verify_qr_not_found_and_tampered_json),
        ("E2E-T2-11 Cross-Module Empty & Invalid Form Guards", test_t2_11_cross_module_empty_and_invalid_form_guards),
        ("E2E-T2-12 Empty Search & Non-Principal Sanction Guard", test_t2_12_empty_search_and_non_principal_sanction_guard),
        ("E2E-T2-13 Corrupted localStorage Recovery", test_t2_13_corrupted_local_storage_recovery),
    ]
