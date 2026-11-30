const invoices = require("../../BLL/finance/invoiceService");
const payments = require("../../BLL/finance/paymentService");
const pricing = require("../../BLL/finance/pricingService");
const earnings = require("../../BLL/finance/providerFinanceService");
const admin = require("../../BLL/finance/dashboardService");
const { catalog } = require("./resources");
const { estimateForm, pricingForm } = require("./livePages");

module.exports = async function financePage(role, key, parts, id) {
    const customer = role === "customer" && key === "billing";
    const administrator = role === "admin" && key === "finance";
    if (customer || administrator) {
        const owner = customer ? id : null;
        if (parts.length === 2 && parts[0] === "invoices" && /^[1-9]\d*$/.test(parts[1])) {
            const invoice = await invoices.getInvoice(Number(parts[1]), owner);
            if (invoice) return { view: "shared/invoice-detail", title: invoice.invoice_number, invoice };
            return;
        }
        if (parts.length) return;
        return {
            view: "shared/billing",
            title: customer ? "Billing & payments" : "Financial management",
            invoices: await invoices.listInvoices(owner),
            payments: await payments.listPayments({ customerId: owner }),
            rates: customer ? await pricing.listPrices() : [],
            customers: administrator ? await admin.customers() : [],
            providers: administrator ? await earnings.getEarnings() : [],
            estimate: estimateForm
        };
    }
    if (parts.length) return;
    if (role === "provider" && key === "earnings")
        return {
            view: "provider/earnings",
            title: "Provider earnings",
            summary: await earnings.getEarningsForProvider(id),
            lines: await earnings.listEarningLines(id)
        };
    if (role !== "admin") return;
    if (key === "overview")
        return {
            view: "admin/overview",
            title: "Platform overview",
            summary: await admin.getDashboard(),
            providers: await earnings.getEarnings()
        };
    if (key === "pricing")
        return {
            view: "admin/pricing-rules",
            title: "Pricing management",
            rates: await pricing.listPrices(),
            form: pricingForm
        };
    if (key === "infrastructure") {
        const labels = new Map(catalog.map(({ kind, label }) => [kind, label]));
        const rentals = (await admin.listRentals()).map(row => ({ ...row, type: labels.get(row.kind) || row.kind }));
        return { view: "admin/infrastructure", title: "Infrastructure", rentals };
    }
};
