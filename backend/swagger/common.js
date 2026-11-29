const integerId = { type: "integer", minimum: 1, maximum: 2147483647 };
const idParameter = { name: "id", in: "path", required: true, schema: integerId };
const resourceQuantity = { type: "number", minimum: 0, multipleOf: 0.0001, maximum: 9999999999.9999 };
const unitPrice = { type: "number", minimum: 0, maximum: 99999999.99, multipleOf: 0.01 };
const cloudClass = { type: "string", enum: ["Economy", "Business", "Critical"] };
const response = (description) => ({ description });
const jsonBody = (schema) => ({ required: true, content: { "application/json": { schema } } });

module.exports = { integerId, idParameter, resourceQuantity, unitPrice, cloudClass, response, jsonBody };
