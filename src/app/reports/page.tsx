import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getSettings } from "@/lib/settings";
import { fmtMoney } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { ReportTable, PrintButton } from "@/components/ReportTable";
import { MOVE_KIND, ORDER_STATUS } from "@/lib/entities";

async function q<T>(query: ReturnType<typeof sql>): Promise<T[]> {
  const r = await db.execute(query);
  return r.rows as T[];
}

export default async function ReportsPage() {
  const s = await getSettings();
  const m = (v: number | string | null) => fmtMoney(Number(v ?? 0), s.currency);
  const [daily, monthly, profit, paper, consumption, topBooks, topTeachers, late, custBal, supBal, moves] = await Promise.all([
    q<{ d: string; c: number; t: number; p: number }>(sql`select to_char(created_at::date,'YYYY-MM-DD') d, count(*)::int c, sum(total)::float t, sum(paid)::float p from invoices where status<>'cancelled' and created_at > now() - interval '14 days' group by 1 order by 1 desc`),
    q<{ d: string; c: number; t: number; p: number }>(sql`select to_char(created_at,'YYYY-MM') d, count(*)::int c, sum(total)::float t, sum(paid)::float p from invoices where status<>'cancelled' and created_at > now() - interval '12 months' group by 1 order by 1 desc`),
    q<{ d: string; c: number; rev: number; cost: number }>(sql`select to_char(created_at,'YYYY-MM') d, count(*)::int c, sum(total)::float rev, sum(cost)::float cost from orders where status<>'cancelled' group by 1 order by 1 desc limit 12`),
    q<{ d: string; sheets: number; cost: number; pages: number }>(sql`select to_char(o.created_at,'YYYY-MM') d, sum(i.sheets)::int sheets, sum(i.unit_cost*i.qty)::float cost, sum(i.pages*i.qty)::int pages from order_items i join orders o on o.id=i.order_id where o.status<>'cancelled' group by 1 order by 1 desc limit 12`),
    q<{ name: string; unit: string; qty: number }>(sql`select m.name, m.unit, abs(sum(s.qty))::float qty from stock_movements s join materials m on m.id=s.material_id where s.kind='issue' group by m.name, m.unit order by 3 desc`),
    q<{ title: string; teacher: string | null; print_count: number }>(sql`select b.title, t.name teacher, b.print_count from books b left join teachers t on t.id=b.teacher_id where b.print_count>0 order by b.print_count desc limit 10`),
    q<{ teacher: string; orders: number; copies: number }>(sql`select teacher_name teacher, count(distinct order_id)::int orders, sum(qty)::int copies from order_items where teacher_name is not null group by 1 order by 2 desc, 3 desc limit 10`),
    q<{ number: string; student: string | null; due: string; status: string; total: number }>(sql`select number, student_name student, to_char(due_date,'YYYY-MM-DD') due, status, total::float from orders where due_date < current_date and status not in ('delivered','cancelled') order by due_date`),
    q<{ name: string; total: number; paid: number }>(sql`select c.name, coalesce(sum(i.total),0)::float total, coalesce(sum(i.paid),0)::float paid from customers c join invoices i on i.customer_id=c.id and i.status<>'cancelled' group by c.name having sum(i.total)-sum(i.paid) > 0 order by sum(i.total)-sum(i.paid) desc`),
    q<{ name: string; total: number; paid: number }>(sql`select s.name, coalesce(sum(m.total_cost),0)::float total, coalesce(sum(m.paid),0)::float paid from suppliers s join stock_movements m on m.supplier_id=s.id and m.kind='purchase' group by s.name having sum(m.total_cost)-sum(m.paid) > 0 order by sum(m.total_cost)-sum(m.paid) desc`),
    q<{ d: string; material: string; kind: string; qty: number }>(sql`select to_char(s.created_at,'YYYY-MM-DD') d, m.name material, s.kind, s.qty::float qty from stock_movements s join materials m on m.id=s.material_id order by s.id desc limit 50`),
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
