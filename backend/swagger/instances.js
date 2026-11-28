const { idParameter, cloudClass, response } = require("./common");
// Integrated Developer 1 creation + Developer 2 simulated lifecycle.
const id = idParameter;
const errors = {
    400: response("Invalid input"),
    401: response("Not signed in"),
    403: response("Insufficient role"),
    404: response("Instance not found or does not belong to this customer"),
    409: response("Capacity or state conflict"),
    500: response("Unexpected server/database error")
};
const endpoint = (summary) => ({
    tags: ["Instances"],
    summary,
    parameters: [id],
    responses: { 200: response("Successful operation"), ...errors }
});
module.exports = {
    "/api/instances": {
        get: {
            tags: ["Instances"],
            summary: "List my VMs",
            responses: { 200: response("Customer instances"), ...errors }
        },
        post: {
            tags: ["Instances"],
            summary: "Create VM with automatic compatible host selection",
            description:
                "Calculates and stores a server-side hourly estimate using active pricing rules. Use POST /api/pricing/calculate before creating. The saved hourly_price is an estimate, not a locked invoice rate. Disk billing begins on creation and continues while stopped.",
            requestBody: {
                required: true,
                content: {
                    "application/json": {
                        schema: {
                            type: "object",
                            required: [
                                "name",
                                "subnetId",
                                "hostingClass",
                                "vcpu",
                                "ramGb",
                                "diskGb"
                            ],
                            properties: {
                                name: { type: "string", example: "demo-vm" },
                                subnetId: { type: "integer", example: 1 },
                                hostingClass: cloudClass,
                                vcpu: { type: "integer", minimum: 1, example: 2 },
                                ramGb: { type: "integer", minimum: 1, example: 4 },
                                diskGb: { type: "integer", minimum: 1, example: 40 }
                            }
                        }
                    }
                }
            },
            responses: { 201: response("VM created, host capacity reserved"), ...errors }
        }
    },
    "/api/instances/{id}": {
        get: endpoint("Get VM details and registry state"),
        delete: endpoint(
            "Cancel VM, release host capacity, and close usage intervals"
        )
    },
    "/api/instances/{id}/start": { post: endpoint("Start stopped VM and record VM metered usage") },
    "/api/instances/{id}/stop": {
        post: endpoint("Stop VM and close compute usage (disk remains billable)")
    }
};
