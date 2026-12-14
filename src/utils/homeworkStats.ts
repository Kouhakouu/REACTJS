// Tổng hợp kết quả BTVN cho trang tổng quan của quản lý khối.
// Dữ liệu vào là phản hồi thô của GET /manager/homework-overview; mọi phép tính
// (tỉ lệ nộp, tỉ lệ đúng, phân bố, heatmap, danh sách cần chú ý) làm ở đây để
// đổi bộ lọc lớp không phải gọi lại API.

export interface OverviewClass { id: number; className: string; gradeLevel: string }
export interface OverviewLesson {
    id: number;
    classId: number;
    date: string;        // YYYY-MM-DD theo giờ VN
    totalTasks: number;  // tổng số ý BTVN của buổi
    isLocked: boolean;
    graded: boolean;     // đã chốt hoặc đã có ít nhất 1 HS có điểm
}
export interface OverviewStudent { id: number; fullName: string }
// [lessonId, studentId, attendance(0/1), doneTask|null, totalScore|null]
export type OverviewRecord = [number, number, 0 | 1, number | null, number | null];

export interface HomeworkOverviewResponse {
    grades: string[];
    gradeLevel: string | null;
    weeks: number;
    classes: OverviewClass[];
    lessons: OverviewLesson[];
    students: OverviewStudent[];
    records: OverviewRecord[];
}

// done: đã nộp | missing: có mặt mà không nộp | absent: vắng và không nộp
// pending: buổi chưa chốt mà HS chưa có điểm (có thể trợ giảng chưa chấm tới) | nohw: buổi không có BTVN
export type CellStatus = 'done' | 'missing' | 'absent' | 'pending' | 'nohw';

export interface Cell {
    status: CellStatus;
    attendance: boolean;
    doneTask: number | null;
    totalScore: number | null;
    totalTasks: number;
    rate: number | null;        // tỉ lệ làm đúng 0..1 (chỉ khi done)
    completion: number | null;  // tỉ lệ đã làm 0..1 (chỉ khi done)
}

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const buildCell = (
    lesson: OverviewLesson,
    attendance: boolean,
    doneTask: number | null,
    totalScore: number | null
): Cell => {
    const base = { attendance, doneTask, totalScore, totalTasks: lesson.totalTasks, rate: null, completion: null };
    if (lesson.totalTasks <= 0) return { ...base, status: 'nohw' };
    const submitted = (doneTask ?? 0) > 0 || (totalScore ?? 0) > 0;
    if (submitted) {
        return {
            ...base,
            status: 'done',
            rate: clamp01((totalScore ?? 0) / lesson.totalTasks),
            completion: clamp01((doneTask ?? 0) / lesson.totalTasks)
        };
    }
    // Chỉ khi buổi đã chốt mới kết luận "chưa nộp": buổi đang chấm dở (vd mới chấm 2/30 em)
    // nếu tính luôn thì gần cả lớp bị báo chưa nộp sai.
    if (!lesson.isLocked) return { ...base, status: 'pending' };
    return { ...base, status: attendance ? 'missing' : 'absent' };
};

