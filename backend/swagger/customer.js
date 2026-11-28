const { idParameter, integerId, response } = require("./common");
// Customer endpoints for Swagger UI.
module.exports = {
    "/api/customers/me/invoices": {
        get: {
            tags: ["Customer"],
            summary: "My invoices (Customer)",
            responses: {
                200: response("Invoices of the logged-in customer"),
                401: response("Not logged in"),
                403: response("Your role may not use this endpoint")
            }
        }
    },
    "/api/customers/me/invoices/{id}": {
        get: {
            tags: ["Customer"],
            summary: "One of my invoices with line items (Customer)",
            parameters: [
                idParameter
            ],
            responses: {
                200: response("Invoice and items"),
                401: response("Not logged in"),
                403: response("Your role may not use this endpoint"),
                404: response("Not found (or not yours)")
            }
        }
    },
    "/api/customers/me/payments": {
        get: {
            tags: ["Customer"],
            summary: "My payments (Customer)",
            responses: {
                200: response("Payments for my invoices"),
                401: response("Not logged in"),
                403: response("Your role may not use this endpoint")
            }
        },
        post: {
            tags: ["Customer"],
            summary: "Pay one of my unpaid invoices (simulated)",
            description:
                "Only the authenticated customer may pay their own unpaid invoice. Automatically records the payment, changes invoice to Paid, and allocates provider earnings. Requires provider-linked invoice items.",
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["invoice_id"],
                            properties: { invoice_id: integerId }
                        }
                    }
                }
            },
            responses: {
                201: response("One simulated payment succeeded. Returns amount, payment reference, commission rate, and provider earnings."),
                400: response("Invalid invoice ID, a nonpositive total, or missing provider attribution"),
                404: response("Invoice not found for this customer"),
                409: response("Invoice already paid or cancelled")
            }
        }
    }
};
