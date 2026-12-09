"""Tier 3: Cross-Feature Integration & Multi-Module State Sync E2E Tests (7 tests)."""

from __future__ import annotations

import re
from typing import Any, Callable

from playwright.sync_api import Dialog, Page

from helpers import (
    close_dialog,
    expect_and_verify_csv,
    expect_and_verify_pdf,
    find_control_near_label,
    find_record_container,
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
    void_receipt,
)


def test_t3_01_receipt_lifecycle_qr_void_pdf_and_utr_reuse(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T3-01: Issue -> Verify QR (VALID) -> Void -> Voided PDF & QR (VOIDED) -> Reuse UTR."""
    switch_role(page, "clerk")
    navigate_module(page, "fees")
    main = main_scope(page)
    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")

    stu = find_seeded_student(page, "any")
    assert stu is not None
    utr = "402955667788"

    res1 = issue_fee_receipt(
        page,
        student_match=stu["registerNo"],
        fee_heads={
            "admission": 0,
            "tuition": 7500,
            "examination": 0,
            "clinicalPosting": 0,
            "university": 0,
            "miscellaneous": 0,
        },
        payment_mode="Online / UPI",
        utr=utr,
        bank_name="SBI",
        download_pdf=True,
        timeout_ms=cfg["timeout_ms"],
    )
    assert res1["created_receipt"] is not None
    rec1_no = res1["created_receipt"]["receiptNo"]

    # Step 2: Verify QR -> VALID
    dlg = open_verify_qr(page)
    v1 = verify_qr_lookup(page, rec1_no, dialog=dlg)
    assert re.search(r"\bVALID\b", v1, re.I)
    assert utr in v1
    close_dialog(page, dlg)

    # Step 3: Void receipt with reason -> download Voided PDF -> Verify QR -> VOIDED
    select_tab(main, r"Ledger|Receipts")
    void_receipt(page, rec1_no, "Wrong head allocation", scope=main)

    row = find_record_container(main, re.escape(rec1_no))
    assert re.search(r"Voided", row.inner_text(), re.I), "Voided receipt must remain in ledger"
    pdf_btn = row.get_by_role("button", name=re.compile(r"PDF|Download|Print", re.I)).first
    expect_and_verify_pdf(page, lambda: pdf_btn.click(), timeout_ms=cfg["timeout_ms"])

    dlg2 = open_verify_qr(page)
    v2 = verify_qr_lookup(page, rec1_no, dialog=dlg2)
    assert re.search(r"\bVOIDED\b", v2, re.I)
    assert "Wrong head allocation" in v2
    close_dialog(page, dlg2)

    # Step 4: Reissue same UTR -> new Receipt No -> Verify QR -> VALID
    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")
    res2 = issue_fee_receipt(
        page,
        student_match=stu["registerNo"],
        fee_heads={
            "admission": 0,
            "tuition": 7500,
            "examination": 0,
            "clinicalPosting": 0,
            "university": 0,
            "miscellaneous": 0,
        },
        payment_mode="Online / UPI",
        utr=utr,
        bank_name="SBI",
        download_pdf=False,
        timeout_ms=cfg["timeout_ms"],
    )
    assert res2["created_receipt"] is not None
    rec2_no = res2["created_receipt"]["receiptNo"]
    assert rec2_no != rec1_no

    dlg3 = open_verify_qr(page)
    v3 = verify_qr_lookup(page, rec2_no, dialog=dlg3)
    assert re.search(r"\bVALID\b", v3, re.I)
    close_dialog(page, dlg3)


def test_t3_02_fee_payment_clears_hold_unlocks_hall_ticket(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T3-02: Paying student's pending balance clears Hold: Fee Pending & unlocks Hall Ticket PDF."""
    fee_stu = find_seeded_student(page, "fee_pending")
    assert fee_stu is not None, "Seed data must contain a student with Hold: Fee Pending"
    reg = fee_stu["registerNo"]
    balance = int(fee_stu["balanceDue"])
    assert balance > 0

    switch_role(page, "clerk")
    navigate_module(page, "attendance")
    row_before = find_record_container(main_scope(page), re.escape(reg))
    assert re.search(r"Hold:\s*Fee\s*Pending", row_before.inner_text(), re.I)

    navigate_module(page, "fees")
    select_tab(main_scope(page), r"Issue\s*(?:Digital\s*)?Receipt")
    res = issue_fee_receipt(
        page,
        student_match=reg,
        fee_heads={
            "admission": 0,
            "tuition": balance,
            "examination": 0,
            "clinicalPosting": 0,
            "university": 0,
            "miscellaneous": 0,
        },
        payment_mode="Cash",
        utr="",
        download_pdf=False,
        timeout_ms=cfg["timeout_ms"],
    )
    assert res["created_receipt"] is not None

    state = get_local_storage_state(page)
    updated = [s for s in (state or {}).get("students", []) if s["registerNo"] == reg][0]
    assert updated["balanceDue"] == 0, f"Expected balanceDue == 0 after payment, got {updated['balanceDue']}"

    navigate_module(page, "attendance")
    row_after = find_record_container(main_scope(page), re.escape(reg))
    assert re.search(r"Eligible", row_after.inner_text(), re.I)
    ht_btn = row_after.get_by_role("button", name=re.compile(r"Hall\s*Ticket|Download.*PDF", re.I)).first
    expect_and_verify_pdf(page, lambda: ht_btn.click(), timeout_ms=cfg["timeout_ms"])


def test_t3_03_clinical_approval_visiting_noc_and_cert_audit(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T3-03: Logbook approval + Visiting NOC/Hep-B + Posting Cert PDF + Module 8 Audit Log."""
    switch_role(page, "faculty")
    navigate_module(page, "clinical")
    main = main_scope(page)

    pending_log = find_record_container(main, r"Pending")
    pending_log.get_by_role("button", name=re.compile(r"Approve", re.I)).first.click()
    page.wait_for_timeout(150)

    vis_tab = first_visible_locator(
        [
            main.get_by_role("tab", name=re.compile(r"Visiting|Other\s*College", re.I)),
            main.get_by_role("button", name=re.compile(r"Visiting\s*(?:College|Desk)", re.I)),
        ]
    )
    if vis_tab is not None:
        vis_tab.click()
        page.wait_for_timeout(120)

    vis_row = find_record_container(main, r"Posting\s*Cert|NOC|Hep")
    for doc_pat in (r"NOC", r"Hep"):
        ctrl = first_visible_locator(
            [
                vis_row.get_by_role("checkbox", name=re.compile(doc_pat, re.I)),
                vis_row.get_by_role("button", name=re.compile(doc_pat, re.I)),
            ]
        )
        if ctrl is not None and re.search(r"Pending|Verify|Unverified", ctrl.inner_text() or "", re.I):
            ctrl.click()
            page.wait_for_timeout(100)

    cert_btn = vis_row.get_by_role(
        "button", name=re.compile(r"Posting\s*Cert|Download\s*Cert|Certificate\s*PDF", re.I)
    ).first
    expect_and_verify_pdf(page, lambda: cert_btn.click(), timeout_ms=cfg["timeout_ms"])

    navigate_module(page, "inspection")
    audit_txt = main_scope(page).inner_text()
    assert re.search(r"Approved|Logbook|NOC|Hep", audit_txt, re.I)


def test_t3_04_principal_override_unlocks_hall_ticket_and_logs_audit(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T3-04: Principal Override on <75% shortage unlocks Hall Ticket PDF & logs Audit entry."""
    short_stu = find_seeded_student(page, "theory_shortage")
    assert short_stu is not None
    reg = short_stu["registerNo"]

    switch_role(page, "principal")
    navigate_module(page, "attendance")
    row = find_record_container(main_scope(page), re.escape(reg))
    assert re.search(r"Hold:\s*Attendance\s*Shortage", row.inner_text(), re.I)

    override_btn = first_visible_locator(
        [
            row.get_by_role("button", name=re.compile(r"Override", re.I)),
            row.get_by_role("checkbox", name=re.compile(r"Override", re.I)),
        ]
    )
    assert override_btn is not None, "Principal Override button not found"

    def _accept_reason(d: Dialog) -> None:
        d.accept("Medical condonation sanctioned by Principal")

    page.once("dialog", _accept_reason)
    override_btn.click()
    page.wait_for_timeout(150)
    try:
        page.remove_listener("dialog", _accept_reason)
    except Exception:
        pass

    if page.get_by_role("dialog").count() > 0 and page.get_by_role("dialog").last.is_visible():
        dlg = page.get_by_role("dialog").last
        inp = first_visible_locator([dlg.locator("textarea, input[type='text']")])
        if inp is not None:
            inp.fill("Medical condonation sanctioned by Principal")
        dlg.get_by_role("button", name=re.compile(r"Confirm|Override|Approve|Save", re.I)).first.click()
        page.wait_for_timeout(150)

    row_after = find_record_container(main_scope(page), re.escape(reg))
    assert re.search(r"Principal\s*Override", row_after.inner_text(), re.I)
    ht_btn = row_after.get_by_role("button", name=re.compile(r"Hall\s*Ticket|Download.*PDF", re.I)).first
    expect_and_verify_pdf(page, lambda: ht_btn.click(), timeout_ms=cfg["timeout_ms"])

    navigate_module(page, "inspection")
    m8_txt = main_scope(page).inner_text()
    assert re.search(r"Override", m8_txt, re.I)
    assert "NaN" not in m8_txt


def test_t3_05_internal_accounts_clerk_to_principal_audit_and_csv(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T3-05: DC Bill Clerk create+verify -> Principal Sanction -> Audit Log & Inspection CSV."""
    switch_role(page, "clerk")
    navigate_module(page, "accounts")
    main = main_scope(page)

    find_control_near_label(main, r"Payee|Vendor|Party", "input").fill("BioMed Instruments")
    find_control_near_label(main, r"Amount", "input").fill("22000")
    main.get_by_role("button", name=re.compile(r"Create|Add|Submit", re.I)).first.click()
    page.wait_for_timeout(150)

    row = find_record_container(main, r"BioMed\s*Instruments")
    row.get_by_role("button", name=re.compile(r"Verify|Accounts\s*Verif|Advance", re.I)).first.click()
    page.wait_for_timeout(150)
    assert re.search(r"Accounts\s*Verified", find_record_container(main, r"BioMed\s*Instruments").inner_text(), re.I)

    switch_role(page, "principal")
    row_p = find_record_container(main_scope(page), r"BioMed\s*Instruments")
    row_p.get_by_role("button", name=re.compile(r"Sanction|Principal|Approve", re.I)).first.click()
    page.wait_for_timeout(150)
    assert re.search(r"Principal\s*Sanctioned", find_record_container(main_scope(page), r"BioMed\s*Instruments").inner_text(), re.I)

    navigate_module(page, "inspection")
    m8 = main_scope(page)
    assert re.search(r"BioMed|Sanctioned|Accounts", m8.inner_text(), re.I)
    csv_btn = m8.get_by_role("button", name=re.compile(r"Inspection\s*Summary\s*CSV|Export.*CSV", re.I)).first
    expect_and_verify_csv(page, lambda: csv_btn.click(), min_data_rows=1, timeout_ms=cfg["timeout_ms"])


def test_t3_06_hostel_outpass_student_to_principal_badge_sync(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T3-06: Student submits outpass -> badge/KPI increments -> Principal approves -> badge clears."""
    switch_role(page, "student")
    before_pending = len(
        [
            o
            for o in (get_local_storage_state(page) or {}).get("outpasses", [])
            if str(o.get("status", "")).lower() == "pending"
        ]
    )

    navigate_module(page, "hostel")
    main = main_scope(page)
    find_control_near_label(main, r"Reason|Purpose", "input, textarea").fill("Family medical visit")
    main.get_by_role(
        "button", name=re.compile(r"Request\s*Outpass|Submit\s*Outpass|Request\s*Gate\s*Pass", re.I)
    ).first.click()
    page.wait_for_timeout(150)

    mid_pending = len(
        [
            o
            for o in (get_local_storage_state(page) or {}).get("outpasses", [])
            if str(o.get("status", "")).lower() == "pending"
        ]
    )
    assert mid_pending == before_pending + 1
    assert re.search(r"SMS|Parent", main.inner_text(), re.I)

    switch_role(page, "principal")
    navigate_module(page, "command")
    assert re.search(r"Outpass|Approval|Pending", main_scope(page).inner_text(), re.I)

    navigate_module(page, "hostel")
    out_row = find_record_container(main_scope(page), r"Family\s*medical\s*visit")
    out_row.get_by_role("button", name=re.compile(r"Approve", re.I)).first.click()
    page.wait_for_timeout(150)

    after_pending = len(
        [
            o
            for o in (get_local_storage_state(page) or {}).get("outpasses", [])
            if str(o.get("status", "")).lower() == "pending"
        ]
    )
    assert after_pending == before_pending
    assert re.search(
        r"Approved",
        find_record_container(main_scope(page), r"Family\s*medical\s*visit").inner_text(),
        re.I,
    )


def test_t3_07_admit_student_to_fees_attendance_and_compliance(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T3-07: Admit student (M2) -> Issue Fee Receipt (M3) -> Attendance (M5) -> Compliance (M8)."""
    switch_role(page, "clerk")
    navigate_module(page, "admissions")
    main2 = main_scope(page)

    main2.get_by_role("button", name=re.compile(r"Admit\s*(?:New\s*)?Student", re.I)).first.click()
    dlg = open_dialog_or_drawer(page, r"Admit")
    find_control_near_label(dlg, r"Full\s*Name|Student\s*Name|^Name", "input").fill("Aarav K. Demo")
    find_control_near_label(dlg, r"Register\s*No|Reg\s*No", "input").fill("26N0199")
    select_option_matching(find_control_near_label(dlg, r"Program|Course", "select"), r"B\.Sc\.\s*Nursing")
    select_option_matching(find_control_near_label(dlg, r"Year", "select"), r"1st\s*Year")
    find_control_near_label(dlg, r"Phone|Mobile", "input").fill("+91 90000 00199")
    dlg.get_by_role("button", name=re.compile(r"Admit|Save|Submit|Add", re.I)).first.click()
    page.wait_for_timeout(180)
    if dlg.is_visible():
        close_dialog(page, dlg)

    # Toggle doc checklist on new student
    row2 = find_record_container(main_scope(page), r"26N0199")
    view_btn = first_visible_locator([row2.get_by_role("button", name=re.compile(r"View|Details|Docs|Open", re.I))])
    if view_btn is not None:
        view_btn.click()
        page.wait_for_timeout(120)
        d_scope = first_visible_locator([page.get_by_role("dialog")]) or main_scope(page)
        for doc_pat in (r"10th", r"12th"):
            chk = first_visible_locator(
                [
                    d_scope.get_by_role("checkbox", name=re.compile(doc_pat, re.I)),
                    d_scope.get_by_role("button", name=re.compile(doc_pat, re.I)),
                ]
            )
            if chk is not None:
                chk.click()
                page.wait_for_timeout(60)
        if page.get_by_role("dialog").count() > 0 and page.get_by_role("dialog").last.is_visible():
            close_dialog(page, page.get_by_role("dialog").last)

    # Issue receipt in Module 3
    navigate_module(page, "fees")
    select_tab(main_scope(page), r"Issue\s*(?:Digital\s*)?Receipt")
    res = issue_fee_receipt(
        page,
        student_match="26N0199",
        fee_heads={"admission": 0, "tuition": 5000, "examination": 0, "clinicalPosting": 0, "university": 0, "miscellaneous": 0},
        payment_mode="Cash",
        utr="",
        download_pdf=False,
        timeout_ms=cfg["timeout_ms"],
    )
    assert res["created_receipt"] is not None

    # Check Module 5 Attendance list
    navigate_module(page, "attendance")
    assert "Aarav K. Demo" in main_scope(page).inner_text() or "26N0199" in main_scope(page).inner_text()

    # Check Module 8 Inspection Readiness
    navigate_module(page, "inspection")
    m8_txt = main_scope(page).inner_text()
    assert "NaN" not in m8_txt
    assert re.search(r"RGUHS|INC|NAAC", m8_txt, re.I)


def get_tests() -> list[tuple[str, Callable[[Page, dict[str, Any]], None]]]:
    return [
        ("E2E-T3-01 Receipt Lifecycle (Issue -> QR -> Void -> PDF -> Reuse UTR)", test_t3_01_receipt_lifecycle_qr_void_pdf_and_utr_reuse),
        ("E2E-T3-02 Fee Payment Clears Hold: Fee Pending -> Hall Ticket PDF", test_t3_02_fee_payment_clears_hold_unlocks_hall_ticket),
        ("E2E-T3-03 Clinical Logbook + Visiting NOC/Hep-B + Posting Cert PDF", test_t3_03_clinical_approval_visiting_noc_and_cert_audit),
        ("E2E-T3-04 Principal Override -> Hall Ticket PDF & Audit Log", test_t3_04_principal_override_unlocks_hall_ticket_and_logs_audit),
        ("E2E-T3-05 Internal Accounts (Clerk -> Principal) -> Audit & CSV", test_t3_05_internal_accounts_clerk_to_principal_audit_and_csv),
        ("E2E-T3-06 Hostel Outpass (Student -> Principal) & Badge Sync", test_t3_06_hostel_outpass_student_to_principal_badge_sync),
        ("E2E-T3-07 Admit Student (M2) -> Fee (M3) -> Attendance (M5) -> M8", test_t3_07_admit_student_to_fees_attendance_and_compliance),
    ]
