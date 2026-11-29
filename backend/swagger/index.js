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

const responseModels = require('./responseModels');
const spec = {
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
    components: { schemas: {...schemas,...responseModels.schemas}, securitySchemes },
    security
};

for (const [path, operations] of Object.entries(spec.paths)) {
    for (const [method, operation] of Object.entries(operations)) {
        const authenticated = (operation.security ?? security).length > 0;
        if (authenticated) operation.responses[401] ??= response("Sign in required");
        if (authenticated && !path.startsWith('/api/auth/')) operation.responses[403] ??= response("Access denied");
        if (method !== 'get') {
            operation.responses[400] ??= response('Invalid request body');
            operation.responses[403] ??= response('Cross-origin change rejected');
            operation.responses[409] ??= response('Stale portal session or conflicting state');
            operation.responses[413] ??= response('Request body exceeds the JSON size limit');
            operation.responses[415] ??= response('JSON content required');
        }
        for (const [code, result] of Object.entries(operation.responses)) {
            if (code.startsWith('2')) {
                const model=responseModels.success[method.toUpperCase()+' '+path+' '+code];
                result.content ??= {'application/json':{schema:model}};
            } else if (code === '429' && path.startsWith('/api/auth/')) {
                result.content ??= {'text/html':{schema:{type:'string'}}};
            } else {
                result.content ??= {'application/json':{schema:{type:'object',properties:{
                    error:{type:'string'},message:{type:'string'}
                }}}};
            }
        }
    }
}
module.exports = spec;
