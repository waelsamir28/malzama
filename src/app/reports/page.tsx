import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getSettings } from "@/lib/settings";
import { fmtMoney } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { ReportTable, PrintButton } from "@/components/ReportTable";
import { MOVE_KIND, ORDER_STATUS } from "@/lib/entities";

function q<T>(query: ReturnType<typeof sql>): T[] {
  return db.all<T>(query);
}

export default async function ReportsPage() {
  const s = await getSettings();
  const m = (v: number | string | null) => fmtMoney(Number(v ?? 0), s.currency);
  const [daily, monthly, profit, paper, consumption, topBooks, topTeachers, late, custBal, supBal, moves] = await Promise.all([
    q<{ d: string; c: number; t: number; p: number }>(sql`select strftime('%Y-%m-%d', created_at) as d, count(*) as c, coalesce(sum(total), 0) as t, coalesce(sum(paid), 0) as p from invoices where status <> 'cancelled' and julianday(created_at) > julianday('now', '-14 days') group by d order by d desc`),
    q<{ d: string; c: number; t: number; p: number }>(sql`select strftime('%Y-%m', created_at) as d, count(*) as c, coalesce(sum(total), 0) as t, coalesce(sum(paid), 0) as p from invoices where status <> 'cancelled' and julianday(created_at) > julianday('now', '-12 months') group by d order by d desc`),
    q<{ d: string; c: number; rev: number; cost: number }>(sql`select strftime('%Y-%m', created_at) as d, count(*) as c, coalesce(sum(total), 0) as rev, coalesce(sum(cost), 0) as cost from orders where status <> 'cancelled' group by d order by d desc limit 12`),
    q<{ d: string; sheets: number; cost: number; pages: number }>(sql`select strftime('%Y-%m', o.created_at) as d, coalesce(sum(i.sheets), 0) as sheets, coalesce(sum(i.unit_cost * i.qty), 0) as cost, coalesce(sum(i.pages * i.qty), 0) as pages from order_items i join orders o on o.id = i.order_id where o.status <> 'cancelled' group by d order by d desc limit 12`),
    q<{ name: string; unit: string; qty: number }>(sql`select m.name, m.unit, abs(sum(s.qty)) as qty from stock_movements s join materials m on m.id = s.material_id where s.kind = 'issue' group by m.name, m.unit order by qty desc`),
    q<{ title: string; teacher: string | null; print_count: number }>(sql`select b.title, t.name as teacher, b.print_count from books b left join teachers t on t.id = b.teacher_id where b.print_count > 0 order by b.print_count desc limit 10`),
    q<{ teacher: string; orders: number; copies: number }>(sql`select teacher_name as teacher, count(distinct order_id) as orders, sum(qty) as copies from order_items where teacher_name is not null group by teacher_name order by orders desc, copies desc limit 10`),
    q<{ number: string; student: string | null; due: string; status: string; total: number }>(sql`select number, student_name as student, due_date as due, status, total from orders where due_date < date('now', 'localtime') and status not in ('delivered', 'cancelled') order by due_date`),
    q<{ name: string; total: number; paid: number }>(sql`select c.name, coalesce(sum(i.total), 0) as total, coalesce(sum(i.paid), 0) as paid from customers c join invoices i on i.customer_id = c.id and i.status <> 'cancelled' group by c.name having sum(i.total) - sum(i.paid) > 0 order by sum(i.total) - sum(i.paid) desc`),
    q<{ name: string; total: number; paid: number }>(sql`select s.name, coalesce(sum(m.total_cost), 0) as total, coalesce(sum(m.paid), 0) as paid from suppliers s join stock_movements m on m.supplier_id = s.id and m.kind = 'purchase' group by s.name having sum(m.total_cost) - sum(m.paid) > 0 order by sum(m.total_cost) - sum(m.paid) desc`),
    q<{ d: string; material: string; kind: string; qty: number }>(sql`select strftime('%Y-%m-%d', s.created_at) as d, m.name as material, s.kind, s.qty from stock_movements s join materials m on m.id = s.material_id order by s.id desc limit 50`),
  ]);

  return (
    <div>
      <PageHeader title="التقارير" subtitle="تصدير Excel (CSV) لكل جدول، وطباعة/حفظ PDF للصفحة كاملة" actions={<PrintButton />} />
      <div className="grid gap-5 xl:grid-cols-2">
        <ReportTable title="المبيعات اليومية (آخر 14 يومًا)" filename="daily-sales" columns={["اليوم", "الفواتير", "المبيعات", "المحصّل"]} rows={daily.map((r) => [r.d, r.c, m(r.t), m(r.p)])} />
        <ReportTable title="المبيعات الشهرية" filename="monthly-sales" columns={["الشهر", "الفواتير", "المبيعات", "المحصّل"]} rows={monthly.map((r) => [r.d, r.c, m(r.t), m(r.p)])} />
        <ReportTable title="الأرباح (من الطلبات)" filename="profit" columns={["الشهر", "الطلبات", "الإيراد", "التكلفة", "الربح"]} rows={profit.map((r) => [r.d, r.c, m(r.rev), m(r.cost), m(r.rev - r.cost)])} />
        <ReportTable title="تكلفة الطباعة واستهلاك الورق" filename="paper" columns={["الشهر", "الصفحات", "الأوراق", "تكلفة الطباعة"]} rows={paper.map((r) => [r.d, r.pages, r.sheets, m(r.cost)])} />
        <ReportTable title="استهلاك الخامات (المصروف)" filename="materials-consumption" columns={["الصنف", "الكمية المصروفة", "الوحدة"]} rows={consumption.map((r) => [r.name, r.qty, r.unit])} />
        <ReportTable title="أكثر الكتب طباعة" filename="top-books" columns={["الكتاب", "المدرس", "مرات الطباعة"]} rows={topBooks.map((r) => [r.title, r.teacher ?? "—", r.print_count])} />
        <ReportTable title="أكثر المدرسين طلبًا" filename="top-teachers" columns={["المدرس", "الطلبات", "النسخ"]} rows={topTeachers.map((r) => [r.teacher, r.orders, r.copies])} />
        <ReportTable title="الطلبات المتأخرة" filename="late-orders" columns={["الطلب", "الطالب", "الموعد", "الحالة", "الإجمالي"]} rows={late.map((r) => [r.number, r.student ?? "—", r.due, ORDER_STATUS[r.status] ?? r.status, m(r.total)])} />
        <ReportTable title="أرصدة العملاء" filename="customer-balances" columns={["العميل", "المشتريات", "المدفوع", "المتبقي"]} rows={custBal.map((r) => [r.name, m(r.total), m(r.paid), m(r.total - r.paid)])} />
        <ReportTable title="أرصدة الموردين" filename="supplier-balances" columns={["المورد", "المشتريات", "المدفوع", "المستحق"]} rows={supBal.map((r) => [r.name, m(r.total), m(r.paid), m(r.total - r.paid)])} />
        <ReportTable title="حركات المخزون (آخر 50)" filename="stock-movements" columns={["التاريخ", "الصنف", "النوع", "الكمية"]} rows={moves.map((r) => [r.d, r.material, MOVE_KIND[r.kind] ?? r.kind, r.qty])} />
      </div>
    </div>
  );
}
