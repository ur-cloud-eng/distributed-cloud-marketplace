const resourceTypes = [
    ["Resource Group", "Organization", "Container for one environment's resources."],
    ["Virtual Network", "Networking", "Private address space for your resources."],
    ["Subnet", "Networking", "Address range inside a virtual network."],
    ["Load Balancer", "Networking", "Simulated load balancer associated with a virtual network."],
    ["Virtual Machine", "Compute", "Simulated server with vCPU, RAM and disk."],
    ["Blob Storage", "Storage", "Unstructured objects such as images and backups."],
    ["File Storage", "Storage", "Shared file system for folders and documents."],
    ["Managed SQL Server", "Databases", "Simulated Microsoft SQL Server database."],
    ["Managed PostgreSQL", "Databases", "Simulated PostgreSQL database."],
    ["Managed MySQL", "Databases", "Simulated MySQL database."],
    ["Web App", "Applications", "Simulated hosted web application."]
].map(([label, category, description]) => ({ label, category, description }));
const field = (name, label, type = "text", options = null, optional = false) => ({
    name,
    label,
    type,
    options,
    optional
});
const n = (name, label, optional = false) => field(name, label, "number", null, optional);
const s = (name, label, options, optional = false) => field(name, label, "select", options, optional);
const t = (name, label, optional = false) => field(name, label, "text", null, optional);
const classes = ["Economy", "Business", "Critical"];
const kinds = ["CPU", "RAM", "Storage", "GPU"];
const cls = s("hostingClass", "Hosting class", classes);
const capacity = [cls, n("vcpu", "vCPU"), n("ramGb", "RAM (GB)"), n("diskGb", "Disk (GB)")];
const group = n("groupId", "Resource group");
const network = n("vnetId", "Virtual network");
const form = (title, path, fields, method = "POST", extra = {}) => ({
    title,
    path,
    fields,
    method,
    ...extra
});
const auth = {
    login: form("Sign in", "/api/auth/login", [
        field("email", "Email", "email"),
        field("password", "Password", "password")
    ]),
    register: form("Create an account", "/api/auth/register", [
        s("role", "Account type", ["customer", "provider"]),
        t("firstName", "First name"),
        t("lastName", "Last name"),
        field("email", "Email", "email"),
        field("password", "Password (12 characters minimum)", "password"),
        field("confirmPassword", "Confirm password", "password")
    ]),
    "verify-email": form("Verify email", "/api/auth/verify-email", []),
    "resend-verification": form("Resend verification", "/api/auth/resend-verification", [
        field("email", "Email", "email")
    ]),
    "two-factor": form("Two-factor authentication", "/api/auth/login/2fa", [
        t("code", "Six-digit authenticator code")
    ])
};
const resourceForms = [
    form("Resource group", "/api/resource-groups", [t("name", "Group name"), t("region", "Region")]),
    form("Virtual network", "/api/resource-groups/:groupId/virtual-networks", [
        group,
        t("name", "Network name"),
        t("cidrBlock", "IPv4 CIDR")
    ]),
    form("Subnet", "/api/resource-groups/:groupId/virtual-networks/:vnetId/subnets", [
        group,
        network,
        t("name", "Subnet name"),
        t("cidrBlock", "IPv4 CIDR")
    ]),
    form("Virtual machine", "/api/instances", [t("name", "VM name"), n("subnetId", "Subnet"), ...capacity]),
    form("Load balancer", "/api/resource-groups/:groupId/load-balancers", [
        group,
        network,
        t("name", "Name"),
        ...capacity,
        s("algorithm", "Algorithm", ["round_robin", "least_connections"])
    ]),
    ...["blob", "file"].map((type) =>
        form(
            type === "blob" ? "Blob storage" : "File storage",
            "/api/resource-groups/:groupId/storage/" + type,
            [group, t("name", "Name"), cls, n("sizeGb", "Size (GB)")]
        )
    ),
    ...[
        ["SQL_SERVER", "Managed SQL Server"],
        ["POSTGRESQL", "Managed PostgreSQL"],
        ["MYSQL", "Managed MySQL"]
    ].map(([engine, label]) =>
        form(
            label,
            "/api/resource-groups/:groupId/databases",
            [
                group,
                t("name", "Database name"),
                cls,
                n("vcpu", "vCPU"),
                n("ramGb", "RAM (GB)"),
                n("sizeGb", "Size (GB)")
            ],
            "POST",
            { fixed: { engine } }
        )
    ),
    form("Web app", "/api/resource-groups/:groupId/web-apps", [
        group,
        t("name", "Name"),
        ...capacity,
        n("databaseId", "Linked database", true)
    ])
];
const hostFields = [
    t("name", "Host name"),
    t("region", "Region"),
    cls,
    n("totalCpu", "Total CPU"),
    n("totalRamGb", "RAM (GB)"),
    n("totalDiskGb", "Disk (GB)")
];
const advisorForm = form("Recommend an architecture", "/api/ai/architecture/recommend", [
    field("requirements", "Project requirements", "textarea")
]);
const estimateForm = form("Estimate monthly price", "/api/pricing/calculate", [
    s("cloud_class", "Hosting class", classes),
    n("cpu_cores", "CPU cores"),
    n("ram_gb", "RAM (GB)"),
    n("storage_gb", "Storage (GB)"),
    n("gpu_units", "GPU units", true)
]);
const pricingForm = form("Create pricing rule", "/api/pricing", [
    s("resource_type", "Resource", kinds),
    s("cloud_class", "Class", classes),
    n("unit_price", "Unit price (USD)")
]);
module.exports = { auth, resourceTypes, resourceForms, hostFields, advisorForm, estimateForm, pricingForm };
