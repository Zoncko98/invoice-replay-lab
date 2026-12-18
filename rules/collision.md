# Supplier collision across distinct events
R2. After replay checks, group by supplier ID, document type, invoice reference and currency. Distinct event IDs with the same business key require review even if amounts agree. Keep every candidate outside the clean subtotal until source documents resolve the collision. Never infer a duplicate from amount and date alone.
Example: vendor V1 and V2 may both issue invoice 007. V1 references 007 and 7 stay distinct. Read identifiers as text, preserving case, punctuation and leading zeros. Reject missing identifiers before grouping.
