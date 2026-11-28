const { response } = require("./common");
// Provider endpoints for Swagger UI.
module.exports = {
    "/api/providers/me/earnings": {
        get: {
            tags: ["Provider"],
            summary: "My earnings (Provider)",
            description:
                "Gross earnings, platform commission, net earnings, and individual earning records.",
            responses: {
                200: response("Returns provider_id, gross_earnings, platform_commission, net_earnings, currency and lines"),
                401: response("Not logged in"),
                403: response("Your role may not use this endpoint")
            }
        }
    }
};
