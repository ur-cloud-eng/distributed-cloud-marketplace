const dependencyRules = {
    "Resource Group": null,
    "Virtual Network": "Resource Group",
    "Subnet": "Virtual Network",
    "Virtual Machine": "Subnet",
    "Blob Storage": "Resource Group",
    "File Storage": "Resource Group",
    "Load Balancer": "Virtual Network",
    "Managed SQL Server": "Resource Group",
    "Managed PostgreSQL": "Resource Group",
    "Managed MySQL": "Resource Group",
    "Web App": "Resource Group"
};

const databaseTypes = [
    "Managed SQL Server",
    "Managed PostgreSQL",
    "Managed MySQL"
];

function validateRecommendation(proposal) {
    if (!proposal ||
        typeof proposal.summary !== "string" ||
        !proposal.summary.trim() ||
        proposal.summary.length > 4000 ||
        !Array.isArray(proposal.resources) ||
        proposal.resources.length === 0 ||
        proposal.resources.length > 50 ||
        !Array.isArray(proposal.warnings) ||
        proposal.warnings.length > 50 ||
        !proposal.warnings.every(w => typeof w === "string" && w.length <= 500)) {
        throw new Error("Invalid architecture proposal.");
    }

    const resources = new Map();

    for (const resource of proposal.resources) {
        if (!resource ||
            typeof resource.id !== "string" ||
            !resource.id.trim() ||
            resource.id.length > 100 ||
            typeof resource.name !== "string" ||
            !resource.name.trim() ||
            resource.name.length > 100 ||
            typeof resource.reason !== "string" || !resource.reason.trim() || resource.reason.length > 600 ||
            !Array.isArray(resource.dependsOn)) {
            throw new Error("Invalid resource.");
        }

        if (typeof resource.type !== "string" || !Object.hasOwn(dependencyRules, resource.type)) {
            throw new Error("Unsupported resource type.");
        }

        if (resources.has(resource.id)) {
            throw new Error("Duplicate resource ID.");
        }

        resources.set(resource.id, resource);
    }

    const names = new Set();
    for (const resource of proposal.resources) {
        const requiredParent = dependencyRules[resource.type];

        const dependencies = resource.dependsOn.map(id => {
            if (!resources.has(id) || id === resource.id) {
                throw new Error("Invalid dependency.");
            }

            return resources.get(id);
        });

        if (new Set(resource.dependsOn).size !==
            resource.dependsOn.length) {
            throw new Error("Duplicate dependency.");
        }

        const parents = dependencies.filter(
            d => d.type === requiredParent
        );

        if (requiredParent && parents.length !== 1) {
            throw new Error(
                `${resource.name} requires one ${requiredParent}.`
            );
        }

        const key = JSON.stringify([resource.type, parents[0]?.id, resource.name.trim().toLowerCase()]);
        if (names.has(key)) throw new Error("Duplicate resource name within its parent.");
        names.add(key);

        const optional = dependencies.filter(
            d => d.type !== requiredParent
        );

        if (optional.length &&
            (resource.type !== "Web App" || optional.some(d => !databaseTypes.includes(d.type)))) {
            throw new Error("Unsupported dependency.");
        }

        if (resource.type === "Web App") {
            if (optional.length > 1 ||
                optional.some(d =>
                    !d.dependsOn.includes(parents[0].id))) {
                throw new Error("Invalid Web App database.");
            }
        }
    }

    return true;
}

function validateAdvisorResponse(proposal) {
    if (proposal?.status === "recommendation") {
        return validateRecommendation(proposal);
    }

    if (!proposal ||
        !["unrelated", "clarification", "unsupported", "guidance"].includes(proposal.status) ||
        typeof proposal.summary !== "string" ||
        !proposal.summary.trim() ||
        proposal.summary.length > 4000 ||
        !Array.isArray(proposal.resources) ||
        proposal.resources.length !== 0 ||
        !Array.isArray(proposal.warnings) ||
        proposal.warnings.length !== 0) {
        throw new Error("Invalid advisor response.");
    }

    return true;
}

function findResourceGroup(resource, byId) {
    let parent = resource;
    while (parent.type !== "Resource Group") {
        const requiredType = dependencyRules[parent.type];
        parent = parent.dependsOn.map(id => byId.get(id)).find(item => item?.type === requiredType);
        if (!parent) throw new Error("Missing parent resource.");
    }
    return parent;
}

module.exports = { validateRecommendation, validateAdvisorResponse, dependencyRules, findResourceGroup };
