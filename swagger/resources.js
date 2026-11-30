const { integerId, cloudClass, response } = require("./common");
const errors = {
    400: response("Invalid input"),
    401: response("Not signed in"),
    403: response("Access denied"),
    404: response("Not found"),
    409: response("Dependency or capacity conflict")
};
const region = { type: "string", example: "lebanon", description: "Normalized to a lowercase code of up to 50 letters, digits and hyphens." };
const num = integerId;
const name = { type: "string", minLength: 1, maxLength: 100 };
const cidr = { type: "string", example: "10.0.0.0/24", description: "Aligned IPv4 network address and prefix length. A subnet must fit inside its parent and may not overlap another active subnet." };
const hostFields = {
    name,
    region,
    hostingClass: cloudClass,
    totalCpu: num,
    totalRamGb: num,
    totalDiskGb: num
};
const params = (path) =>
    [...path.matchAll(/\{(\w+)\}/g)].map((m) => ({
        name: m[1],
        in: "path",
        required: true,
        schema: num
    }));
function operation(path, summary, code = 200, fields, required = []) {
    const op = {
        tags: ["Resource Management"],
        summary,
        parameters: params(path),
        responses: { [code]: response("Success"), ...errors }
    };
    if (fields)
        op.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        type: "object",
                        properties: fields,
                        ...(required.length ? { required } : {})
                    }
                }
            }
        };
    return op;
}
const paths = {};
function add(path, label, fields, required) {
    paths[path] = {
        get: operation(path, `List ${label}`),
        post: operation(path, `Create ${label}`, 201, fields, required)
    };
    paths[path + "/{id}"] = {
        get: operation(path + "/{id}", `Get ${label} details`),
        delete: operation(path + "/{id}", `Remove ${label}`)
    };
}
add("/api/hosts", "provider hosts", hostFields, Object.keys(hostFields));
paths["/api/hosts/{id}"].patch = operation(
    "/api/hosts/{id}",
    "Update host capacity or status",
    200,
    {
        name,
        totalCpu: num,
        totalRamGb: num,
        totalDiskGb: num,
        status: { type: "string", enum: ["available", "maintenance", "inactive"] }
    }
);
Object.assign(paths["/api/hosts/{id}"].patch.requestBody.content["application/json"].schema, {
    minProperties: 1, additionalProperties: false
});
add("/api/resource-groups", "resource groups", { name, region }, ["name", "region"]);
add(
    "/api/resource-groups/{groupId}/virtual-networks",
    "virtual networks",
    { name, cidrBlock: cidr },
    ["name", "cidrBlock"]
);
add(
    "/api/resource-groups/{groupId}/virtual-networks/{vnetId}/subnets",
    "subnets",
    { name, cidrBlock: cidr },
    ["name", "cidrBlock"]
);
const compute = { name, hostingClass: hostFields.hostingClass, vcpu: num, ramGb: num, diskGb: num };
const base = "/api/resource-groups/{groupId}";
add(
    base + "/storage/{type}",
    "storage",
    { name, hostingClass: hostFields.hostingClass, sizeGb: num },
    ["name", "hostingClass", "sizeGb"]
);
const storagePath = base + "/storage/{type}";
for (const path of [storagePath, storagePath + "/{id}"])
    for (const op of Object.values(paths[path])) {
        op.description = "The blob and file paths only access their specified storage type. List and detail responses retain the corresponding blob_id or file_id.";
        op.parameters.find((p) => p.name === "type").schema = {
            type: "string",
            enum: ["blob", "file"]
        };
    }
add(
    base + "/databases",
    "managed databases",
    {
        name,
        hostingClass: compute.hostingClass,
        vcpu: num,
        ramGb: num,
        sizeGb: num,
        engine: { type: "string", enum: ["SQL_SERVER", "POSTGRESQL", "MYSQL"] }
    },
    ["name", "hostingClass", "vcpu", "ramGb", "sizeGb", "engine"]
);
add(
    base + "/web-apps",
    "web apps",
    { ...compute, databaseId: { ...num, nullable: true } },
    Object.keys(compute)
);
add(
    base + "/load-balancers",
    "load balancers",
    {
        ...compute,
        vnetId: num,
        algorithm: { type: "string", enum: ["round_robin", "least_connections"] }
    },
    [...Object.keys(compute), "vnetId"]
);
module.exports = paths;
