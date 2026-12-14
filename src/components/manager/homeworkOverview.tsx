'use client'

// Tổng quan kết quả BTVN của khối dành cho quản lý.
// Bố cục đi từ tổng thể -> chi tiết:
//   1. Thẻ KPI tuần gần nhất (so với tuần trước)
//   2. Xu hướng theo tuần (tỉ lệ đúng / tỉ lệ nộp / đi học) + phân bố mức độ buổi gần nhất từng lớp
//   3. Bảng so sánh các lớp
//   4. Bảng điểm từng học sinh (heatmap HS x buổi) và danh sách học sinh cần chú ý

import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    Alert, Button, Card, Col, Empty, Progress, Row, Segmented, Select, Space, Spin,
    Table, Tabs, Tag, Tooltip, Typography
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
    ArrowDownOutlined, ArrowUpOutlined, CheckCircleOutlined, CloseCircleOutlined,
    ExclamationCircleOutlined, InfoCircleOutlined, MinusOutlined, WarningOutlined
} from '@ant-design/icons';
import {
    Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer,
    Tooltip as ChartTooltip, XAxis, YAxis
} from 'recharts';
import { AuthContext } from '@/library/authContext';
import StudentHomeworkDrawer from './studentHomeworkDrawer';
import {
    AttentionRow, Cell, HomeworkOverviewResponse, Indexed, OverviewLesson,
    buildAttention, gradedHwLessons, indexOverview, lessonsAgg, pct, shortDate, weekOf, weeklyAgg
} from '@/utils/homeworkStats';

const { Title, Text } = Typography;

// Bảng màu phân loại cố định theo thứ tự (màu đi theo lớp, không theo thứ hạng)
const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const AVG_COLOR = '#666666';
const INK = '#191919';
const INK_2 = '#666666';
const GRID = '#e7e7e7';
const GOOD = '#006c10';
const CRITICAL = '#dc3c3d';

// Thang tuần tự 1 màu (xanh) cho tỉ lệ làm đúng: nhạt = thấp, đậm = cao
const HEAT_STEPS: { min: number; bg: string; fg: string; label: string }[] = [
    { min: 0.8, bg: '#1b64be', fg: '#ffffff', label: '≥ 80%' },
    { min: 0.6, bg: '#338ced', fg: '#ffffff', label: '60–79%' },
    { min: 0.4, bg: '#6aabf1', fg: INK, label: '40–59%' },
    { min: 0.2, bg: '#9dc8f7', fg: INK, label: '20–39%' },
    { min: 0, bg: '#cce3fd', fg: INK, label: '< 20%' },
];
const heatStep = (rate: number) => HEAT_STEPS.find(s => rate >= s.min) ?? HEAT_STEPS[HEAT_STEPS.length - 1];

// Trạng thái không phải điểm: luôn có ký hiệu kèm màu, không dùng màu đơn thuần
const STATUS_STYLE = {
    missing: { bg: '#fdecec', fg: CRITICAL, border: '#f5b5b5', symbol: '✗', label: 'Chưa nộp' },
    absent: { bg: '#f0f0f0', fg: INK_2, border: '#d9d9d9', symbol: 'V', label: 'Vắng' },
    pending: { bg: '#ffffff', fg: '#8c8c8c', border: '#bfbfbf', symbol: '…', label: 'Chưa có điểm (buổi chưa chốt)' },
    nohw: { bg: '#fafafa', fg: '#bfbfbf', border: '#f0f0f0', symbol: '—', label: 'Không có BTVN' },
} as const;

// Phân bố mức độ: 3 bậc xanh (thứ tự) + đỏ "chưa nộp" + xám "vắng"
const DIST_KEYS = [
    { key: 'high', label: 'Đúng ≥ 80%', color: '#1b64be' },
    { key: 'mid', label: 'Đúng 50–79%', color: '#519ced' },
    { key: 'low', label: 'Đúng < 50%', color: '#84b9f3' },
    { key: 'missing', label: 'Chưa nộp', color: CRITICAL },
    { key: 'absent', label: 'Vắng', color: '#c2c2c2' },
] as const;

type Metric = 'correctRate' | 'submitRate' | 'attendanceRate';
const METRICS: { value: Metric; label: string; hint: string }[] = [
    { value: 'correctRate', label: 'Tỉ lệ làm đúng', hint: 'Trung bình (số ý làm đúng / tổng số ý BTVN) của các HS đã nộp' },
    { value: 'submitRate', label: 'Tỉ lệ nộp bài', hint: 'Số HS nộp BTVN / số HS có mặt (không tính HS vắng)' },
    { value: 'attendanceRate', label: 'Tỉ lệ đi học', hint: 'Số HS có mặt / sĩ số buổi học' },
];

const lessonUrl = (classId: number, lessonId: number) =>
    `/manager/managing/${classId}/lessons/${lessonId}/students-performance`;

const toPct = (v: number | null | undefined) => (v === null || v === undefined ? null : Math.round(v * 100));

// ---------------------------------------------------------------------------
// Thành phần nhỏ
// ---------------------------------------------------------------------------

// Chênh lệch so với tuần trước. higherIsBetter=false cho chỉ số "chưa nộp".
const Delta = ({ diff, unit, higherIsBetter = true }: { diff: number | null; unit: string; higherIsBetter?: boolean }) => {
    if (diff === null) return <Text type="secondary" style={{ fontSize: 12 }}>Chưa có tuần trước để so sánh</Text>;
    if (diff === 0) return <Text type="secondary" style={{ fontSize: 12 }}><MinusOutlined /> Không đổi so với tuần trước</Text>;
    const good = higherIsBetter ? diff > 0 : diff < 0;
    return (
        <Text style={{ fontSize: 12, color: good ? GOOD : CRITICAL }}>
            {diff > 0 ? <ArrowUpOutlined /> : <ArrowDownOutlined />} {diff > 0 ? '+' : ''}{diff}{unit} so với tuần trước
        </Text>
    );
};

