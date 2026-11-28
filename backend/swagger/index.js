const { response } = require("./common");
// Central Swagger configuration. Endpoints are grouped by feature.
const system = require("./system");
const auth = require("./auth");
const pricing = require("./pricing");
const billing = require("./billing");
const finance = require("./finance");
const customer = require("./customer");
const provider = require("./provider");
const notifications = require("./notifications");
const admin = require("./admin");
const instances = require("./instances");
const resources = require("./resources");
const schemas = require("./schemas");
const { securitySchemes, security } = require("./security");

function adminOperation(operation, overrides = {}) {
    return {
        ...operation,
        ...overrides,
        responses: {
            ...operation.responses,
            403: response("Administrator role required")
        }
    };
}

module.exports = {
    openapi: "3.0.0",
    info: {
        title: "Cloud Marketplace API",
        version: "1.0.0",
        description:
            "Marketplace APIs secured with session authentication. Admin bills actual resource usage through /api/billing/usage-invoices. No real money is transferred."
    },
    servers: [
        {
            url: "/"
        }
    ],
    tags: [
        { name: "Resource Management" },
        { name: "Authentication" },
        {
            name: "System"
        },
        {
            name: "Pricing"
        },
        {
            name: "Billing"
        },
        {
            name: "Finance"
        },
        {
            name: "Customer"
        },
        {
            name: "Provider"
        },
        {
            name: "Notifications"
        },
        {
            name: "Admin"
        },
        {
            name: "Instances"
        }
    ],
    paths: {
        ...auth,
        "/api/ai/architecture/recommend": {
            post: {
                tags: ["Customer"], summary: "Recommend cloud resources for a project", security,
                requestBody: { required: true, content: { "application/json": { schema: {
                    type: "object", required: ["requirements"], properties: {
                        requirements: { type: "string", minLength: 10, maxLength: 4000 }
                    }
                } } } },
                responses: { 200: response("Suggested resources, reasons, warnings and advisory capacity check"),
                    400: response("Invalid project requirements"),
                    401: response("Sign in required"), 403: response("Customer role required"),
                    415: response("JSON content is required"), 429: response("Request limit reached"),
                    502: response("Invalid response from the AI advisor"),
                    503: response("Advisor unavailable"), 504: response("Advisor timed out") }
            }
        },
        ...system,
        ...pricing,
        ...billing,
        ...finance,
        ...customer,
        ...provider,
        ...notifications,
        ...admin,
        ...instances,
        ...resources,
        "/api/finance/notifications": {
            get: adminOperation(notifications["/api/notifications"].get, response("Requires an administrator session. Lists only the signed-in administrator’s inbox."))
        },
        "/api/finance/notifications/{id}/read": {
            patch: adminOperation(notifications["/api/notifications/{id}/read"].patch, response("Requires an administrator session. Marks a notification in the signed-in administrator’s inbox as read."))
        }
    },
    components: { schemas, securitySchemes },
    security
};
