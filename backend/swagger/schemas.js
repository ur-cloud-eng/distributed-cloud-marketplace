const { unitPrice, resourceQuantity, cloudClass } = require("./common");
// Shared OpenAPI request/response schemas.
module.exports = {
    PricingRule: {
        type: "object",
        required: ["resource_type", "cloud_class", "unit_price"],
        properties: {
            resource_type: {
                type: "string",
                enum: ["CPU", "RAM", "Storage", "GPU"]
            },
            cloud_class: cloudClass,
            unit_price: unitPrice
        }
    },
    CalculatePrice: {
        type: "object",
        required: ["cloud_class", "cpu_cores", "ram_gb", "storage_gb"],
        properties: {
            cloud_class: cloudClass,
            cpu_cores: resourceQuantity,
            ram_gb: resourceQuantity,
            storage_gb: resourceQuantity,
            gpu_units: {
                type: "number",
                minimum: 0,
                multipleOf: 0.0001,
                maximum: 9999999999.9999,
                default: 0
            }
        }
    }
};
