'use client'

// Khung chi tiết toàn bộ kết quả BTVN của 1 học sinh (mở khi bấm vào tên học sinh).
// Dữ liệu: GET /manager/students/:studentId/homework - mọi buổi thuộc khối của quản lý.

import React, { useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    Alert, Button, Col, Descriptions, Drawer, Empty, Grid, Progress, Row, Space, Spin,
    Table, Tag, Tooltip, Typography
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
    CheckCircleOutlined, ClockCircleOutlined, CloseCircleOutlined, FilePdfOutlined,
    MailOutlined, MinusCircleOutlined, PhoneOutlined, UserDeleteOutlined
} from '@ant-design/icons';
import {
    CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis
} from 'recharts';
import { AuthContext } from '@/library/authContext';
import { pct, shortDate } from '@/utils/homeworkStats';

const { Text, Title, Paragraph } = Typography;

const INK = '#191919';
const INK_2 = '#666666';
const GRID = '#e7e7e7';
const STUDENT_COLOR = '#257de0';
const AVG_COLOR = '#666666';
const CRITICAL = '#dc3c3d';

interface Performance {
    doneTask: number | null;
    totalScore: number | null;
    incorrectTasks: string | null;
    missingTasks: string | null;
    presentation: string | null;
    skills: string | null;
    comment: string | null;
}

interface StudentLesson {
    lessonId: number;
    classId: number;
    className: string;
    date: string;
    lessonContent: string;
    totalTasks: number;
    isLocked: boolean;
    attendance: boolean;
    inRoster: boolean;
    gradedFile: { url: string; name: string | null } | null;
    classAvgRate: number | null;
    performance: Performance | null;
}

interface StudentHomeworkResponse {
    student: {
        id: number;
        fullName: string;
        DOB: string | null;
        school: string | null;
        parentPhoneNumber: string | null;
        parentEmail: string | null;
    };
    classes: { id: number; className: string; gradeLevel: string }[];
    lessons: StudentLesson[];
}

type Status = 'done' | 'missing' | 'absent' | 'pending' | 'nohw';

const statusOf = (l: StudentLesson): Status => {
    if (l.totalTasks <= 0) return 'nohw';
    const p = l.performance;
    if (p && ((p.doneTask ?? 0) > 0 || (p.totalScore ?? 0) > 0)) return 'done';
    // Cùng quy ước với dashboard: chỉ buổi đã chốt mới kết luận "chưa nộp"
    if (!l.isLocked) return 'pending';
    return l.attendance ? 'missing' : 'absent';
};

const STATUS_TAG: Record<Status, { color: string; icon: React.ReactNode; label: string }> = {
    done: { color: 'success', icon: <CheckCircleOutlined />, label: 'Đã nộp' },
    missing: { color: 'error', icon: <CloseCircleOutlined />, label: 'Chưa nộp' },
    absent: { color: 'default', icon: <UserDeleteOutlined />, label: 'Vắng' },
    pending: { color: 'processing', icon: <ClockCircleOutlined />, label: 'Chưa có điểm' },
    nohw: { color: 'default', icon: <MinusCircleOutlined />, label: 'Không có BTVN' },
};

const rateOf = (l: StudentLesson) =>
    statusOf(l) === 'done' && l.totalTasks > 0
        ? Math.min((l.performance?.totalScore ?? 0) / l.totalTasks, 1)
        : null;

const formatDOB = (dob: string | null) => {
    if (!dob) return null;
    const d = new Date(dob);
    return Number.isNaN(d.getTime()) ? dob : d.toLocaleDateString('vi-VN');
};

const lessonUrl = (classId: number, lessonId: number) =>
    `/manager/managing/${classId}/lessons/${lessonId}/students-performance`;

const Stat = ({ label, value, sub, color }: { label: string; value: React.ReactNode; sub?: React.ReactNode; color?: string }) => (
    <div style={{ border: `1px solid ${GRID}`, borderRadius: 8, padding: '10px 12px', height: '100%' }}>
        <div style={{ color: INK_2, fontSize: 12 }}>{label}</div>
        <div style={{ fontSize: 22, fontWeight: 600, color: color ?? INK, lineHeight: 1.3 }}>{value}</div>
        {sub && <div style={{ color: INK_2, fontSize: 12 }}>{sub}</div>}
    </div>
);

interface ChartTipProps {
    active?: boolean;
    label?: string | number;
    payload?: { name?: string; value?: number | null; color?: string; dataKey?: string | number; payload?: Record<string, unknown> }[];
}

