(() => {
    const chat = document.querySelector("#advisor-chat");
    const input = chat.querySelector("textarea");
    const send = chat.querySelector("button");
    const status = chat.querySelector('[role="status"]');
    const conversation = document.querySelector("#advisor-conversation");

    function appendInline(target, text) {
        for (const part of text.split(/(\*\*[^*\n]+\*\*)/g)) {
            if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
                target.append(el("strong", part.slice(2, -2)));
            } else {
                target.append(part);
            }
        }
    }

    function formatReply(target, reply) {
        // Also recognize older replies with numbered bold items on the same line.
        const lines = reply.replace(/[^\S\n]+(?=\d+[.)] +\*\*)/g, "\n").split(/\r?\n/);
        let list = null;
        let paragraph = null;
        let lastItem = null;
        for (const line of lines) {
            const text = line.trim();
            if (!text) {
                paragraph = null;
                lastItem = null;
                continue;
            }
            const item = text.match(/^(?:(\d+)[.)]|[-*+])\s+(.+)$/);
            if (item) {
                const tag = item[1] ? "ol" : "ul";
                if (!list || list.localName !== tag) {
                    list = el(tag);
                    if (item[1]) list.start = Number(item[1]);
                    target.append(list);
                }
                lastItem = el("li");
                if (item[1]) lastItem.value = Number(item[1]);
                appendInline(lastItem, item[2]);
                list.append(lastItem);
                paragraph = null;
            } else if (lastItem && /^\s{2,}/.test(line)) {
                lastItem.append(" ");
                appendInline(lastItem, text);
            } else {
                list = null;
                lastItem = null;
                if (!paragraph) {
                    paragraph = el("p");
                    target.append(paragraph);
                } else {
                    paragraph.append(el("br"));
                }
                appendInline(paragraph, text);
            }
        }
    }

    function showPlan(output, plan) {
        const { feasible, unavailable, hasEligibleHosts, requiresHosts } = plan.capacityCheck;
        let availability = requiresHosts === false
            ? "This plan uses no host capacity."
            : "The plan fits the available CPU, RAM, and disk on simulated hosts.";
        if (!feasible) {
            availability = hasEligibleHosts === false
                ? "CortexOps currently has no eligible hosts for this setup."
                : "Insufficient simulated host capacity for " + unavailable.join(", ") + ".";
        }
        output.replaceChildren(el("h2", "Host capacity"), el("p", availability));
        if (plan.rentalOptions?.length) {
            output.append(el("h3", plan.rentalOptions.length === 1 ? "Matching rental option" : "Matching rental options"));
            const choices = el("ul");
            for (const option of plan.rentalOptions) {
                choices.append(el("li", option.region + " · " + option.hostingClass));
            }
            output.append(choices);
        }
        const pricing = plan.pricing;
        if (pricing?.status === "estimated") {
            const amount = new Intl.NumberFormat("en-US", {
                style: "currency", currency: pricing.currency
            }).format(pricing.total);
            const { amount: duration, unit } = pricing.duration;
            const period = duration + " " + (duration === 1 ? unit.slice(0, -1) : unit);
            const assumption = pricing.assumedDuration ? "Assumes " : "Rental duration: ";
            output.append(
                el("h3", "Estimated rental cost"),
                el("p", amount + " USD for " + period + " at current rates."),
                el("p", assumption + period + " of full allocation. Billing month: " + pricing.hoursPerMonth + " hours.")
            );
        } else if (pricing?.status === "unavailable") {
            output.append(el("h3", "Estimated rental cost"), el("p", pricing.reason));
        }
        output.append(el("h2", feasible ? "Recommendation" : "Architecture outline"));
        if (pricing) output.append(el("p", plan.summary));
        const names = new Map(plan.resources.map((r) => [r.id, r.name]));
        for (const resource of plan.resources) {
            const card = el("article");
            card.className = "panel spaced";
            card.append(
                el("h3", resource.name),
                el("p", resource.type + " · " + resource.region)
            );
            const specs = [
                resource.hostingClass,
                resource.vcpu && resource.vcpu + " vCPU",
                resource.ramGb && resource.ramGb + " GB RAM",
                (resource.diskGb || resource.sizeGb) &&
                    (resource.diskGb || resource.sizeGb) + " GB storage"
            ].filter(Boolean);
            if (specs.length) card.append(el("p", specs.join(" · ")));
            if (resource.dependsOn.length)
                card.append(
                    el("p", "Depends on " + resource.dependsOn.map((id) => names.get(id)).join(", "))
                );
            output.append(card);
        }
        if (pricing && plan.warnings.length) {
            output.append(el("h3", "Assumptions and warnings"));
            for (const warning of plan.warnings) output.append(el("p", warning));
        }
    }

    function displayTurn(turn) {
        const row = el("article");
        row.className = "advisor-turn";
        const question = el("div");
        question.className = "advisor-question";
        question.append(el("small", "You"), el("p", turn.prompt));

        const answer = el("div");
        answer.className = "advisor-answer";
        answer.append(el("small", "Advisor"));
        if (turn.plan) {
            const result = el("div");
            showPlan(result, turn.plan);
            answer.append(result);
        } else {
            formatReply(answer, turn.reply);
        }
        row.append(question, answer);
        conversation.append(row);
    }

    async function restore() {
        try {
            const { turns } = await api("/api/advisor/chat");
            for (const turn of turns) displayTurn(turn);
        } catch (error) {
            status.textContent = error.message;
        } finally {
            send.disabled = false;
        }
    }

    chat.addEventListener("submit", async event => {
        event.preventDefault();
        const prompt = input.value.trim();
        if (!prompt || send.disabled) return;
        send.disabled = true;
        input.readOnly = true;
        status.textContent = "Waiting for the advisor…";
        try {
            const turn = await api("/api/advisor/chat", "POST", { prompt });
            displayTurn(turn);
            input.value = "";
            status.textContent = "";
        } catch (error) {
            status.textContent = error.message;
        } finally {
            send.disabled = false;
            input.readOnly = false;
            input.focus();
        }
    });
    restore();
})();
