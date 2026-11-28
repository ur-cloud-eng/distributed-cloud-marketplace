const db = require("../dbconn");

// A fixed number of owner-scoped queries keeps the list and its dependency choices in one snapshot.
async function list(customerId) {
    return db.withReadSnapshot(async (connection) => {
        const select = async (sql) => (await connection.execute(sql, [customerId]))[0];
        const groups =
            await select(`SELECT 'RESOURCE_GROUP' AS kind, group_id AS id, group_id, name, region, status, created_at
            FROM ResourceGroups WHERE customer_user_id=? AND status='active'`);
        const networks =
            await select(`SELECT 'VIRTUAL_NETWORK' AS kind, n.vnet_id AS id, n.group_id, n.name, n.cidr_block, n.status, n.created_at
            FROM VirtualNetworks n JOIN ResourceGroups g USING(group_id)
            WHERE g.customer_user_id=? AND g.status='active' AND n.status='active'`);
        const subnets =
            await select(`SELECT 'SUBNET' AS kind, s.subnet_id AS id, n.group_id, s.vnet_id, s.name, s.cidr_block, s.status, s.created_at
            FROM Subnets s JOIN VirtualNetworks n USING(vnet_id) JOIN ResourceGroups g USING(group_id)
            WHERE g.customer_user_id=? AND g.status='active' AND n.status='active' AND s.status='active'`);
        const rentals = await select(`SELECT r.resource_type AS kind, r.group_id,
            COALESCE(r.vm_id,r.lb_id,r.storage_id,r.database_id,r.webapp_id) AS id,
            COALESCE(v.name,b.name,s.name,d.name,w.name) AS name,
            COALESCE(v.status,b.status,s.status,d.status,w.status) AS status, r.created_at,
            COALESCE(b.vnet_id,sub.vnet_id) AS vnet_id, v.subnet_id, w.database_id,
            h.hosting_class, h.status AS host_status, a.allocated_cpu AS vcpu,
            a.allocated_ram_gb AS ram_gb, a.allocated_disk_gb AS disk_gb,
            v.hourly_price,b.algorithm,r.status AS registry_status
            FROM ResourceRegistry r
            LEFT JOIN VirtualMachines v ON v.vm_id=r.vm_id
            LEFT JOIN Subnets sub ON sub.subnet_id=v.subnet_id
            LEFT JOIN LoadBalancers b ON b.lb_id=r.lb_id
            LEFT JOIN StorageVolumes s ON s.storage_id=r.storage_id
            LEFT JOIN ManagedDatabases d ON d.database_id=r.database_id
            LEFT JOIN WebApps w ON w.webapp_id=r.webapp_id
            LEFT JOIN HostCapacityAllocations a ON (a.resource_id=r.resource_id OR a.vm_id=r.vm_id) AND a.released_at IS NULL
            LEFT JOIN ProviderHosts h ON h.host_id=a.host_id
            WHERE r.customer_user_id=? AND r.status NOT IN ('cancelled','deleted')`);
        return [...groups, ...networks, ...subnets, ...rentals];
    });
}
module.exports = { list };
