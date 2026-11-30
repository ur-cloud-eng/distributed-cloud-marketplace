const groupRentalRoutes = require("./groupRentalRoutes");
const service = require("../../../BLL/instances/loadBalancerService");

module.exports = groupRentalRoutes(service);
