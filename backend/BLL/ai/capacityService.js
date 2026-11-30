const {regionKey} = require('../../utils/regions');
const { CLOUD_CLASSES } = require("../../utils/constants");

function positiveSize(value) {
    if (!Number.isSafeInteger(value) || value <= 0 || value > 2147483647) {
        throw new Error("Invalid resource size.");
    }
    return value;
}

function resourceUsage(resource) {
    if (["Resource Group", "Virtual Network", "Subnet"].includes(resource.type)) return null;
    const storage = resource.type === "Blob Storage" || resource.type === "File Storage";
    const cpu = storage ? 0 : positiveSize(resource.vcpu);
    const ram = storage ? 0 : positiveSize(resource.ramGb);
    const disk = positiveSize(storage || resource.type.startsWith("Managed ") ? resource.sizeGb : resource.diskGb);
    if (!CLOUD_CLASSES.includes(resource.hostingClass)) {
        throw new Error("Invalid hosting class.");
    }
    return { cpu, ram, disk };
}

// The planner validates dependencies and normalizes each resource to its group region.
function checkProposalCapacity(proposal, capacity) {
    const hosts = capacity.map(host => ({ ...host }));
    const unavailable = [];
    for (const resource of proposal.resources) {
        const usage = resourceUsage(resource);
        if (!usage) continue;
        const { cpu, ram, disk } = usage;
        const host = hosts.find(h => regionKey(h.region) === resource.region && h.hosting_class === resource.hostingClass &&
            h.free_cpu >= cpu && h.free_ram_gb >= ram && h.free_disk_gb >= disk);
        if (host) {
            host.free_cpu -= cpu;
            host.free_ram_gb -= ram;
            host.free_disk_gb -= disk;
        } else {
            unavailable.push(resource.name);
        }
    }
    return { feasible: unavailable.length === 0, unavailable };
}

// Compare region and class choices for plans that use one region and one hosting class.
function findRentalOptions(proposal, capacity) {
    const groups = proposal.resources.filter(resource => resource.type === "Resource Group");
    const hosted = proposal.resources.filter(resource => resource.hostingClass);
    const regions = new Set(groups.map(group => regionKey(group.region)));
    const classes = new Set(hosted.map(resource => resource.hostingClass));
    if (regions.size !== 1 || classes.size !== 1) return [];

    const [region] = regions;
    const [hostingClass] = classes;
    const options = [];
    const checked = new Set();
    for (const host of capacity) {
        const candidateRegion = regionKey(host.region);
        const candidateClass = host.hosting_class;
        if (candidateRegion !== region && proposal.flexibleRegion !== true) continue;
        if (candidateClass !== hostingClass && proposal.flexibleHostingClass !== true) continue;

        const key = JSON.stringify([candidateRegion, candidateClass]);
        if (checked.has(key)) continue;
        checked.add(key);
        const resources = proposal.resources.map(resource => ({
            ...resource,
            region: candidateRegion,
            ...(resource.hostingClass ? { hostingClass: candidateClass } : {})
        }));
        const capacityCheck = checkProposalCapacity({ resources }, capacity);
        if (capacityCheck.feasible) {
            options.push({ region: candidateRegion, hostingClass: candidateClass, resources, capacityCheck });
        }
    }
    return options;
}

module.exports = { checkProposalCapacity, findRentalOptions, resourceUsage };
