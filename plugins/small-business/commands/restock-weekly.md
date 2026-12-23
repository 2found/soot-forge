---
description: Restock check - what is running out before the supplier can deliver, what is slow, and a draft order, on Thursday
soot:
  repeat: "0 9 * * 4"
  product: optional
---
Load the stock-plan skill and tell the person what to reorder this week: items out or running out before the lead time, slow and dead stock, the quantity for each reorder and a draft order per supplier. Use the sales and stock files and the saved column maps in the business record; if the history is shorter than 14 days or the stock list is missing, say so instead of guessing. Draft only; order, message and pay nothing. At most 15 lines.
