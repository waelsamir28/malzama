// تعريفات الكيانات العامة (بيانات فقط — تُستخدم في الواجهة والخادم)
export type FieldType = "text" | "int" | "num" | "textarea" | "select";
export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string; // مفتاح قائمة الخيارات
};

export type EntityKey = "stages" | "grades" | "subjects" | "teachers" | "customers" | "suppliers";

export const ENTITIES: Record<EntityKey, { title: string; fields: Field[] }> = {
  stages: {
    title: "مرحلة تعليمية",
    fields: [
      { name: "name", label: "اسم المرحلة", type: "text", required: true },
      { name: "sortOrder", label: "الترتيب", type: "int" },
    ],
  },
  grades: {
    title: "صف دراسي",
    fields: [
      { name: "stageId", label: "المرحلة", type: "select", options: "stages", required: true },
      { name: "name", label: "اسم الصف", type: "text", required: true },
      { name: "sortOrder", label: "الترتيب", type: "int" },
    ],
  },
  subjects: {
    title: "مادة دراسية",
    fields: [
      { name: "name", label: "اسم المادة", type: "text", required: true },
      { name: "gradeId", label: "الصف", type: "select", options: "grades" },
      { name: "teacherId", label: "المدرس", type: "select", options: "teachers" },
    ],
  },
  teachers: {
    title: "مدرس",
    fields: [
      { name: "name", label: "الاسم", type: "text", required: true },
      { name: "phone", label: "الهاتف", type: "text" },
      { name: "specialty", label: "المادة / التخصص", type: "text" },
      { name: "notes", label: "ملاحظات", type: "textarea" },
    ],
  },
  customers: {
    title: "عميل",
    fields: [
      { name: "name", label: "الاسم", type: "text", required: true },
      { name: "phone", label: "الهاتف", type: "text" },
      { name: "address", label: "العنوان", type: "text" },
      { name: "notes", label: "ملاحظات", type: "textarea" },
    ],
  },
  suppliers: {
    title: "مورد",
    fields: [
      { name: "name", label: "الاسم", type: "text", required: true },
      { name: "phone", label: "الهاتف", type: "text" },
      { name: "address", label: "العنوان", type: "text" },
      { name: "notes", label: "ملاحظات", type: "textarea" },
    ],
  },
};

export const ORDER_STATUS: Record<string, string> = {
  new: "جديد",
  in_progress: "قيد التنفيذ",
  ready: "جاهز للتسليم",
  delivered: "تم التسليم",
  cancelled: "ملغي",
};

export const PRINT_STATUS: Record<string, string> = {
  prepared: "تم التجهيز",
  opened: "فُتح في Foxit",
  printing: "قيد الطباعة",
  confirmed: "تأكيد خروج الورق",
  completed: "مكتمل",
  failed: "فشل",
  cancelled: "ملغي",
};

export const BOOK_STATUS: Record<string, string> = {
  available: "متاح",
  draft: "مسودة",
  archived: "مؤرشف",
};

export const MATERIAL_CATEGORY: Record<string, string> = {
  paper: "ورق",
  wire: "سلك",
  cover: "أغلفة",
  carton: "كرتون",
  staples: "دبابيس",
  packaging: "تغليف",
  other: "أخرى",
};

export const MOVE_KIND: Record<string, string> = {
  opening: "رصيد افتتاحي",
  purchase: "شراء",
  issue: "صرف",
  adjust: "تسوية / جرد",
};
