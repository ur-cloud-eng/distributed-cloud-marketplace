const {normalizeRegion} = require('../../utils/regions');
const { getAvailableProviderCapacity } = require("../../DAL/ai/aiDAL");
const { validateAdvisorResponse, findResourceGroup } = require("./recommendationValidator");
const { checkProposalCapacity } = require("./capacityService");
const { askGemini } = require("./geminiClient");
const { HttpError } = require("../../utils/util");

async function recommend(requirements) {
    if (typeof requirements !== "string" || !requirements.trim() || requirements.length > 4000) {
        throw new HttpError(400, "Describe your project using 1 to 4,000 characters.");
    }
    const capacity = await getAvailableProviderCapacity();
    const proposal = await askGemini(requirements.trim(), capacity);
    try {
        validateAdvisorResponse(proposal);

        if (proposal.status === "unrelated") {
            return {
                status: "unrelated",
                summary: "I can only assist with cloud infrastructure and architecture recommendations. Please describe the project you want to host on CortexOps."
            };
        }

        if (proposal.status === "clarification") {
            return {
                status: "clarification",
                summary: proposal.summary
            };
        }
        const byId = new Map(proposal.resources.map(resource => [resource.id, resource]));
        for (const resource of proposal.resources)
            resource.region = normalizeRegion(findResourceGroup(resource, byId).region);
        return {
            status: proposal.status, summary: proposal.summary, resources: proposal.resources, warnings: proposal.warnings,
            capacityCheck: checkProposalCapacity(proposal, capacity)
        };
    } catch {
        throw new HttpError(502, "The AI returned an invalid resource plan. Please try again.");
    }
}

module.exports = { recommend };
