const db = require("../dbconn");
async function customers() {
    return (
        await db.query(
            "SELECT user_id AS id,first_name,last_name,email FROM Users WHERE role='customer' AND email_verified_at IS NOT NULL ORDER BY last_name,first_name,email"
        )
    )[0];
}
async function listRentals() {
    const [rows] = await db.query(`
        SELECT r.resource_type AS kind,
            COALESCE(vm.name, lb.name, storage.name, database_rental.name, app.name) AS name,
            COALESCE(vm.status, lb.status, storage.status, database_rental.status, app.status) AS status,
            COALESCE(vm.hosting_class, host.hosting_class) AS hosting_class,
            g.name AS group_name, g.region, u.email
        FROM ResourceRegistry r
        JOIN ResourceGroups g ON g.group_id = r.group_id
        JOIN Users u ON u.user_id = r.customer_user_id
        LEFT JOIN VirtualMachines vm ON vm.vm_id = r.vm_id
        LEFT JOIN LoadBalancers lb ON lb.lb_id = r.lb_id
        LEFT JOIN StorageVolumes storage ON storage.storage_id = r.storage_id
        LEFT JOIN ManagedDatabases database_rental ON database_rental.database_id = r.database_id
        LEFT JOIN WebApps app ON app.webapp_id = r.webapp_id
        LEFT JOIN HostCapacityAllocations a
            ON (a.resource_id = r.resource_id OR a.vm_id = r.vm_id) AND a.released_at IS NULL
        LEFT JOIN ProviderHosts host ON host.host_id = a.host_id
        WHERE r.status NOT IN ('cancelled', 'deleted')
        ORDER BY name, r.resource_id
    `);
    return rows;
}

module.exports = { customers, listRentals };
