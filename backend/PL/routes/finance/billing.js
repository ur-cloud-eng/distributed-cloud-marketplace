const { handle } = require("../../middleware/access");
const express = require("express");
const { HttpError, isDate, positiveInteger } = require("../../../utils/util");
const { bad, optionalId } = require("../../../utils/helpers");
const billing = require("../../../BLL/finance/invoiceService");
const usageBilling = require("../../../BLL/finance/usageBillingService");

const router = express.Router();

const validPeriod = (start, end) => isDate(start) && isDate(end) && end > start;

// Create usage-based invoice or preview
router.post(
    "/usage-invoices",
    handle(async (req, res) => {
        const {
            customer_id,
            billing_period_start: start,
            billing_period_end: end,
            dry_run
        } = req.body;
        const customerId = positiveInteger(customer_id);

        if (!customerId || !validPeriod(start, end))
            throw bad(
                "Provide a valid customer ID and a billing period with the end after the start."
            );

        const input = {
            customerId,
            periodStart: start,
            periodEnd: end
        };

        if (dry_run !== undefined && typeof dry_run !== "boolean")
            throw bad("dry_run must be a boolean.");

        if (dry_run === true) return res.json(await usageBilling.previewUsageInvoice(input));

        const invoice = await usageBilling.generateUsageInvoice(input);

        res.status(201).json({ message: "Usage-based simulated invoice generated", ...invoice });
    }, "Could not generate usage invoice.")
);

// List invoices
router.get(
    "/invoices",
    handle(async (req, res) => {
        res.json(await billing.listInvoices(optionalId(req.query.customer_id, "customer_id")));
    }, "Could not load invoices.")
);

// Get invoice details
router.get(
    "/invoices/:id",
    handle(async (req, res) => {
        const id = positiveInteger(req.params.id);
        if (!id) throw bad("Invalid invoice ID.");

        const invoice = await billing.getInvoice(id);
        if (!invoice) throw new HttpError(404, { error: "Invoice not found." });

        res.json(invoice);
    }, "Could not load invoice details.")
);

// Admin cancellation retains the record for financial history.
router.patch(
    "/invoices/:id/cancel",
    handle(async (req, res) => {
        const id = positiveInteger(req.params.id);
        if (!id) throw bad("Invalid invoice ID.");
        res.json(await billing.cancelInvoice(id));
    }, "Could not cancel invoice.")
);

module.exports = router;
