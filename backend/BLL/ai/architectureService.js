const {normalizeRegion} = require('../../utils/regions');
const { getAvailableProviderCapacity } = require("../../DAL/ai/aiDAL");
const { validateAdvisorResponse, findResourceGroup } = require("./recommendationValidator");
const { checkProposalCapacity, findRentalOptions, resourceUsage } = require("./capacityService");
const { askGroq } = require("./groqClient");
const { calculatePrice } = require("../finance/pricingService");
const { HOURS_PER_MONTH, MAX_MONEY } = require("../../utils/constants");
const { HttpError, prorateMoney, sumMoney } = require("../../utils/util");

// Catch explicit performance targets before querying capacity or calling Groq.
const frameRateTarget = /\b(?:at|target(?:ing)?|hit|reach|sustain|maintain)\s+(?:(?:a\s+)?(?:minimum\s+of|least)\s+)?\d+(?:\.\d+)?\s*(?:fps\b|frames\s+per\s+second\b)/i;
const gpuRequirement = /\b(?:I|we)\s+(?:need|require|want)\s+(?:an?\s+|\d+\s+)?(?:GPU\b|graphics card\b)|\bGPU\s+(?:is\s+)?required\b/i;

async function estimatePlan(resources, rentalDuration) {
    const byClass = new Map();
    for (const resource of resources) {
        const usage = resourceUsage(resource);
        if (!usage) continue;
        const totals = byClass.get(resource.hostingClass) || {
            cloud_class: resource.hostingClass, cpu_cores: 0, ram_gb: 0, storage_gb: 0
        };
        totals.cpu_cores += usage.cpu;
        totals.ram_gb += usage.ram;
        totals.storage_gb += usage.disk;
        byClass.set(resource.hostingClass, totals);
    }
    if (!byClass.size) return { status: "not_applicable" };

    const duration = rentalDuration ?? { amount: 1, unit: "months" };
    const unitHours = { hours: 1, days: 24, weeks: 168, months: HOURS_PER_MONTH, years: HOURS_PER_MONTH * 12 };
    const hours = duration.amount * unitHours[duration.unit];
    if (typeof duration.amount !== "number" || !Number.isFinite(hours) || hours < 0.01)
        return { status: "unavailable", reason: "Use a valid rental duration to estimate this plan." };

    try {
        const estimates = await Promise.all([...byClass.values()].map(calculatePrice));
        const monthly = sumMoney(estimates.map(estimate => estimate.estimated_monthly_price));
        const total = prorateMoney(monthly, hours, HOURS_PER_MONTH);
        if (total > MAX_MONEY) throw new RangeError("Estimate exceeds supported range.");
        return {
            status: "estimated", total, currency: "USD", duration,
            assumedDuration: rentalDuration == null, hoursPerMonth: HOURS_PER_MONTH
        };
    } catch (error) {
        const reason = error instanceof HttpError && error.status === 409
            ? error.message
            : "An estimate is unavailable for this plan at the current rates.";
        return { status: "unavailable", reason };
    }
}

async function recommend(requirements, conversation = []) {
    if (typeof requirements !== "string" || !requirements.trim() || requirements.length > 4000) {
        throw new HttpError(400, "Describe your project using 1 to 4,000 characters.");
    }
    if (frameRateTarget.test(requirements) || gpuRequirement.test(requirements)) {
        return {
            status: "unsupported",
            summary: "CortexOps cannot verify GPU capability or frame-rate targets. Simulated hosts track CPU, RAM, and disk only, so there is no resource plan for this requirement."
        };
    }
    const capacity = await getAvailableProviderCapacity();
    const proposal = await askGroq(requirements.trim(), capacity, conversation);
    try {
        validateAdvisorResponse(proposal);

        if (proposal.status === "unrelated") {
            return {
                status: "unrelated",
                summary: "I can only assist with cloud infrastructure and architecture recommendations. Please describe the project you want to host on CortexOps."
            };
        }

        if (proposal.status !== "recommendation") {
            return {
                status: proposal.status,
                summary: proposal.summary
            };
        }
        const byId = new Map(proposal.resources.map(resource => [resource.id, resource]));
        for (const resource of proposal.resources) {
            resource.region = normalizeRegion(findResourceGroup(resource, byId).region);
            const usage = resourceUsage(resource);
            if (!usage) delete resource.hostingClass;
            if (!usage?.cpu) delete resource.vcpu;
            if (!usage?.ram) delete resource.ramGb;
            if (!usage || !usage.cpu || resource.type.startsWith("Managed ")) delete resource.diskGb;
            else delete resource.sizeGb;
            if (!usage) delete resource.sizeGb;
        }
        const originalCheck = checkProposalCapacity(proposal, capacity);
        const options = findRentalOptions(proposal, capacity);
        const selected = originalCheck.feasible ? undefined : options[0];
        const resources = (selected?.resources || proposal.resources).map(resource => ({
            ...resource,
            reason: resource.dependsOn.length
                ? `Depends on ${resource.dependsOn.map(id => byId.get(id).name).join(", ")}.`
                : "Organizes the resources in this group."
        }));
        const counts = new Map();
        for (const { type } of resources) counts.set(type, (counts.get(type) || 0) + 1);
        const summary = "Plan resources: " + [...counts].map(([type, count]) => count + " × " + type).join(", ") + ".";
        return {
            status: proposal.status,
            summary,
            resources,
            warnings: resources.some(resourceUsage)
                ? ["Review the proposed sizes against your workload before renting."]
                : [],
            pricing: await estimatePlan(resources, proposal.rentalDuration),
            capacityCheck: {
                ...(selected?.capacityCheck || originalCheck),
                requiresHosts: resources.some(resourceUsage),
                hasEligibleHosts: capacity.length > 0
            },
            rentalOptions: options.map(({ region, hostingClass }) => ({ region, hostingClass }))
        };
    } catch {
        throw new HttpError(502, "The AI returned an invalid resource plan. Please try again.");
    }
}

module.exports = { recommend };
