// Schemas for the JSON returned by the application, including role-specific invoice views.
const text = { type: "string" },
    number = { type: "number" },
    integer = { type: "integer" },
    bool = { type: "boolean" };
const object = (properties, required = Object.keys(properties)) =>
    required.length ? { type: "object", properties, required } : { type: "object", properties };
const array = (items) => ({ type: "array", items });
const ref = (name) => ({ $ref: "#/components/schemas/" + name });
const volumeProperties = object({
    group_id: integer,
    name: text,
    size_gb: number,
    status: text,
    created_at: text,
    resource_id: integer,
    resource_type: text,
    resource_status: text,
    host_id: integer,
    allocated_cpu: number,
    allocated_ram_gb: number,
    allocated_disk_gb: number,
    hosting_class: text
}).properties;
const schemas = {
    Host: object({
        host_id: integer,
        provider_user_id: integer,
        name: text,
        region: text,
        hosting_class: text,
        status: text,
        total_cpu: number,
        total_ram_gb: number,
        total_disk_gb: number,
        created_at: text,
        used_cpu: number,
        used_ram_gb: number,
        used_disk_gb: number,
        free_cpu: number,
        free_ram_gb: number,
        free_disk_gb: number
    }),
    ResourceGroup: object({
        group_id: integer,
        customer_user_id: integer,
        name: text,
        region: text,
        status: text,
        deleted_at: { type: "string", nullable: true },
        created_at: text
    }),
    VirtualNetwork: object({
        vnet_id: integer,
        group_id: integer,
        name: text,
        cidr_block: text,
        status: text,
        deleted_at: { type: "string", nullable: true },
        created_at: text
    }),
    Subnet: object({
        subnet_id: integer,
        vnet_id: integer,
        name: text,
        cidr_block: text,
        status: text,
        deleted_at: { type: "string", nullable: true },
        created_at: text
    }),
    ManagedDatabase: object({
        database_id: { type: "integer", nullable: true },
        group_id: integer,
        name: text,
        engine: text,
        size_gb: number,
        status: text,
        created_at: text,
        resource_id: integer,
        resource_type: text,
        resource_status: text,
        host_id: integer,
        allocated_cpu: number,
        allocated_ram_gb: number,
        allocated_disk_gb: number,
        hosting_class: text
    }),
    WebApp: object({
        webapp_id: integer,
        group_id: integer,
        database_id: { type: "integer", nullable: true },
        name: text,
        status: text,
        created_at: text,
        resource_id: integer,
        resource_type: text,
        resource_status: text,
        host_id: integer,
        allocated_cpu: number,
        allocated_ram_gb: number,
        allocated_disk_gb: number,
        hosting_class: text
    }),
    LoadBalancer: object({
        lb_id: integer,
        vnet_id: integer,
        name: text,
        algorithm: text,
        status: text,
        created_at: text,
        resource_id: integer,
        resource_type: text,
        resource_status: text,
        host_id: integer,
        allocated_cpu: number,
        allocated_ram_gb: number,
        allocated_disk_gb: number,
        hosting_class: text
    }),
    StorageVolume: {
        oneOf: [
            object({ ...volumeProperties, blob_id: integer }, ["blob_id"]),
            object({ ...volumeProperties, file_id: integer }, ["file_id"])
        ]
    },
    VirtualMachine: object({
        vm_id: integer,
        name: text,
        hosting_class: text,
        vcpu: integer,
        ram_gb: number,
        disk_gb: number,
        status: text,
        hourly_price: number,
        created_at: text,
        subnet_id: integer,
        host_id: integer,
        resource_id: integer,
        resource_status: text
    }),
    VirtualMachineDetail: object({
        vm_id: integer,
        name: text,
        hosting_class: text,
        vcpu: integer,
        ram_gb: number,
        disk_gb: number,
        status: text,
        hourly_price: number,
        created_at: text,
        subnet_id: integer,
        host_id: integer,
        resource_id: integer,
        group_id: integer,
        customer_user_id: integer,
        resource_status: text
    }),
    Notification: object({
        id: integer,
        recipient_type: text,
        recipient_id: integer,
        category: text,
        title: text,
        message: text,
        payment_id: { type: "integer", nullable: true },
        is_read: number,
        created_at: text
    }),
    Invoice: object({
        id: integer,
        invoice_number: text,
        customer_id: integer,
        period_start: text,
        period_end: text,
        status: text,
        subtotal: number,
        total: number,
        created_at: text
    }),
    Payment: object({
        id: integer,
        payment_reference: text,
        invoice_id: integer,
        invoice_number: text,
        amount: number,
        status: text,
        simulated: number,
        created_at: text,
        customer_id: integer
    }),
    ProviderEarnings: object({
        provider_id: integer,
        provider_email: text,
        gross_earnings: number,
        platform_commission: number,
        net_earnings: number,
        currency: text
    }),
    InvoiceItem: object({
        resource_type: text,
        cloud_class: text,
        quantity: number,
        unit_price: number,
        line_total: number
    }),
    Dashboard: object({
        currency: text,
        invoices: object({
            count: number,
            paid_count: number,
            unpaid_count: number,
            cancelled_count: number,
            invoiced_total: number,
            paid_total: number,
            unpaid_total: number
        }),
        payments: object({ count: number, recorded_total: number }),
        earnings: object({ provider_gross: number, platform_commission: number, provider_net: number }),
        notifications: object({ count: number, unread_count: number })
    }),
    EarningLine: object({
        id: integer,
        payment_id: { type: "integer", nullable: true },
        payment_reference: text,
        gross_amount: number,
        commission_rate: number,
        commission_amount: number,
        net_amount: number,
        created_at: text
    }),
    RecommendedResource: object({
        id: text,
        name: text,
        type: text,
        region: text,
        reason: text,
        dependsOn: array(text),
        hostingClass: text,
        vcpu: integer,
        ramGb: number,
        diskGb: number,
        sizeGb: integer
    }, ["id","name","type","region","reason","dependsOn"]),
    UsageItem: object({
        provider_id: integer,
        resource_type: text,
        cloud_class: text,
        unit_hours: number,
        quantity: number,
        unit_price: number,
        line_total: number
    }),
    AllocationCreated: object({ id: integer, resourceId: integer, hostId: integer, status: text }),
    AllocationCancelled: object({ id: integer, cancelled: bool }),
    PricingEstimate: object({
        cloud_class: text,
        billing_period: text,
        resources: object({ cpu_cores: number, ram_gb: number, storage_gb: number, gpu_units: number }),
        unit_prices: object({ CPU: number, RAM: number, Storage: number, GPU: number }, []),
        price_breakdown: object({ CPU: number, RAM: number, Storage: number, GPU: number }),
        estimated_monthly_price: number,
        hours_per_month: number,
        estimated_hourly_price: number,
        currency: text,
        pricing_policy: text
    }),
    BillingPreview: object({
        dry_run: bool,
        customer_id: integer,
        billing_period: object({ start: text, end: text }),
        period_complete: bool,
        usage_counted_until: text,
        subtotal: number,
        total: number,
        currency: text,
        items: array(ref("UsageItem"))
    }),
    GeneratedInvoice: object({
        message: text,
        invoice_id: integer,
        invoice_number: text,
        customer_id: integer,
        billing_period: object({ start: text, end: text }),
        status: text,
        subtotal: number,
        total: number,
        currency: text,
        items: array(ref("UsageItem"))
    })
};
const success = {
    "POST /api/auth/2fa/disable 200": object({ enabled: bool, message: text }),
    "POST /api/auth/register 201": object({ message: text }),
    "POST /api/auth/verify-email 200": object({ success: bool, message: text }),
    "POST /api/auth/resend-verification 200": object({ message: text }),
    "POST /api/auth/login 200": object({
        authenticated: bool,
        user: object({ userId: integer, role: text })
    }),
    "POST /api/auth/login 202": object({ requires2FA: bool, message: text }),
    "POST /api/auth/login/2fa 200": object({
        authenticated: bool,
        message: text,
        user: object({ userId: integer, role: text })
    }),
    "GET /api/auth/me 200": object({
        authenticated: bool,
        user: object({ userId: integer, firstName: text, lastName: text, email: text, role: text })
    }),
    "POST /api/auth/logout 200": object({ message: text }),
    "GET /api/auth/2fa/status 200": object({ enabled: bool }),
    "POST /api/auth/2fa/setup 200": object({ qrCode: text, manualKey: text }),
    "POST /api/auth/2fa/confirm 200": object({ success: bool, message: text }),
    "POST /api/ai/architecture/recommend 200": object({
        summary: text,
        resources: array(ref("RecommendedResource")),
        warnings: array(text),
        capacityCheck: object({ feasible: bool, unavailable: array(text) })
    }),
    "GET /api-docs.json 200": object({
        openapi: text,
        info: object({ title: text, version: text }),
        paths: { type: "object" },
        components: { type: "object" }
    }),
    "GET /api/health 200": object({ status: text, message: text }),
    "GET /api/public/pricing 200": array(object({ resource_type: text, cloud_class: text, unit_price: number })),
    "POST /api/public/pricing/calculate 200": ref("PricingEstimate"),
    "GET /api/pricing 200": array(
        object({ id: integer, resource_type: text, cloud_class: text, unit_price: number, created_at: text })
    ),
    "POST /api/pricing 201": object({
        message: text,
        id: integer,
        resource_type: text,
        cloud_class: text,
        unit_price: number
    }),
    "POST /api/pricing/calculate 200": ref("PricingEstimate"),
    "DELETE /api/pricing/{id} 200": object({ message: text, id: integer }),
    "PUT /api/pricing/{id} 200": object({ message: text, id: integer, old_price: number, new_price: number }),
    "GET /api/billing/invoices 200": array(ref("Invoice")),
    "GET /api/billing/invoices/{id} 200": object({
        id: integer,
        invoice_number: text,
        customer_id: integer,
        period_start: text,
        period_end: text,
        status: text,
        subtotal: number,
        total: number,
        created_at: text,
        currency: text,
        items: array(
            object({
                provider_id: integer,
                resource_type: text,
                cloud_class: text,
                quantity: number,
                unit_price: number,
                line_total: number
            })
        )
    }),
    "PATCH /api/billing/invoices/{id}/cancel 200": object({
        message: text,
        invoice_id: integer,
        status: text
    }),
    "POST /api/billing/usage-invoices 200": ref("BillingPreview"),
    "POST /api/billing/usage-invoices 201": ref("GeneratedInvoice"),
    "GET /api/finance/payments 200": array(ref("Payment")),
    "GET /api/finance/earnings 200": array(ref("ProviderEarnings")),
    "GET /api/finance/dashboard 200": ref("Dashboard"),
    "GET /api/customers/me/invoices 200": array(ref("Invoice")),
    "GET /api/customers/me/invoices/{id} 200": object({
        id: integer,
        invoice_number: text,
        customer_id: integer,
        period_start: text,
        period_end: text,
        status: text,
        subtotal: number,
        total: number,
        created_at: text,
        currency: text,
        items: array(ref("InvoiceItem"))
    }),
    "GET /api/customers/me/payments 200": array(ref("Payment")),
    "POST /api/customers/me/payments 201": object({
        message: text,
        payment_id: { type: "integer", nullable: true },
        payment_reference: text,
        invoice_id: integer,
        amount: number,
        currency: text,
        status: text,
        platform_commission_rate: number,
        provider_earnings: array(
            object({
                provider_id: integer,
                gross_amount: number,
                commission_rate: number,
                commission_amount: number,
                net_amount: number
            })
        )
    }),
    "GET /api/providers/me/earnings 200": object({
        provider_id: integer,
        provider_email: text,
        gross_earnings: number,
        platform_commission: number,
        net_earnings: number,
        currency: text,
        lines: array(ref("EarningLine"))
    }, ["provider_id","gross_earnings","platform_commission","net_earnings","currency","lines"]),
    "GET /api/notifications 200": array(ref("Notification")),
    "PATCH /api/notifications/{id}/read 200": object({ message: text, id: integer, is_read: bool }),
    "GET /api/admin/dashboard 200": object({
        currency: text,
        invoices: object({
            count: number,
            paid_count: number,
            unpaid_count: number,
            cancelled_count: number,
            invoiced_total: number,
            paid_total: number,
            unpaid_total: number
        }),
        payments: object({ count: number, recorded_total: number }),
        earnings: object({ provider_gross: number, platform_commission: number, provider_net: number }),
        notifications: object({ count: number, unread_count: number }),
        providers: array(ref("ProviderEarnings"))
    }),
    "GET /api/instances 200": object({ success: bool, instances: array(ref("VirtualMachine")) }),
    "POST /api/instances 201": object({ success: bool, message: text, vmId: integer }),
    "GET /api/instances/{id} 200": object({ success: bool, instance: ref("VirtualMachineDetail") }),
    "DELETE /api/instances/{id} 200": object({ vmId: integer, cancelled: bool, capacity_released: bool }),
    "POST /api/instances/{id}/start 200": object({ vmId: integer, status: text }),
    "POST /api/instances/{id}/stop 200": object({ vmId: integer, status: text }),
    "GET /api/hosts 200": object({ hosts: array(ref("Host")) }),
    "POST /api/hosts 201": object({ hostId: integer }),
    "GET /api/hosts/{id} 200": ref("Host"),
    "DELETE /api/hosts/{id} 200": object({ hostId: integer, status: text }),
    "PATCH /api/hosts/{id} 200": object({ hostId: integer, status: text }),
    "GET /api/resource-groups 200": object({ resourceGroups: array(ref("ResourceGroup")) }),
    "POST /api/resource-groups 201": object({ groupId: integer }),
    "GET /api/resource-groups/{id} 200": ref("ResourceGroup"),
    "DELETE /api/resource-groups/{id} 200": object({ groupId: integer, deleted: bool }),
    "GET /api/resource-groups/{groupId}/virtual-networks 200": object({
        virtualNetworks: array(ref("VirtualNetwork"))
    }),
    "POST /api/resource-groups/{groupId}/virtual-networks 201": object({ vnetId: integer }),
    "GET /api/resource-groups/{groupId}/virtual-networks/{id} 200": ref("VirtualNetwork"),
    "DELETE /api/resource-groups/{groupId}/virtual-networks/{id} 200": object({
        vnetId: integer,
        deleted: bool
    }),
    "GET /api/resource-groups/{groupId}/virtual-networks/{vnetId}/subnets 200": object({
        subnets: array(ref("Subnet"))
    }),
    "POST /api/resource-groups/{groupId}/virtual-networks/{vnetId}/subnets 201": object({
        subnetId: integer
    }),
    "GET /api/resource-groups/{groupId}/virtual-networks/{vnetId}/subnets/{id} 200": ref("Subnet"),
    "DELETE /api/resource-groups/{groupId}/virtual-networks/{vnetId}/subnets/{id} 200": object({
        subnetId: integer,
        deleted: bool
    }),
    "GET /api/resource-groups/{groupId}/storage/{type} 200": array(ref("StorageVolume")),
    "POST /api/resource-groups/{groupId}/storage/{type} 201": ref("AllocationCreated"),
    "GET /api/resource-groups/{groupId}/storage/{type}/{id} 200": ref("StorageVolume"),
    "DELETE /api/resource-groups/{groupId}/storage/{type}/{id} 200": ref("AllocationCancelled"),
    "GET /api/resource-groups/{groupId}/databases 200": array(ref("ManagedDatabase")),
    "POST /api/resource-groups/{groupId}/databases 201": ref("AllocationCreated"),
    "GET /api/resource-groups/{groupId}/databases/{id} 200": ref("ManagedDatabase"),
    "DELETE /api/resource-groups/{groupId}/databases/{id} 200": ref("AllocationCancelled"),
    "GET /api/resource-groups/{groupId}/web-apps 200": array(ref("WebApp")),
    "POST /api/resource-groups/{groupId}/web-apps 201": ref("AllocationCreated"),
    "GET /api/resource-groups/{groupId}/web-apps/{id} 200": ref("WebApp"),
    "DELETE /api/resource-groups/{groupId}/web-apps/{id} 200": ref("AllocationCancelled"),
    "GET /api/resource-groups/{groupId}/load-balancers 200": array(ref("LoadBalancer")),
    "POST /api/resource-groups/{groupId}/load-balancers 201": ref("AllocationCreated"),
    "GET /api/resource-groups/{groupId}/load-balancers/{id} 200": ref("LoadBalancer"),
    "DELETE /api/resource-groups/{groupId}/load-balancers/{id} 200": ref("AllocationCancelled"),
    "GET /api/finance/notifications 200": array(ref("Notification")),
    "PATCH /api/finance/notifications/{id}/read 200": object({ message: text, id: integer, is_read: bool })
};
module.exports = { schemas, success };
