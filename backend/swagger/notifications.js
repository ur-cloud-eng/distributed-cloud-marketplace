const { idParameter, response } = require("./common");
// Notifications endpoints for Swagger UI.
module.exports = {
    "/api/notifications": {
        get: {
            tags: ["Notifications"],
            summary: "List my notifications",
            description:
                "Includes invoice creation and cancellation, successful payments, and provider earnings for the signed-in user.",
            parameters: [
                {
                    name: "unread_only",
                    in: "query",
                    schema: { type: "boolean", default: false }
                }
            ],
            responses: {
                200: response("Billing notifications for your inbox"),
                401: response("Not logged in"),
                400: response("Invalid unread_only flag or unsupported recipient filter")
            }
        }
    },
    "/api/notifications/{id}/read": {
        patch: {
            tags: ["Notifications"],
            summary: "Mark a notification in my inbox as read",
            parameters: [
                idParameter
            ],
            responses: {
                200: response("Returns the notification id and is_read set to true"),
                400: response("Invalid notification ID or unsupported recipient filter"),
                401: response("Not logged in"),
                404: response("Not found (or not yours)")
            }
        }
    }
};
