const { dashboardTotals } = require("../../DAL/finance/dashboard");

async function getDashboard() {
    return { currency: "USD", ...(await dashboardTotals()) };
}

const { customers, listRentals } = require('../../DAL/finance/adminDirectory');
module.exports = { getDashboard, customers, listRentals };
