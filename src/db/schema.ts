import {
  sqliteTable,
  integer,
  text,
  real,
  index,
} from "drizzle-orm/sqlite-core";

const money = (name: string) => real(name);
const createdAt = () => text("created_at").notNull().$defaultFn(() => new Date().toISOString());

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
});

export const stages = sqliteTable("stages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const grades = sqliteTable("grades", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  stageId: integer("stage_id").references(() => stages.id),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const teachers = sqliteTable("teachers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone"),
  specialty: text("specialty"),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const subjects = sqliteTable("subjects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  gradeId: integer("grade_id").references(() => grades.id, { onDelete: "set null" }),
  teacherId: integer("teacher_id").references(() => teachers.id, { onDelete: "set null" }),
  name: text("name").notNull(),
});

export const books = sqliteTable(
  "books",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    teacherId: integer("teacher_id").references(() => teachers.id, { onDelete: "set null" }),
    subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    gradeId: integer("grade_id").references(() => grades.id, { onDelete: "set null" }),
    description: text("description"),
    coverColor: text("cover_color").notNull().default("#2563EB"),
    coverPath: text("cover_path"),
    pdfPath: text("pdf_path"),
    pages: integer("pages").notNull().default(0),
    price: money("price").notNull().default(0),
    printNotes: text("print_notes"),
    printCount: integer("print_count").notNull().default(0),
    status: text("status").notNull().default("available"),
    isFavorite: integer("is_favorite", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
    updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
  },
  (t) => [index("books_title_idx").on(t.title), index("books_grade_idx").on(t.gradeId)],
);

export const bookParts = sqliteTable("book_parts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookId: integer("book_id")
    .notNull()
    .references(() => books.id, { onDelete: "cascade" }),
  partNo: integer("part_no").notNull().default(1),
  name: text("name").notNull(),
  fromPage: integer("from_page").notNull().default(1),
  toPage: integer("to_page").notNull().default(1),
  pages: integer("pages").notNull().default(1),
  createdAt: createdAt(),
});

export const bookVersions = sqliteTable("book_versions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookId: integer("book_id")
    .notNull()
    .references(() => books.id, { onDelete: "cascade" }),
  path: text("path").notNull(),
  pages: integer("pages").notNull().default(0),
  note: text("note"),
  createdAt: createdAt(),
});

export const customers = sqliteTable("customers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone"),
  address: text("address"),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const suppliers = sqliteTable("suppliers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone"),
  address: text("address"),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const basketItems = sqliteTable("basket_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookId: integer("book_id")
    .notNull()
    .references(() => books.id, { onDelete: "cascade" }),
  partId: integer("part_id").references(() => bookParts.id, { onDelete: "cascade" }),
  qty: integer("qty").notNull().default(1),
  duplex: integer("duplex", { mode: "boolean" }).notNull().default(true),
  color: integer("color", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAt(),
});

export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  number: text("number").notNull(),
  customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
  studentName: text("student_name"),
  status: text("status").notNull().default("new"),
  dueDate: text("due_date"),
  subtotal: money("subtotal").notNull().default(0),
  discount: money("discount").notNull().default(0),
  total: money("total").notNull().default(0),
  cost: money("cost").notNull().default(0),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const orderItems = sqliteTable("order_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  bookId: integer("book_id").references(() => books.id, { onDelete: "set null" }),
  partId: integer("part_id").references(() => bookParts.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  teacherName: text("teacher_name"),
  pages: integer("pages").notNull().default(0),
  sheets: integer("sheets").notNull().default(0),
  qty: integer("qty").notNull().default(1),
  duplex: integer("duplex", { mode: "boolean" }).notNull().default(true),
  color: integer("color", { mode: "boolean" }).notNull().default(false),
  unitPrice: money("unit_price").notNull().default(0),
  unitCost: money("unit_cost").notNull().default(0),
  lineTotal: money("line_total").notNull().default(0),
});

export const printJobs = sqliteTable("print_jobs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  bookId: integer("book_id").references(() => books.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  printer: text("printer"),
  copies: integer("copies").notNull().default(1),
  pageRange: text("page_range"),
  color: integer("color", { mode: "boolean" }).notNull().default(false),
  duplex: integer("duplex", { mode: "boolean" }).notNull().default(true),
  status: text("status").notNull().default("prepared"),
  notes: text("notes"),
  createdAt: createdAt(),
  updatedAt: text("updated_at").notNull().$defaultFn(() => new Date().toISOString()),
});

export const invoices = sqliteTable("invoices", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  number: text("number").notNull(),
  customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  kind: text("kind").notNull().default("cash"),
  status: text("status").notNull().default("open"),
  subtotal: money("subtotal").notNull().default(0),
  discount: money("discount").notNull().default(0),
  total: money("total").notNull().default(0),
  paid: money("paid").notNull().default(0),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const invoiceItems = sqliteTable("invoice_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  invoiceId: integer("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  qty: integer("qty").notNull().default(1),
  unitPrice: money("unit_price").notNull().default(0),
  total: money("total").notNull().default(0),
});

export const payments = sqliteTable("payments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  invoiceId: integer("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  amount: money("amount").notNull().default(0),
  method: text("method").notNull().default("cash"),
  note: text("note"),
  createdAt: createdAt(),
});

export const materials = sqliteTable("materials", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull().default("paper"),
  unit: text("unit").notNull().default("قطعة"),
  quantity: real("quantity").notNull().default(0),
  reorderLevel: real("reorder_level").notNull().default(0),
  unitCost: money("unit_cost").notNull().default(0),
  supplierId: integer("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const stockMovements = sqliteTable("stock_movements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  materialId: integer("material_id")
    .notNull()
    .references(() => materials.id, { onDelete: "cascade" }),
  supplierId: integer("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
  kind: text("kind").notNull(),
  qty: real("qty").notNull(),
  totalCost: money("total_cost").notNull().default(0),
  paid: money("paid").notNull().default(0),
  note: text("note"),
  createdAt: createdAt(),
});

export const activities = sqliteTable("activities", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull().default("info"),
  text: text("text").notNull(),
  createdAt: createdAt(),
});

export const BACKUP_TABLES = [
  "settings",
  "stages",
  "grades",
  "teachers",
  "subjects",
  "books",
  "book_parts",
  "book_versions",
  "customers",
  "suppliers",
  "basket_items",
  "orders",
  "order_items",
  "print_jobs",
  "invoices",
  "invoice_items",
  "payments",
  "materials",
  "stock_movements",
  "activities",
] as const;
