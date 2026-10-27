-- CreateTable
CREATE TABLE "customer" (
    "id" BIGSERIAL NOT NULL,
    "address" VARCHAR(255) NOT NULL,
    "last_visit_date" TIMESTAMP(6) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "phone_number" VARCHAR(255) NOT NULL,
    "total_visit_count" INTEGER NOT NULL,
    "visit_count" INTEGER NOT NULL,
    "birth_date" DATE,

    CONSTRAINT "customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff" (
    "id" BIGSERIAL NOT NULL,
    "active" BOOLEAN,
    "name" VARCHAR(255) NOT NULL,
    "phone_number" VARCHAR(255),
    "role" VARCHAR(255),

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin" (
    "id" BIGINT NOT NULL DEFAULT 1,
    "name" VARCHAR(255) NOT NULL,
    "password" VARCHAR(255) NOT NULL,
    "phone_number" VARCHAR(255),
    "username" VARCHAR(255) NOT NULL,

    CONSTRAINT "admin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "treatment_category" (
    "id" BIGSERIAL NOT NULL,
    "notes" TEXT,
    "sub_title" VARCHAR(255),
    "title" VARCHAR(255) NOT NULL,

    CONSTRAINT "treatment_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "treatment" (
    "id" BIGSERIAL NOT NULL,
    "active" BOOLEAN NOT NULL,
    "price_type" VARCHAR(255),
    "prices" TEXT,
    "title" VARCHAR(255) NOT NULL,
    "category_id" BIGINT,
    "staff_commission_type" VARCHAR(255),
    "staff_commission_value" DOUBLE PRECISION,

    CONSTRAINT "treatment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "treatment_package" (
    "id" BIGSERIAL NOT NULL,
    "active" BOOLEAN NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "category_id" BIGINT,

    CONSTRAINT "treatment_package_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "treatment_package_items" (
    "package_id" BIGINT NOT NULL,
    "treatment_id" BIGINT NOT NULL,

    CONSTRAINT "treatment_package_items_pkey" PRIMARY KEY ("package_id","treatment_id")
);

-- CreateTable
CREATE TABLE "customer_transaction" (
    "id" BIGSERIAL NOT NULL,
    "actual_price" DOUBLE PRECISION NOT NULL,
    "date" TIMESTAMP(6) NOT NULL,
    "notes" TEXT,
    "payment_method" VARCHAR(255) NOT NULL,
    "customer_id" BIGINT NOT NULL,
    "employee_id" BIGINT NOT NULL,
    "voucher_discount_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "customer_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_transaction_item" (
    "id" BIGSERIAL NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "treatment_type" VARCHAR(255),
    "treatment_id" BIGINT,
    "treatment_package_id" BIGINT,
    "transaction_id" BIGINT NOT NULL,
    "employee_id" BIGINT NOT NULL,

    CONSTRAINT "customer_transaction_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_payroll" (
    "id" BIGSERIAL NOT NULL,
    "base_salary" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL,
    "daily_salary" DOUBLE PRECISION NOT NULL,
    "friday_bonus_amount" DOUBLE PRECISION NOT NULL,
    "friday_bonus_enabled" BOOLEAN NOT NULL,
    "month" VARCHAR(255) NOT NULL,
    "notes" TEXT,
    "quarterly_reward" DOUBLE PRECISION NOT NULL,
    "target_bonus_amount" DOUBLE PRECISION NOT NULL,
    "target_revenue" DOUBLE PRECISION NOT NULL,
    "updated_at" TIMESTAMP(6),
    "work_days" INTEGER NOT NULL,
    "staff_id" BIGINT NOT NULL,
    "finance_expense_id" BIGINT,
    "paid_at" TIMESTAMP(6),
    "pay_date" DATE,
    "payment_method" VARCHAR(255),
    "quarterly_reward_start_month" VARCHAR(255),
    "expense_category_id" VARCHAR(255),
    "expense_category_name" VARCHAR(255),
    "expense_kind" VARCHAR(255),

    CONSTRAINT "staff_payroll_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_payroll_setting" (
    "id" BIGSERIAL NOT NULL,
    "base_salary" DOUBLE PRECISION NOT NULL,
    "daily_salary" DOUBLE PRECISION NOT NULL,
    "friday_bonus_amount" DOUBLE PRECISION NOT NULL,
    "friday_bonus_enabled" BOOLEAN NOT NULL,
    "quarterly_reward_amount" DOUBLE PRECISION NOT NULL,
    "target_bonus_amount" DOUBLE PRECISION NOT NULL,
    "target_revenue" DOUBLE PRECISION NOT NULL,
    "updated_at" TIMESTAMP(6),
    "staff_id" BIGINT NOT NULL,
    "quarterly_reward_start_month" VARCHAR(255),
    "expense_category_id" VARCHAR(255),
    "expense_category_name" VARCHAR(255),
    "expense_kind" VARCHAR(255),

    CONSTRAINT "staff_payroll_setting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_payroll_bonus" (
    "id" BIGSERIAL NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL,
    "date" DATE NOT NULL,
    "notes" TEXT,
    "title" VARCHAR(255) NOT NULL,
    "payroll_id" BIGINT NOT NULL,

    CONSTRAINT "staff_payroll_bonus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_payroll_deduction" (
    "id" BIGSERIAL NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL,
    "date" DATE NOT NULL,
    "notes" TEXT,
    "title" VARCHAR(255) NOT NULL,
    "payroll_id" BIGINT NOT NULL,

    CONSTRAINT "staff_payroll_deduction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_expense" (
    "id" BIGSERIAL NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "category_id" VARCHAR(255),
    "category_name" VARCHAR(255),
    "created_at" TIMESTAMP(6) NOT NULL,
    "date" DATE NOT NULL,
    "kind" VARCHAR(255),
    "notes" TEXT,
    "payment_method" VARCHAR(255),
    "receipt_url" VARCHAR(255),
    "vendor" VARCHAR(255),

    CONSTRAINT "finance_expense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_category" (
    "id" BIGSERIAL NOT NULL,
    "active" BOOLEAN,
    "category_id" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(6),
    "description" TEXT,
    "kind" VARCHAR(255),
    "name" VARCHAR(255) NOT NULL,

    CONSTRAINT "finance_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recurring_expense" (
    "id" BIGSERIAL NOT NULL,
    "active" BOOLEAN,
    "amount" DOUBLE PRECISION NOT NULL,
    "category_id" VARCHAR(255),
    "category_name" VARCHAR(255),
    "created_at" TIMESTAMP(6),
    "frequency" VARCHAR(255),
    "kind" VARCHAR(255),
    "name" VARCHAR(255) NOT NULL,
    "next_due_date" DATE,
    "notes" TEXT,
    "payment_method" VARCHAR(255),
    "end_date" DATE,
    "start_date" DATE,

    CONSTRAINT "recurring_expense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monthly_budget" (
    "id" BIGSERIAL NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "category_id" VARCHAR(255),
    "category_name" VARCHAR(255),
    "created_at" TIMESTAMP(6),
    "kind" VARCHAR(255),
    "month" VARCHAR(255) NOT NULL,

    CONSTRAINT "monthly_budget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_reconciliation" (
    "id" BIGSERIAL NOT NULL,
    "actual_cash" DOUBLE PRECISION NOT NULL,
    "cashier_name" VARCHAR(255),
    "created_at" TIMESTAMP(6),
    "date" DATE NOT NULL,
    "difference" DOUBLE PRECISION NOT NULL,
    "expected_cash" DOUBLE PRECISION NOT NULL,
    "notes" TEXT,
    "status" VARCHAR(255),

    CONSTRAINT "cash_reconciliation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_template" (
    "id" BIGSERIAL NOT NULL,
    "active" BOOLEAN NOT NULL,
    "created_at" TIMESTAMP(6),
    "description" TEXT,
    "discount_type" VARCHAR(255) NOT NULL,
    "discount_value" DOUBLE PRECISION NOT NULL,
    "minimum_transaction" DOUBLE PRECISION NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "validity_days" INTEGER NOT NULL,
    "applies_to_all" BOOLEAN NOT NULL,

    CONSTRAINT "voucher_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_template_treatment_ids" (
    "voucher_template_id" BIGINT NOT NULL,
    "treatment_id" BIGINT NOT NULL,

    CONSTRAINT "voucher_template_treatment_ids_pkey" PRIMARY KEY ("voucher_template_id","treatment_id")
);

-- CreateTable
CREATE TABLE "voucher_template_package_ids" (
    "voucher_template_id" BIGINT NOT NULL,
    "treatment_package_id" BIGINT NOT NULL,

    CONSTRAINT "voucher_template_package_ids_pkey" PRIMARY KEY ("voucher_template_id","treatment_package_id")
);

-- CreateTable
CREATE TABLE "member_voucher" (
    "id" BIGSERIAL NOT NULL,
    "assigned_at" TIMESTAMP(6) NOT NULL,
    "code" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMP(6) NOT NULL,
    "status" VARCHAR(255) NOT NULL,
    "customer_id" BIGINT NOT NULL,
    "template_id" BIGINT NOT NULL,
    "used_transaction_id" BIGINT,
    "snapshot_applies_to_all" BOOLEAN,
    "snapshot_description" TEXT,
    "snapshot_discount_type" VARCHAR(255),
    "snapshot_discount_value" DOUBLE PRECISION,
    "snapshot_min_trx" DOUBLE PRECISION,
    "snapshot_name" VARCHAR(255),
    "snapshot_validity_days" INTEGER,

    CONSTRAINT "member_voucher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "member_voucher_treatment_ids" (
    "member_voucher_id" BIGINT NOT NULL,
    "treatment_id" BIGINT NOT NULL,

    CONSTRAINT "member_voucher_treatment_ids_pkey" PRIMARY KEY ("member_voucher_id","treatment_id")
);

-- CreateTable
CREATE TABLE "member_voucher_package_ids" (
    "member_voucher_id" BIGINT NOT NULL,
    "treatment_package_id" BIGINT NOT NULL,

    CONSTRAINT "member_voucher_package_ids_pkey" PRIMARY KEY ("member_voucher_id","treatment_package_id")
);

-- CreateTable
CREATE TABLE "pos_session" (
    "token_hash" TEXT NOT NULL,
    "admin_id" BIGINT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pos_session_pkey" PRIMARY KEY ("token_hash")
);

-- CreateTable
CREATE TABLE "pos_audit" (
    "id" BIGSERIAL NOT NULL,
    "admin_id" BIGINT NOT NULL,
    "action" TEXT NOT NULL,
    "entity_id" BIGINT NOT NULL,
    "request_key" TEXT,
    "request_digest" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pos_audit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pos_session_admin_id_idx" ON "pos_session"("admin_id");

-- CreateIndex
CREATE UNIQUE INDEX "pos_audit_request_key_key" ON "pos_audit"("request_key");

-- AddForeignKey
ALTER TABLE "treatment" ADD CONSTRAINT "treatment_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "treatment_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_package" ADD CONSTRAINT "treatment_package_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "treatment_category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_package_items" ADD CONSTRAINT "treatment_package_items_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "treatment_package"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "treatment_package_items" ADD CONSTRAINT "treatment_package_items_treatment_id_fkey" FOREIGN KEY ("treatment_id") REFERENCES "treatment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_transaction" ADD CONSTRAINT "customer_transaction_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_transaction" ADD CONSTRAINT "customer_transaction_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_transaction_item" ADD CONSTRAINT "customer_transaction_item_treatment_id_fkey" FOREIGN KEY ("treatment_id") REFERENCES "treatment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_transaction_item" ADD CONSTRAINT "customer_transaction_item_treatment_package_id_fkey" FOREIGN KEY ("treatment_package_id") REFERENCES "treatment_package"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_transaction_item" ADD CONSTRAINT "customer_transaction_item_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "customer_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_transaction_item" ADD CONSTRAINT "customer_transaction_item_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_payroll" ADD CONSTRAINT "staff_payroll_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_payroll_setting" ADD CONSTRAINT "staff_payroll_setting_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_payroll_bonus" ADD CONSTRAINT "staff_payroll_bonus_payroll_id_fkey" FOREIGN KEY ("payroll_id") REFERENCES "staff_payroll"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_payroll_deduction" ADD CONSTRAINT "staff_payroll_deduction_payroll_id_fkey" FOREIGN KEY ("payroll_id") REFERENCES "staff_payroll"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_template_treatment_ids" ADD CONSTRAINT "voucher_template_treatment_ids_voucher_template_id_fkey" FOREIGN KEY ("voucher_template_id") REFERENCES "voucher_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_template_treatment_ids" ADD CONSTRAINT "voucher_template_treatment_ids_treatment_id_fkey" FOREIGN KEY ("treatment_id") REFERENCES "treatment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_template_package_ids" ADD CONSTRAINT "voucher_template_package_ids_voucher_template_id_fkey" FOREIGN KEY ("voucher_template_id") REFERENCES "voucher_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_template_package_ids" ADD CONSTRAINT "voucher_template_package_ids_treatment_package_id_fkey" FOREIGN KEY ("treatment_package_id") REFERENCES "treatment_package"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_voucher" ADD CONSTRAINT "member_voucher_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_voucher" ADD CONSTRAINT "member_voucher_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "voucher_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_voucher" ADD CONSTRAINT "member_voucher_used_transaction_id_fkey" FOREIGN KEY ("used_transaction_id") REFERENCES "customer_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_voucher_treatment_ids" ADD CONSTRAINT "member_voucher_treatment_ids_member_voucher_id_fkey" FOREIGN KEY ("member_voucher_id") REFERENCES "member_voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_voucher_treatment_ids" ADD CONSTRAINT "member_voucher_treatment_ids_treatment_id_fkey" FOREIGN KEY ("treatment_id") REFERENCES "treatment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_voucher_package_ids" ADD CONSTRAINT "member_voucher_package_ids_member_voucher_id_fkey" FOREIGN KEY ("member_voucher_id") REFERENCES "member_voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "member_voucher_package_ids" ADD CONSTRAINT "member_voucher_package_ids_treatment_package_id_fkey" FOREIGN KEY ("treatment_package_id") REFERENCES "treatment_package"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_session" ADD CONSTRAINT "pos_session_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pos_audit" ADD CONSTRAINT "pos_audit_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Satu akun login; staf dan pelanggan tidak memiliki kredensial.
ALTER TABLE admin ADD CONSTRAINT admin_single_account CHECK (id = 1);
CREATE INDEX customer_transaction_customer_date_idx ON customer_transaction (customer_id, date);
CREATE INDEX customer_transaction_date_idx ON customer_transaction (date);
CREATE INDEX customer_transaction_item_transaction_idx ON customer_transaction_item (transaction_id);
CREATE INDEX member_voucher_customer_idx ON member_voucher (customer_id);
CREATE INDEX staff_payroll_staff_month_idx ON staff_payroll (staff_id, month);
CREATE TRIGGER immutable_pos_audit BEFORE UPDATE OR DELETE ON pos_audit
  FOR EACH ROW EXECUTE FUNCTION reject_ledger_change();
CREATE TRIGGER immutable_customer_transactions BEFORE UPDATE OR DELETE ON customer_transaction
  FOR EACH ROW EXECUTE FUNCTION reject_ledger_change();
CREATE TRIGGER immutable_customer_transaction_items BEFORE UPDATE OR DELETE ON customer_transaction_item
  FOR EACH ROW EXECUTE FUNCTION reject_ledger_change();
