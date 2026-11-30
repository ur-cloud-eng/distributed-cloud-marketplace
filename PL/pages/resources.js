const { resourceTypes, resourceForms } = require("./livePages");
const kinds = [
    "RESOURCE_GROUP",
    "VIRTUAL_NETWORK",
    "SUBNET",
    "LOAD_BALANCER",
    "VIRTUAL_MACHINE",
    "BLOB_STORAGE",
    "FILE_STORAGE",
    "SQL_SERVER",
    "POSTGRESQL",
    "MYSQL",
    "WEB_APP"
];
const catalog = resourceTypes.map((entry, index) => {
    const form = resourceForms.find((item) => item.title.toLowerCase() === entry.label.toLowerCase());
    const parentFields = { subnetId: "Subnet", vnetId: "Virtual network", groupId: "Resource group" };
    const parentKey = Object.keys(parentFields).find((key) =>
        form.fields.some((field) => field.name === key)
    );
    return {
        ...entry,
        prerequisite: parentFields[parentKey] || "None",
        kind: kinds[index],
        slug: entry.label.toLowerCase().replaceAll(" ", "-"),
        form
    };
});

function present(rows) {
    const index = new Map(rows.map((row) => [row.kind + "/" + row.id, row]));
    const find = (kind, id) => index.get(kind + "/" + id);
    const databases = new Map(
        rows
            .filter((item) => ["SQL_SERVER", "POSTGRESQL", "MYSQL"].includes(item.kind))
            .map((item) => [item.id, item])
    );
    return rows
        .map((row) => {
            const type = catalog.find((item) => item.kind === row.kind);
            const group = find("RESOURCE_GROUP", row.group_id);
            const network = find("VIRTUAL_NETWORK", row.vnet_id);
            const subnet = find("SUBNET", row.subnet_id);
            const database = databases.get(row.database_id);
            const api =
                type.form.path.replace(":groupId", row.group_id).replace(":vnetId", row.vnet_id) +
                "/" +
                row.id;
            return {
                ...row,
                type,
                api,
                href: "/portal/customer/resources/" + type.slug + "/" + row.id,
                group: group.name,
                region: group.region,
                network: network?.name,
                subnet: subnet?.name,
                database: database?.name
            };
        })
        .sort((a, b) => a.name.localeCompare(b.name) || a.type.label.localeCompare(b.type.label));
}
module.exports = { catalog, present };
