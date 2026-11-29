async function api(path, method = "GET", body) {
    const headers = { Accept: "application/json" };
    const workspace = document.querySelector(".workspace");
    if (workspace?.dataset?.sessionContext)
        headers["X-Portal-Context"] = workspace.dataset.sessionContext;
    const options = { method, headers, credentials: "same-origin", cache: "no-store" };
    if (method !== "GET") {
        headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body || {});
    }
    const response = await fetch(path, options);
    let result;
    try {
        result = await response.json();
    } catch {
        if (response.ok) throw new Error("The server returned an unexpected response.");
        result = {};
    }
    if (!response.ok) {
        if (workspace && (response.status === 401 || result?.sessionChanged === true))
            location.replace("/portal");
        throw new Error(
            messageText(result?.error) ||
                messageText(result?.message) ||
                (response.status === 429
                    ? "Too many attempts. Try again later."
                    : "The request could not be completed.")
        );
    }
    if (result === null || typeof result !== "object")
        throw new Error("The server returned an unexpected response.");
    if (result.success === false)
        throw new Error(
            messageText(result.error) ||
                messageText(result.message) ||
                "The request could not be completed."
        );
    return result;
}
function messageText(value) {
    return typeof value === "string" ? value : "";
}
function el(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
}
function collect(form) {
    const data = JSON.parse(form.dataset.fixed || "{}");
    for (const [key, value] of new FormData(form)) {
        const field = form.elements.namedItem(key);
        if (value === "" || field.dataset?.navigation !== undefined) continue;
        data[key] =
            field.type === "number" || field.hasAttribute?.("data-number")
                ? Number(value)
                : key === "cidrBlock"
                  ? value.trim()
                  : value;
    }
    if ("confirmPassword" in data) {
        if (data.password !== data.confirmPassword) throw new Error("Passwords do not match.");
        if (new TextEncoder().encode(data.password).length > 72)
            throw new Error("Password must fit within 72 UTF-8 bytes.");
        delete data.confirmPassword;
    }
    const path = form.dataset.path.replace(/:([A-Za-z]+)/g, (_, key) => {
        if (!Number.isSafeInteger(data[key]) || data[key] < 1)
            throw new Error("Select a valid record (positive integer required).");
        const id = data[key];
        delete data[key];
        return id;
    });
    return { path, data };
}
function showError(target, error) {
    target.classList.add("live-error");
    target.textContent = error.message;
}
function showPlan(output, plan) {
    if (plan.status === "unrelated" || plan.status === "clarification") {
        output.replaceChildren(el("p", plan.summary));
        return;
    }

    if (plan.status !== "recommendation") {
        throw new Error("Invalid AI advisor response.");
    }

    output.replaceChildren(el("h2", "Recommendation"), el("p", plan.summary));
    const names = new Map(plan.resources.map((r) => [r.id, r.name]));
    for (const resource of plan.resources) {
        const card = el("article");
        card.className = "panel spaced";
        card.append(
            el("h3", resource.name),
            el("p", resource.type + " · " + resource.region),
            el("p", resource.reason)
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
    output.append(
        el("h3", "Capacity"),
        el(
            "p",
            plan.capacityCheck.feasible
                ? "Capacity is currently available for this plan."
                : "Insufficient capacity for " + plan.capacityCheck.unavailable.join(", ") + "."
        )
    );
    if (plan.warnings.length) {
        output.append(el("h3", "Assumptions and warnings"));
        for (const warning of plan.warnings) output.append(el("p", warning));
    }
}
function navigateAfter(path, message) {
    // Only human-readable success feedback survives navigation.
    try {
        sessionStorage.setItem("portal-notice", message);
    } catch {
        /* Navigation also works with storage disabled. */
    }
    location.assign(path);
}
function verification(form) {
    const tokenFrom = (url) => new URLSearchParams(url).get("token");
    let token = tokenFrom(location.hash.slice(1)) || tokenFrom(location.search);
    history.replaceState(null, "", location.pathname);
    if (!/^[a-f0-9]{64}$/i.test(token || "")) {
        form.replaceChildren(
            el("p", "This verification link is incomplete. Open the link from your email.")
        );
        const link = el("a", "Request a new verification email");
        link.href = "/resend-verification";
        form.append(link);
        return;
    }
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = form.querySelector("button");
        if (button.disabled) return;
        button.disabled = true;
        try {
            await api(form.dataset.path, "POST", { token });
            token = null;
            const heading = el("h1", "Email verified");
            const link = el("a", "Continue to sign in");
            link.href = "/login";
            link.className = "button primary spaced";
            form.closest(".auth-card").replaceChildren(
                el("span", "✓"),
                heading,
                el("p", "Your email address has been verified."),
                link
            );
        } catch (error) {
            showError(form.querySelector(".form-result"), error);
            button.disabled = false;
        }
    });
}
for (const form of document.querySelectorAll(".live-form,.record-form")) {
    if (form.dataset.path === "/api/auth/verify-email") {
        verification(form);
        continue;
    }
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const output = form.querySelector(".form-result"),
            button = event.submitter || form.querySelector("[type=submit]");
        if (form.dataset.busy) return;
        try {
            const { path, data } = collect(form);
            if (button.dataset.preview !== undefined)
                data.dry_run = button.dataset.preview === "true";
            if (
                (form.dataset.confirm ||
                    data.dry_run === false ||
                    (data.status === "inactive" && path.startsWith("/api/hosts/"))) &&
                !confirm(form.dataset.confirm || "Confirm this change?")
            )
                return;
            form.dataset.busy = "true";
            button.disabled = true;
            output.classList.remove("live-error");
            output.textContent = "Working…";
            const result = await api(path, form.dataset.method || "POST", data);
            if (path === "/api/auth/login" || path === "/api/auth/login/2fa") {
                location.assign(result.requires2FA ? "/two-factor" : "/portal");
                return;
            }
            if (path.includes("/ai/")) {
                showPlan(output, result);
                return;
            }
            if (path.endsWith("/pricing/calculate")) {
                if (
                    typeof result.estimated_monthly_price !== "number" ||
                    !Number.isFinite(result.estimated_monthly_price)
                )
                    throw new Error("The server returned an unexpected price estimate.");
                output.textContent =
                    "Estimated monthly cost: $" +
                    Number(result.estimated_monthly_price).toFixed(2) +
                    " USD. " +
                    messageText(result.pricing_policy);
                return;
            }
            if (data.dry_run) {
                if (typeof result.total !== "number" || !Number.isFinite(result.total))
                    throw new Error("The server returned an unexpected invoice estimate.");
                output.textContent =
                    "Estimated invoice total: $" +
                    Number(result.total).toFixed(2) +
                    " USD." +
                    (result.period_complete === false
                        ? " This billing period has not ended; only a preview is available."
                        : "");
                return;
            }
            form.reset();
            if (path === "/api/auth/2fa/confirm")
                document.querySelector("#enrollment")?.replaceChildren();
            if (form.dataset.return) {
                navigateAfter(form.dataset.return, form.dataset.success || "Changes saved.");
                return;
            }
            output.textContent = messageText(result.message) || "Changes saved.";
        } catch (error) {
            showError(output, error);
        } finally {
            delete form.dataset.busy;
            button.disabled = false;
            for (const input of form.querySelectorAll("input[type=password],input[name=code]"))
                input.value = "";
        }
    });
}
document.querySelector("#logout")?.addEventListener("click", async () => {
    try {
        await api("/api/auth/logout", "POST");
        location.assign("/login");
    } catch (error) {
        alert(error.message);
    }
});