// Thứ Hai của tuần chứa ngày YYYY-MM-DD -> key "YYYY-MM-DD" + nhãn "dd/MM"
export const weekOf = (ymd: string) => {
    const [y, m, d] = ymd.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    const offset = (date.getUTCDay() + 6) % 7;
    date.setUTCDate(date.getUTCDate() - offset);
    const key = date.toISOString().slice(0, 10);
    const label = `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    return { key, label };
};

export const shortDate = (ymd: string) => {
    const [, m, d] = ymd.split('-');
    return `${d}/${m}`;
};

// Bộ dữ liệu đã lập chỉ mục
export interface Indexed {
    classes: OverviewClass[];
    classById: Map<number, OverviewClass>;
    lessonById: Map<number, OverviewLesson>;
    lessonsByClass: Map<number, OverviewLesson[]>;          // tăng dần theo ngày
    studentById: Map<number, OverviewStudent>;
    // classId -> studentId -> lessonId -> Cell
    cells: Map<number, Map<number, Map<number, Cell>>>;
    weekLabels: Map<string, string>;
}

export const indexOverview = (data: HomeworkOverviewResponse): Indexed => {
    const classById = new Map(data.classes.map(c => [c.id, c]));
    const lessonById = new Map(data.lessons.map(l => [l.id, l]));
    const lessonsByClass = new Map<number, OverviewLesson[]>();
    const weekLabels = new Map<string, string>();
    for (const l of data.lessons) {
        if (!lessonsByClass.has(l.classId)) lessonsByClass.set(l.classId, []);
        lessonsByClass.get(l.classId)!.push(l);
        const w = weekOf(l.date);
        weekLabels.set(w.key, w.label);
    }
    lessonsByClass.forEach(list => list.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id));

    const cells = new Map<number, Map<number, Map<number, Cell>>>();
    for (const [lessonId, studentId, att, done, score] of data.records) {
        const lesson = lessonById.get(lessonId);
        if (!lesson) continue;
        if (!cells.has(lesson.classId)) cells.set(lesson.classId, new Map());
        const byStudent = cells.get(lesson.classId)!;
        if (!byStudent.has(studentId)) byStudent.set(studentId, new Map());
        byStudent.get(studentId)!.set(lessonId, buildCell(lesson, att === 1, done, score));
    }

    return {
        classes: data.classes,
        classById,
        lessonById,
        lessonsByClass,
        studentById: new Map(data.students.map(s => [s.id, s])),
        cells,
        weekLabels
    };
};

// Đếm/tổng hợp một nhóm ô bất kỳ
export interface Agg {
    done: number;
    missing: number;
    absent: number;
    present: number;
    total: number;          // số ô có BTVN đã chấm (done + missing + absent)
    rateSum: number;
    submitRate: number | null;     // done / (done + missing) - không tính HS vắng
    correctRate: number | null;    // TB tỉ lệ đúng của HS đã nộp
    attendanceRate: number | null; // có mặt / tổng
    bins: { high: number; mid: number; low: number }; // ≥80%, 50-79%, <50% (trong số đã nộp)
}

export const emptyAgg = (): Agg => ({
    done: 0, missing: 0, absent: 0, present: 0, total: 0, rateSum: 0,
    submitRate: null, correctRate: null, attendanceRate: null,
    bins: { high: 0, mid: 0, low: 0 }
});

export const addCell = (agg: Agg, cell: Cell) => {
    if (cell.status === 'pending' || cell.status === 'nohw') return;
    agg.total += 1;
    if (cell.attendance) agg.present += 1;
    if (cell.status === 'done') {
        agg.done += 1;
        const r = cell.rate ?? 0;
        agg.rateSum += r;
        if (r >= 0.8) agg.bins.high += 1;
        else if (r >= 0.5) agg.bins.mid += 1;
        else agg.bins.low += 1;
    } else if (cell.status === 'missing') agg.missing += 1;
    else agg.absent += 1;
};

export const finalizeAgg = (agg: Agg): Agg => ({
    ...agg,
    submitRate: agg.done + agg.missing > 0 ? agg.done / (agg.done + agg.missing) : null,
    correctRate: agg.done > 0 ? agg.rateSum / agg.done : null,
    attendanceRate: agg.total > 0 ? agg.present / agg.total : null
});

// Tổng hợp theo tuần cho 1 tập lớp. Trả về Map weekKey -> Agg
export const weeklyAgg = (idx: Indexed, classIds: number[]) => {
    const byWeek = new Map<string, Agg>();
    for (const classId of classIds) {
        const byStudent = idx.cells.get(classId);
        if (!byStudent) continue;
        byStudent.forEach(byLesson => {
            byLesson.forEach((cell, lessonId) => {
                const lesson = idx.lessonById.get(lessonId)!;
                const { key } = weekOf(lesson.date);
                if (!byWeek.has(key)) byWeek.set(key, emptyAgg());
                addCell(byWeek.get(key)!, cell);
            });
        });
    }
    byWeek.forEach((agg, key) => byWeek.set(key, finalizeAgg(agg)));
    return byWeek;
};

// Tổng hợp cho 1 tập buổi học
export const lessonsAgg = (idx: Indexed, classId: number, lessonIds: Set<number>) => {
    const agg = emptyAgg();
    idx.cells.get(classId)?.forEach(byLesson => {
        byLesson.forEach((cell, lessonId) => {
            if (lessonIds.has(lessonId)) addCell(agg, cell);
        });
    });
    return finalizeAgg(agg);
};

// Buổi có BTVN đã chấm của 1 lớp (tăng dần theo ngày)
export const gradedHwLessons = (idx: Indexed, classId: number) =>
    (idx.lessonsByClass.get(classId) || []).filter(l => l.graded && l.totalTasks > 0);

// ---------------------------------------------------------------------------
// Học sinh cần chú ý
// ---------------------------------------------------------------------------
export interface AttentionRow {
    key: string;
    studentId: number;
    fullName: string;
    classId: number;
    className: string;
    reasons: { label: string; level: 'critical' | 'serious' | 'warning' }[];
    severity: number;
    avgRate: number | null;
    missingCount: number;
    gradedCount: number;
    latestLessonId: number | null;
}

export const ATTENTION_RULES = {
    minMissing: 2,      // chưa nộp từ 2 buổi trở lên trong kỳ
    lowRate: 0.5,       // TB làm đúng dưới 50%...
    belowClass: 0.15,   // ...và thấp hơn TB lớp >= 15 điểm % (lớp làm đề khó thì ngưỡng tự hạ xuống)
    minDoneForRate: 2,  // cần ít nhất 2 buổi đã nộp mới đánh giá TB
    dropPoints: 0.25    // buổi gần nhất thấp hơn TB các buổi trước >= 25 điểm %
};

export const buildAttention = (idx: Indexed, classIds: number[]): AttentionRow[] => {
    const rows: AttentionRow[] = [];
    for (const classId of classIds) {
        const cls = idx.classById.get(classId);
        const lessons = gradedHwLessons(idx, classId);
        if (!cls || lessons.length === 0) continue;
        const classAvg = lessonsAgg(idx, classId, new Set(lessons.map(l => l.id))).correctRate;
        const lowThreshold = classAvg === null
            ? ATTENTION_RULES.lowRate
            : Math.min(ATTENTION_RULES.lowRate, classAvg - ATTENTION_RULES.belowClass);
        idx.cells.get(classId)?.forEach((byLesson, studentId) => {
            const student = idx.studentById.get(studentId);
            if (!student) return;
            const seq = lessons.map(l => ({ lesson: l, cell: byLesson.get(l.id) })).filter(x => x.cell);
            if (seq.length === 0) return;

            const doneRates = seq.filter(x => x.cell!.status === 'done').map(x => x.cell!.rate ?? 0);
            const missingCount = seq.filter(x => x.cell!.status === 'missing').length;
            const avgRate = doneRates.length ? doneRates.reduce((s, v) => s + v, 0) / doneRates.length : null;
            const reasons: AttentionRow['reasons'] = [];

            const last = seq[seq.length - 1];
            const prev = seq[seq.length - 2];
            if (last.cell!.status === 'missing' && prev?.cell!.status === 'missing') {
                reasons.push({ label: '2 buổi gần nhất chưa nộp', level: 'critical' });
            }
            if (missingCount >= ATTENTION_RULES.minMissing) {
                reasons.push({ label: `Chưa nộp ${missingCount}/${seq.length} buổi`, level: 'serious' });
            }
            if (avgRate !== null && doneRates.length >= ATTENTION_RULES.minDoneForRate && avgRate < lowThreshold) {
                reasons.push({
                    label: `TB làm đúng ${Math.round(avgRate * 100)}%${classAvg !== null ? ` (lớp ${Math.round(classAvg * 100)}%)` : ''}`,
                    level: 'serious'
                });
            }
            if (last.cell!.status === 'done' && doneRates.length >= 3) {
                const earlier = doneRates.slice(0, -1);
                const earlierAvg = earlier.reduce((s, v) => s + v, 0) / earlier.length;
                const drop = earlierAvg - (last.cell!.rate ?? 0);
                if (drop >= ATTENTION_RULES.dropPoints) {
                    reasons.push({ label: `Buổi gần nhất giảm ${Math.round(drop * 100)} điểm %`, level: 'warning' });
                }
            }
            if (reasons.length === 0) return;

            const weight = { critical: 3, serious: 2, warning: 1 } as const;
            rows.push({
                key: `${classId}_${studentId}`,
                studentId,
                fullName: student.fullName,
                classId,
                className: cls.className,
                reasons,
                severity: reasons.reduce((s, r) => s + weight[r.level], 0),
                avgRate,
                missingCount,
                gradedCount: seq.length,
                latestLessonId: last.lesson.id
            });
        });
    }
    return rows.sort((a, b) =>
        b.severity - a.severity || b.missingCount - a.missingCount ||
        (a.avgRate ?? 1) - (b.avgRate ?? 1) || a.fullName.localeCompare(b.fullName, 'vi'));
};

export const pct = (v: number | null | undefined, digits = 0) =>
    v === null || v === undefined ? '–' : `${(v * 100).toFixed(digits)}%`;
