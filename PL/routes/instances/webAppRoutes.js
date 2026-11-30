const groupRentalRoutes = require("./groupRentalRoutes");
const service = require("../../../BLL/instances/webAppService");

module.exports = groupRentalRoutes(service);
