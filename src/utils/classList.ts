import { mapStudyDayToDayjsDay } from '@/utils/study_day';

export interface ClassListItem {
    id: number;
    className: string;
    gradeLevel?: string | null;
    studentsCount?: number;
    schedule?: { study_day: string; start_time: string; end_time: string } | null;
}

export interface ClassListFilter {
    keyword: string;
    grade?: string;
    day?: number;
}

// Lưu riêng theo tài khoản, vì nhiều trợ giảng có thể dùng chung một máy
const storageKey = (userId: number) => `assistant-class-list:${userId}`;

// Thứ tự lớp người dùng tự xếp (danh sách id)
export const loadClassOrder = (userId?: number): number[] => {
    if (userId == null) return [];
    try {
        const raw = JSON.parse(localStorage.getItem(storageKey(userId)) || '[]');
        return Array.isArray(raw) ? raw.filter((id: unknown) => typeof id === 'number') : [];
    } catch {
        return [];
    }
};

export const saveClassOrder = (userId: number | undefined, order: number[]): boolean => {
    if (userId == null) return false;
    try {
        localStorage.setItem(storageKey(userId), JSON.stringify(order));
        return true;
    } catch {
        return false;
    }
};

const normalizeText = (s: string) =>
    s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd').trim();

// Thứ Hai = 1 ... Chủ Nhật = 7; null nếu lớp chưa có lịch
export const classWeekday = (c: ClassListItem): number | null => {
    const day = c.schedule ? mapStudyDayToDayjsDay(c.schedule.study_day) : null;
    return day === 0 ? 7 : day;
};

export const weekdayLabel = (day: number) => (day === 7 ? 'Chủ Nhật' : `Thứ ${day + 1}`);

// Lớp mới được phân công (chưa có trong thứ tự đã lưu) xuống cuối
export const sortClasses = <T extends ClassListItem>(classes: T[], order: number[]): T[] => {
    const position = new Map(order.map((id, index) => [id, index]));
    const rank = (c: T) => position.get(c.id) ?? order.length;
    return [...classes].sort((a, b) => rank(a) - rank(b));
};

export const matchesClassFilter = (c: ClassListItem, { keyword, grade, day }: ClassListFilter): boolean =>
    normalizeText(c.className).includes(normalizeText(keyword))
    && (grade === undefined || String(c.gradeLevel) === grade)
    && (day === undefined || classWeekday(c) === day);