const KpiCard = ({ title, hint, value, suffix, footer, onClick }: {
    title: string; hint: string; value: React.ReactNode; suffix?: React.ReactNode;
    footer: React.ReactNode; onClick?: () => void;
}) => (
    <Card
        size="small"
        hoverable={Boolean(onClick)}
        onClick={onClick}
        style={{ height: '100%' }}
        styles={{ body: { padding: 16 } }}
    >
        <Space size={4} style={{ color: INK_2 }}>
            <span>{title}</span>
            <Tooltip title={hint}><InfoCircleOutlined style={{ fontSize: 12 }} /></Tooltip>
        </Space>
        <div style={{ fontSize: 30, fontWeight: 600, color: INK, lineHeight: 1.3, margin: '4px 0' }}>
            {value}
            {suffix && <span style={{ fontSize: 14, fontWeight: 400, color: INK_2, marginLeft: 6 }}>{suffix}</span>}
        </div>
        {footer}
    </Card>
);

const HeatCell = ({ cell, studentName, lesson, onOpen }: {
    cell: Cell | undefined; studentName: string; lesson: OverviewLesson; onOpen: () => void;
}) => {
    const base: React.CSSProperties = {
        height: 28, lineHeight: '26px', borderRadius: 4, fontSize: 12, fontWeight: 600,
        textAlign: 'center', cursor: 'pointer', border: '1px solid transparent', userSelect: 'none'
    };
    if (!cell) {
        return <div style={{ ...base, cursor: 'default', color: '#d9d9d9' }}>·</div>;
    }
    let style: React.CSSProperties;
    let text: string;
    let tip: React.ReactNode;
    if (cell.status === 'done') {
        const step = heatStep(cell.rate ?? 0);
        style = { ...base, background: step.bg, color: step.fg };
        text = `${Math.round((cell.rate ?? 0) * 100)}%`;
        tip = (
            <>
                <div><b>{studentName}</b> · {shortDate(lesson.date)}</div>
                <div>Làm đúng: {cell.totalScore}/{cell.totalTasks} ý ({pct(cell.rate)})</div>
                <div>Đã làm: {cell.doneTask ?? 0}/{cell.totalTasks} ý</div>
                {!cell.attendance && <div>(Vắng nhưng đã nộp bài)</div>}
            </>
        );
    } else {
        const s = STATUS_STYLE[cell.status];
        style = {
            ...base, background: s.bg, color: s.fg, borderColor: s.border,
            borderStyle: cell.status === 'pending' ? 'dashed' : 'solid'
        };
        text = s.symbol;
        tip = <><div><b>{studentName}</b> · {shortDate(lesson.date)}</div><div>{s.label}</div></>;
    }
    return (
        <Tooltip title={tip} mouseEnterDelay={0.15}>
            <div
                role="button"
                tabIndex={0}
                style={style}
                onClick={onOpen}
                onKeyDown={e => { if (e.key === 'Enter') onOpen(); }}
            >
                {text}
            </div>
        </Tooltip>
    );
};

const HeatLegend = () => (
    <Space wrap size={[12, 6]} style={{ fontSize: 12, color: INK_2 }}>
        <span>Tỉ lệ làm đúng:</span>
        {[...HEAT_STEPS].reverse().map(s => (
            <Space key={s.label} size={4}>
                <span style={{ display: 'inline-block', width: 16, height: 12, borderRadius: 3, background: s.bg }} />
                {s.label}
            </Space>
        ))}
        {(Object.keys(STATUS_STYLE) as (keyof typeof STATUS_STYLE)[]).map(k => {
            const s = STATUS_STYLE[k];
            return (
                <Space key={k} size={4}>
                    <span style={{
                        display: 'inline-block', width: 18, height: 16, lineHeight: '14px', textAlign: 'center',
                        borderRadius: 3, background: s.bg, color: s.fg, fontWeight: 600,
                        border: `1px ${k === 'pending' ? 'dashed' : 'solid'} ${s.border}`
                    }}>{s.symbol}</span>
                    {s.label}
                </Space>
            );
        })}
    </Space>
);

interface ChartTipProps {
    active?: boolean;
    label?: string | number;
    payload?: { name?: string; value?: number | null; color?: string; dataKey?: string | number; payload?: Record<string, unknown> }[];
}

