const { dashboardTotals } = require("../../DAL/finance/dashboard");

async function getDashboard() {
    return { currency: "USD", ...(await dashboardTotals()) };
}

const {customers,machines}=require('../../DAL/finance/adminDirectory');
module.exports = {getDashboard,customers,machines};
