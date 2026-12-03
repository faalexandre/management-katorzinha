# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary user has not yet been specified.

## Product Purpose

Katorzinha is intended to help manage the sale of dehydrated products, including products, sales, expenses, customer debts, reports, and printable tickets.

## Positioning

No distinct positioning has been established.

## Operating Context

The requested dashboard should give an overview of sales activity and provide navigation to products, sales, expenses, customer debts, reports, and ticket printing.

## Capabilities and Constraints

- Manage products with a category, description, sale price, and optional compressed photo.
- Record multi-item sales with optional customer details, full or partial payments, and a sale date.
- Track unpaid sale balances and standalone customer debts, including later payments.
- Review monthly sales, collections, expenses, and balances; set a monthly expense budget.
- Prepare simple non-fiscal tickets for registered sales.
- Business records are stored in this browser's localStorage. They are not synchronized across devices and have no server backup.
- Inventory and stock levels are intentionally out of scope.

## Brand Commitments

- Product name: Katorzinha.
- The user supplied an LMS dashboard screenshot as structural inspiration, not as a requirement to copy its brand or content.

## Evidence on Hand

- Existing expense and budget UI and localStorage context in `src/`.
- User-provided dashboard reference image in the conversation; it is a visual reference, not business data.

## Product Principles

- Keep saved records available across page reloads and clearly surface storage failures.
- Keep sale line-item names and prices as snapshots so catalog changes do not rewrite sale history.
- Require a customer name when a sale has an unpaid balance, so receivables remain attributable.
- Label printed tickets clearly as non-fiscal documents.
- Make the requested business areas easy to find from every page.
