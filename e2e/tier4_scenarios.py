"""Tier 4: Real-World End-to-End Multi-Persona & Persistence Scenarios (6 tests)."""

from __future__ import annotations

import re
from typing import Any, Callable

from playwright.sync_api import Dialog, Page

from helpers import (
    assert_prototype_banner,
    audit_layout,
    close_dialog,
    expect_and_verify_csv,
    expect_and_verify_pdf,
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
    open_architect_drawer,
    open_verify_qr,
    reset_demo,
    select_option_matching,
    select_tab,
    set_language,
    switch_role,
    verify_qr_lookup,
    void_receipt,
    wait_for_app_ready,
)


def test_t4_01_persona_accounts_clerk_daily_ops(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T4-01: Accounts Clerk Daily Operations (Regular + Other College PDFs, Dup UTR, Reconcile, Void, Tally CSV)."""
    switch_role(page, "clerk")
    navigate_module(page, "command")
    assert re.search(r"SBI|Reconcil|Cash|UPI|Receipt", main_scope(page).inner_text(), re.I)

    navigate_module(page, "fees")
    main = main_scope(page)
    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")

    stu = find_seeded_student(page, "any")
    assert stu is not None
    utr = "402977112233"

    # Regular student ₹12,500 UPI receipt + PDF
    stu_sel = find_control_near_label(main, r"Student", "select")
    select_option_matching(stu_sel, re.escape(stu["registerNo"]))
    fill_fee_heads(
        main,
        {
            "admission": 0,
            "tuition": 10000,
            "examination": 2500,
            "clinicalPosting": 0,
            "university": 0,
            "miscellaneous": 0,
        },
    )
    page.wait_for_timeout(100)
    assert re.search(r"Twelve\s+Thousand\s+Five\s+Hundred", main.inner_text(), re.I)

    res_reg = issue_fee_receipt(
        page,
        payment_mode="Online / UPI",
        utr=utr,
        bank_name="SBI",
        download_pdf=True,
        timeout_ms=cfg["timeout_ms"],
    )
    assert res_reg["created_receipt"] is not None
    assert res_reg["pdf"] is not None
    rec1_no = res_reg["created_receipt"]["receiptNo"]

    # Attempt duplicate UTR (exact & spaced lowercase) -> blocked
    for dup_val in (utr, f"  {utr[:4]} {utr[4:8]} {utr[8:]}  "):
        fill_fee_heads(main, {"tuition": 5000})
        find_control_near_label(main, r"UTR|Transaction\s*Ref", "input").fill(dup_val)
        page.wait_for_timeout(120)
        assert re.search(r"Duplicate|already|conflict", main.inner_text(), re.I)

    # Switch to Other College (Clinical Posting) ₹8,000 Cash + PDF
    res_other = issue_fee_receipt(
        page,
        other_college_name="City Demo Nursing College",
        fee_heads={
            "admission": 0,
            "tuition": 0,
            "examination": 0,
            "clinicalPosting": 8000,
            "university": 0,
            "miscellaneous": 0,
        },
        payment_mode="Cash",
        utr="",
        download_pdf=True,
        timeout_ms=cfg["timeout_ms"],
    )
    assert res_other["created_receipt"] is not None
    assert res_other["pdf"] is not None

    # Tab 3: Auto-Reconcile seeded Pending Bank Match
    pending_seed = find_seeded_receipt(page, status="Issued", reconciliation_status="Pending Bank Match")
    select_tab(main, r"Bank|Reconcil")
    main.get_by_role("button", name=re.compile(r"Auto[- ]?Reconcile|Run\s*Reconcil", re.I)).first.click()
    page.wait_for_timeout(150)
    if pending_seed is not None:
        state_rec = [
            r for r in (get_local_storage_state(page) or {}).get("receipts", [])
            if r["receiptNo"] == pending_seed["receiptNo"]
        ][0]
        assert state_rec["reconciliationStatus"] == "Verified"

    # Tab 2: Void rec1_no, reissue same UTR, export Tally CSV
    select_tab(main, r"Ledger|Receipts")
    void_receipt(page, rec1_no, "Test void clerk workflow", scope=main)
    assert re.search(r"Voided", find_record_container(main, re.escape(rec1_no)).inner_text(), re.I)

    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")
    res_reissue = issue_fee_receipt(
        page,
        student_match=stu["registerNo"],
        fee_heads={"admission": 0, "tuition": 12500, "examination": 0, "clinicalPosting": 0, "university": 0, "miscellaneous": 0},
        payment_mode="Online / UPI",
        utr=utr,
        bank_name="SBI",
        download_pdf=False,
        timeout_ms=cfg["timeout_ms"],
    )
    assert res_reissue["created_receipt"] is not None

    select_tab(main, r"Ledger|Receipts")
    csv_btn = main.get_by_role("button", name=re.compile(r"Tally\s*CSV|Export.*CSV", re.I)).first
    csv_info = expect_and_verify_csv(page, lambda: csv_btn.click(), min_data_rows=2, timeout_ms=cfg["timeout_ms"])
    assert rec1_no in csv_info["raw_text"]
    assert res_reissue["created_receipt"]["receiptNo"] in csv_info["raw_text"]


def test_t4_02_persona_clinical_faculty_ward_day(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T4-02: Clinical Faculty Ward Roster, INC Approve/Flag, Visiting Cert PDF & Attendance/IA."""
    switch_role(page, "faculty")
    navigate_module(page, "command")
    assert re.search(r"Clinical|Logbook|Ward|Shortage", main_scope(page).inner_text(), re.I)

    navigate_module(page, "clinical")
    main4 = main_scope(page)

    ward_sel = first_visible_locator([main4.locator("select").filter(has_text=re.compile(r"Trauma", re.I))])
    if ward_sel is not None:
        select_option_matching(ward_sel, r"Orthopaedics|Surgical\s*ICU")
        page.wait_for_timeout(100)

    # Approve one pending logbook and flag another (add one first so >=2 pending exist)
    find_control_near_label(main4, r"Procedure|Skill|Activity", "input, textarea").fill("Orthopaedic Traction Setup")
    find_control_near_label(main4, r"Hours|Duration", "input").fill("3")
    main4.get_by_role("button", name=re.compile(r"Add\s*Log|Submit\s*Log|Log\s*Entry", re.I)).first.click()
    page.wait_for_timeout(150)

    find_control_near_label(main4, r"Procedure|Skill|Activity", "input, textarea").fill("Incomplete Dressing Chart")
    find_control_near_label(main4, r"Hours|Duration", "input").fill("2")
    main4.get_by_role("button", name=re.compile(r"Add\s*Log|Submit\s*Log|Log\s*Entry", re.I)).first.click()
    page.wait_for_timeout(150)

    row_app = find_record_container(main4, r"Orthopaedic\s*Traction\s*Setup")
    row_app.get_by_role("button", name=re.compile(r"Approve", re.I)).first.click()
    page.wait_for_timeout(120)

    row_flag = find_record_container(main4, r"Incomplete\s*Dressing\s*Chart")
    flag_btn = first_visible_locator([row_flag.get_by_role("button", name=re.compile(r"Flag|Reject|Needs", re.I))])
    if flag_btn is not None:
        flag_btn.click()
        page.wait_for_timeout(120)

    # Visiting College Desk + Posting Certificate PDF
    vis_tab = first_visible_locator(
        [
            main4.get_by_role("tab", name=re.compile(r"Visiting|Other\s*College", re.I)),
            main4.get_by_role("button", name=re.compile(r"Visiting\s*(?:College|Desk)", re.I)),
        ]
    )
    if vis_tab is not None:
        vis_tab.click()
        page.wait_for_timeout(120)

    cert_btn = main4.get_by_role(
        "button", name=re.compile(r"Posting\s*Cert|Download\s*Cert|Certificate\s*PDF", re.I)
    ).first
    expect_and_verify_pdf(page, lambda: cert_btn.click(), timeout_ms=cfg["timeout_ms"])

    # Module 5: increment session & update IA
    navigate_module(page, "attendance")
    main5 = main_scope(page)
    stu = find_seeded_student(page, "eligible") or find_seeded_student(page, "any")
    assert stu is not None
    row5 = find_record_container(main5, re.escape(stu["registerNo"]))
    nums = row5.locator("input[type='number']")
    if nums.count() > 0:
        cur = int(nums.first.input_value() or "0")
        nums.first.fill(str(cur + 1))
        nums.first.blur()
    else:
        inc = first_visible_locator([row5.get_by_role("button", name=re.compile(r"\+|Present", re.I))])
        if inc is not None:
            inc.click()
    page.wait_for_timeout(120)


def test_t4_03_persona_principal_executive_governance(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T4-03: Principal sanctions DC Bill, approves Outpass, overrides Attendance -> HT PDF, resolves Grievance & exports CSV."""
    switch_role(page, "principal")
    navigate_module(page, "command")
    assert "₹" in main_scope(page).inner_text()

    # Module 6: Sanction an Accounts Verified DC Bill (create+verify first if none available)
    navigate_module(page, "accounts")
    m6 = main_scope(page)
    try:
        v_row = find_record_container(m6, r"Accounts\s*Verified")
    except AssertionError:
        find_control_near_label(m6, r"Payee|Vendor|Party", "input").fill("Principal Exec Supply")
        find_control_near_label(m6, r"Amount", "input").fill("9000")
        m6.get_by_role("button", name=re.compile(r"Create|Add|Submit", re.I)).first.click()
        page.wait_for_timeout(120)
        r_new = find_record_container(m6, r"Principal\s*Exec\s*Supply")
        r_new.get_by_role("button", name=re.compile(r"Verify|Advance", re.I)).first.click()
        page.wait_for_timeout(120)
        v_row = find_record_container(m6, r"Principal\s*Exec\s*Supply")

    v_row.get_by_role("button", name=re.compile(r"Sanction|Principal|Approve", re.I)).first.click()
    page.wait_for_timeout(150)
    assert re.search(r"Principal\s*Sanctioned", m6.inner_text(), re.I)

    # Module 7: Approve a Pending Hostel Outpass
    navigate_module(page, "hostel")
    m7 = main_scope(page)
    pending_out = find_record_container(m7, r"Pending")
    pending_out.get_by_role("button", name=re.compile(r"Approve", re.I)).first.click()
    page.wait_for_timeout(150)

    # Module 5: Principal Override on <75% student + Hall Ticket PDF
    short_stu = find_seeded_student(page, "theory_shortage")
    assert short_stu is not None
    navigate_module(page, "attendance")
    row_s = find_record_container(main_scope(page), re.escape(short_stu["registerNo"]))
    ov_btn = first_visible_locator(
        [
            row_s.get_by_role("button", name=re.compile(r"Override", re.I)),
            row_s.get_by_role("checkbox", name=re.compile(r"Override", re.I)),
        ]
    )
    assert ov_btn is not None

    def _ov_prompt(d: Dialog) -> None:
        d.accept("Director approved medical condonation")

    page.once("dialog", _ov_prompt)
    ov_btn.click()
    page.wait_for_timeout(150)
    try:
        page.remove_listener("dialog", _ov_prompt)
    except Exception:
        pass
    if page.get_by_role("dialog").count() > 0 and page.get_by_role("dialog").last.is_visible():
        dlg = page.get_by_role("dialog").last
        inp = first_visible_locator([dlg.locator("textarea, input[type='text']")])
        if inp is not None:
            inp.fill("Director approved medical condonation")
        dlg.get_by_role("button", name=re.compile(r"Confirm|Override|Save", re.I)).first.click()
        page.wait_for_timeout(150)

    row_after = find_record_container(main_scope(page), re.escape(short_stu["registerNo"]))
    assert re.search(r"Principal\s*Override", row_after.inner_text(), re.I)
    ht_btn = row_after.get_by_role("button", name=re.compile(r"Hall\s*Ticket|Download.*PDF", re.I)).first
    expect_and_verify_pdf(page, lambda: ht_btn.click(), timeout_ms=cfg["timeout_ms"])

    # Module 8: Resolve Open Grievance + Export Inspection Summary CSV
    navigate_module(page, "inspection")
    m8 = main_scope(page)
    g_row = find_record_container(m8, r"Open")
    note_inp = first_visible_locator([g_row.locator("input, textarea")])
    if note_inp is not None:
        note_inp.fill("Action taken by Principal office")
    g_row.get_by_role("button", name=re.compile(r"Resolve|Close", re.I)).first.click()
    page.wait_for_timeout(150)
    if page.get_by_role("dialog").count() > 0 and page.get_by_role("dialog").last.is_visible():
        dlg = page.get_by_role("dialog").last
        inp = first_visible_locator([dlg.locator("textarea, input[type='text']")])
        if inp is not None:
            inp.fill("Action taken by Principal office")
        dlg.get_by_role("button", name=re.compile(r"Resolve|Confirm|Submit", re.I)).first.click()
        page.wait_for_timeout(150)

    assert re.search(r"Resolved", m8.inner_text(), re.I)
    csv_btn = m8.get_by_role("button", name=re.compile(r"Inspection\s*Summary\s*CSV|Export.*CSV", re.I)).first
    expect_and_verify_csv(page, lambda: csv_btn.click(), min_data_rows=1, timeout_ms=cfg["timeout_ms"])


def test_t4_04_persona_regular_student_self_service(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T4-04: Regular Student downloads Receipt PDF, submits Logbook/Outpass/Grievance, cannot Override."""
    switch_role(page, "student")
    navigate_module(page, "command")
    cmd = main_scope(page)
    assert re.search(r"Attendance|Fee|Receipt|Hall\s*Ticket", cmd.inner_text(), re.I)

    # Download Receipt PDF from Command Center or Module 3
    dl_btn = first_visible_locator(
        [cmd.get_by_role("button", name=re.compile(r"Receipt\s*PDF|Download.*Receipt|Download\s*PDF", re.I))]
    )
    if dl_btn is not None:
        expect_and_verify_pdf(page, lambda: dl_btn.click(), timeout_ms=cfg["timeout_ms"])
    else:
        navigate_module(page, "fees")
        select_tab(main_scope(page), r"Ledger|Receipts")
        pdf_btn = main_scope(page).get_by_role("button", name=re.compile(r"PDF|Download", re.I)).first
        expect_and_verify_pdf(page, lambda: pdf_btn.click(), timeout_ms=cfg["timeout_ms"])

    # Module 4: Submit INC Clinical Logbook entry
    navigate_module(page, "clinical")
    m4 = main_scope(page)
    find_control_near_label(m4, r"Procedure|Skill|Activity", "input, textarea").fill("Post-op Ortho Dressing")
    find_control_near_label(m4, r"Hours|Duration", "input").fill("3")
    m4.get_by_role("button", name=re.compile(r"Add\s*Log|Submit\s*Log|Log\s*Entry", re.I)).first.click()
    page.wait_for_timeout(150)
    assert "Post-op Ortho Dressing" in m4.inner_text()

    # Module 7: Request Hostel Outpass + SMS preview
    navigate_module(page, "hostel")
    m7 = main_scope(page)
    find_control_near_label(m7, r"Reason|Purpose", "input, textarea").fill("Weekend home visit Mysuru")
    m7.get_by_role(
        "button", name=re.compile(r"Request\s*Outpass|Submit\s*Outpass|Request\s*Gate\s*Pass", re.I)
    ).first.click()
    page.wait_for_timeout(150)
    assert "Weekend home visit Mysuru" in m7.inner_text()
    assert re.search(r"SMS|Parent", m7.inner_text(), re.I)

    # Module 8: Submit Grievance
    navigate_module(page, "inspection")
    m8 = main_scope(page)
    find_control_near_label(m8, r"Summary|Description|Grievance|Issue", "input, textarea").fill(
        "Library evening reading room lighting"
    )
    m8.get_by_role("button", name=re.compile(r"Submit\s*Grievance|Log\s*Grievance|Submit", re.I)).first.click()
    page.wait_for_timeout(150)
    assert "Library evening reading room lighting" in m8.inner_text()

    # Module 5: Confirm Student cannot trigger Principal Override
    navigate_module(page, "attendance")
    ov_btns = main_scope(page).get_by_role("button", name=re.compile(r"Principal\s*Override|^Override$", re.I))
    for i in range(ov_btns.count()):
        if ov_btns.nth(i).is_visible():
            assert ov_btns.nth(i).is_disabled(), "Student role must not enable Principal Override"


def test_t4_05_persona_visiting_bilingual_pdfs_reload_and_reset(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T4-05: Visiting Student + EN + ಕನ್ನಡ bilingual PDFs + Verify QR + Reload Persistence + Reset Demo."""
    switch_role(page, "visiting")
    navigate_module(page, "command")
    assert re.search(r"Visiting|Clinical\s*Posting|NOC|Certificate|Hep", main_scope(page).inner_text(), re.I)

    set_language(page, "bilingual")

    # Download bilingual Visiting Posting Certificate PDF from Module 4
    navigate_module(page, "clinical")
    m4 = main_scope(page)
    vis_tab = first_visible_locator(
        [
            m4.get_by_role("tab", name=re.compile(r"Visiting|Other\s*College|ಪ್ರವಾಸಿ", re.I)),
            m4.get_by_role("button", name=re.compile(r"Visiting\s*(?:College|Desk)|Other\s*College", re.I)),
        ]
    )
    if vis_tab is not None:
        vis_tab.click()
        page.wait_for_timeout(120)

    cert_btn = m4.get_by_role(
        "button", name=re.compile(r"Posting\s*Cert|Download\s*Cert|Certificate\s*PDF|ಪ್ರಮಾಣಪತ್ರ", re.I)
    ).first
    expect_and_verify_pdf(page, lambda: cert_btn.click(), timeout_ms=cfg["timeout_ms"])

    # Download bilingual Visiting Receipt PDF from Module 3 Ledger
    other_rec = find_seeded_receipt(page, status="Issued", other_college=True) or find_seeded_receipt(page, status="Issued")
    assert other_rec is not None
    navigate_module(page, "fees")
    m3 = main_scope(page)
    select_tab(m3, r"Ledger|Receipts|ರಸೀದಿ")
    rec_row = find_record_container(m3, re.escape(other_rec["receiptNo"]))
    pdf_btn = rec_row.get_by_role("button", name=re.compile(r"PDF|Download|Print", re.I)).first
    expect_and_verify_pdf(page, lambda: pdf_btn.click(), timeout_ms=cfg["timeout_ms"])

    # Verify QR on that receipt
    dlg = open_verify_qr(page)
    qr_txt = verify_qr_lookup(page, other_rec["receiptNo"], dialog=dlg)
    assert re.search(r"\bVALID\b", qr_txt, re.I)
    close_dialog(page, dlg)

    # Reload browser and confirm localStorage persistence
    state_before = get_local_storage_state(page)
    assert state_before is not None
    assert state_before.get("language") == "bilingual"

    page.reload(wait_until="domcontentloaded")
    wait_for_app_ready(page)
    state_after = get_local_storage_state(page)
    assert state_after is not None and state_after.get("language") == "bilingual"

    # Reset Demo restores default 'en' seed state
    reset_demo(page)
    state_reset = get_local_storage_state(page)
    if state_reset is not None:
        assert state_reset.get("language", "en") == "en"


def test_t4_06_mobile_executive_and_architect_inspection(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T4-06: Mobile (390x844) Architect Drawer, All 8 Modules & Verify QR audit."""
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_timeout(150)

    assert_prototype_banner(page)
    audit_layout(page, 390, 844, label="mobile:initial")

    # Open Architect & Roadmap Drawer on mobile
    drawer = open_architect_drawer(page)
    d_txt = drawer.inner_text()
    assert "Manoj Kumar V" in d_txt
    assert "Kavach AI" in d_txt
    assert "KREIS" in d_txt
    assert "Farewell 2026" in d_txt
    audit_layout(page, 390, 844, label="mobile:architect_drawer")
    close_dialog(page, drawer)

    # Navigate all 8 modules via mobile drawer
    for mod in ("command", "admissions", "fees", "clinical", "attendance", "accounts", "hostel", "inspection"):
        navigate_module(page, mod)
        audit_layout(page, 390, 844, label=f"mobile:{mod}")

    # Open Verify QR modal on mobile & verify a seeded receipt
    issued = find_seeded_receipt(page, status="Issued")
    assert issued is not None
    dlg = open_verify_qr(page)
    res = verify_qr_lookup(page, issued["receiptNo"], dialog=dlg)
    assert re.search(r"\bVALID\b", res, re.I)
    audit_layout(page, 390, 844, label="mobile:verify_qr_modal")
    close_dialog(page, dlg)


def get_tests() -> list[tuple[str, Callable[[Page, dict[str, Any]], None]]]:
    return [
        ("E2E-T4-01 Persona: Accounts Clerk Daily Operations", test_t4_01_persona_accounts_clerk_daily_ops),
        ("E2E-T4-02 Persona: Clinical Faculty Ward & Academic Day", test_t4_02_persona_clinical_faculty_ward_day),
        ("E2E-T4-03 Persona: Principal Executive Governance", test_t4_03_persona_principal_executive_governance),
        ("E2E-T4-04 Persona: Regular Student Self-Service Journey", test_t4_04_persona_regular_student_self_service),
        ("E2E-T4-05 Persona: Visiting Student + EN/KN PDFs + Reload & Reset", test_t4_05_persona_visiting_bilingual_pdfs_reload_and_reset),
        ("E2E-T4-06 Mobile (390x844) Executive & Architect Inspection", test_t4_06_mobile_executive_and_architect_inspection),
    ]
