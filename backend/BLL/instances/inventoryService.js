const inventory = require("../../DAL/instances/inventory");
const { assertId } = require("./instanceUtils");

async function list(customerId) {
    assertId(customerId, "customer ID");
    return inventory.list(customerId);
}
module.exports = { list };
