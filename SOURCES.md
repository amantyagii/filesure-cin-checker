# Sources and validation decisions

## Primary references

1. MCA, [Company metadata documentation](https://www.mcacdm.nic.in/docs/metadata.pdf), first page.
   Supports the six CIN field boundaries and the L/U listing code.
2. FIU-IND, [FINGate 2.0 Reports manual](https://fiuindia.gov.in/pdfs/quicklinks/User_Manual_Reports_FINGate_Portal.pdf), p. 70.
   Supports the character classes and most ownership codes.
3. Government of India, [Annual Survey of Industries instruction manual 2015–16](https://delhiplanning.delhi.gov.in/sites/default/files/Planning/asi_instruction_manual_2015-16.pdf), section 3.3.3.
   Supports the CIN structure and ownership codes, including ULT. It describes
   FLC as a public limited foreign company incorporated in India, whereas
   the FIU manual calls it a financial lease company as public limited.
   The implementation returns an ambiguous classification and review warning
   instead of choosing one of these incompatible definitions.
4. MCA, [Revised filing steps and FAQs of LLP Form 3](https://www.mca.gov.in/content/mca/global/hi/help-faq/faqs/e-filing2/revised-filing-steps-faqs-of-form-3-llp.html).
   Includes an example in the three-letter, hyphen, four-digit form. This
   implementation checks that pattern only, not allocated series or ranges.
5. [NCLT order](https://nclt.gov.in/gen_pdf.php?filepath=%2FEfile_Document%2Fncltdoc%2F0710102046852022%2F04%2FOrder-Challenge%2F04_order-Challange_004_172260106283218492666acce66c529b.pdf), p. 2.
   An actual government-published document contains an OPC CIN and identifies
   it as a One Person Company.
6. MCA, [June 2014 newsletter](https://www.mca.gov.in/Ministry/pdf/Monthly_Newsletter_June_2014.pdf).
   Documents the change of CIN state segment from AP to TG for Telangana.
7. MCA, [Quarterly corporate sector report, April–June 2024](https://www.mca.gov.in/bin/dms/getdocument?mds=ufb472J7Xw4%252BNuStNOdCTQ%253D%253D&type=open), Table 13.
   Official state report abbreviations are useful context but not an authoritative
   list of CIN tokens. In particular the report uses TS while MCA's Telangana
   CIN notice uses TG. Do not automatically treat report abbreviations as CIN
   codes.

## State map supplements (starter dictionary)

- [CS Pratik K Shah, CIN state codes guide](https://learn.cspratik.com/docs/other-resources/state-codes-cin-format/), part 3. Secondary CIN-specific mapping for most state codes; not an official comprehensive MCA registry. CG is included provisionally based on this guide.
- [Iskcon Strips compliance letter](https://iskconstrips.com/DOC/April%20to%20Septrmber-2023.pdf), first page: company letterhead shows CT and a Chhattisgarh address.
- [West Bengal RERA company record](https://rera.wb.gov.in/agent_info.php?agtcode=19522000000039): example of OR for Odisha.
- [Sindhu Infrastructure Development Corporation, Ladakh order](https://cdnbbsr.s3waas.gov.in/s395192c98732387165bf8e396c0f2dad2/uploads/2026/10/202610291816992114.pdf): example of LH for Ladakh.
- For legacy codes, future changes, and any unmapped token, consult MCA records.
  The two-letter code check is separate from recognition in this local map.

## Registration verification

Official lookup portal: [MCA](https://www.mca.gov.in/).
No network lookup is implemented or simulated. The validator reports structure
and decodable information, not actual existence, active status or live records.

## Rule provenance

The character classes and fields come from the documents above. Case/whitespace
normalisation, diagnostic heuristics, non-zero/current year plausibility, batch
handling, duplicate warnings, and unknown-code review are local product decisions.
They should not be represented as MCA-enforced rules.