const RateTooltip = ({ active, payload }: ChartTipProps) => {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload as { dateLabel: string; className: string; detail: string };
    return (
        <div style={{ background: '#fff', border: `1px solid ${GRID}`, borderRadius: 6, padding: '8px 12px', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
            <div style={{ fontWeight: 600, color: INK }}>Buổi {row.dateLabel} · {row.className}</div>
            {payload.map(p => (
                <div key={String(p.dataKey)} style={{ display: 'flex', gap: 8, alignItems: 'center', color: INK }}>
                    <span style={{ width: 10, height: 2, background: p.color, display: 'inline-block' }} />
                    <span style={{ flex: 1 }}>{p.name}</span>
                    <span style={{ fontVariantNumeric: 'tabular-nums' }}>{p.value === null || p.value === undefined ? '–' : `${p.value}%`}</span>
                </div>
            ))}
            {row.detail && <div style={{ color: INK_2, fontSize: 12, marginTop: 2 }}>{row.detail}</div>}
        </div>
    );
};

const LessonDetail = ({ lesson }: { lesson: StudentLesson }) => {
    const p = lesson.performance;
    const items = [
        { key: 'content', label: 'Nội dung buổi học', children: lesson.lessonContent || <Text type="secondary">(Chưa cập nhật)</Text> },
        { key: 'incorrect', label: 'Bài làm sai', children: p?.incorrectTasks || <Text type="secondary">–</Text> },
        { key: 'missing', label: 'Bài còn thiếu', children: p?.missingTasks || <Text type="secondary">–</Text> },
        { key: 'presentation', label: 'Trình bày', children: p?.presentation || <Text type="secondary">–</Text> },
        { key: 'skills', label: 'Kỹ năng', children: p?.skills || <Text type="secondary">–</Text> },
        {
            key: 'comment', label: 'Nhận xét',
            children: p?.comment
                ? <Paragraph style={{ whiteSpace: 'pre-line', margin: 0 }}>{p.comment}</Paragraph>
                : <Text type="secondary">{statusOf(lesson) === 'done' ? '–' : 'Con chưa nộp bài tập về nhà'}</Text>
        },
    ];
    return (
        <Descriptions
            size="small"
            column={1}
            bordered
            items={items}
            styles={{ label: { width: 150, whiteSpace: 'nowrap', verticalAlign: 'top' } }}
        />
    );
};

const StudentHomeworkDrawer = ({ studentId, onClose }: { studentId: number | null; onClose: () => void }) => {
    const { token } = useContext(AuthContext);
    const screens = Grid.useBreakpoint();
    const [data, setData] = useState<StudentHomeworkResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [expandedKeys, setExpandedKeys] = useState<React.Key[]>([]);

    useEffect(() => {
        if (studentId === null || !token) return;
        const controller = new AbortController();
        setLoading(true);
        setError(null);
        setData(null);
        fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/students/${studentId}/homework`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
        })
            .then(async res => {
                const body = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(body?.message || `HTTP ${res.status}`);
                return body as StudentHomeworkResponse;
            })
            .then(d => {
                setData(d);
                // Mở sẵn chi tiết 3 buổi gần nhất có BTVN
                setExpandedKeys(d.lessons.filter(l => l.totalTasks > 0).slice(0, 3).map(l => l.lessonId));
                setLoading(false);
            })
            .catch(err => {
                if (err?.name === 'AbortError') return;
                setError(err?.message || 'Không tải được kết quả của học sinh');
                setLoading(false);
            });
        return () => controller.abort();
    }, [studentId, token]);

    const summary = useMemo(() => {
        if (!data) return null;
        const hw = data.lessons.filter(l => l.totalTasks > 0);
        const statuses = hw.map(statusOf);
        const done = statuses.filter(s => s === 'done').length;
        const missing = statuses.filter(s => s === 'missing').length;
        const absent = statuses.filter(s => s === 'absent').length;
        const rates = hw.map(rateOf).filter((r): r is number => r !== null);
        // So với lớp: chỉ so trên các buổi em có nộp
        const paired = hw.filter(l => rateOf(l) !== null && l.classAvgRate !== null);
        const vsClass = paired.length
            ? paired.reduce((s, l) => s + (rateOf(l)! - l.classAvgRate!), 0) / paired.length
            : null;
        return {
            hwCount: hw.length,
            done, missing, absent,
            submitRate: done + missing > 0 ? done / (done + missing) : null,
            avgRate: rates.length ? rates.reduce((s, v) => s + v, 0) / rates.length : null,
            best: rates.length ? Math.max(...rates) : null,
            vsClass
        };
    }, [data]);

    const chartRows = useMemo(() => {
        if (!data) return [];
        return [...data.lessons]
            .filter(l => l.totalTasks > 0)
            .reverse()
            .map(l => {
                const r = rateOf(l);
                const s = statusOf(l);
                return {
                    dateLabel: shortDate(l.date),
                    className: l.className,
                    student: r === null ? null : Math.round(r * 100),
                    classAvg: l.classAvgRate === null ? null : Math.round(l.classAvgRate * 100),
                    detail: s === 'done'
                        ? `Làm đúng ${l.performance?.totalScore}/${l.totalTasks} ý`
                        : STATUS_TAG[s].label
                };
            });
    }, [data]);

    const columns: ColumnsType<StudentLesson> = [
        {
            title: 'Buổi', key: 'date', width: 110,
            render: (_, l) => (
                <div>
                    <Link href={lessonUrl(l.classId, l.lessonId)}>{shortDate(l.date)}/{l.date.slice(0, 4)}</Link>
                    <div style={{ fontSize: 12, color: INK_2 }}>{l.className}</div>
                </div>
            )
        },
        {
            title: 'Trạng thái', key: 'status', width: 130,
            filters: (Object.keys(STATUS_TAG) as Status[]).map(s => ({ text: STATUS_TAG[s].label, value: s })),
            onFilter: (v, l) => statusOf(l) === v,
            render: (_, l) => {
                const s = statusOf(l);
                const t = STATUS_TAG[s];
                return (
                    <Space direction="vertical" size={2}>
                        <Tag color={t.color} icon={t.icon} style={{ marginInlineEnd: 0 }}>{t.label}</Tag>
                        {s === 'done' && !l.attendance && <Text type="secondary" style={{ fontSize: 12 }}>Vắng nhưng có nộp</Text>}
                    </Space>
                );
            }
        },
        {
            title: 'Làm đúng', key: 'rate', width: 190,
            sorter: (a, b) => (rateOf(a) ?? -1) - (rateOf(b) ?? -1),
            render: (_, l) => {
                const r = rateOf(l);
                if (r === null) return <Text type="secondary">{l.totalTasks > 0 ? `– / ${l.totalTasks} ý` : '–'}</Text>;
                return (
                    <div style={{ minWidth: 150 }}>
                        <Progress percent={Math.round(r * 100)} size="small" strokeColor={STUDENT_COLOR}
                            format={v => `${v}%`} style={{ margin: 0 }} />
                        <Text type="secondary" style={{ fontSize: 12 }}>{l.performance?.totalScore}/{l.totalTasks} ý đúng</Text>
                    </div>
                );
            }
        },
        {
            title: 'Đã làm', key: 'done', width: 90, align: 'center',
            render: (_, l) => statusOf(l) === 'done'
                ? <Text>{l.performance?.doneTask ?? 0}/{l.totalTasks}</Text>
                : <Text type="secondary">–</Text>
        },
        {
            title: <Tooltip title="Trung bình tỉ lệ làm đúng của các bạn đã nộp trong buổi">TB lớp</Tooltip>,
            key: 'avg', width: 80, align: 'center',
            render: (_, l) => {
                const r = rateOf(l);
                const avg = l.classAvgRate;
                if (avg === null) return <Text type="secondary">–</Text>;
                const diff = r === null ? null : Math.round((r - avg) * 100);
                return (
                    <Tooltip title={diff === null ? undefined : `${diff >= 0 ? 'Cao' : 'Thấp'} hơn TB lớp ${Math.abs(diff)} điểm %`}>
                        <Text>{pct(avg)}</Text>
                    </Tooltip>
                );
            }
        },
        {
            title: 'Bài chấm', key: 'file', width: 80, align: 'center',
            render: (_, l) => l.gradedFile
                ? (
                    <Tooltip title={l.gradedFile.name || 'Mở file bài đã chấm'}>
                        <a href={l.gradedFile.url} target="_blank" rel="noopener noreferrer"><FilePdfOutlined style={{ fontSize: 18 }} /></a>
                    </Tooltip>
                )
                : <Text type="secondary">–</Text>
        },
    ];

    const s = data?.student;

    return (
        <Drawer
            open={studentId !== null}
            onClose={onClose}
            width={screens.lg ? 920 : '100%'}
            destroyOnClose
            title={s ? s.fullName : 'Kết quả BTVN'}
        >
            {loading && <div style={{ textAlign: 'center', padding: 40 }}><Spin size="large" /></div>}
            {error && <Alert type="error" showIcon message="Lỗi" description={error} />}
            {data && s && summary && (
                <>
                    {/* Thông tin học sinh */}
                    <Space wrap size={[16, 4]} style={{ marginBottom: 12, color: INK_2 }}>
                        {data.classes.length > 0 && (
                            <span>Lớp: {data.classes.map(c => <Tag key={c.id} style={{ marginInlineEnd: 4 }}>{c.className}</Tag>)}</span>
                        )}
                        {s.school && <span>Trường: {s.school}</span>}
                        {formatDOB(s.DOB) && <span>Ngày sinh: {formatDOB(s.DOB)}</span>}
                        {s.parentPhoneNumber && <span><PhoneOutlined /> <a href={`tel:${s.parentPhoneNumber}`}>{s.parentPhoneNumber}</a></span>}
                        {s.parentEmail && <span><MailOutlined /> <a href={`mailto:${s.parentEmail}`}>{s.parentEmail}</a></span>}
                    </Space>

                    {/* Tổng hợp */}
                    <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
                        <Col xs={12} md={6}>
                            <Stat label="TB làm đúng" value={pct(summary.avgRate)}
                                sub={summary.vsClass === null ? `trên ${summary.done} buổi đã nộp`
                                    : `${summary.vsClass >= 0 ? '+' : ''}${Math.round(summary.vsClass * 100)} điểm % so với TB lớp`} />
                        </Col>
                        <Col xs={12} md={6}>
                            <Stat label="Tỉ lệ nộp bài" value={pct(summary.submitRate)}
                                sub={`${summary.done}/${summary.done + summary.missing} buổi có mặt`} />
                        </Col>
                        <Col xs={12} md={6}>
                            <Stat label="Chưa nộp" value={summary.missing} color={summary.missing > 0 ? CRITICAL : undefined}
                                sub={`${summary.absent} buổi vắng`} />
                        </Col>
                        <Col xs={12} md={6}>
                            <Stat label="Cao nhất" value={pct(summary.best)} sub={`${summary.hwCount} buổi có BTVN`} />
                        </Col>
                    </Row>

                    {/* Diễn biến */}
                    {chartRows.filter(r => r.student !== null).length >= 2 && (
                        <div style={{ border: `1px solid ${GRID}`, borderRadius: 8, padding: '8px 8px 0', marginBottom: 16 }}>
                            <Title level={5} style={{ margin: '0 0 4px 8px' }}>Tỉ lệ làm đúng qua các buổi</Title>
                            <ResponsiveContainer width="100%" height={220}>
                                <LineChart data={chartRows} margin={{ top: 8, right: 16, left: -8, bottom: 4 }}>
                                    <CartesianGrid stroke={GRID} vertical={false} />
                                    <XAxis dataKey="dateLabel" tick={{ fill: INK_2, fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#c2c2c2' }} />
                                    <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={v => `${v}%`}
                                        tick={{ fill: INK_2, fontSize: 12 }} tickLine={false} axisLine={false} />
                                    <ChartTooltip content={(p: unknown) => <RateTooltip {...(p as ChartTipProps)} />} />
                                    <Legend itemSorter={null} wrapperStyle={{ fontSize: 12, color: INK_2 }} />
                                    <Line type="monotone" dataKey="student" name={s.fullName} stroke={STUDENT_COLOR} strokeWidth={2}
                                        dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2 }} connectNulls />
                                    <Line type="monotone" dataKey="classAvg" name="TB lớp" stroke={AVG_COLOR} strokeWidth={2}
                                        strokeDasharray="6 4" dot={false} connectNulls />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    )}

                    {/* Từng buổi */}
                    <Space style={{ marginTop: 16, marginBottom: 12, width: '100%', justifyContent: 'space-between' }} wrap>
                        <Title level={5} style={{ margin: 0 }}>Kết quả từng buổi ({data.lessons.length})</Title>
                        <Space size={0}>
                            <Button size="small" type="link" onClick={() => setExpandedKeys(data.lessons.map(l => l.lessonId))}>Mở tất cả</Button>
                            <Button size="small" type="link" onClick={() => setExpandedKeys([])}>Thu gọn</Button>
                        </Space>
                    </Space>
                    {data.lessons.length === 0 ? (
                        <Empty description="Học sinh chưa có buổi học nào" />
                    ) : (
                        <Table
                            dataSource={data.lessons}
                            columns={columns}
                            rowKey="lessonId"
                            size="small"
                            pagination={data.lessons.length > 20 ? { pageSize: 20 } : false}
                            scroll={{ x: 'max-content' }}
                            expandable={{
                                expandedRowKeys: expandedKeys,
                                onExpandedRowsChange: keys => setExpandedKeys([...keys]),
                                expandedRowRender: l => <LessonDetail lesson={l} />,
                                expandRowByClick: true
                            }}
                        />
                    )}
                </>
            )}
        </Drawer>
    );
};

export default StudentHomeworkDrawer;
