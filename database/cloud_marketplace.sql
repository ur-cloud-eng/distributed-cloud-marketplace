-- CortexOps Database - MySQL 8.0
-- DROP DATABASE IF EXISTS cloud_marketplace;
CREATE DATABASE IF NOT EXISTS cloud_marketplace;
USE cloud_marketplace;

-- --------------------------- ACCOUNTS AND SECURITY ---------------------------
CREATE TABLE Users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('customer','provider','admin') NOT NULL,
    email_verified_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE EmailVerificationTokens (
    token_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    used_at DATETIME NULL,
    UNIQUE KEY uq_email_tokens_hash (token_hash),
    KEY idx_email_tokens_user (user_id),
    KEY idx_email_tokens_expires (expires_at),
    CONSTRAINT fk_email_tokens_user FOREIGN KEY (user_id) REFERENCES Users(user_id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE UserTwoFactor (
    user_id INT PRIMARY KEY,
    encrypted_secret VARBINARY(512) NOT NULL,
    enabled_at DATETIME NULL,
    last_used_step BIGINT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_twofactor_user FOREIGN KEY (user_id) REFERENCES Users(user_id)
        ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB;

-- --------------------------- PROVIDERS AND PROJECTS --------------------------
CREATE TABLE ProviderHosts (
    host_id INT AUTO_INCREMENT PRIMARY KEY,
    provider_user_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    region VARCHAR(50) NOT NULL,
    hosting_class ENUM('Economy','Business','Critical') NOT NULL,
    status ENUM('available','maintenance','inactive') NOT NULL DEFAULT 'available',
    total_cpu INT NOT NULL,
    total_ram_gb INT NOT NULL,
    total_disk_gb INT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_hosts_provider FOREIGN KEY (provider_user_id) REFERENCES Users(user_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT uq_host_name_per_provider UNIQUE (provider_user_id, name),
    CONSTRAINT uq_host_id_class UNIQUE (host_id, hosting_class),
    CONSTRAINT ck_hosts_capacity CHECK (total_cpu > 0 AND total_ram_gb > 0 AND total_disk_gb > 0),
    KEY idx_hosts_match (region,hosting_class,status)
) ENGINE=InnoDB;

CREATE TABLE ResourceGroups (
    group_id INT AUTO_INCREMENT PRIMARY KEY,
    customer_user_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    region VARCHAR(50) NOT NULL,
    status ENUM('active','deleted') NOT NULL DEFAULT 'active',
    deleted_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_groups_customer FOREIGN KEY (customer_user_id) REFERENCES Users(user_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT uq_group_owner UNIQUE (group_id, customer_user_id),
    CONSTRAINT uq_group_per_customer UNIQUE (customer_user_id, name),
    CONSTRAINT ck_groups_deleted CHECK (status <> 'deleted' OR deleted_at IS NOT NULL)
) ENGINE=InnoDB;

-- --------------------------- NETWORKS AND COMPUTE ----------------------------
CREATE TABLE VirtualNetworks (
    vnet_id INT AUTO_INCREMENT PRIMARY KEY,
    group_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    cidr_block VARCHAR(43) NOT NULL,
    status ENUM('active','deleted') NOT NULL DEFAULT 'active',
    deleted_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_vnets_group FOREIGN KEY (group_id) REFERENCES ResourceGroups(group_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT uq_vnet_per_group UNIQUE (group_id,name),
    CONSTRAINT ck_vnets_deleted CHECK (status <> 'deleted' OR deleted_at IS NOT NULL)
) ENGINE=InnoDB;

CREATE TABLE Subnets (
    subnet_id INT AUTO_INCREMENT PRIMARY KEY,
    vnet_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    cidr_block VARCHAR(43) NOT NULL,
    status ENUM('active','deleted') NOT NULL DEFAULT 'active',
    deleted_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_subnets_vnet FOREIGN KEY (vnet_id) REFERENCES VirtualNetworks(vnet_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT uq_subnet_per_vnet UNIQUE (vnet_id,name),
    CONSTRAINT ck_subnets_deleted CHECK (status <> 'deleted' OR deleted_at IS NOT NULL)
) ENGINE=InnoDB;

CREATE TABLE VirtualMachines (
    vm_id INT AUTO_INCREMENT PRIMARY KEY,
    subnet_id INT NOT NULL,
    host_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    hosting_class ENUM('Economy','Business','Critical') NOT NULL,
    vcpu INT NOT NULL,
    ram_gb INT NOT NULL,
    disk_gb INT NOT NULL,
    status ENUM('stopped','running','error') NOT NULL DEFAULT 'stopped',
    hourly_price DECIMAL(16,8) NOT NULL DEFAULT 0.00,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_vms_subnet FOREIGN KEY (subnet_id) REFERENCES Subnets(subnet_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_vms_host_class FOREIGN KEY (host_id,hosting_class)
        REFERENCES ProviderHosts(host_id,hosting_class) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT uq_vm_per_subnet UNIQUE (subnet_id,name),
    CONSTRAINT uq_vm_id_host UNIQUE (vm_id,host_id),
    CONSTRAINT ck_vms_capacity CHECK (vcpu > 0 AND ram_gb > 0 AND disk_gb > 0),
    CONSTRAINT ck_vms_price CHECK (hourly_price >= 0),
    KEY idx_vms_host (host_id,hosting_class)
) ENGINE=InnoDB;

CREATE TABLE LoadBalancers (
    lb_id INT AUTO_INCREMENT PRIMARY KEY,
    vnet_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    algorithm ENUM('round_robin','least_connections') NOT NULL DEFAULT 'round_robin',
    status ENUM('inactive','active') NOT NULL DEFAULT 'inactive',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lb_vnet FOREIGN KEY (vnet_id) REFERENCES VirtualNetworks(vnet_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT uq_lb_per_vnet UNIQUE (vnet_id,name)
) ENGINE=InnoDB;

CREATE TABLE StorageVolumes (
    storage_id INT AUTO_INCREMENT PRIMARY KEY,
    group_id INT NOT NULL,
    storage_type ENUM('BLOB_STORAGE','FILE_STORAGE') NOT NULL,
    name VARCHAR(100) NOT NULL,
    size_gb INT NOT NULL,
    status ENUM('active','inactive') NOT NULL DEFAULT 'active',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_storage_group FOREIGN KEY (group_id) REFERENCES ResourceGroups(group_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT uq_storage_per_group UNIQUE (group_id,storage_type,name),
    CONSTRAINT uq_storage_id_group UNIQUE (storage_id,group_id),
    CONSTRAINT ck_storage_size CHECK (size_gb > 0)
) ENGINE=InnoDB;

CREATE TABLE ManagedDatabases (
    database_id INT AUTO_INCREMENT PRIMARY KEY,
    group_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    engine ENUM('SQL_SERVER','POSTGRESQL','MYSQL') NOT NULL,
    size_gb INT NOT NULL,
    status ENUM('stopped','running') NOT NULL DEFAULT 'stopped',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_db_group FOREIGN KEY (group_id) REFERENCES ResourceGroups(group_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT uq_db_per_group UNIQUE (group_id,name),
    CONSTRAINT uq_db_id_group UNIQUE (database_id,group_id),
    CONSTRAINT ck_db_size CHECK (size_gb > 0)
) ENGINE=InnoDB;

CREATE TABLE WebApps (
    webapp_id INT AUTO_INCREMENT PRIMARY KEY,
    group_id INT NOT NULL,
    database_id INT NULL,
    name VARCHAR(100) NOT NULL,
    status ENUM('stopped','running') NOT NULL DEFAULT 'stopped',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_webapp_group FOREIGN KEY (group_id) REFERENCES ResourceGroups(group_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT fk_webapp_db_same_group FOREIGN KEY (database_id,group_id)
        REFERENCES ManagedDatabases(database_id,group_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT uq_webapp_per_group UNIQUE (group_id,name),
    CONSTRAINT uq_webapp_id_group UNIQUE (webapp_id,group_id),
    KEY idx_webapp_db_group (database_id,group_id)
) ENGINE=InnoDB;

-- ------------------------ REGISTRY AND ALLOCATIONS ---------------------------
-- ResourceGroup/VNet/Subnet are free structural objects, not registry entries.
-- All billable cloud objects have exactly one registry identity.
CREATE TABLE ResourceRegistry (
    resource_id INT AUTO_INCREMENT PRIMARY KEY,
    group_id INT NOT NULL,
    customer_user_id INT NOT NULL,
    resource_type ENUM('VIRTUAL_MACHINE','LOAD_BALANCER','BLOB_STORAGE','FILE_STORAGE',
                       'SQL_SERVER','POSTGRESQL','MYSQL','WEB_APP') NOT NULL,
    vm_id INT NULL,
    lb_id INT NULL,
    storage_id INT NULL,
    database_id INT NULL,
    webapp_id INT NULL,
    status ENUM('created','active','stopped','cancelled','deleted') NOT NULL DEFAULT 'created',
    activated_at DATETIME NULL,
    cancelled_at DATETIME(6) NULL,
    deleted_at DATETIME(6) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_registry_group_owner FOREIGN KEY (group_id,customer_user_id)
        REFERENCES ResourceGroups(group_id,customer_user_id) ON DELETE RESTRICT,
    CONSTRAINT fk_registry_vm FOREIGN KEY (vm_id) REFERENCES VirtualMachines(vm_id) ON DELETE RESTRICT,
    CONSTRAINT fk_registry_lb FOREIGN KEY (lb_id) REFERENCES LoadBalancers(lb_id) ON DELETE RESTRICT,
    CONSTRAINT fk_registry_storage_same_group FOREIGN KEY (storage_id,group_id)
        REFERENCES StorageVolumes(storage_id,group_id) ON DELETE RESTRICT,
    CONSTRAINT fk_registry_db_same_group FOREIGN KEY (database_id,group_id)
        REFERENCES ManagedDatabases(database_id,group_id) ON DELETE RESTRICT,
    CONSTRAINT fk_registry_webapp_same_group FOREIGN KEY (webapp_id,group_id)
        REFERENCES WebApps(webapp_id,group_id) ON DELETE RESTRICT,
    CONSTRAINT uq_registry_resource_owner UNIQUE (resource_id,customer_user_id),
    CONSTRAINT uq_registry_vm UNIQUE (vm_id),
    CONSTRAINT uq_registry_lb UNIQUE (lb_id),
    CONSTRAINT uq_registry_storage UNIQUE (storage_id),
    CONSTRAINT uq_registry_db UNIQUE (database_id),
    CONSTRAINT uq_registry_webapp UNIQUE (webapp_id),
    CONSTRAINT ck_registry_one_entity CHECK (
        (vm_id IS NOT NULL) + (lb_id IS NOT NULL) + (storage_id IS NOT NULL) +
        (database_id IS NOT NULL) + (webapp_id IS NOT NULL) = 1
    ),
    CONSTRAINT ck_registry_type CHECK (
         (resource_type='VIRTUAL_MACHINE' AND vm_id IS NOT NULL) OR
         (resource_type='LOAD_BALANCER' AND lb_id IS NOT NULL) OR
         (resource_type IN ('BLOB_STORAGE','FILE_STORAGE') AND storage_id IS NOT NULL) OR
         (resource_type IN ('SQL_SERVER','POSTGRESQL','MYSQL') AND database_id IS NOT NULL) OR
         (resource_type='WEB_APP' AND webapp_id IS NOT NULL)
    ),
    CONSTRAINT ck_registry_cancel_time CHECK (status <> 'cancelled' OR cancelled_at IS NOT NULL),
    CONSTRAINT ck_registry_delete_time CHECK (status <> 'deleted' OR deleted_at IS NOT NULL),
    KEY idx_registry_owner_status (customer_user_id,status),
    KEY idx_registry_group_status (group_id,status)
) ENGINE=InnoDB;

CREATE TABLE HostCapacityAllocations (
    allocation_id INT AUTO_INCREMENT PRIMARY KEY,
    vm_id INT NULL,
    resource_id INT NULL,
    host_id INT NOT NULL,
    allocated_cpu INT NOT NULL,
    allocated_ram_gb INT NOT NULL,
    allocated_disk_gb INT NOT NULL,
    allocated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    released_at DATETIME NULL,
    CONSTRAINT fk_alloc_vm_host FOREIGN KEY (vm_id,host_id)
        REFERENCES VirtualMachines(vm_id,host_id) ON DELETE RESTRICT,
    CONSTRAINT fk_alloc_host FOREIGN KEY (host_id) REFERENCES ProviderHosts(host_id)
        ON DELETE RESTRICT,
    CONSTRAINT uq_alloc_vm UNIQUE (vm_id),
    CONSTRAINT uq_alloc_resource UNIQUE (resource_id),
    CONSTRAINT fk_alloc_resource FOREIGN KEY (resource_id) REFERENCES ResourceRegistry(resource_id) ON DELETE RESTRICT,
    CONSTRAINT ck_alloc_identity CHECK ((vm_id IS NULL) <> (resource_id IS NULL)),
    CONSTRAINT ck_alloc_positive CHECK
        (allocated_cpu >= 0 AND allocated_ram_gb >= 0 AND allocated_disk_gb > 0
         AND (vm_id IS NULL OR (allocated_cpu > 0 AND allocated_ram_gb > 0))),
    CONSTRAINT ck_alloc_dates CHECK (released_at IS NULL OR released_at >= allocated_at),
    KEY idx_alloc_host_active (host_id,released_at)
) ENGINE=InnoDB;

CREATE TABLE ResourceUsagePeriods (
    usage_period_id INT AUTO_INCREMENT PRIMARY KEY,
    resource_id INT NOT NULL,
    customer_id INT NOT NULL,
    provider_id INT NOT NULL,
    resource_type ENUM('CPU','RAM','Storage','GPU') NOT NULL,
    cloud_class ENUM('Economy','Business','Critical') NOT NULL,
    quantity DECIMAL(13,3) NOT NULL,
    started_at DATETIME(6) NOT NULL,
    ended_at DATETIME(6) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_usage_owner FOREIGN KEY (resource_id,customer_id)
        REFERENCES ResourceRegistry(resource_id,customer_user_id) ON DELETE RESTRICT,
    CONSTRAINT fk_usage_provider FOREIGN KEY (provider_id) REFERENCES Users(user_id)
        ON DELETE RESTRICT,
    KEY idx_usage_dimension (resource_id,resource_type,started_at),
    CONSTRAINT ck_usage_quantity CHECK (quantity > 0),
    CONSTRAINT ck_usage_times CHECK (ended_at IS NULL OR ended_at >= started_at),
    KEY idx_usage_customer (customer_id,started_at),
    KEY idx_usage_resource_end (resource_id,ended_at)
) ENGINE=InnoDB;

-- ------------------------- FINANCIAL PRICING -------------------------------
-- Prices and provider accounting are strictly SIMULATED.
CREATE TABLE pricing_rules (
    id INT AUTO_INCREMENT PRIMARY KEY,
    resource_type ENUM('CPU','RAM','Storage','GPU') NOT NULL,
    cloud_class ENUM('Economy','Business','Critical') NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_resource_class UNIQUE (resource_type,cloud_class),
    CONSTRAINT ck_price_positive CHECK (unit_price >= 0)
) ENGINE=InnoDB;

-- ------------------------- INVOICES AND PAYMENTS ----------------------------
CREATE TABLE invoices (
    id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_number VARCHAR(60) NOT NULL,
    customer_id INT NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    status ENUM('Unpaid','Paid','Cancelled') NOT NULL DEFAULT 'Unpaid',
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0,
    total DECIMAL(12,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_invoice_number UNIQUE (invoice_number),
    CONSTRAINT uq_invoice_period UNIQUE (customer_id,period_start,period_end),
    CONSTRAINT fk_invoice_customer FOREIGN KEY (customer_id) REFERENCES Users(user_id) ON DELETE RESTRICT,
    CONSTRAINT ck_invoice_period CHECK (period_end > period_start),
    CONSTRAINT ck_invoice_nonnegative CHECK (subtotal >= 0),
    CONSTRAINT ck_invoice_total CHECK (total = subtotal)
) ENGINE=InnoDB;

CREATE TABLE invoice_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_id INT NOT NULL,
    provider_id INT NULL,
    resource_type ENUM('CPU','RAM','Storage','GPU') NOT NULL,
    cloud_class ENUM('Economy','Business','Critical') NOT NULL,
    quantity DECIMAL(14,4) NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    line_total DECIMAL(12,2) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_invoice_item_invoice FOREIGN KEY (invoice_id)
        REFERENCES invoices(id) ON DELETE RESTRICT,
    CONSTRAINT fk_invoice_item_provider FOREIGN KEY (provider_id)
        REFERENCES Users(user_id) ON DELETE RESTRICT,
    CONSTRAINT ck_invoice_item_values CHECK
        (quantity > 0 AND unit_price >= 0 AND line_total >= 0),
    KEY idx_invoice_items_provider (provider_id,invoice_id)
) ENGINE=InnoDB;

CREATE TABLE payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    payment_reference VARCHAR(80) NOT NULL,
    invoice_id INT NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    status ENUM('Succeeded') NOT NULL DEFAULT 'Succeeded',
    simulated BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_payment_reference UNIQUE (payment_reference),
    CONSTRAINT uq_payment_invoice UNIQUE (invoice_id),
    CONSTRAINT fk_payment_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_payment_positive CHECK (amount > 0),
    CONSTRAINT ck_payment_simulated CHECK (simulated = TRUE)
) ENGINE=InnoDB;

CREATE TABLE provider_earnings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    payment_id INT NOT NULL,
    provider_id INT NOT NULL,
    gross_amount DECIMAL(12,2) NOT NULL,
    commission_rate DECIMAL(5,2) NOT NULL,
    commission_amount DECIMAL(12,2) NOT NULL,
    net_amount DECIMAL(12,2) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_earning_payment FOREIGN KEY (payment_id) REFERENCES payments(id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_earning_provider FOREIGN KEY (provider_id) REFERENCES Users(user_id)
        ON DELETE RESTRICT,
    CONSTRAINT unique_payment_provider UNIQUE (payment_id,provider_id),
    CONSTRAINT ck_earning_nonnegative CHECK
        (gross_amount >= 0 AND commission_rate BETWEEN 0 AND 100 AND
         commission_amount >= 0 AND net_amount >= 0),
    CONSTRAINT ck_earning_balance CHECK (net_amount = gross_amount - commission_amount),
    KEY idx_earnings_provider (provider_id)
) ENGINE=InnoDB;

CREATE TABLE finance_locks (
    kind VARCHAR(16) NOT NULL,
    owner_id INT NOT NULL,
    PRIMARY KEY (kind,owner_id),
    CONSTRAINT fk_finance_locks_user FOREIGN KEY (owner_id) REFERENCES Users(user_id)
        ON DELETE RESTRICT,
    CONSTRAINT ck_finance_lock_kind CHECK (kind IN ('Customer','Provider'))
) ENGINE=InnoDB;

-- In-app notifications with an optional payment reference.
CREATE TABLE Notifications (
    notification_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    category ENUM('security','billing','resource','system') NOT NULL,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    read_at DATETIME NULL,
    payment_id INT NULL,
    CONSTRAINT fk_notification_user FOREIGN KEY (user_id) REFERENCES Users(user_id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_notifications_payment FOREIGN KEY (payment_id)
        REFERENCES payments(id) ON DELETE SET NULL,
    KEY idx_notification_inbox (user_id,read_at,created_at)
) ENGINE=InnoDB;

-- ----------------------------- REPORTING VIEW -------------------------------
-- Stopped VMs retain capacity until cancellation (released_at is set).
CREATE VIEW vw_ProviderCapacity AS
SELECT h.host_id,h.provider_user_id,h.name,h.region,h.hosting_class,
       h.total_cpu,h.total_ram_gb,h.total_disk_gb,
       COALESCE(a.used_cpu,0) AS used_cpu,
       COALESCE(a.used_ram_gb,0) AS used_ram_gb,
       COALESCE(a.used_disk_gb,0) AS used_disk_gb,
       h.total_cpu - COALESCE(a.used_cpu,0) AS free_cpu,
       h.total_ram_gb - COALESCE(a.used_ram_gb,0) AS free_ram_gb,
       h.total_disk_gb - COALESCE(a.used_disk_gb,0) AS free_disk_gb
FROM ProviderHosts h
LEFT JOIN (
    SELECT host_id, SUM(allocated_cpu) AS used_cpu,
           SUM(allocated_ram_gb) AS used_ram_gb,
           SUM(allocated_disk_gb) AS used_disk_gb
    FROM HostCapacityAllocations
    WHERE released_at IS NULL
    GROUP BY host_id
) a ON a.host_id=h.host_id;

-- ---------------------- VALIDATION AND LIFECYCLE -----------------------------
DELIMITER $$

CREATE TRIGGER trg_host_provider_role_insert
BEFORE INSERT ON ProviderHosts FOR EACH ROW
BEGIN
    IF NOT EXISTS (SELECT 1 FROM Users u WHERE u.user_id=NEW.provider_user_id
                   AND u.role='provider' AND u.email_verified_at IS NOT NULL) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Host owner must be a verified provider';
    END IF;
END$$

CREATE TRIGGER trg_host_provider_role_update
BEFORE UPDATE ON ProviderHosts FOR EACH ROW
BEGIN
    DECLARE v_cpu, v_ram, v_disk DECIMAL(65,0);
    IF NEW.provider_user_id <> OLD.provider_user_id AND NOT EXISTS
       (SELECT 1 FROM Users u WHERE u.user_id=NEW.provider_user_id
        AND u.role='provider' AND u.email_verified_at IS NOT NULL) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Host owner must be a verified provider';
    END IF;
    SELECT COALESCE(SUM(allocated_cpu),0), COALESCE(SUM(allocated_ram_gb),0),
           COALESCE(SUM(allocated_disk_gb),0)
    INTO v_cpu, v_ram, v_disk
    FROM HostCapacityAllocations WHERE host_id=OLD.host_id AND released_at IS NULL;
    IF NEW.total_cpu < v_cpu OR NEW.total_ram_gb < v_ram OR NEW.total_disk_gb < v_disk THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Host capacity below active reservations';
    END IF;
END$$

CREATE TRIGGER trg_group_customer_role_insert
BEFORE INSERT ON ResourceGroups FOR EACH ROW
BEGIN
    IF NOT EXISTS (SELECT 1 FROM Users u WHERE u.user_id=NEW.customer_user_id
                   AND u.role='customer' AND u.email_verified_at IS NOT NULL) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Group owner must be a verified customer';
    END IF;
END$$

CREATE TRIGGER trg_group_customer_role_update
BEFORE UPDATE ON ResourceGroups FOR EACH ROW
BEGIN
    IF NEW.customer_user_id <> OLD.customer_user_id AND NOT EXISTS
       (SELECT 1 FROM Users u WHERE u.user_id=NEW.customer_user_id
        AND u.role='customer' AND u.email_verified_at IS NOT NULL) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Group owner must be a verified customer';
    END IF;
END$$

CREATE TRIGGER trg_storage_type_immutable
BEFORE UPDATE ON StorageVolumes FOR EACH ROW
BEGIN
    IF NEW.storage_type <> OLD.storage_type THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Storage type cannot change';
    END IF;
END$$

CREATE TRIGGER trg_registry_validate_insert
BEFORE INSERT ON ResourceRegistry FOR EACH ROW
BEGIN
    IF NEW.vm_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM VirtualMachines v JOIN Subnets s ON s.subnet_id=v.subnet_id
        JOIN VirtualNetworks n ON n.vnet_id=s.vnet_id
        WHERE v.vm_id=NEW.vm_id AND n.group_id=NEW.group_id
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Registered VM belongs to another group';
    END IF;
    IF NEW.lb_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM LoadBalancers l JOIN VirtualNetworks n ON n.vnet_id=l.vnet_id
        WHERE l.lb_id=NEW.lb_id AND n.group_id=NEW.group_id
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Registered LB belongs to another group';
    END IF;
    IF NEW.storage_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM StorageVolumes s WHERE s.storage_id=NEW.storage_id
        AND CAST(s.storage_type AS CHAR)=CAST(NEW.resource_type AS CHAR)
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Storage type/resource type mismatch';
    END IF;
    IF NEW.database_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM ManagedDatabases d WHERE d.database_id=NEW.database_id
        AND CAST(d.engine AS CHAR)=CAST(NEW.resource_type AS CHAR)
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Managed DB engine/resource type mismatch';
    END IF;
END$$

CREATE TRIGGER trg_registry_validate_update
BEFORE UPDATE ON ResourceRegistry FOR EACH ROW
BEGIN
    IF NOT (NEW.group_id <=> OLD.group_id)
      OR NOT (NEW.customer_user_id <=> OLD.customer_user_id)
      OR NOT (NEW.resource_type <=> OLD.resource_type)
      OR NOT (NEW.vm_id <=> OLD.vm_id)
      OR NOT (NEW.lb_id <=> OLD.lb_id)
      OR NOT (NEW.storage_id <=> OLD.storage_id)
      OR NOT (NEW.database_id <=> OLD.database_id)
      OR NOT (NEW.webapp_id <=> OLD.webapp_id) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Resource registry identity cannot change';
    END IF;
    IF NEW.status IN ('cancelled','deleted') AND EXISTS (
        SELECT 1 FROM ResourceUsagePeriods u
        WHERE u.resource_id=OLD.resource_id
          AND (u.ended_at IS NULL OR u.ended_at > COALESCE(NEW.cancelled_at,NEW.deleted_at))
        FOR SHARE
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Close usage before cancelling a resource';
    END IF;
END$$

CREATE TRIGGER trg_resource_usage_insert
BEFORE INSERT ON ResourceUsagePeriods FOR EACH ROW
BEGIN
    DECLARE v_owner INT DEFAULT NULL;
    DECLARE v_vm_id INT;
    DECLARE v_status VARCHAR(20);
    DECLARE v_provider INT DEFAULT NULL;
    DECLARE v_class VARCHAR(20);
    DECLARE v_quantity INT;
    SELECT customer_user_id, vm_id, status INTO v_owner, v_vm_id, v_status
    FROM ResourceRegistry WHERE resource_id=NEW.resource_id FOR UPDATE;

    IF v_owner IS NULL OR v_owner <> NEW.customer_id
       OR v_status IN ('cancelled','deleted')
       OR (NEW.resource_type <> 'Storage' AND v_status <> 'active') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Usage must match the resource owner and state';
    END IF;

    SELECT h.provider_user_id, h.hosting_class,
           CASE NEW.resource_type
               WHEN 'CPU' THEN a.allocated_cpu
               WHEN 'RAM' THEN a.allocated_ram_gb
               WHEN 'Storage' THEN a.allocated_disk_gb
               ELSE 0
           END
      INTO v_provider, v_class, v_quantity
    FROM HostCapacityAllocations a
    JOIN ProviderHosts h ON h.host_id=a.host_id
    JOIN Users u ON u.user_id=h.provider_user_id
    WHERE (a.resource_id=NEW.resource_id OR a.vm_id=v_vm_id) AND a.released_at IS NULL
      AND u.role='provider' AND u.email_verified_at IS NOT NULL;

    IF v_provider IS NULL OR v_provider <> NEW.provider_id OR v_class <> NEW.cloud_class
       OR v_quantity <= 0 OR v_quantity <> NEW.quantity THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Usage must match its host allocation';
    END IF;
    IF (NEW.ended_at IS NULL OR NEW.ended_at > NEW.started_at) AND EXISTS (
        SELECT 1 FROM ResourceUsagePeriods u
        WHERE u.resource_id=NEW.resource_id AND u.resource_type=NEW.resource_type
          AND (u.ended_at IS NULL OR u.ended_at > NEW.started_at)
          AND (NEW.ended_at IS NULL OR u.started_at < NEW.ended_at)
          AND (u.ended_at IS NULL OR u.ended_at > u.started_at)
        FOR SHARE
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Usage intervals cannot overlap';
    END IF;
END$$

CREATE TRIGGER trg_resource_usage_update
BEFORE UPDATE ON ResourceUsagePeriods FOR EACH ROW
BEGIN
    DECLARE v_status VARCHAR(20);
    DECLARE v_cancelled_at DATETIME(6);
    DECLARE v_deleted_at DATETIME(6);
    IF NEW.usage_period_id <> OLD.usage_period_id OR NEW.resource_id <> OLD.resource_id
       OR NEW.customer_id <> OLD.customer_id
       OR NEW.provider_id <> OLD.provider_id OR NEW.resource_type <> OLD.resource_type
       OR NEW.cloud_class <> OLD.cloud_class OR NEW.quantity <> OLD.quantity THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Recorded usage attribution and quantity cannot change';
    END IF;
    IF OLD.ended_at IS NOT NULL AND NEW.ended_at IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Closed usage cannot be reopened';
    END IF;
    SELECT status, cancelled_at, deleted_at INTO v_status, v_cancelled_at, v_deleted_at
    FROM ResourceRegistry WHERE resource_id=NEW.resource_id FOR UPDATE;
    IF v_status IN ('cancelled','deleted') AND
       (NEW.ended_at IS NULL OR NEW.ended_at > COALESCE(v_cancelled_at,v_deleted_at)) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Usage cannot continue after cancellation';
    END IF;
    IF (NEW.ended_at IS NULL OR NEW.ended_at > NEW.started_at) AND EXISTS (
        SELECT 1 FROM ResourceUsagePeriods u
        WHERE u.resource_id=NEW.resource_id AND u.resource_type=NEW.resource_type
          AND u.usage_period_id<>OLD.usage_period_id
          AND (u.ended_at IS NULL OR u.ended_at > NEW.started_at)
          AND (NEW.ended_at IS NULL OR u.started_at < NEW.ended_at)
          AND (u.ended_at IS NULL OR u.ended_at > u.started_at)
        FOR SHARE
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Usage intervals cannot overlap';
    END IF;
END$$

-- Protected capacity reservation and VM creation; one transaction.
-- CALL sp_CreateVmWithAllocation(customer_id,subnet_id,host_id,name,class,
--                                vcpu,ram_gb,disk_gb,hourly_price,@new_vm_id);
CREATE PROCEDURE sp_CreateVmWithAllocation(
    IN p_actor_customer_id INT,
    IN p_subnet_id INT,
    IN p_host_id INT,
    IN p_name VARCHAR(100),
    IN p_hosting_class VARCHAR(20),
    IN p_vcpu INT,
    IN p_ram_gb INT,
    IN p_disk_gb INT,
    IN p_hourly_price DECIMAL(16,8),
    OUT p_new_vm_id INT
)
BEGIN
    DECLARE v_host_region VARCHAR(50);
    DECLARE v_host_class VARCHAR(20);
    DECLARE v_host_status VARCHAR(20);
    DECLARE v_provider_role VARCHAR(20);
    DECLARE v_provider_verified DATETIME;
    DECLARE v_total_cpu INT;
    DECLARE v_total_ram INT;
    DECLARE v_total_disk INT;
    DECLARE v_used_cpu BIGINT DEFAULT 0;
    DECLARE v_used_ram BIGINT DEFAULT 0;
    DECLARE v_used_disk BIGINT DEFAULT 0;
    DECLARE v_group_id INT;
    DECLARE v_customer_id INT;
    DECLARE v_group_region VARCHAR(50);
    DECLARE v_customer_role VARCHAR(20);
    DECLARE v_customer_verified DATETIME;
    DECLARE v_group_status VARCHAR(20);
    DECLARE v_vnet_status VARCHAR(20);
    DECLARE v_subnet_status VARCHAR(20);
    DECLARE v_missing BOOLEAN DEFAULT FALSE;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET v_missing = TRUE;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    SET p_new_vm_id = NULL;
    IF p_vcpu <= 0 OR p_ram_gb <= 0 OR p_disk_gb <= 0
        OR p_hourly_price < 0 OR p_hosting_class NOT IN ('Economy','Business','Critical') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Invalid VM specification';
    END IF;
    START TRANSACTION;
    SET v_missing = FALSE;
    SELECT h.region, h.hosting_class, h.status,
           h.total_cpu, h.total_ram_gb, h.total_disk_gb,
           u.role, u.email_verified_at
    INTO v_host_region, v_host_class, v_host_status,
         v_total_cpu, v_total_ram, v_total_disk,
         v_provider_role, v_provider_verified
    FROM ProviderHosts h JOIN Users u ON u.user_id = h.provider_user_id
    WHERE h.host_id = p_host_id FOR UPDATE;
    IF v_missing THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Provider host not found';
    END IF;
    IF v_host_status <> 'available' OR v_host_class <> p_hosting_class
        OR v_provider_role <> 'provider' OR v_provider_verified IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Host unavailable, unverified or class mismatch';
    END IF;

    SET v_missing = FALSE;
    SELECT g.group_id, g.customer_user_id, g.region,
           u.role, u.email_verified_at, g.status, n.status, s.status
    INTO v_group_id, v_customer_id, v_group_region,
         v_customer_role, v_customer_verified, v_group_status, v_vnet_status, v_subnet_status
    FROM Subnets s
    JOIN VirtualNetworks n ON n.vnet_id = s.vnet_id
    JOIN ResourceGroups g ON g.group_id = n.group_id
    JOIN Users u ON u.user_id = g.customer_user_id
    WHERE s.subnet_id = p_subnet_id FOR UPDATE;
    IF v_missing THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Subnet or resource group not found';
    END IF;
    IF p_actor_customer_id IS NULL OR v_customer_id <> p_actor_customer_id
        OR v_group_region <> v_host_region OR v_customer_role <> 'customer'
        OR v_customer_verified IS NULL
        OR v_group_status <> 'active' OR v_vnet_status <> 'active'
        OR v_subnet_status <> 'active' THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Region mismatch or customer unverified';
    END IF;

    SELECT COALESCE(SUM(allocated_cpu),0),
           COALESCE(SUM(allocated_ram_gb),0),
           COALESCE(SUM(allocated_disk_gb),0)
    INTO v_used_cpu, v_used_ram, v_used_disk
    FROM HostCapacityAllocations
    WHERE host_id = p_host_id AND released_at IS NULL;
    IF v_used_cpu + p_vcpu > v_total_cpu
       OR v_used_ram + p_ram_gb > v_total_ram
       OR v_used_disk + p_disk_gb > v_total_disk THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Insufficient provider capacity';
    END IF;

    INSERT INTO VirtualMachines
        (subnet_id, host_id, name, hosting_class, vcpu, ram_gb, disk_gb, hourly_price)
    VALUES (p_subnet_id, p_host_id, p_name, p_hosting_class,
            p_vcpu, p_ram_gb, p_disk_gb, p_hourly_price);
    SET p_new_vm_id = LAST_INSERT_ID();

    INSERT INTO HostCapacityAllocations
        (vm_id, host_id, allocated_cpu, allocated_ram_gb, allocated_disk_gb)
    VALUES (p_new_vm_id, p_host_id, p_vcpu, p_ram_gb, p_disk_gb);

    INSERT INTO ResourceRegistry
        (group_id, customer_user_id, resource_type, vm_id, status)
    VALUES (v_group_id, v_customer_id, 'VIRTUAL_MACHINE', p_new_vm_id, 'stopped');

    INSERT INTO ResourceUsagePeriods
        (resource_id, customer_id, provider_id, resource_type, cloud_class, quantity, started_at)
    SELECT LAST_INSERT_ID(), v_customer_id, h.provider_user_id, 'Storage',
           p_hosting_class, p_disk_gb, UTC_TIMESTAMP(6)
    FROM ProviderHosts h WHERE h.host_id = p_host_id;
    COMMIT;
END$$

CREATE PROCEDURE sp_CancelResource(IN p_resource_id INT,IN p_actor_user_id INT)
BEGIN
    DECLARE v_customer_id INT DEFAULT NULL;
    DECLARE v_status VARCHAR(20) DEFAULT NULL;
    DECLARE v_vm_id INT DEFAULT NULL;
    DECLARE v_lb_id INT DEFAULT NULL;
    DECLARE v_storage_id INT DEFAULT NULL;
    DECLARE v_db_id INT DEFAULT NULL;
    DECLARE v_webapp_id INT DEFAULT NULL;
    DECLARE v_actor_role VARCHAR(20) DEFAULT NULL;
    DECLARE v_host_id INT DEFAULT NULL;
    DECLARE v_now DATETIME(6);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION BEGIN ROLLBACK; RESIGNAL; END;
    START TRANSACTION;
    SELECT role INTO v_actor_role FROM Users WHERE user_id=p_actor_user_id FOR UPDATE;
    SELECT customer_user_id,status,vm_id,lb_id,storage_id,database_id,webapp_id
      INTO v_customer_id,v_status,v_vm_id,v_lb_id,v_storage_id,v_db_id,v_webapp_id
    FROM ResourceRegistry WHERE resource_id=p_resource_id FOR UPDATE;
    IF v_customer_id IS NULL OR v_actor_role IS NULL
       OR (v_actor_role<>'admin' AND p_actor_user_id<>v_customer_id) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Resource not found or actor unauthorized';
    END IF;
    IF v_status IN ('cancelled','deleted') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Resource already cancelled';
    END IF;
    IF v_db_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM WebApps w JOIN ResourceRegistry r ON r.webapp_id=w.webapp_id
        WHERE w.database_id=v_db_id AND r.status NOT IN ('cancelled','deleted')
    ) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Cancel dependent Web Apps first';
    END IF;
    SET v_now=UTC_TIMESTAMP(6);
    IF v_vm_id IS NOT NULL THEN
        SELECT host_id INTO v_host_id FROM VirtualMachines WHERE vm_id=v_vm_id;
        -- Serialize with creation and other host capacity changes.
        SELECT host_id INTO v_host_id FROM ProviderHosts WHERE host_id=v_host_id FOR UPDATE;
        SET v_now=UTC_TIMESTAMP(6);
        UPDATE HostCapacityAllocations SET released_at=v_now
          WHERE vm_id=v_vm_id AND released_at IS NULL;
        UPDATE VirtualMachines SET status='stopped' WHERE vm_id=v_vm_id;
    END IF;
    IF v_vm_id IS NULL THEN
        SELECT MAX(host_id) INTO v_host_id FROM HostCapacityAllocations WHERE resource_id=p_resource_id;
        IF v_host_id IS NOT NULL THEN
            SELECT host_id INTO v_host_id FROM ProviderHosts WHERE host_id=v_host_id FOR UPDATE;
            UPDATE HostCapacityAllocations SET released_at=v_now
              WHERE resource_id=p_resource_id AND released_at IS NULL;
        END IF;
    END IF;
    IF v_lb_id IS NOT NULL THEN
        UPDATE LoadBalancers SET status='inactive' WHERE lb_id=v_lb_id;
    END IF;
    IF v_storage_id IS NOT NULL THEN
        UPDATE StorageVolumes SET status='inactive' WHERE storage_id=v_storage_id;
    END IF;
    IF v_db_id IS NOT NULL THEN
        UPDATE ManagedDatabases SET status='stopped' WHERE database_id=v_db_id;
    END IF;
    IF v_webapp_id IS NOT NULL THEN
        UPDATE WebApps SET status='stopped' WHERE webapp_id=v_webapp_id;
    END IF;
    UPDATE ResourceUsagePeriods SET ended_at=v_now
      WHERE resource_id=p_resource_id AND ended_at IS NULL;
    UPDATE ResourceRegistry SET status='cancelled',cancelled_at=v_now
      WHERE resource_id=p_resource_id;
    COMMIT;
END$$

DELIMITER ;

-- -------------------- INITIAL APP CONFIGURATION ----------------------------
-- 12 configurable starter prices for the simulated marketplace.
-- These are EXAMPLE tariff values; review/replace before real deployment.
-- Avoid overwriting prices when adding existing database records.

INSERT INTO pricing_rules (resource_type,cloud_class,unit_price)
VALUES
    ('CPU','Economy',2.00),('CPU','Business',3.00),('CPU','Critical',5.00),
    ('RAM','Economy',1.00),('RAM','Business',1.50),('RAM','Critical',2.50),
    ('Storage','Economy',0.03),('Storage','Business',0.06),('Storage','Critical',0.10),
    ('GPU','Economy',4.00),('GPU','Business',6.00),('GPU','Critical',10.00)
ON DUPLICATE KEY UPDATE id=id;
