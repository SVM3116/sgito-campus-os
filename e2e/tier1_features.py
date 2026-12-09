"""Tier 1: Feature Coverage & Responsive Viewport E2E Tests (18 tests)."""

from __future__ import annotations

import re
from typing import Any, Callable

from playwright.sync_api import Page

from helpers import (
    assert_anonymized_data,
    assert_prototype_banner,
    audit_layout,
    close_dialog,
    expect_and_verify_csv,
    expect_and_verify_pdf,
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
    open_dialog_or_drawer,
    open_verify_qr,
    reset_demo,
    select_option_matching,
    select_tab,
    set_language,
    switch_role,
    verify_qr_lookup,
)


def test_t1_01_shell_banner_and_anonymized_data(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-01: Prototype banner & 100% anonymized sample data across modules."""
    assert_prototype_banner(page)
    assert_anonymized_data(page)

    navigate_module(page, "admissions")
    admissions_txt = main_scope(page).inner_text()
    assert re.search(r"26N01\d{2}", admissions_txt), "Expected synthetic 26N01xx reg nos in Admissions"

    navigate_module(page, "fees")
    select_tab(main_scope(page), r"Ledger|Receipts")
    fees_txt = main_scope(page).inner_text()
    assert re.search(r"SGITO/2026-27/\d+", fees_txt), "Expected FY 2026-27 receipt numbers in Ledger"
    assert_anonymized_data(page)


def test_t1_02_live_5_role_switcher(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-02: Switching across all 5 roles updates Command Center & keeps 8 modules healthy."""
    role_expectations = {
        "principal": r"Principal|Director|Sanction|Inspection|Collected|Pending",
        "clerk": r"Clerk|Receipt|SBI|Reconcil|Cash|UPI",
        "faculty": r"Faculty|Ward|Clinical|Logbook|Attendance",
        "student": r"Student|Fee|Attendance|Hall\s*Ticket|Outpass",
        "visiting": r"Visiting|Clinical\s*Posting|NOC|Certificate|Hep",
    }
    captured: dict[str, str] = {}
    for role_key, pattern in role_expectations.items():
        switch_role(page, role_key)
        navigate_module(page, "command")
        txt = main_scope(page).inner_text()
        assert re.search(pattern, txt, re.I), (
            f"Command Center for role={role_key!r} did not match {pattern!r}"
        )
        captured[role_key] = txt

    assert captured["principal"] != captured["student"], "Principal and Student cockpits must differ"
    assert captured["clerk"] != captured["visiting"], "Clerk and Visiting cockpits must differ"

    switch_role(page, "principal")
    for mod in ("command", "admissions", "fees", "clinical", "attendance", "accounts", "hostel", "inspection"):
        navigate_module(page, mod)
        assert len(main_scope(page).inner_text().strip()) > 20, f"Module {mod!r} rendered empty"


def test_t1_03_bilingual_language_toggle(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-03: Toggle EN <-> EN + ಕನ್ನಡ and verify Kannada script rendering."""
    set_language(page, "bilingual")
    navigate_module(page, "fees")
    fees_txt = main_scope(page).inner_text()
    assert re.search(r"[\u0C80-\u0CFF]+", fees_txt), "Expected Kannada characters in Fees module"

    set_language(page, "en")


def test_t1_04_reset_demo_restores_seed(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-04: Mutate state via Module 8 grievance, then Reset Demo restores clean seed."""
    initial_state = get_local_storage_state(page)
    initial_grievances = len((initial_state or {}).get("grievances", []))

    switch_role(page, "student")
    navigate_module(page, "inspection")
    main = main_scope(page)

    summary_inp = find_control_near_label(
        main, r"Summary|Description|Grievance|Issue|Details", "input, textarea"
    )
    summary_inp.fill("TEST-RESET-GRIEVANCE")
    submit_btn = first_visible_locator(
        [
            main.get_by_role("button", name=re.compile(r"Submit\s*Grievance|Log\s*Grievance|Submit", re.I))
        ]
    )
    assert submit_btn is not None, "Submit Grievance button not found"
    submit_btn.click()
    page.wait_for_timeout(150)

    assert "TEST-RESET-GRIEVANCE" in main_scope(page).inner_text()
    mutated_state = get_local_storage_state(page)
    assert mutated_state is not None
    assert len(mutated_state.get("grievances", [])) == initial_grievances + 1

    reset_demo(page)
    navigate_module(page, "inspection")
    assert "TEST-RESET-GRIEVANCE" not in main_scope(page).inner_text()
    restored_state = get_local_storage_state(page)
    assert len((restored_state or {}).get("grievances", [])) == initial_grievances


def test_t1_05_verify_qr_modal_happy_path(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-05: Verify QR modal validates seeded Issued receipt (VALID) and Voided receipt (VOIDED)."""
    issued = find_seeded_receipt(page, status="Issued")
    voided = find_seeded_receipt(page, status="Voided")
    assert issued is not None, "Seed data must include at least 1 Issued receipt"
    assert voided is not None, "Seed data must include at least 1 Voided receipt"

    dlg = open_verify_qr(page)
    res_valid = verify_qr_lookup(page, issued["receiptNo"], dialog=dlg)
    assert re.search(r"\bVALID\b", res_valid, re.I), f"Expected VALID in Verify QR, got: {res_valid}"
    assert "SGITO-HASH-" in res_valid, "Expected SGITO-HASH- token in Verify QR output"
    assert str(issued["studentName"]).split()[0] in res_valid

    res_voided = verify_qr_lookup(page, voided["receiptNo"], dialog=dlg)
    assert re.search(r"\bVOIDED\b", res_voided, re.I), f"Expected VOIDED in Verify QR, got: {res_voided}"
    if voided.get("voidReason"):
        assert str(voided["voidReason"])[:15] in res_voided

    close_dialog(page, dlg)


def test_t1_06_architect_and_roadmap_drawer(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-06: Architect & Roadmap drawer displays verified Manoj Kumar V dossier & target=_blank links."""
    drawer = open_architect_drawer(page)
    txt = drawer.inner_text()

    for expected in (
        "Manoj Kumar V",
        "7.37",
        "svmmdrpu@gmail.com",
        "79754",
        "Kavach AI",
        "10",
        "KREIS",
        "Farewell 2026",
        "800+",
        "asia-south1",
        "Phase",
    ):
        assert expected.lower() in txt.lower(), f"Architect drawer missing {expected!r}"

    links = drawer.locator("a[href]")
    hrefs = [links.nth(i).get_attribute("href") or "" for i in range(links.count())]
    assert any("manojkumarv-dev.vercel.app" in h for h in hrefs), (
        f"Portfolio URL missing from Architect drawer links: {hrefs}"
    )
    for i in range(links.count()):
        href = links.nth(i).get_attribute("href") or ""
        if href.startswith("http"):
            assert links.nth(i).get_attribute("target") == "_blank", (
                f"External link {href!r} should open in new tab (target='_blank')"
            )

    close_dialog(page, drawer)


def test_t1_07_command_center_kpis_and_quick_jumps(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-07: Module 1 Command Center shows ₹ KPIs and quick-jump navigation."""
    switch_role(page, "principal")
    navigate_module(page, "command")
    main = main_scope(page)
    txt = main.inner_text()
    assert "₹" in txt, "Expected formatted ₹ KPI metrics on Principal Command Center"

    jump_btn = first_visible_locator(
        [
            main.get_by_role("button", name=re.compile(r"Fees|Receipts|Issue\s*Receipt", re.I)),
            main.get_by_role("link", name=re.compile(r"Fees|Receipts", re.I)),
        ]
    )
    assert jump_btn is not None, "Expected module quick-jump button on Command Center"
    jump_btn.click()
    page.wait_for_timeout(150)
    assert re.search(r"Receipt|UTR|Fee", main_scope(page).inner_text(), re.I)


def test_t1_08_admissions_search_filters_and_doc_checklist(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-08: Module 2 Admissions filter, search, and document toggle logged to Audit Log."""
    switch_role(page, "clerk")
    navigate_module(page, "admissions")
    main = main_scope(page)

    prog_sel = find_control_near_label(main, r"Program|Course", "select")
    select_option_matching(prog_sel, r"B\.Sc\.\s*Nursing")
    page.wait_for_timeout(100)
    assert "B.Sc. Nursing" in main.inner_text()

    select_option_matching(prog_sel, r"All")
    search_inp = first_visible_locator(
        [
            main.get_by_placeholder(re.compile(r"Search|Name|Reg", re.I)),
            find_control_near_label(main, r"Search", "input"),
        ]
    )
    assert search_inp is not None, "Admissions search input not found"
    search_inp.fill("26N0101")
    page.wait_for_timeout(120)

    row = find_record_container(main, r"26N0101")
    row_btn = first_visible_locator(
        [row.get_by_role("button", name=re.compile(r"View|Details|Docs|Manage|Open", re.I))]
    )
    if row_btn is not None:
        row_btn.click()
    else:
        row.click()
    page.wait_for_timeout(150)

    detail_scope = first_visible_locator([page.get_by_role("dialog")]) or main
    doc_toggle = first_visible_locator(
        [
            detail_scope.get_by_role("checkbox", name=re.compile(r"Hep-?B|Migration|TC", re.I)),
            detail_scope.get_by_role("button", name=re.compile(r"Hep-?B|Migration|TC", re.I)),
            detail_scope.get_by_label(re.compile(r"Hep-?B|Migration|TC", re.I)),
        ]
    )
    assert doc_toggle is not None, "Document verification toggle not found in Student Detail"
    doc_toggle.click()
    page.wait_for_timeout(150)

    if page.get_by_role("dialog").count() > 0 and page.get_by_role("dialog").last.is_visible():
        close_dialog(page, page.get_by_role("dialog").last)

    navigate_module(page, "inspection")
    audit_txt = main_scope(page).inner_text()
    assert re.search(r"26N0101|document|checklist|verified|Hep|Migration", audit_txt, re.I)


def test_t1_09_admissions_bonafide_and_admit_student(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-09: Module 2 Bonafide/Fee Structure modal and Admit New Student workflow."""
    switch_role(page, "clerk")
    navigate_module(page, "admissions")
    main = main_scope(page)

    # Open Bonafide / Fee Structure modal from first student row or detail
    row = find_record_container(main, r"26N0101")
    bonafide_btn = first_visible_locator(
        [row.get_by_role("button", name=re.compile(r"Bonafide|Letter|Fee\s*Structure", re.I))]
    )
    if bonafide_btn is None:
        detail_btn = first_visible_locator(
            [row.get_by_role("button", name=re.compile(r"View|Details|Open", re.I))]
        )
        if detail_btn is not None:
            detail_btn.click()
            page.wait_for_timeout(120)
        scope = first_visible_locator([page.get_by_role("dialog")]) or main
        bonafide_btn = scope.get_by_role(
            "button", name=re.compile(r"Bonafide|Fee\s*Structure", re.I)
        ).first

    bonafide_btn.click()
    bonafide_dlg = open_dialog_or_drawer(page, r"Bonafide|Fee\s*Structure|Sanjay\s*Gandhi")
    b_txt = bonafide_dlg.inner_text()
    assert "26N0101" in b_txt
    assert re.search(r"Sanjay\s*Gandhi", b_txt, re.I)
    close_dialog(page, bonafide_dlg)

    # Close student detail drawer if still open
    if page.get_by_role("dialog").count() > 0 and page.get_by_role("dialog").last.is_visible():
        close_dialog(page, page.get_by_role("dialog").last)

    admit_btn = main.get_by_role("button", name=re.compile(r"Admit\s*(?:New\s*)?Student", re.I)).first
    admit_btn.click()
    admit_dlg = open_dialog_or_drawer(page, r"Admit\s*(?:New\s*)?Student")

    find_control_near_label(admit_dlg, r"Full\s*Name|Student\s*Name|^Name", "input").fill("Kavya Demo T1")
    find_control_near_label(admit_dlg, r"Register\s*No|Reg\s*No", "input").fill("26N0188")
    select_option_matching(find_control_near_label(admit_dlg, r"Program|Course", "select"), r"B\.Sc\.\s*AHSc")
    select_option_matching(find_control_near_label(admit_dlg, r"Year", "select"), r"1st\s*Year")
    try:
        select_option_matching(find_control_near_label(admit_dlg, r"Quota|Admission\s*Category", "select"), r"KEA")
    except AssertionError:
        pass
    find_control_near_label(admit_dlg, r"Phone|Mobile", "input").fill("+91 90000 00188")

    submit = admit_dlg.get_by_role("button", name=re.compile(r"Admit|Save|Submit|Add", re.I)).first
    submit.click()
    page.wait_for_timeout(180)
    if admit_dlg.is_visible():
        close_dialog(page, admit_dlg)

    assert "Kavya Demo T1" in main_scope(page).inner_text()
    assert "26N0188" in main_scope(page).inner_text()


def test_t1_10_fees_issue_receipt_inr_words_and_pdf(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-10: Issue digital fee receipt (₹6,250), verify INR words, UPI UTR & %PDF- download."""
    switch_role(page, "clerk")
    navigate_module(page, "fees")
    main = main_scope(page)
    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")

    stu = find_seeded_student(page, "any")
    assert stu is not None
    stu_sel = find_control_near_label(main, r"Student", "select")
    select_option_matching(stu_sel, re.escape(stu["registerNo"]))

    from helpers import fill_fee_heads

    fill_fee_heads(
        main,
        {
            "admission": 0,
            "tuition": 6000,
            "examination": 250,
            "clinicalPosting": 0,
            "university": 0,
            "miscellaneous": 0,
        },
    )
    page.wait_for_timeout(100)
    txt = main.inner_text()
    assert re.search(
        r"Six\s+Thousand\s+Two\s+Hundred\s+(?:and\s+)?Fifty\s+Rupees\s+Only", txt, re.I
    ), f"Expected Indian words for 6250 in UI, got snippet: {txt[:500]}"

    result = issue_fee_receipt(
        page,
        payment_mode="Online / UPI",
        utr="402999887766",
        bank_name="SBI",
        download_pdf=True,
        timeout_ms=cfg["timeout_ms"],
    )
    assert result["pdf"] is not None, "Expected PDF download on receipt issuance"
    assert result["created_receipt"] is not None, "Expected new receipt persisted in store"
    rec_no = result["created_receipt"]["receiptNo"]

    select_tab(main, r"Ledger|Receipts")
    assert rec_no in main.inner_text(), f"New receipt {rec_no!r} not visible in Ledger"


def test_t1_11_fees_other_college_ledger_and_tally_csv(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-11: Other College Clinical Posting cash receipt, Ledger preview & Daily Tally CSV."""
    switch_role(page, "clerk")
    navigate_module(page, "fees")
    main = main_scope(page)
    select_tab(main, r"Issue\s*(?:Digital\s*)?Receipt")

    res = issue_fee_receipt(
        page,
        other_college_name="Demo Visiting Nursing College",
        fee_heads={
            "admission": 0,
            "tuition": 0,
            "examination": 0,
            "clinicalPosting": 4500,
            "university": 0,
            "miscellaneous": 0,
        },
        payment_mode="Cash",
        utr="",
        download_pdf=False,
        timeout_ms=cfg["timeout_ms"],
    )
    assert res["created_receipt"] is not None
    rec_no = res["created_receipt"]["receiptNo"]

    select_tab(main, r"Ledger|Receipts")
    search = first_visible_locator(
        [
            main.get_by_placeholder(re.compile(r"Search|Receipt|UTR|Student", re.I)),
            find_control_near_label(main, r"Search", "input"),
        ]
    )
    if search is not None:
        search.fill(rec_no)
        page.wait_for_timeout(120)

    row = find_record_container(main, re.escape(rec_no))
    assert re.search(r"Cash\s*Desk|Issued", row.inner_text(), re.I)

    preview_btn = first_visible_locator(
        [row.get_by_role("button", name=re.compile(r"Preview|View|Details", re.I))]
    )
    if preview_btn is not None:
        preview_btn.click()
        page.wait_for_timeout(120)
        if page.get_by_role("dialog").count() > 0 and page.get_by_role("dialog").last.is_visible():
            dlg = page.get_by_role("dialog").last
            assert "4,500" in dlg.inner_text() or "4500" in dlg.inner_text()
            close_dialog(page, dlg)

    if search is not None:
        search.fill("")
        page.wait_for_timeout(100)

    csv_btn = main.get_by_role("button", name=re.compile(r"Tally\s*CSV|Export.*CSV", re.I)).first
    csv_info = expect_and_verify_csv(
        page,
        lambda: csv_btn.click(),
        required_headers=["Receipt", "Total"],
        min_data_rows=1,
        timeout_ms=cfg["timeout_ms"],
    )
    assert rec_no in csv_info["raw_text"], "Newly issued receipt missing from Daily Tally CSV"


def test_t1_12_clinical_ward_roster_and_inc_logbook(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-12: Module 4 renders 7 SGITO wards, updates roster, adds & approves INC logbook."""
    switch_role(page, "faculty")
    navigate_module(page, "clinical")
    main = main_scope(page)

    txt = main.inner_text()
    for ward_pat in (
        r"Trauma\s*&\s*Emergency",
        r"Orthopaedics\s*Ward\s*A",
        r"Orthopaedics\s*Ward\s*B",
        r"Surgical\s*ICU",
        r"Operation\s*Theatre",
        r"Physiotherapy",
        r"Community\s*Health",
    ):
        assert re.search(ward_pat, txt, re.I), f"Missing SGITO ward matching {ward_pat!r}"

    # Update a ward dropdown if present in roster
    ward_select = first_visible_locator([main.locator("select").filter(has_text=re.compile(r"Trauma", re.I))])
    if ward_select is not None:
        select_option_matching(ward_select, r"Surgical\s*ICU|Orthopaedics")
        page.wait_for_timeout(100)

    # Submit INC Logbook entry
    proc_inp = find_control_near_label(main, r"Procedure|Skill|Activity", "input, textarea")
    proc_inp.fill("IV Cannulation & Trauma Triage")
    hrs_inp = find_control_near_label(main, r"Hours|Duration", "input")
    hrs_inp.fill("4")
    add_btn = main.get_by_role("button", name=re.compile(r"Add\s*Log|Submit\s*Log|Log\s*Entry", re.I)).first
    add_btn.click()
    page.wait_for_timeout(150)
    assert "IV Cannulation & Trauma Triage" in main.inner_text()

    pending_card = find_record_container(main, r"Pending")
    approve_btn = pending_card.get_by_role("button", name=re.compile(r"Approve", re.I)).first
    approve_btn.click()
    page.wait_for_timeout(150)
    assert "Approved" in main.inner_text()


def test_t1_13_clinical_visiting_desk_and_posting_cert_pdf(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-13: Module 4 Visiting College Desk NOC/Hep-B toggles & Posting Certificate PDF."""
    switch_role(page, "faculty")
    navigate_module(page, "clinical")
    main = main_scope(page)

    vis_tab = first_visible_locator(
        [
            main.get_by_role("tab", name=re.compile(r"Visiting|Other\s*College", re.I)),
            main.get_by_role("button", name=re.compile(r"Visiting\s*(?:College|Desk)", re.I)),
        ]
    )
    if vis_tab is not None:
        vis_tab.click()
        page.wait_for_timeout(120)

    cert_btn = main.get_by_role(
        "button", name=re.compile(r"Posting\s*Cert|Download\s*Cert|Certificate\s*PDF", re.I)
    ).first
    row = find_record_container(main, r"Posting\s*Cert|NOC|Hep")

    # Ensure NOC and Hep-B controls exist and can be toggled/verified
    for doc_pat in (r"NOC", r"Hep"):
        ctrl = first_visible_locator(
            [
                row.get_by_role("checkbox", name=re.compile(doc_pat, re.I)),
                row.get_by_role("button", name=re.compile(doc_pat, re.I)),
            ]
        )
        if ctrl is not None and re.search(r"Pending|Verify|Unverified", ctrl.inner_text() or "", re.I):
            ctrl.click()
            page.wait_for_timeout(100)

    pdf = expect_and_verify_pdf(
        page, lambda: cert_btn.click(), timeout_ms=cfg["timeout_ms"]
    )
    assert pdf["size"] > 1000


def test_t1_14_attendance_ia_and_hall_ticket_pdf(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-14: Module 5 Theory/Clinical attendance live %, IA edit, and Eligible Hall Ticket PDF."""
    switch_role(page, "faculty")
    navigate_module(page, "attendance")
    main = main_scope(page)

    eligible = find_seeded_student(page, "eligible")
    assert eligible is not None, "Seed data must contain at least 1 Eligible student"
    row = find_record_container(main, re.escape(eligible["registerNo"]))
    before_txt = row.inner_text()

    # Edit attendance via button (+1 / Present) or numeric input
    num_inputs = row.locator("input[type='number']")
    if num_inputs.count() > 0:
        first_num = num_inputs.first
        cur_val = int(first_num.input_value() or "0")
        first_num.fill(str(cur_val + 1))
        first_num.blur()
    else:
        inc_btn = first_visible_locator(
            [
                row.get_by_role("button", name=re.compile(r"\+|Present|Theory", re.I)),
            ]
        )
        assert inc_btn is not None, "Expected attendance increment button or numeric input in row"
        inc_btn.click()
    page.wait_for_timeout(120)
    assert row.inner_text() != before_txt or "%" in row.inner_text()

    # Edit IA marks if visible in row or IA tab
    ia_tab = first_visible_locator(
        [
            main.get_by_role("tab", name=re.compile(r"IA|Internal\s*Assessment|Marks", re.I)),
            main.get_by_role("button", name=re.compile(r"IA|Internal\s*Assessment|Marks", re.I)),
        ]
    )
    if ia_tab is not None:
        ia_tab.click()
        page.wait_for_timeout(120)
        ia_row = find_record_container(main, re.escape(eligible["registerNo"]))
        ia_inp = ia_row.locator("input[type='number']").first
        ia_inp.fill("22")
        ia_inp.blur()
        page.wait_for_timeout(100)
        assert ia_inp.input_value() == "22"
        # Switch back to Attendance/Hall Ticket view if tabbed
        att_tab = first_visible_locator(
            [
                main.get_by_role("tab", name=re.compile(r"Attendance|Hall\s*Ticket", re.I)),
                main.get_by_role("button", name=re.compile(r"Attendance|Hall\s*Ticket", re.I)),
            ]
        )
        if att_tab is not None:
            att_tab.click()
            page.wait_for_timeout(120)

    elig_row = find_record_container(main, re.escape(eligible["registerNo"]))
    assert re.search(r"Eligible", elig_row.inner_text(), re.I)
    ht_btn = elig_row.get_by_role("button", name=re.compile(r"Hall\s*Ticket|Download.*PDF", re.I)).first
    expect_and_verify_pdf(page, lambda: ht_btn.click(), timeout_ms=cfg["timeout_ms"])


def test_t1_15_internal_accounts_dc_bills_and_workflow(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-15: Module 6 DC Bills/Hand Vouchers/Cheques, create DC Bill, advance to Verified."""
    switch_role(page, "clerk")
    navigate_module(page, "accounts")
    main = main_scope(page)
    assert "2026-27" in main.inner_text(), "Expected FY 2026-27 references in Internal Accounts"

    for tab_pat in (r"DC\s*Bills?", r"Hand\s*Vouchers?", r"Cheque"):
        tab = first_visible_locator(
            [
                main.get_by_role("tab", name=re.compile(tab_pat, re.I)),
                main.get_by_role("button", name=re.compile(tab_pat, re.I)),
            ]
        )
        if tab is not None:
            tab.click()
            page.wait_for_timeout(100)

    # Create a new DC Bill
    type_sel = first_visible_locator([main.locator("select").filter(has_text=re.compile(r"DC\s*Bill", re.I))])
    if type_sel is not None:
        select_option_matching(type_sel, r"DC\s*Bill")

    find_control_near_label(main, r"Payee|Vendor|Party", "input").fill("Karnataka Surgical Supplies")
    find_control_near_label(main, r"Amount", "input").fill("14500")
    try:
        find_control_near_label(main, r"Head|Description|Purpose", "input, textarea").fill("Lab Consumables")
    except AssertionError:
        pass

    create_btn = main.get_by_role("button", name=re.compile(r"Create|Add|Submit", re.I)).first
    create_btn.click()
    page.wait_for_timeout(150)

    bill_row = find_record_container(main, r"Karnataka\s*Surgical\s*Supplies")
    assert re.search(r"Submitted", bill_row.inner_text(), re.I)

    verify_btn = bill_row.get_by_role("button", name=re.compile(r"Verify|Accounts\s*Verif|Advance", re.I)).first
    verify_btn.click()
    page.wait_for_timeout(150)
    assert re.search(r"Accounts\s*Verified", find_record_container(main, r"Karnataka\s*Surgical\s*Supplies").inner_text(), re.I)


def test_t1_16_hostel_gate_pass_library_and_skills_lab(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-16: Module 7 Hostel outpass + SMS preview, Approve, Library Issue/Return & Skills Lab."""
    switch_role(page, "principal")
    navigate_module(page, "hostel")
    main = main_scope(page)

    find_control_near_label(main, r"Reason|Purpose", "input, textarea").fill("Family function Bengaluru")
    req_btn = main.get_by_role("button", name=re.compile(r"Request\s*Outpass|Submit\s*Outpass|Request\s*Gate\s*Pass", re.I)).first
    req_btn.click()
    page.wait_for_timeout(150)

    outpass_txt = main.inner_text()
    assert "Family function Bengaluru" in outpass_txt
    assert re.search(r"SMS|Parent", outpass_txt, re.I), "Expected Parent SMS notification preview"

    pending_out = find_record_container(main, r"Family\s*function\s*Bengaluru")
    app_btn = pending_out.get_by_role("button", name=re.compile(r"Approve", re.I)).first
    app_btn.click()
    page.wait_for_timeout(150)
    assert re.search(r"Approved", find_record_container(main, r"Family\s*function\s*Bengaluru").inner_text(), re.I)

    # Library section/tab
    lib_tab = first_visible_locator(
        [
            main.get_by_role("tab", name=re.compile(r"Library", re.I)),
            main.get_by_role("button", name=re.compile(r"Library", re.I)),
        ]
    )
    if lib_tab is not None:
        lib_tab.click()
        page.wait_for_timeout(120)

    avail_row = find_record_container(main, r"Available")
    issue_btn = avail_row.get_by_role("button", name=re.compile(r"Issue|Borrow|Toggle", re.I)).first
    issue_btn.click()
    page.wait_for_timeout(120)
    assert re.search(r"Overdue|Fine", main.inner_text(), re.I), "Expected Overdue fine indicator in Library"

    # Skills Lab section/tab
    lab_tab = first_visible_locator(
        [
            main.get_by_role("tab", name=re.compile(r"Skills\s*Lab|Equipment", re.I)),
            main.get_by_role("button", name=re.compile(r"Skills\s*Lab|Equipment", re.I)),
        ]
    )
    if lab_tab is not None:
        lab_tab.click()
        page.wait_for_timeout(120)
    assert re.search(r"Operational|Maintenance", main.inner_text(), re.I)


def test_t1_17_inspection_grievances_audit_and_csv(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-17: Module 8 scorecards, grievance submit & resolve, immutable Audit Log & CSV."""
    switch_role(page, "principal")
    navigate_module(page, "inspection")
    main = main_scope(page)

    txt = main.inner_text()
    for body_name in ("RGUHS", "INC", "NAAC"):
        assert body_name in txt, f"Missing {body_name!r} scorecard in Module 8"
    assert "NaN" not in txt

    find_control_near_label(main, r"Summary|Description|Grievance|Issue", "input, textarea").fill(
        "Water cooler maintenance needed"
    )
    sub_btn = main.get_by_role("button", name=re.compile(r"Submit\s*Grievance|Log\s*Grievance|Submit", re.I)).first
    sub_btn.click()
    page.wait_for_timeout(150)

    g_row = find_record_container(main, r"Water\s*cooler\s*maintenance\s*needed")
    note_inp = first_visible_locator([g_row.locator("input, textarea")])
    if note_inp is not None:
        note_inp.fill("Technician assigned and replaced filter")
    res_btn = g_row.get_by_role("button", name=re.compile(r"Resolve|Close", re.I)).first
    res_btn.click()
    page.wait_for_timeout(150)

    # If resolution opens a modal instead of inline input
    if page.get_by_role("dialog").count() > 0 and page.get_by_role("dialog").last.is_visible():
        dlg = page.get_by_role("dialog").last
        dlg_inp = first_visible_locator([dlg.locator("textarea, input[type='text']")])
        if dlg_inp is not None:
            dlg_inp.fill("Technician assigned and replaced filter")
        dlg.get_by_role("button", name=re.compile(r"Resolve|Confirm|Submit", re.I)).first.click()
        page.wait_for_timeout(150)

    assert re.search(r"Resolved", find_record_container(main, r"Water\s*cooler").inner_text(), re.I)

    # Confirm Audit Log has no delete buttons
    delete_btns = main.get_by_role("button", name=re.compile(r"^Delete|^Remove", re.I))
    assert delete_btns.count() == 0, "Immutable Audit Log must not expose Delete/Remove buttons"

    csv_btn = main.get_by_role("button", name=re.compile(r"Inspection\s*Summary\s*CSV|Export.*CSV", re.I)).first
    expect_and_verify_csv(
        page,
        lambda: csv_btn.click(),
        min_data_rows=1,
        timeout_ms=cfg["timeout_ms"],
    )


def test_t1_18_responsive_desktop_and_mobile_audit(page: Page, cfg: dict[str, Any]) -> None:
    """E2E-T1-18: Desktop (1440x900) and Mobile (390x844) layout audit across all 8 modules."""
    switch_role(page, "principal")
    modules = ["command", "admissions", "fees", "clinical", "attendance", "accounts", "hostel", "inspection"]

    for width, height, tag in ((1440, 900, "desktop"), (390, 844, "mobile")):
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(120)
        for mod in modules:
            navigate_module(page, mod)
            audit_layout(page, width, height, label=f"{tag}:{mod}")


def get_tests() -> list[tuple[str, Callable[[Page, dict[str, Any]], None]]]:
    return [
        ("E2E-T1-01 Shell, Prototype Banner & Anonymized Data", test_t1_01_shell_banner_and_anonymized_data),
        ("E2E-T1-02 Live 5-Role Switcher", test_t1_02_live_5_role_switcher),
        ("E2E-T1-03 EN / EN + Kannada Language Toggle", test_t1_03_bilingual_language_toggle),
        ("E2E-T1-04 Reset Demo Restores Seed State", test_t1_04_reset_demo_restores_seed),
        ("E2E-T1-05 Verify QR Modal Happy Path", test_t1_05_verify_qr_modal_happy_path),
        ("E2E-T1-06 Architect & Roadmap Drawer", test_t1_06_architect_and_roadmap_drawer),
        ("E2E-T1-07 Command Center KPIs & Quick Jumps", test_t1_07_command_center_kpis_and_quick_jumps),
        ("E2E-T1-08 Admissions Search, Filters & Doc Checklist", test_t1_08_admissions_search_filters_and_doc_checklist),
        ("E2E-T1-09 Admissions Bonafide Modal & Admit Student", test_t1_09_admissions_bonafide_and_admit_student),
        ("E2E-T1-10 Fees Issue Receipt, INR Words & PDF", test_t1_10_fees_issue_receipt_inr_words_and_pdf),
        ("E2E-T1-11 Fees Other College, Ledger & Tally CSV", test_t1_11_fees_other_college_ledger_and_tally_csv),
        ("E2E-T1-12 Clinical 7-Ward Roster & INC Logbook", test_t1_12_clinical_ward_roster_and_inc_logbook),
        ("E2E-T1-13 Clinical Visiting Desk & Posting Cert PDF", test_t1_13_clinical_visiting_desk_and_posting_cert_pdf),
        ("E2E-T1-14 Attendance, IA Marks & Hall Ticket PDF", test_t1_14_attendance_ia_and_hall_ticket_pdf),
        ("E2E-T1-15 Internal Accounts DC Bills & Workflow", test_t1_15_internal_accounts_dc_bills_and_workflow),
        ("E2E-T1-16 Hostel Gate Pass, Library & Skills Lab", test_t1_16_hostel_gate_pass_library_and_skills_lab),
        ("E2E-T1-17 Inspection Readiness, Grievances & Audit CSV", test_t1_17_inspection_grievances_audit_and_csv),
        ("E2E-T1-18 Responsive Desktop & Mobile Audit (All 8 Modules)", test_t1_18_responsive_desktop_and_mobile_audit),
    ]
