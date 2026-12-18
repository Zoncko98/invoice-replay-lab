# Row conservation and reconciliation
R4. Every input row must have exactly one disposition: invalid, conflict, replay, review or clean. Check that their counts sum to the raw row count. Reconcile signed amounts per currency over valid rows by disposition. A clean subtotal excludes unresolved items. Never present it as a final payable balance.
If a source row can be edited in place, obtain an immutable export or a versioned event key first. Re-run the entire batch on corrections. Incremental suppression can hide late conflicts.
