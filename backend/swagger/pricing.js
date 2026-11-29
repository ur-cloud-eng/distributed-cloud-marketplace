const { idParameter, unitPrice, response, jsonBody } = require("./common");
// Pricing endpoints for Swagger UI.
module.exports = {
    "/api/public/pricing": {
        get: {
            tags: ["Pricing"], security: [], summary: "List public active resource rates",
            responses: { 200: response("Active resource rates"), 429: response("Too many requests"), 503: response("Database unavailable") }
        }
    },
    "/api/public/pricing/calculate": {
        post: {
            tags: ["Pricing"], security: [], summary: "Calculate a public resource estimate",
            requestBody: jsonBody({ $ref: "#/components/schemas/CalculatePrice" }),
            responses: { 200: response("Calculated estimate"), 400: response("Invalid input"), 409: response("Missing or invalid rate"), 429: response("Too many requests"), 503: response("Database unavailable") }
        }
    },
    "/api/pricing": {
        get: {
            tags: ["Pricing"],
            summary: "List pricing rules",
            responses: {
                200: response("Pricing rules")
            }
        },
        post: {
            tags: ["Pricing"],
            summary: "Create or reactivate a pricing rule (Admin)",
            requestBody: jsonBody({ $ref: "#/components/schemas/PricingRule" }),
            responses: {
                201: response("Rule created"),
                400: response("Invalid input"),
                409: response("Resource and class combination already exists")
            }
        }
    },
    "/api/pricing/calculate": {
        post: {
            tags: ["Pricing"],
            summary: "Calculate monthly and hourly resource price estimates",
            description:
                "Estimates full allocation at active monthly rates. Invoices use actual metered usage and rates active at invoice generation. Stored invoice line prices are unaffected by later price changes. Only positive quantities require active pricing rules. Unused categories contribute zero, and missing rates are omitted from unit_prices.",
            requestBody: jsonBody({ $ref: "#/components/schemas/CalculatePrice" }),
            responses: {
                200: response("Calculated estimate with estimated_monthly_price, estimated_hourly_price, hours_per_month, currency and price_breakdown"),
                400: response("Invalid input"),
                409: response("Pricing rule missing or invalid for a requested resource")
            }
        }
    },
    "/api/pricing/{id}": {
        delete: {
            tags: ["Pricing"],
            summary: "Retire an active pricing rule (Admin)",
            parameters: [
                idParameter
            ],
            responses: {
                200: response("Rule deactivated"),
                404: response("Active rule not found")
            }
        },
        put: {
            tags: ["Pricing"],
            summary: "Update a pricing rule (Admin)",
            parameters: [
                idParameter
            ],
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: ["unit_price"],
                            properties: {
                                unit_price: unitPrice
                            }
                        }
                    }
                }
            },
            responses: {
                200: response("Price updated"),
                400: response("Invalid input"),
                404: response("Rule not found")
            }
        }
    }
};
