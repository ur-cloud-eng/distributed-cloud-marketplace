const groupRentalRoutes = require("./groupRentalRoutes");
const service = require("../../../BLL/instances/databaseService");

module.exports = groupRentalRoutes(service);
