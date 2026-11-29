const search = document.getElementById("search");
if (search) {
    let category = "All";
    const filters = document.querySelectorAll("[data-cat]");
    const cards = document.querySelectorAll("#services .tile");
    function filterServices() {
        const query = search.value.trim().toLowerCase();
        let count = 0;
        for (const card of cards) {
            card.hidden =
                !(category === "All" || card.dataset.category === category) ||
                !card.textContent.toLowerCase().includes(query);
            if (!card.hidden) count++;
        }
        document.getElementById("count").textContent =
            count + (count === 1 ? " service available" : " services available");
    }
    for (const button of filters) {
        button.addEventListener("click", () => {
            category = button.dataset.cat;
            for (const item of filters) {
                const selected = item === button;
                item.classList.toggle("active", selected);
                item.setAttribute("aria-pressed", String(selected));
            }
            filterServices();
        });
    }
    search.addEventListener("input", filterServices);
}

const estimate = document.getElementById("public-estimate");
if (estimate) {
    const rateStatus = document.getElementById("rate-status");
    const values = document.getElementById("estimate-values");
    const status = document.getElementById("estimate-status");
    const submit = estimate.querySelector('button[type="submit"]');
    async function request(url, options) {
        const response = await fetch(url, options);
        const data = await response.json();
        if (!response.ok)
            throw new Error(data.error || "Pricing request failed. Please try again.");
        return data;
    }
    async function loadRates() {
        try {
            const rows = await request("/api/public/pricing", { cache: "no-store" });
            if (!Array.isArray(rows)) throw new Error("Unexpected pricing response.");
            const rates = new Map();
            for (const row of rows) {
                if (
                    typeof row.unit_price === "number" &&
                    Number.isFinite(row.unit_price) &&
                    row.unit_price >= 0
                )
                    rates.set(row.cloud_class + ":" + row.resource_type, row.unit_price);
            }
            for (const cell of document.querySelectorAll("[data-rate-class]")) {
                const value = rates.get(cell.dataset.rateClass + ":" + cell.dataset.rateType);
                cell.textContent = value === undefined ? "—" : "$" + value.toFixed(2);
            }
            rateStatus.textContent = rates.size
                ? "Current active resource rates."
                : "No active pricing rules are available.";
        } catch (error) {
            rateStatus.textContent =
                "Current rates are unavailable. Please refresh or try again later.";
        }
    }
    loadRates();
    let revision = 0;
    estimate.addEventListener("input", () => {
        revision++;
        values.hidden = true;
        status.textContent = "Calculate to view your updated estimate.";
    });
    estimate.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!estimate.reportValidity() || submit.disabled) return;
        const current = ++revision;
        const data = {};
        for (const [key, value] of new FormData(estimate))
            data[key] = key === "cloud_class" ? value : Number(value);
        values.hidden = true;
        status.textContent = "Calculating…";
        submit.disabled = true;
        try {
            const result = await request("/api/public/pricing/calculate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data)
            });
            if (current !== revision) return;
            if (
                !Number.isFinite(result.estimated_monthly_price) ||
                !Number.isFinite(result.estimated_hourly_price) ||
                !Number.isFinite(result.hours_per_month) ||
                result.hours_per_month <= 0 ||
                result.currency !== "USD"
            )
                throw new Error("Unexpected estimate response.");
            document.getElementById("monthly-price").textContent =
                "$" + result.estimated_monthly_price.toFixed(2) + " / month";
            document.getElementById("hourly-price").textContent =
                "$" +
                result.estimated_hourly_price.toFixed(8).replace(/0+$/, "").replace(/\.$/, "") +
                " / hour (" +
                result.hours_per_month +
                " hours/month)";
            status.textContent = "Estimated cost for " + data.cloud_class;
            values.hidden = false;
        } catch (error) {
            if (current === revision)
                status.textContent = error.message || "Unable to calculate. Please try again.";
        } finally {
            submit.disabled = false;
        }
    });
}
