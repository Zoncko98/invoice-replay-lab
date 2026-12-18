# Import replay versus duplicate invoice
R1. Compare rows within one source system and one immutable event ID. Only an exact payload repeat can be suppressed as an import replay. Retain both row numbers in the audit trail. If any payload differs, quarantine the entire event group before calculating totals. Never choose the last row by default.
Example: A/77 for 1200 cents twice contributes 1200. Adding a third A/77 for 1250 moves all three to conflict review, including the first two. B/77 remains independent.