const TrendTooltip = ({ active, label, payload, metric }: ChartTipProps & { metric: Metric }) => {
    if (!active || !payload?.length) return null;
    const metricLabel = METRICS.find(m => m.value === metric)?.label;
    return (
        <div style={{ background: '#fff', border: `1px solid ${GRID}`, borderRadius: 6, padding: '8px 12px', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
            <div style={{ fontWeight: 600, marginBottom: 4, color: INK }}>Tuần {label} · {metricLabel}</div>
            {[...payload].sort((a, b) => (b.value ?? -1) - (a.value ?? -1)).map(p => (
                <div key={String(p.dataKey)} style={{ display: 'flex', alignItems: 'center', gap: 8, color: INK }}>
                    <span style={{ width: 10, height: 2, background: p.color, display: 'inline-block' }} />
                    <span style={{ flex: 1 }}>{p.name}</span>
                    <span style={{ fontVariantNumeric: 'tabular-nums' }}>{p.value === null || p.value === undefined ? 'Không có buổi' : `${p.value}%`}</span>
                </div>
            ))}
        </div>
    );
};

const DistTooltip = ({ active, payload }: ChartTipProps) => {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload as Record<string, number | string>;
    const total = Number(row.total) || 0;
    return (
        <div style={{ background: '#fff', border: `1px solid ${GRID}`, borderRadius: 6, padding: '8px 12px', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
            <div style={{ fontWeight: 600, color: INK }}>{row.className}</div>
            <div style={{ color: INK_2, fontSize: 12, marginBottom: 4 }}>Buổi {row.dateLabel} · {total} HS · bấm để mở buổi học</div>
            {DIST_KEYS.map(k => (
                <div key={k.key} style={{ display: 'flex', alignItems: 'center', gap: 8, color: INK }}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: k.color, display: 'inline-block' }} />
                    <span style={{ flex: 1 }}>{k.label}</span>
                    <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {Number(row[k.key]) || 0} HS{total ? ` (${Math.round(((Number(row[k.key]) || 0) / total) * 100)}%)` : ''}
                    </span>
                </div>
            ))}
        </div>
    );
};

// Đường xu hướng nhỏ trong bảng so sánh lớp
const Sparkline = ({ values, color }: { values: (number | null)[]; color: string }) => {
    const pts = values.map((v, i) => ({ i, v }));
    if (values.filter(v => v !== null).length < 2) return <Text type="secondary">–</Text>;
    return (
        <div style={{ width: 110, height: 30 }}>
            <ResponsiveContainer width="100%" height="100%">
                <LineChart data={pts} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
                    <YAxis hide domain={[0, 100]} />
                    <Line type="monotone" dataKey="v" stroke={color} strokeWidth={2} dot={{ r: 2 }} connectNulls isAnimationActive={false} />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
};

// ---------------------------------------------------------------------------
// Trang chính
// ---------------------------------------------------------------------------

interface HeatRow {
    key: number;
    studentId: number;
    fullName: string;
    cells: Map<number, Cell>;
    avgRate: number | null;
    missingCount: number;
}

const HomeworkOverview = () => {
    const { token } = useContext(AuthContext);
    const router = useRouter();

    const [gradeLevel, setGradeLevel] = useState<string>('all');
    const [weeks, setWeeks] = useState<number>(8);
    const [classFilter, setClassFilter] = useState<number | 'all'>('all');
    const [heatClassId, setHeatClassId] = useState<number | null>(null);
    const [metric, setMetric] = useState<Metric>('correctRate');
    const [activeTab, setActiveTab] = useState<string>('heatmap');
    const [highlightStudent, setHighlightStudent] = useState<number | null>(null);
    // Học sinh đang mở khung chi tiết kết quả
    const [drawerStudent, setDrawerStudent] = useState<number | null>(null);

    const [data, setData] = useState<HomeworkOverviewResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Mở từ trang "QL lớp học" với ?classId=... thì chọn sẵn lớp đó
    useEffect(() => {
        const id = Number(new URLSearchParams(window.location.search).get('classId'));
        if (Number.isInteger(id) && id > 0) setClassFilter(id);
    }, []);

    useEffect(() => {
        if (!token) { setLoading(false); return; }
        const controller = new AbortController();
        setLoading(true);
        setError(null);
        const qs = new URLSearchParams({ weeks: String(weeks) });
        if (gradeLevel !== 'all') qs.set('gradeLevel', gradeLevel);
        fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/homework-overview?${qs}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
        })
            .then(async res => {
                const body = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(body?.message || `HTTP ${res.status}`);
                return body as HomeworkOverviewResponse;
            })
            .then(d => { setData(d); setLoading(false); })
            .catch(err => {
                if (err?.name === 'AbortError') return;
                setError(`Không thể tải kết quả BTVN: ${err?.message || ''}`);
                setLoading(false);
            });
        return () => controller.abort();
    }, [token, gradeLevel, weeks]);

    const idx: Indexed | null = useMemo(() => (data ? indexOverview(data) : null), [data]);
    const allClassIds = useMemo(() => (idx ? idx.classes.map(c => c.id) : []), [idx]);

    // Lớp đang lọc không còn trong khối đã chọn thì bỏ lọc
    const validClassFilter = classFilter !== 'all' && idx?.classById.has(classFilter) ? classFilter : 'all';
    const scopeClassIds = useMemo(
        () => (validClassFilter === 'all' ? allClassIds : [validClassFilter]),
        [validClassFilter, allClassIds]
    );
    const colorOf = (classId: number) => SERIES[Math.max(allClassIds.indexOf(classId), 0) % SERIES.length];

    // ---- KPI tuần gần nhất ----
    const kpi = useMemo(() => {
        if (!idx) return null;
        const byWeek = weeklyAgg(idx, scopeClassIds);
        const keys = Array.from(byWeek.keys()).filter(k => byWeek.get(k)!.total > 0).sort();
        const latestKey = keys[keys.length - 1];
        const prevKey = keys[keys.length - 2];
        return {
            latest: latestKey ? byWeek.get(latestKey)! : null,
            prev: prevKey ? byWeek.get(prevKey)! : null,
            latestLabel: latestKey ? idx.weekLabels.get(latestKey) : null,
        };
    }, [idx, scopeClassIds]);

    const attention = useMemo(() => (idx ? buildAttention(idx, scopeClassIds) : []), [idx, scopeClassIds]);

    // ---- Xu hướng theo tuần ----
    const trend = useMemo(() => {
        if (!idx) return { rows: [] as Record<string, string | number | null>[], series: [] as { key: string; color: string; dashed?: boolean }[], note: '' };
        const weekKeys = Array.from(new Set(
            idx.classes.flatMap(c => (idx.lessonsByClass.get(c.id) || []).map(l => weekOf(l.date).key))
        )).sort();

        let seriesIds: number[] = [];
        let note = '';
        if (validClassFilter !== 'all') seriesIds = [validClassFilter];
        else if (allClassIds.length <= SERIES.length) seriesIds = allClassIds;
        else note = `Khối có ${allClassIds.length} lớp, chỉ hiển thị trung bình khối. Chọn 1 lớp để so sánh với trung bình.`;

        const perClass = new Map(seriesIds.map(id => [id, weeklyAgg(idx, [id])]));
        const showAvg = allClassIds.length > 1;
        const avg = showAvg ? weeklyAgg(idx, allClassIds) : null;
        const AVG_KEY = gradeLevel !== 'all' ? `TB khối ${gradeLevel}` : 'TB các lớp';

        const rows = weekKeys.map(k => {
            const row: Record<string, string | number | null> = { week: idx.weekLabels.get(k) ?? k };
            seriesIds.forEach(id => {
                row[idx.classById.get(id)!.className] = toPct(perClass.get(id)?.get(k)?.[metric]);
            });
            if (avg) row[AVG_KEY] = toPct(avg.get(k)?.[metric]);
            return row;
        });
        // Lớp không có số liệu nào trong kỳ thì không vẽ, tránh chú thích thừa
        const series: { key: string; color: string; dashed?: boolean }[] = seriesIds
            .filter(id => rows.some(r => r[idx.classById.get(id)!.className] !== null))
            .map(id => ({ key: idx.classById.get(id)!.className, color: colorOf(id) }));
        if (avg) series.push({ key: AVG_KEY, color: AVG_COLOR, dashed: true });
        return { rows, series, note };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [idx, validClassFilter, allClassIds, metric, gradeLevel]);

    // ---- Phân bố buổi gần nhất đã chấm của từng lớp ----
    const distribution = useMemo(() => {
        if (!idx) return { rows: [] as Record<string, number | string>[], ungraded: [] as string[] };
        const rows: Record<string, number | string>[] = [];
        const ungraded: string[] = [];
        for (const classId of scopeClassIds) {
            const lessons = gradedHwLessons(idx, classId);
            const cls = idx.classById.get(classId)!;
            const last = lessons[lessons.length - 1];
            if (!last) { ungraded.push(cls.className); continue; }
            const a = lessonsAgg(idx, classId, new Set([last.id]));
            rows.push({
                name: `${cls.className} · ${shortDate(last.date)}`,
                className: cls.className,
                dateLabel: shortDate(last.date),
                classId, lessonId: last.id,
                high: a.bins.high, mid: a.bins.mid, low: a.bins.low,
                missing: a.missing, absent: a.absent, total: a.total
            });
        }
        return { rows, ungraded };
    }, [idx, scopeClassIds]);

    // ---- Bảng so sánh lớp ----
    const classRows = useMemo(() => {
        if (!idx) return [];
        return scopeClassIds.filter(classId => (idx.lessonsByClass.get(classId) || []).length > 0).map(classId => {
            const cls = idx.classById.get(classId)!;
            const lessons = gradedHwLessons(idx, classId);
            const period = lessonsAgg(idx, classId, new Set(lessons.map(l => l.id)));
            const perLesson = lessons.map(l => lessonsAgg(idx, classId, new Set([l.id])));
            const last = lessons[lessons.length - 1];
            const lastAgg = perLesson[perLesson.length - 1];
            return {
                key: classId, classId, className: cls.className,
                gradedCount: lessons.length,
                totalLessons: (idx.lessonsByClass.get(classId) || []).length,
                period,
                spark: perLesson.map(a => toPct(a.correctRate)),
                last, lastAgg
            };
        });
    }, [idx, scopeClassIds]);

    // ---- Heatmap HS x buổi ----
    const heatClass = validClassFilter !== 'all'
        ? validClassFilter
        : (heatClassId !== null && idx?.classById.has(heatClassId)
            ? heatClassId
            : allClassIds.find(id => (idx?.lessonsByClass.get(id) || []).length > 0) ?? allClassIds[0] ?? null);

    const heat = useMemo(() => {
        if (!idx || heatClass === null) return { lessons: [] as OverviewLesson[], rows: [] as HeatRow[] };
        const lessons = idx.lessonsByClass.get(heatClass) || [];
        const rows: HeatRow[] = [];
        idx.cells.get(heatClass)?.forEach((cells, studentId) => {
            const student = idx.studentById.get(studentId);
            if (!student) return;
            const done = Array.from(cells.values()).filter(c => c.status === 'done');
            rows.push({
                key: studentId,
                studentId,
                fullName: student.fullName,
                cells,
                avgRate: done.length ? done.reduce((s, c) => s + (c.rate ?? 0), 0) / done.length : null,
                missingCount: Array.from(cells.values()).filter(c => c.status === 'missing').length
            });
        });
        rows.sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
        return { lessons, rows };
    }, [idx, heatClass]);

    // Bảng điểm: cuộn ngang sẵn tới các buổi mới nhất (bên phải) khi đổi lớp/khoảng thời gian
    const heatWrapRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (activeTab !== 'heatmap') return;
        const body = heatWrapRef.current?.querySelector<HTMLElement>('.ant-table-body');
        if (body) body.scrollLeft = body.scrollWidth;
    }, [activeTab, heatClass, heat.lessons.length]);

    const openLesson = (classId: number, lessonId: number) => router.push(lessonUrl(classId, lessonId));

    const showStudentInHeatmap = (row: AttentionRow) => {
        if (validClassFilter === 'all') setHeatClassId(row.classId);
        setHighlightStudent(row.studentId);
        setActiveTab('heatmap');
    };

    // -----------------------------------------------------------------------
    if (loading && !data) {
        return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}><Spin size="large" /></div>;
    }
    if (error) return <Alert message="Lỗi" description={error} type="error" showIcon />;
    if (!data || !idx) return null;

    const studentCount = new Set(
        scopeClassIds.flatMap(id => Array.from(idx.cells.get(id)?.keys() ?? []))
    ).size;
    const hasLessons = data.lessons.some(l => scopeClassIds.includes(l.classId));
    const title = gradeLevel !== 'all'
        ? `Kết quả BTVN khối ${gradeLevel}`
        : data.grades.length === 1 ? `Kết quả BTVN khối ${data.grades[0]}` : 'Kết quả BTVN các khối';

    const { latest, prev, latestLabel } = kpi ?? { latest: null, prev: null, latestLabel: null };
    const diffPts = (a: number | null | undefined, b: number | null | undefined) =>
        a === null || a === undefined || b === null || b === undefined ? null : Math.round((a - b) * 100);

    // ---- Cột bảng ----
    const classColumns: ColumnsType<(typeof classRows)[number]> = [
        {
            title: 'Lớp', dataIndex: 'className', key: 'className', fixed: 'left', width: 120,
            sorter: (a, b) => a.className.localeCompare(b.className, 'vi'),
            render: (name: string, r) => (
                <Space size={6}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: colorOf(r.classId), display: 'inline-block' }} />
                    <Link href={`/manager/managing/${r.classId}/lessons`}>{name}</Link>
                </Space>
            )
        },
        {
            title: 'Buổi đã chấm', key: 'graded', align: 'center', width: 110,
            render: (_, r) => <Text>{r.gradedCount}<Text type="secondary">/{r.totalLessons}</Text></Text>
        },
        {
            title: <Tooltip title={METRICS[1].hint}>Tỉ lệ nộp <InfoCircleOutlined /></Tooltip>, key: 'submit', width: 170,
            sorter: (a, b) => (a.period.submitRate ?? -1) - (b.period.submitRate ?? -1),
            render: (_, r) => r.period.submitRate === null ? <Text type="secondary">–</Text> : (
                <Progress percent={toPct(r.period.submitRate) ?? 0} size="small" strokeColor="#257de0"
                    format={p => `${p}%`} style={{ margin: 0, minWidth: 130 }} />
            )
        },
        {
            title: <Tooltip title={METRICS[0].hint}>Tỉ lệ làm đúng TB <InfoCircleOutlined /></Tooltip>, key: 'correct', width: 190,
            sorter: (a, b) => (a.period.correctRate ?? -1) - (b.period.correctRate ?? -1),
            render: (_, r) => r.period.correctRate === null ? <Text type="secondary">–</Text> : (
                <Progress percent={toPct(r.period.correctRate) ?? 0} size="small" strokeColor="#1b64be"
                    format={p => `${p}%`} style={{ margin: 0, minWidth: 130 }} />
            )
        },
        {
            title: 'Xu hướng làm đúng', key: 'spark', width: 140,
            render: (_, r) => <Sparkline values={r.spark} color={colorOf(r.classId)} />
        },
        {
            title: 'Buổi gần nhất', key: 'last', width: 260,
            render: (_, r) => !r.last || !r.lastAgg ? <Text type="secondary">Chưa có buổi đã chấm</Text> : (
                <Space size={4} wrap>
                    <Link href={lessonUrl(r.classId, r.last.id)}>{shortDate(r.last.date)}</Link>
                    <Text type="secondary">· đúng {pct(r.lastAgg.correctRate)}</Text>
                    {r.lastAgg.missing > 0
                        ? <Tag color="error" icon={<CloseCircleOutlined />} style={{ marginInlineEnd: 0 }}>{r.lastAgg.missing} chưa nộp</Tag>
                        : <Tag color="success" icon={<CheckCircleOutlined />} style={{ marginInlineEnd: 0 }}>Nộp đủ</Tag>}
                </Space>
            )
        },
    ];

    const heatColumns: ColumnsType<HeatRow> = [
        {
            title: 'Học sinh', dataIndex: 'fullName', key: 'fullName', fixed: 'left', width: 190,
            sorter: (a, b) => a.fullName.localeCompare(b.fullName, 'vi'),
            render: (name: string, r) => (
                <Tooltip title="Xem toàn bộ kết quả của học sinh" mouseEnterDelay={0.4}>
                    <Button type="link" size="small" style={{ padding: 0, height: 'auto', whiteSpace: 'nowrap' }} onClick={() => setDrawerStudent(r.studentId)}>{name}</Button>
                </Tooltip>
            )
        },
        ...heat.lessons.map(lesson => ({
            title: (
                <Tooltip title={`Buổi ${shortDate(lesson.date)} · ${lesson.totalTasks} ý BTVN${lesson.isLocked ? ' · đã chốt' : ''} — bấm để mở`}>
                    <Link href={lessonUrl(lesson.classId, lesson.id)} style={{ color: INK, display: 'block', lineHeight: 1.2 }}>
                        <div style={{ fontWeight: 600 }}>{shortDate(lesson.date)}</div>
                        <div style={{ fontSize: 11, color: INK_2, fontWeight: 400 }}>{lesson.totalTasks} ý</div>
                    </Link>
                </Tooltip>
            ),
            key: `l${lesson.id}`,
            width: 68,
            align: 'center' as const,
            render: (_: unknown, r: HeatRow) => (
                <HeatCell cell={r.cells.get(lesson.id)} studentName={r.fullName} lesson={lesson}
                    onOpen={() => openLesson(lesson.classId, lesson.id)} />
            )
        })),
        {
            title: 'TB đúng', key: 'avg', width: 90, align: 'center', fixed: 'right',
            sorter: (a, b) => (a.avgRate ?? -1) - (b.avgRate ?? -1),
            render: (_, r) => <Text strong style={{ fontVariantNumeric: 'tabular-nums' }}>{pct(r.avgRate)}</Text>
        },
        {
            title: 'Chưa nộp', key: 'missing', width: 90, align: 'center', fixed: 'right',
            sorter: (a, b) => a.missingCount - b.missingCount,
            render: (_, r) => r.missingCount > 0
                ? <Text style={{ color: CRITICAL, fontWeight: 600 }}>{r.missingCount}</Text>
                : <Text type="secondary">0</Text>
        },
    ];

    const levelTag = { critical: 'error', serious: 'volcano', warning: 'gold' } as const;
    const levelIcon = {
        critical: <CloseCircleOutlined />, serious: <ExclamationCircleOutlined />, warning: <WarningOutlined />
    } as const;
    const attentionColumns: ColumnsType<AttentionRow> = [
        {
            title: 'Học sinh', dataIndex: 'fullName', key: 'fullName', width: 200,
            render: (name: string, r) => <Button type="link" size="small" style={{ padding: 0, height: 'auto', whiteSpace: 'nowrap' }} onClick={() => setDrawerStudent(r.studentId)}>{name}</Button>
        },
        { title: 'Lớp', dataIndex: 'className', key: 'className', width: 100 },
        {
            title: 'Lý do', key: 'reasons', width: 340,
            render: (_, r) => (
                <Space size={[4, 4]} wrap>
                    {r.reasons.map(x => <Tag key={x.label} color={levelTag[x.level]} icon={levelIcon[x.level]}>{x.label}</Tag>)}
                </Space>
            )
        },
        {
            title: 'TB đúng', key: 'avg', width: 90, align: 'center',
            sorter: (a, b) => (a.avgRate ?? -1) - (b.avgRate ?? -1),
            render: (_, r) => pct(r.avgRate)
        },
        {
            title: 'Chưa nộp', key: 'missing', width: 90, align: 'center',
            sorter: (a, b) => a.missingCount - b.missingCount,
            render: (_, r) => `${r.missingCount}/${r.gradedCount}`
        },
        {
            title: '', key: 'actions', width: 300,
            render: (_, r) => (
                <Space size={0}>
                    <Button type="link" size="small" onClick={() => setDrawerStudent(r.studentId)}>Xem chi tiết</Button>
                    <Button type="link" size="small" onClick={() => showStudentInHeatmap(r)}>Xem trong bảng điểm</Button>
                    {r.latestLessonId && (
                        <Button type="link" size="small" onClick={() => openLesson(r.classId, r.latestLessonId!)}>Buổi gần nhất</Button>
                    )}
                </Space>
            )
        },
    ];

    const heatSummary = () => {
        if (heat.rows.length === 0 || heatClass === null) return null;
        return (
            <Table.Summary fixed="bottom">
                <Table.Summary.Row style={{ background: '#fafafa' }}>
                    <Table.Summary.Cell index={0}><Text strong>TB lớp</Text></Table.Summary.Cell>
                    {heat.lessons.map((l, i) => {
                        const a = lessonsAgg(idx, heatClass, new Set([l.id]));
                        return (
                            <Table.Summary.Cell key={l.id} index={i + 1} align="center">
                                <Tooltip title={a.total ? `Nộp ${a.done}/${a.done + a.missing} HS có mặt · ${a.absent} vắng` : 'Chưa chấm'}>
                                    <Text strong style={{ fontSize: 12 }}>{a.correctRate === null ? '–' : `${Math.round(a.correctRate * 100)}%`}</Text>
                                </Tooltip>
                            </Table.Summary.Cell>
                        );
                    })}
                    <Table.Summary.Cell index={heat.lessons.length + 1} align="center">
                        <Text strong>{pct(lessonsAgg(idx, heatClass, new Set(gradedHwLessons(idx, heatClass).map(l => l.id))).correctRate)}</Text>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={heat.lessons.length + 2} />
                </Table.Summary.Row>
            </Table.Summary>
        );
    };

    return (
        <div className="page-wrapper">
            {/* Tiêu đề + bộ lọc: 1 hàng phía trên mọi biểu đồ */}
            <Row justify="space-between" align="middle" gutter={[16, 12]} style={{ marginBottom: 16 }}>
                <Col>
                    <Title level={3} style={{ margin: 0 }}>{title}</Title>
                    <Text type="secondary">
                        {scopeClassIds.length} lớp · {studentCount} học sinh · {data.weeks} tuần gần nhất
                        {loading && <Spin size="small" style={{ marginLeft: 8 }} />}
                    </Text>
                </Col>
                <Col>
                    <Space wrap>
                        {data.grades.length > 1 && (
                            <Segmented
                                value={gradeLevel}
                                onChange={v => setGradeLevel(String(v))}
                                options={[{ label: 'Tất cả khối', value: 'all' }, ...data.grades.map(g => ({ label: `Khối ${g}`, value: g }))]}
                            />
                        )}
                        <Segmented
                            value={weeks}
                            onChange={v => setWeeks(Number(v))}
                            options={[4, 8, 12, 16].map(w => ({ label: `${w} tuần`, value: w }))}
                        />
                        <Select
                            value={validClassFilter}
                            onChange={(v: number | 'all') => { setClassFilter(v); setHighlightStudent(null); }}
                            style={{ minWidth: 160 }}
                            showSearch
                            optionFilterProp="label"
                            options={[
                                { label: 'Tất cả lớp', value: 'all' as const },
                                ...idx.classes.map(c => ({ label: c.className, value: c.id }))
                            ]}
                        />
                    </Space>
                </Col>
            </Row>

            {idx.classes.length === 0 ? (
                <Empty description="Chưa có lớp nào trong khối bạn quản lý" />
            ) : !hasLessons ? (
                <Alert type="info" showIcon message={`Chưa có buổi học nào trong ${data.weeks} tuần gần nhất`}
                    description="Hãy chọn khoảng thời gian dài hơn hoặc tạo buổi học trong mục QL lớp học." />
            ) : (
                <>
                    {/* 1. KPI tuần gần nhất */}
                    <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                        <Col xs={24} sm={12} xl={6}>
                            <KpiCard
                                title={`Tỉ lệ nộp BTVN${latestLabel ? ` · tuần ${latestLabel}` : ''}`}
                                hint={METRICS[1].hint}
                                value={pct(latest?.submitRate)}
                                suffix={latest ? `${latest.done}/${latest.done + latest.missing} HS` : undefined}
                                footer={<Delta diff={diffPts(latest?.submitRate, prev?.submitRate)} unit=" điểm %" />}
                            />
                        </Col>
                        <Col xs={24} sm={12} xl={6}>
                            <KpiCard
                                title={`Tỉ lệ làm đúng TB${latestLabel ? ` · tuần ${latestLabel}` : ''}`}
                                hint={METRICS[0].hint}
                                value={pct(latest?.correctRate)}
                                footer={<Delta diff={diffPts(latest?.correctRate, prev?.correctRate)} unit=" điểm %" />}
                            />
                        </Col>
                        <Col xs={24} sm={12} xl={6}>
                            <KpiCard
                                title={`Chưa nộp${latestLabel ? ` · tuần ${latestLabel}` : ''}`}
                                hint="Số HS có mặt nhưng không nộp BTVN ở các buổi đã chốt kết quả của tuần gần nhất"
                                value={<span style={{ color: (latest?.missing ?? 0) > 0 ? CRITICAL : INK }}>{latest?.missing ?? '–'}</span>}
                                suffix={latest ? `HS · ${latest.absent} vắng` : undefined}
                                footer={<Delta diff={latest && prev ? latest.missing - prev.missing : null} unit=" HS" higherIsBetter={false} />}
                            />
                        </Col>
                        <Col xs={24} sm={12} xl={6}>
                            <KpiCard
                                title="Học sinh cần chú ý"
                                hint={`Chưa nộp ≥ 2 buổi, 2 buổi gần nhất đều chưa nộp, TB làm đúng dưới 50% và thấp hơn TB lớp ≥ 15 điểm %, hoặc buổi gần nhất giảm ≥ 25 điểm % so với các buổi trước (trong ${data.weeks} tuần)`}
                                value={<span style={{ color: attention.length > 0 ? CRITICAL : INK }}>{attention.length}</span>}
                                suffix="HS"
                                onClick={() => setActiveTab('attention')}
                                footer={<Text type="secondary" style={{ fontSize: 12 }}>Bấm để xem danh sách bên dưới</Text>}
                            />
                        </Col>
                    </Row>

                    {/* 2. Xu hướng + phân bố */}
                    <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                        <Col xs={24} xl={14}>
                            <Card
                                size="small"
                                title="Xu hướng theo tuần"
                                extra={
                                    <Segmented
                                        size="small"
                                        value={metric}
                                        onChange={v => setMetric(v as Metric)}
                                        options={METRICS.map(m => ({ label: <Tooltip title={m.hint}>{m.label}</Tooltip>, value: m.value }))}
                                    />
                                }
                                style={{ height: '100%' }}
                            >
                                {trend.note && <Text type="secondary" style={{ fontSize: 12 }}>{trend.note}</Text>}
                                <ResponsiveContainer width="100%" height={300}>
                                    <LineChart data={trend.rows} margin={{ top: 12, right: 16, left: -8, bottom: 4 }}>
                                        <CartesianGrid stroke={GRID} vertical={false} />
                                        <XAxis dataKey="week" tick={{ fill: INK_2, fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#c2c2c2' }} />
                                        <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={v => `${v}%`}
                                            tick={{ fill: INK_2, fontSize: 12 }} tickLine={false} axisLine={false} />
                                        <ChartTooltip content={(p: unknown) => <TrendTooltip {...(p as ChartTipProps)} metric={metric} />} />
                                        <Legend itemSorter={null} wrapperStyle={{ fontSize: 12, color: INK_2 }} />
                                        {trend.series.map(s => (
                                            <Line
                                                key={s.key}
                                                type="monotone"
                                                dataKey={s.key}
                                                name={s.key}
                                                stroke={s.color}
                                                strokeWidth={2}
                                                strokeDasharray={s.dashed ? '6 4' : undefined}
                                                dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                                                activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2 }}
                                                connectNulls
                                            />
                                        ))}
                                    </LineChart>
                                </ResponsiveContainer>
                            </Card>
                        </Col>
                        <Col xs={24} xl={10}>
                            <Card
                                size="small"
                                title={<Tooltip title="Mỗi thanh là buổi gần nhất đã chấm của lớp; bấm vào thanh để mở buổi học">Mức độ làm bài · buổi gần nhất <InfoCircleOutlined /></Tooltip>}
                                style={{ height: '100%' }}
                            >
                                {distribution.rows.length === 0 ? (
                                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có buổi nào được chấm" />
                                ) : (
                                    <ResponsiveContainer width="100%" height={Math.max(160, distribution.rows.length * 36 + 70)}>
                                        <BarChart
                                            data={distribution.rows}
                                            layout="vertical"
                                            stackOffset="expand"
                                            margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                                            barCategoryGap={6}
                                        >
                                            <CartesianGrid stroke={GRID} horizontal={false} />
                                            <XAxis type="number" domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]}
                                                tickFormatter={v => `${Math.round(Number(v) * 100)}%`}
                                                tick={{ fill: INK_2, fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#c2c2c2' }} />
                                            <YAxis type="category" dataKey="name" width={110} tick={{ fill: INK, fontSize: 12 }} tickLine={false} axisLine={false} />
                                            <ChartTooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} content={(p: unknown) => <DistTooltip {...(p as ChartTipProps)} />} />
                                            <Legend itemSorter={null} wrapperStyle={{ fontSize: 12, color: INK_2 }} />
                                            {DIST_KEYS.map((k, i) => (
                                                <Bar
                                                    key={k.key}
                                                    dataKey={k.key}
                                                    name={k.label}
                                                    stackId="dist"
                                                    fill={k.color}
                                                    stroke="#ffffff"
                                                    strokeWidth={2}
                                                    radius={i === DIST_KEYS.length - 1 ? [0, 4, 4, 0] : i === 0 ? [4, 0, 0, 4] : 0}
                                                    style={{ cursor: 'pointer' }}
                                                    onClick={(entry: unknown) => {
                                                        const row = (entry as { payload?: { classId?: number; lessonId?: number } })?.payload;
                                                        if (row?.classId && row?.lessonId) openLesson(row.classId, row.lessonId);
                                                    }}
                                                />
                                            ))}
                                        </BarChart>
                                    </ResponsiveContainer>
                                )}
                                {distribution.ungraded.length > 0 && (
                                    <Text type="secondary" style={{ fontSize: 12 }}>
                                        Chưa có buổi đã chấm: {distribution.ungraded.join(', ')}
                                    </Text>
                                )}
                            </Card>
                        </Col>
                    </Row>

                    {/* 3. So sánh lớp (cũng là bảng số liệu cho các biểu đồ) */}
                    {scopeClassIds.length > 1 && (
                        <Card size="small" title={`So sánh các lớp · ${data.weeks} tuần gần nhất`} style={{ marginBottom: 16 }}>
                            <Table
                                dataSource={classRows}
                                columns={classColumns}
                                pagination={false}
                                size="small"
                                scroll={{ x: 'max-content' }}
                            />
                            {classRows.length < scopeClassIds.length && (
                                <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 8 }}>
                                    Chưa có buổi học trong {data.weeks} tuần: {scopeClassIds
                                        .filter(id => !classRows.some(r => r.classId === id))
                                        .map(id => idx.classById.get(id)?.className).join(', ')}
                                </Text>
                            )}
                        </Card>
                    )}

                    {/* 4. Chi tiết từng học sinh */}
                    <Card size="small" styles={{ body: { paddingTop: 0 } }}>
                        <Tabs
                            activeKey={activeTab}
                            onChange={setActiveTab}
                            tabBarExtraContent={activeTab === 'heatmap' && validClassFilter === 'all' ? (
                                <Select
                                    size="small"
                                    value={heatClass ?? undefined}
                                    onChange={v => { setHeatClassId(v); setHighlightStudent(null); }}
                                    style={{ minWidth: 140 }}
                                    showSearch
                                    optionFilterProp="label"
                                    options={idx.classes.map(c => ({ label: c.className, value: c.id }))}
                                />
                            ) : undefined}
                            items={[
                                {
                                    key: 'heatmap',
                                    label: `Bảng điểm từng học sinh${heatClass !== null ? ` · ${idx.classById.get(heatClass)?.className}` : ''}`,
                                    children: (
                                        <>
                                            <div style={{ marginBottom: 12 }}><HeatLegend /></div>
                                            {heat.lessons.length === 0 ? (
                                                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Lớp chưa có buổi học trong khoảng thời gian này" />
                                            ) : (
                                                <div ref={heatWrapRef}>
                                                <Table
                                                    dataSource={heat.rows}
                                                    columns={heatColumns}
                                                    pagination={false}
                                                    size="small"
                                                    bordered
                                                    scroll={{ x: 'max-content', y: 560 }}
                                                    summary={heatSummary}
                                                    rowClassName={r => (r.studentId === highlightStudent ? 'ant-table-row-selected' : '')}
                                                    locale={{ emptyText: 'Chưa có học sinh' }}
                                                />
                                                </div>
                                            )}
                                            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 8 }}>
                                                Số trong ô = tỉ lệ làm đúng (số ý làm đúng / tổng số ý BTVN của buổi). Bấm vào tên học sinh để xem toàn bộ kết quả; bấm vào ô hoặc ngày để mở trang kết quả buổi học.
                                            </Text>
                                        </>
                                    )
                                },
                                {
                                    key: 'attention',
                                    label: (
                                        <Space size={6}>
                                            Học sinh cần chú ý
                                            <Tag color={attention.length ? 'error' : 'default'} style={{ marginInlineEnd: 0 }}>{attention.length}</Tag>
                                        </Space>
                                    ),
                                    children: attention.length === 0 ? (
                                        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có học sinh nào cần chú ý trong khoảng thời gian này" />
                                    ) : (
                                        <Table
                                            dataSource={attention}
                                            columns={attentionColumns}
                                            size="small"
                                            pagination={{ defaultPageSize: 20, hideOnSinglePage: true }}
                                            scroll={{ x: 'max-content' }}
                                        />
                                    )
                                }
                            ]}
                        />
                    </Card>
                </>
            )}

            <StudentHomeworkDrawer studentId={drawerStudent} onClose={() => setDrawerStudent(null)} />
        </div>
    );
};

export default HomeworkOverview;
