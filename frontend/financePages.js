const invoices = require("../backend/BLL/finance/invoiceService");
const payments = require("../backend/BLL/finance/paymentService");
const pricing = require("../backend/BLL/finance/pricingService");
const earnings = require("../backend/BLL/finance/providerFinanceService");
const admin = require("../backend/BLL/finance/dashboardService");
const { estimateForm, pricingForm } = require("./livePages");

module.exports = async function financePage(role, key, parts, id) {
    const customer = role === "customer" && key === "billing";
    const administrator = role === "admin" && key === "finance";
    if (customer || administrator) {
        const owner = customer ? id : null;
        if (parts.length === 2 && parts[0] === "invoices" && /^[1-9]\d*$/.test(parts[1])) {
            const invoice = await invoices.getInvoice(Number(parts[1]), owner);
            if (invoice) return { view: "invoice", title: invoice.invoice_number, invoice };
            return;
        }
        if (parts.length) return;
        return {
            view: "billing",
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
            view: "earnings",
            title: "Provider earnings",
            summary: await earnings.getEarningsForProvider(id),
            lines: await earnings.listEarningLines(id)
        };
    if (role !== "admin") return;
    if (key === "overview")
        return {
            view: "dashboard",
            title: "Platform overview",
            summary: await admin.getDashboard(),
            providers: await earnings.getEarnings()
        };
    if (key === "pricing")
        return {
            view: "pricing",
            title: "Pricing management",
            rates: await pricing.listPrices(),
            form: pricingForm
        };
    if (key === "infrastructure")
        return { view: "infrastructure", title: "Infrastructure", machines: await admin.machines() };
};
