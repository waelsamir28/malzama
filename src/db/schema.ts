import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  numeric,
  date,
  index,
} from "drizzle-orm/pg-core";

const money = (name: string) => numeric(name, { precision: 12, scale: 2, mode: "number" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
});

export const stages = pgTable("stages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const grades = pgTable("grades", {
  id: serial("id").primaryKey(),
  stageId: integer("stage_id").references(() => stages.id),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const teachers = pgTable("teachers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone"),
  specialty: text("specialty"),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  gradeId: integer("grade_id").references(() => grades.id, { onDelete: "set null" }),
  teacherId: integer("teacher_id").references(() => teachers.id, { onDelete: "set null" }),
  name: text("name").notNull(),
});

export const books = pgTable(
  "books",
  {
    id: serial("id").primaryKey(),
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
    isFavorite: boolean("is_favorite").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("books_title_idx").on(t.title), index("books_grade_idx").on(t.gradeId)],
);

export const bookParts = pgTable("book_parts", {
  id: serial("id").primaryKey(),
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

export const bookVersions = pgTable("book_versions", {
  id: serial("id").primaryKey(),
  bookId: integer("book_id")
    .notNull()
    .references(() => books.id, { onDelete: "cascade" }),
  path: text("path").notNull(),
  pages: integer("pages").notNull().default(0),
  note: text("note"),
  createdAt: createdAt(),
});

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone"),
  address: text("address"),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const suppliers = pgTable("suppliers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  phone: text("phone"),
  address: text("address"),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const basketItems = pgTable("basket_items", {
  id: serial("id").primaryKey(),
  bookId: integer("book_id")
    .notNull()
    .references(() => books.id, { onDelete: "cascade" }),
  partId: integer("part_id").references(() => bookParts.id, { onDelete: "cascade" }),
  qty: integer("qty").notNull().default(1),
  duplex: boolean("duplex").notNull().default(true),
  color: boolean("color").notNull().default(false),
  createdAt: createdAt(),
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  number: text("number").notNull(),
  customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
  studentName: text("student_name"),
  status: text("status").notNull().default("new"),
  dueDate: date("due_date"),
  subtotal: money("subtotal").notNull().default(0),
  discount: money("discount").notNull().default(0),
  total: money("total").notNull().default(0),
  cost: money("cost").notNull().default(0),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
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
  duplex: boolean("duplex").notNull().default(true),
  color: boolean("color").notNull().default(false),
  unitPrice: money("unit_price").notNull().default(0),
  unitCost: money("unit_cost").notNull().default(0),
  lineTotal: money("line_total").notNull().default(0),
});

export const printJobs = pgTable("print_jobs", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }),
  bookId: integer("book_id").references(() => books.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  printer: text("printer"),
  copies: integer("copies").notNull().default(1),
  pageRange: text("page_range"),
  color: boolean("color").notNull().default(false),
  duplex: boolean("duplex").notNull().default(true),
  status: text("status").notNull().default("prepared"),
  notes: text("notes"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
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

export const invoiceItems = pgTable("invoice_items", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  qty: integer("qty").notNull().default(1),
  unitPrice: money("unit_price").notNull().default(0),
  total: money("total").notNull().default(0),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  invoiceId: integer("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  amount: money("amount").notNull().default(0),
  method: text("method").notNull().default("cash"),
  note: text("note"),
  createdAt: createdAt(),
});

export const materials = pgTable("materials", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull().default("paper"),
  unit: text("unit").notNull().default("قطعة"),
  quantity: numeric("quantity", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  reorderLevel: numeric("reorder_level", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  unitCost: money("unit_cost").notNull().default(0),
  supplierId: integer("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const stockMovements = pgTable("stock_movements", {
  id: serial("id").primaryKey(),
  materialId: integer("material_id")
    .notNull()
    .references(() => materials.id, { onDelete: "cascade" }),
  supplierId: integer("supplier_id").references(() => suppliers.id, { onDelete: "set null" }),
  kind: text("kind").notNull(),
  qty: numeric("qty", { precision: 14, scale: 2, mode: "number" }).notNull(),
  totalCost: money("total_cost").notNull().default(0),
  paid: money("paid").notNull().default(0),
  note: text("note"),
  createdAt: createdAt(),
});

export const activities = pgTable("activities", {
  id: serial("id").primaryKey(),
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
