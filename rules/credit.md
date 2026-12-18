# Credit memo sign and currency
R3. For this interface amounts arrive as positive integer minor units. Apply a minus sign to a credit memo exactly once. Reject signed inputs, fractions and missing currency. A credit can share a reference with an invoice. Do not offset different currencies. Report separate clean totals by currency, including negative balances, with review counts alongside.
Example: USD invoice 1200 and USD credit 200 yield USD 1000 minor units. A EUR credit 200 stays EUR -200. This example assumes an explicit invoice or credit type.
