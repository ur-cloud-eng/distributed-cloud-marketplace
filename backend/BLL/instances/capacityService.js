const dal = require("../../DAL/instances/regionCapacity");
const { regions, regionKey } = require("../../utils/regions");
async function regionOptions(userId) {
    return [...new Set([...regions, ...(await dal.regionsInUse(userId)).map(regionKey)])].sort();
}
async function explain(region, data, connection) {
    const hosts = await dal.available(region, connection);
    return explainHosts(hosts, data);
}
function explainHosts(hosts, data) {
    if (!hosts.length) return "No verified provider host is available in this region.";
    const matching = hosts.filter((host) => host.hosting_class === data.hostingClass);
    if (!matching.length) return "No available host in this region offers the selected hosting class.";
    const short = [
        ["free_cpu", "vcpu", "CPU"],
        ["free_ram_gb", "ramGb", "RAM"],
        ["free_disk_gb", "diskGb", "storage"]
    ]
        .filter(([field, key]) => matching.every((host) => host[field] < data[key]))
        .map(([, , label]) => label);
    return short.length
        ? "Insufficient available " + short.join(" and ") + " in this region and class."
        : "No single host currently has enough CPU, RAM and storage together.";
}
module.exports = { regionOptions, explain, explainHosts };
