const { idParameter, integerId, response } = require("./common");
// Billing endpoints for Swagger UI.
module.exports = {
    "/api/billing/invoices": {
        get: {
            tags: ["Billing"],
            summary: "List invoices (Admin)",
            parameters: [
                {
                    name: "customer_id",
                    in: "query",
                    required: false,
                    description: "Filter invoices by customer",
                    schema: integerId
                }
            ],
            responses: {
                200: response("Invoice list"),
                400: response("Invalid customer ID")
            }

        }
    },
    "/api/billing/invoices/{id}": {
        get: {
            tags: ["Billing"],
            summary: "Get invoice details and items (Admin)",
            parameters: [
                idParameter
            ],
            responses: {
                200: response("Invoice details"),
                400: response("Invalid invoice ID"),
                404: response("Invoice not found")
            }
        }
    },
    "/api/billing/invoices/{id}/cancel": {
        patch: {
            tags: ["Billing"],
            summary: "Cancel an unpaid invoice (Admin only)",
            description:
                "Retains the invoice and its line items. Paid and cancelled invoices cannot be cancelled.",
            parameters: [
                idParameter
            ],
            responses: {
                200: response("Invoice cancelled"),
                400: response("Invalid ID"),
                404: response("Invoice not found"),
                409: response("Invoice not eligible for cancellation")
            }
        }
    },
    "/api/billing/usage-invoices": {
        post: {
            tags: ["Billing"],
            summary: "Generate a usage-based invoice (Admin)",
            description:
                "Bills VM compute while running, reserved VM storage until cancellation, and metered non-VM resources. Prices are monthly, so usage is converted to unit-months (720 hours by default). Use dry_run to preview without saving. A preview may total zero, but generation requires a positive total.",
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["customer_id", "billing_period_start", "billing_period_end"],
                            properties: {
                                customer_id: integerId,
                                billing_period_start: {
                                    type: "string",
                                    format: "date",
                                    example: "2026-09-01"
                                },
                                billing_period_end: {
                                    type: "string",
                                    format: "date",
                                    example: "2026-10-01"
                                },
                                dry_run: {
                                    type: "boolean",
                                    default: false
                                }
                            }
                        }
                    }
                }
            },
            responses: {
                200: response("Preview with line items, subtotal, total, period_complete and usage_counted_until. No records are saved."),
                201: response("Invoice generated with item prices, subtotal and total. Total equals the sum of the rounded line totals."),
                400: response("Invalid invoice input"),
                401: response("Not logged in"),
                403: response("Your role may not use this endpoint"),
                409: response("Period not finished, invoice already exists, no payable amount, or required metering or pricing is unavailable")
            }
        }
    }
};
