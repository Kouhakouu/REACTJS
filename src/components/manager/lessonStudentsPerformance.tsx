'use client'

import React, { useEffect, useState, useContext } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AuthContext } from '@/library/authContext';
import { Table, Spin, Typography, Switch, message, Descriptions, Button, Popconfirm, Tooltip, Input, InputNumber, Space, Grid, Alert, Tag, Modal, Radio, Empty } from 'antd';
import { LockOutlined, UnlockOutlined, MailOutlined, EditOutlined, SaveOutlined, FilePdfOutlined, RedoOutlined, SendOutlined, MessageOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { formatDate } from '@/utils/formatDate';
import EditPerformanceModal, { EditablePerformance } from './editPerformanceModal';
import { tasksText } from '@/utils/tasksText';

const { Title, Text } = Typography;

// Ô nội dung dài (nhận xét, tên bài sai/thiếu) chỉ hiện tối đa 2 dòng
// để chiều cao mỗi dòng bảng luôn nhỏ; bấm vào ô để xem toàn bộ.
const CLAMP_2_LINES: React.CSSProperties = {
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    whiteSpace: 'pre-line',
    lineHeight: '20px',
    maxHeight: 40,
    wordBreak: 'break-word'
};

interface PerformanceDetails {
    doneTask: number | null;
    totalScore: number | null;
    incorrectTasks: string | null;
    missingTasks: string | null;
    presentation: string | null;
    skills: string | null;
    comment: string | null;
}

interface StudentPerformance {
    id: number;
    fullName: string;
    school: string | null;
    parentPhoneNumber: string | null;
    parentEmail: string | null;
    attendance: boolean;
    // File PDF bài đã chấm do trợ giảng upload, được đính kèm khi gửi mail
    gradedFile: { url: string; name: string | null } | null;
    performance: PerformanceDetails | null;
}

interface HeaderInfo {
    className?: string;
    lessonDate?: string;
    lessonContent?: string;
    homeworkList?: string;
    previousHomeworkCount?: number;
    previousLessonContent?: string;
    nextHomework?: string;
    isLocked?: boolean;
}

interface InfoDraft {
    lessonContent: string;
    previousLessonContent: string;
    totalTaskLength: number | null;
    nextHomework: string;
}

// Học sinh gửi mail lỗi / bị bỏ qua vì thiếu email, do backend trả về
interface MailIssue {
    studentId: number;
    fullName: string;
    email: string | null;
    parentPhoneNumber: string | null;
    school: string | null;
    hasGradedFile?: boolean;
    reason?: string;
    error?: string;
    // Riêng Zalo: không rõ tin trước đã tới chưa, gửi lại có thể bị trùng
    uncertain?: boolean;
    sentAt?: string | null;
}

interface MailReport {
    failed: MailIssue[];
    skipped: MailIssue[];
    // Lỗi làm dừng cả lượt gửi giữa chừng (vd lỗi server), các học sinh sau đó chưa được xử lý
    abortedMessage?: string;
}

type MailStatus = { status: 'sent' | 'failed' | 'skipped'; reason?: string; error?: string };

// Template mail theo công ty (CMATH, GOMATH, EDUHUB...) do admin tạo
interface MailTemplateOption {
    id: number;
    companyName: string;
    subject: string;
    logoUrl: string | null;
}

// Hộp thoại "Bạn muốn gửi mail theo template công ty nào?": mở trước mỗi lần gửi
interface TemplatePickerState {
    title: string;
    description: React.ReactNode;
    okText: string;
    onPick: (template: MailTemplateOption) => void;
}

// Tin Zalo (ZNS) tóm tắt kết quả gửi tới SĐT phụ huynh
type ZaloStatus = {
    // unknown = mất kết nối giữa chừng, không rõ phụ huynh đã nhận chưa
    status: 'sent' | 'failed' | 'skipped' | 'unknown';
    dryRun?: boolean;
    // Gửi thử ở chế độ development: tin tới SĐT quản trị viên, không tới phụ huynh
    testSend?: boolean;
    sentAt?: string | null;
    // Nội dung tin (backend dựng sẵn), hiện trong tooltip để quản lý kiểm tra
    text?: string;
    reason?: string;
    error?: string;
};

interface ZaloReport {
    failed: MailIssue[];
    skipped: MailIssue[];
    abortedMessage?: string;
    // Lượt gửi chạy ở chế độ thử: backend chưa bật gửi Zalo thật
    dryRun?: boolean;
}

const ZALO_UNKNOWN_TEXT = 'Không rõ phụ huynh đã nhận tin chưa. Hãy hỏi phụ huynh trước khi gửi lại.';

const formatDateTime = (value?: string | null) => (value ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '');

const LAST_TEMPLATE_KEY = 'manager:lastMailTemplateId';

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));



const StudentPerformancePage = () => {
    const router = useRouter();
    const params = useParams();
    const { token } = useContext(AuthContext);
    const screens = Grid.useBreakpoint();
    // Số cột thông tin buổi học theo kích thước màn hình
    const descColumn = screens.lg ? 3 : screens.md ? 2 : 1;

    const classId = params.id as string | undefined;
    const lessonId = params.lessonId as string | undefined;

    const [studentPerformances, setStudentPerformances] = useState<StudentPerformance[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [headerInfo, setHeaderInfo] = useState<HeaderInfo>({});
    const [buttonLoading, setButtonLoading] = useState(false);
    const [emailLoading, setEmailLoading] = useState(false);
    const [emailProgress, setEmailProgress] = useState<string>('');
    const [mailReport, setMailReport] = useState<MailReport | null>(null);
    const [mailStatus, setMailStatus] = useState<Record<number, MailStatus>>({});
    const [sendingStudentId, setSendingStudentId] = useState<number | null>(null);
    const [resendingAll, setResendingAll] = useState(false);
    // Nhận xét đang xem toàn văn (bấm vào ô Nhận xét trong bảng)
    const [commentView, setCommentView] = useState<{ fullName: string; comment: string } | null>(null);
    // Học sinh đang được quản lý sửa kết quả BTVN
    const [editingStudent, setEditingStudent] = useState<StudentPerformance | null>(null);
    const [isEditingInfo, setIsEditingInfo] = useState(false);
    const [savingInfo, setSavingInfo] = useState(false);
    const [infoDraft, setInfoDraft] = useState<InfoDraft>({
        lessonContent: '', previousLessonContent: '', totalTaskLength: 0, nextHomework: '',
    });
    const [mailTemplates, setMailTemplates] = useState<MailTemplateOption[]>([]);
    const [templatesLoading, setTemplatesLoading] = useState(false);
    const [templatePicker, setTemplatePicker] = useState<TemplatePickerState | null>(null);
    const [pickedTemplateId, setPickedTemplateId] = useState<number | null>(null);
    const [zaloLoading, setZaloLoading] = useState(false);
    const [zaloStatus, setZaloStatus] = useState<Record<number, ZaloStatus>>({});
    const [zaloReport, setZaloReport] = useState<ZaloReport | null>(null);
    const [zaloSendingStudentId, setZaloSendingStudentId] = useState<number | null>(null);

    // Danh sách template công ty, tải lại mỗi lần mở hộp thoại để thấy template admin vừa thêm
    const loadMailTemplates = async () => {
        setTemplatesLoading(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/email-templates`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = await res.json().catch(() => []);
            if (!res.ok) throw new Error(data?.message || `Lỗi HTTP: ${res.status}`);
            const list: MailTemplateOption[] = Array.isArray(data) ? data : [];
            setMailTemplates(list);
            // Chọn sẵn template dùng lần trước (nếu vẫn còn), không thì template đầu tiên
            setPickedTemplateId(prev => {
                let last: number | null = prev;
                if (last === null) {
                    try { last = Number(localStorage.getItem(LAST_TEMPLATE_KEY)) || null; } catch { last = null; }
                }
                return list.some(t => t.id === last) ? last : list[0]?.id ?? null;
            });
        } catch (err: any) {
            message.error(`Không tải được danh sách template mail: ${err?.message || ''}`);
        } finally {
            setTemplatesLoading(false);
        }
    };

    const openTemplatePicker = (picker: TemplatePickerState) => {
        setTemplatePicker(picker);
        loadMailTemplates();
    };

    const confirmTemplatePicker = () => {
        const template = mailTemplates.find(t => t.id === pickedTemplateId);
        if (!template || !templatePicker) {
            message.warning('Vui lòng chọn template công ty.');
            return;
        }
        try { localStorage.setItem(LAST_TEMPLATE_KEY, String(template.id)); } catch { /* bỏ qua */ }
        const { onPick } = templatePicker;
        setTemplatePicker(null);
        onPick(template);
    };

    // Fetch thông tin Header (Lớp và Buổi học)
    useEffect(() => {
        if (!classId || !lessonId || !token) return;

        fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/lessons/${lessonId}`, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(res => res.json())
            .then(data => {
                setHeaderInfo({
                    className: data.className,
                    lessonDate: data.lessonDate,
                    lessonContent: data.lessonContent,
                    homeworkList: data.homeworkList,
                    previousHomeworkCount: data.previousHomeworkCount,
                    previousLessonContent: data.previousLessonContent,
                    nextHomework: data.nextHomework,
                    isLocked: data.isLocked
                });
            })
            .catch(err => console.error(err));
    }, [classId, lessonId, token]);

    // Ai đã nhận tin Zalo của buổi này (lưu ở backend, chỉ tính tin gửi thật)
    useEffect(() => {
        if (!classId || !lessonId || !token) return;
        let cancelled = false;
        setZaloStatus({});
        fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/lessons/${lessonId}/zalo-status`, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(res => (res.ok ? res.json() : Promise.reject(new Error(`Lỗi HTTP: ${res.status}`))))
            .then(data => {
                if (cancelled) return;
                const saved: Record<number, ZaloStatus> = {};
                (data?.items ?? []).forEach((i: { studentId: number; status: string; sentAt: string | null; error: string | null }) => {
                    if (i.status === 'sent') saved[i.studentId] = { status: 'sent', sentAt: i.sentAt };
                    else if (i.status === 'failed') saved[i.studentId] = { status: 'failed', reason: i.error || undefined };
                    else saved[i.studentId] = { status: 'unknown', reason: ZALO_UNKNOWN_TEXT };
                });
                // Kết quả vừa gửi trong lúc chờ tải (nếu có) mới hơn nên được giữ
                setZaloStatus(prev => ({ ...saved, ...prev }));
            })
            // Không tải được thì chỉ thiếu nhãn, backend vẫn chặn gửi trùng
            .catch(err => console.error('Không tải được trạng thái gửi Zalo:', err));
        return () => { cancelled = true; };
    }, [classId, lessonId, token]);

    // Fetch dữ liệu học sinh
    useEffect(() => {
        if (!token) { setError("Yêu cầu xác thực."); setLoading(false); return; }
        if (!classId || !lessonId) { setError("Thiếu ID."); setLoading(false); return; }

        setLoading(true); setError(null); setStudentPerformances([]);

        const apiUrl = `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/lessons/${lessonId}/students-performance`;

        fetch(apiUrl, { headers: { Authorization: `Bearer ${token}` } })
            .then((res) => {
                if (!res.ok) throw new Error(`Lỗi HTTP: ${res.status}`);
                return res.json();
            })
            .then((data) => {
                if (Array.isArray(data)) setStudentPerformances(data);
                else throw new Error("Dữ liệu không hợp lệ.");
                setLoading(false);
            })
            .catch((err) => {
                setError(`Lỗi: ${err.message}`);
                setLoading(false);
            });
    }, [classId, lessonId, token]);

    // Xử lý thay đổi điểm danh
    const handleAttendanceChange = async (studentId: number, checked: boolean) => {
        const previousData = [...studentPerformances];
        const newData = studentPerformances.map(student =>
            student.id === studentId ? { ...student, attendance: checked } : student
        );
        setStudentPerformances(newData);

        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/lessons/${lessonId}/students/${studentId}/attendance`,
                {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({ attendance: checked }),
                }
            );

            if (!res.ok) throw new Error('Update failed');
            message.success(`Đã cập nhật: ${checked ? 'Có mặt' : 'Vắng'}`);
        } catch (error) {
            setStudentPerformances(previousData);
            message.error("Lỗi khi cập nhật điểm danh!");
        }
    };

    // Chỉnh sửa thông tin buổi học (4 mục ở phần header)
    const startEditingInfo = () => {
        setInfoDraft({
            lessonContent: headerInfo.lessonContent || '',
            previousLessonContent: headerInfo.previousLessonContent || '',
            totalTaskLength: headerInfo.previousHomeworkCount ?? 0,
            nextHomework: headerInfo.nextHomework || '',
        });
        setIsEditingInfo(true);
    };

    const handleSaveLessonInfo = async () => {
        if (!classId || !lessonId) return;
        setSavingInfo(true);
        try {
            // Chỉ gửi những mục thực sự thay đổi
            const body: Record<string, unknown> = {};
            if (infoDraft.lessonContent !== (headerInfo.lessonContent || '')) {
                body.lessonContent = infoDraft.lessonContent;
            }
            if (infoDraft.previousLessonContent !== (headerInfo.previousLessonContent || '')) {
                body.previousLessonContent = infoDraft.previousLessonContent;
            }
            if (infoDraft.totalTaskLength !== null && infoDraft.totalTaskLength !== (headerInfo.previousHomeworkCount ?? 0)) {
                body.totalTaskLength = infoDraft.totalTaskLength;
            }
            if (infoDraft.nextHomework !== (headerInfo.nextHomework || '')) {
                body.nextHomework = infoDraft.nextHomework;
            }

            if (Object.keys(body).length === 0) {
                setIsEditingInfo(false);
                return;
            }

            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/lessons/${lessonId}`,
                {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify(body),
                }
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || `Lỗi HTTP: ${res.status}`);

            setHeaderInfo(prev => ({
                ...prev,
                lessonContent: data.lessonContent,
                nextHomework: data.nextHomework,
                previousHomeworkCount: data.totalTaskLength,
                previousLessonContent: body.previousLessonContent !== undefined
                    ? (body.previousLessonContent as string)
                    : prev.previousLessonContent,
            }));
            setIsEditingInfo(false);
            message.success('Đã cập nhật thông tin buổi học');
        } catch (err: any) {
            message.error(err.message || 'Không thể cập nhật thông tin buổi học');
        } finally {
            setSavingInfo(false);
        }
    };

    // Chốt kết quả
    const handleToggleLock = async () => {
        setButtonLoading(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/lessons/${lessonId}/lock`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                // Gửi trạng thái mong muốn thay vì "đảo" để không mở khoá nhầm khi dữ liệu trên màn hình đã cũ
                body: JSON.stringify({ isLocked: !headerInfo.isLocked })
            });

            if (!res.ok) throw new Error('Action failed');

            const data = await res.json();

            setHeaderInfo(prev => ({ ...prev, isLocked: data.isLocked }));
            message.success(data.message);
        } catch (error) {
            console.error(error);
            message.error("Có lỗi xảy ra khi thay đổi trạng thái!");
        } finally {
            setButtonLoading(false);
        }
    };

    // Gọi API gửi mail kết quả buổi học (query: offset/limit để gửi theo batch, hoặc studentId để gửi riêng 1 học sinh)
    const requestSendEmails = async (query: string, template: MailTemplateOption) => {
        const res = await fetch(
            `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/lessons/${lessonId}/send-results-emails?${query}&templateId=${template.id}`,
            {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                }
            }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data?.message || `Lỗi HTTP: ${res.status}`);
        }
        return data;
    };

    // Cập nhật trạng thái mail của từng học sinh (cột "Gửi mail") theo kết quả 1 lần gọi API
    const applyMailResult = (data: any) => {
        setMailStatus(prev => {
            const next = { ...prev };
            (data?.sentStudentIds ?? []).forEach((id: number) => { next[id] = { status: 'sent' }; });
            (data?.errors ?? []).forEach((e: MailIssue) => {
                next[e.studentId] = { status: 'failed', reason: e.reason, error: e.error };
            });
            (data?.skippedStudents ?? []).forEach((s: MailIssue) => { next[s.studentId] = { status: 'skipped' }; });
            return next;
        });
    };

    // Gửi riêng mail cho 1 học sinh (dùng để gửi lại khi bị lỗi). Trả về true nếu gửi thành công.
    const handleSendSingleEmail = async (studentId: number, fullName: string, template: MailTemplateOption, silent = false) => {
        if (!token || !classId || !lessonId) return false;

        setSendingStudentId(studentId);
        try {
            const data = await requestSendEmails(`studentId=${studentId}`, template);
            applyMailResult(data);

            const failure: MailIssue | undefined = data?.errors?.[0];
            if (failure) {
                // Giữ học sinh trong danh sách lỗi (cập nhật lý do mới) để quản lý thấy và gửi lại
                setMailReport(prev => {
                    const failed = prev?.failed ?? [];
                    const exists = failed.some(f => f.studentId === studentId);
                    return {
                        failed: exists ? failed.map(f => (f.studentId === studentId ? failure : f)) : [...failed, failure],
                        skipped: prev?.skipped ?? [],
                        abortedMessage: prev?.abortedMessage,
                    };
                });
                if (!silent) message.error(`Gửi mail cho ${fullName} thất bại: ${failure.reason || failure.error}`, 6);
                return false;
            }

            setMailReport(prev => prev && { ...prev, failed: prev.failed.filter(f => f.studentId !== studentId) });
            if (!silent) message.success(`Đã gửi mail cho phụ huynh ${fullName}`);
            return true;
        } catch (err: any) {
            if (!silent) message.error(`Gửi mail cho ${fullName} thất bại: ${err?.message || 'Lỗi không xác định'}`, 6);
            return false;
        } finally {
            setSendingStudentId(null);
        }
    };

    // Gửi lại lần lượt cho tất cả học sinh đang bị lỗi, nghỉ giữa các mail giống lúc gửi cả lớp
    const handleResendAllFailed = async (template: MailTemplateOption) => {
        const targets = mailReport?.failed ?? [];
        if (targets.length === 0) return;

        setResendingAll(true);
        let ok = 0;
        try {
            for (let i = 0; i < targets.length; i++) {
                if (i > 0) await delay(5000);
                message.loading({
                    key: 'resend-failed-progress',
                    content: `Đang gửi lại ${i + 1}/${targets.length}: ${targets[i].fullName}`,
                    duration: 0,
                });
                if (await handleSendSingleEmail(targets[i].studentId, targets[i].fullName, template, true)) ok++;
            }
        } finally {
            setResendingAll(false);
        }

        const content = `Gửi lại xong: thành công ${ok}/${targets.length}`;
        if (ok === targets.length) message.success({ key: 'resend-failed-progress', content, duration: 5 });
        else message.warning({ key: 'resend-failed-progress', content: `${content}. Xem danh sách lỗi bên dưới.`, duration: 6 });
    };

    // Gửi email kết quả buổi học theo nhiều batch nhỏ
    const handleSendEmails = async (template: MailTemplateOption) => {
        if (!token) {
            message.error("Bạn chưa đăng nhập.");
            return;
        }

        if (!classId || !lessonId) {
            message.error("Thiếu classId/lessonId.");
            return;
        }

        if (!headerInfo.isLocked) {
            message.warning("Vui lòng chốt kết quả trước khi gửi email.");
            return;
        }

        setEmailLoading(true);
        setEmailProgress("Đang chuẩn bị gửi email...");
        setMailReport(null);
        setMailStatus({});

        const messageKey = "send-email-progress";

        // Mỗi request chỉ gửi 1 mail rồi nghỉ, vì gửi dồn dập bị bộ lọc spam của relay (MailBaby) chặn
        let offset = 0;
        const limit = 1;
        const delayBetweenEmailsMs = 5000;

        let totalSent = 0;
        let totalFailed = 0;
        let totalSkipped = 0;
        let totalNotSaved = 0;
        let totalWithGradedFile = 0;
        let totalStudents = 0;

        const allErrors: MailIssue[] = [];
        const allSkipped: MailIssue[] = [];

        try {
            while (true) {
                message.loading({
                    key: messageKey,
                    content: `Đang gửi email... Đã xử lý ${offset}/${totalStudents || "?"}`,
                    duration: 0,
                });

                setEmailProgress(`Đang gửi email... Đã xử lý ${offset}/${totalStudents || "?"}`);

                const data = await requestSendEmails(`offset=${offset}&limit=${limit}`, template);
                applyMailResult(data);

                totalStudents = data?.totalStudents ?? totalStudents;

                totalSent += data?.stats?.sent ?? 0;
                totalFailed += data?.stats?.failed ?? 0;
                totalSkipped += data?.stats?.skippedNoEmail ?? 0;
                totalNotSaved += data?.stats?.notSavedToSent ?? 0;
                totalWithGradedFile += data?.stats?.withGradedFile ?? 0;

                if (Array.isArray(data?.errors)) {
                    allErrors.push(...data.errors);
                }
                if (Array.isArray(data?.skippedStudents)) {
                    allSkipped.push(...data.skippedStudents);
                }

                const nextOffset = data?.batch?.nextOffset ?? offset + limit;
                const hasMore = data?.batch?.hasMore ?? false;

                offset = nextOffset;

                setEmailProgress(`Đã xử lý ${Math.min(offset, totalStudents)}/${totalStudents} học sinh`);

                if (!hasMore) break;

                // Chỉ nghỉ khi vừa thực sự gửi mail (học sinh thiếu email thì đi tiếp luôn)
                if ((data?.stats?.sent ?? 0) + (data?.stats?.failed ?? 0) > 0) {
                    await new Promise(resolve => setTimeout(resolve, delayBetweenEmailsMs));
                }
            }

            if (allErrors.length > 0 || allSkipped.length > 0) {
                setMailReport({ failed: allErrors, skipped: allSkipped });
            }

            if (totalFailed > 0) {
                message.warning({
                    key: messageKey,
                    content: `Đã gửi: ${totalSent} | Lỗi: ${totalFailed} | Bỏ qua thiếu email: ${totalSkipped}. Xem danh sách học sinh bị lỗi phía trên bảng để gửi lại.`,
                    duration: 8,
                });
            } else {
                message.success({
                    key: messageKey,
                    content: `Đã gửi email xong (template ${template.companyName}). Thành công: ${totalSent} (kèm bài chấm: ${totalWithGradedFile}) | Bỏ qua thiếu email: ${totalSkipped}`,
                    duration: 5,
                });
            }

            if (totalNotSaved > 0) {
                message.warning(`${totalNotSaved} email đã gửi nhưng không lưu được bản sao vào thư mục Sent.`, 6);
            }

            setEmailProgress("");

        } catch (error: any) {
            console.error(error);

            // Vẫn báo những học sinh đã lỗi trước khi dừng, kèm vị trí dừng để biết còn ai chưa được gửi
            setMailReport({
                failed: allErrors,
                skipped: allSkipped,
                abortedMessage: `${error?.message || "Lỗi khi gửi email"} - đã dừng ở học sinh thứ ${offset + 1}/${totalStudents || "?"}. Các học sinh từ đó trở đi chưa được gửi, hãy gửi riêng hoặc bấm "Gửi email" lại.`,
            });

            message.error({
                key: messageKey,
                content: error?.message || "Lỗi khi gửi email!",
                duration: 6,
            });

            setEmailProgress("");
        } finally {
            setEmailLoading(false);
        }
    };

    // ===== Gửi tin Zalo (ZNS) tóm tắt kết quả tới SĐT phụ huynh =====
    // query: offset/limit để gửi theo batch, hoặc studentId để gửi riêng 1 học sinh
    const requestSendZalo = async (query: string) => {
        const res = await fetch(
            `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/lessons/${lessonId}/send-results-zalo?${query}`,
            {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
            }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data?.message || `Lỗi HTTP: ${res.status}`);
        }
        return data;
    };

    // Cập nhật cột "Gửi Zalo" theo kết quả 1 lần gọi API
    const applyZaloResult = (data: any) => {
        const textById = new Map<number, string>(
            (data?.previews ?? []).map((p: { studentId: number; text: string }) => [p.studentId, p.text])
        );
        setZaloStatus(prev => {
            const next = { ...prev };
            const isTest = !!data?.dryRun || data?.mode === 'development';
            // Tin đã tới phụ huynh thật thì lượt thử hoặc lượt gửi lại bị lỗi không được xoá dấu "Đã gửi"
            const isReallySent = (id: number) => prev[id]?.status === 'sent' && !prev[id].dryRun && !prev[id].testSend;
            (data?.sentStudentIds ?? []).forEach((id: number) => {
                if (isTest && isReallySent(id)) return;
                next[id] = {
                    status: 'sent',
                    dryRun: !!data?.dryRun,
                    testSend: data?.mode === 'development',
                    text: textById.get(id),
                    sentAt: isTest ? null : new Date().toISOString(),
                };
            });
            (data?.alreadySent ?? []).forEach((s: MailIssue) => {
                next[s.studentId] = { status: 'sent', sentAt: s.sentAt };
            });
            (data?.errors ?? []).forEach((e: MailIssue) => {
                if (!e.uncertain && isReallySent(e.studentId)) return;
                next[e.studentId] = { status: e.uncertain ? 'unknown' : 'failed', reason: e.reason, error: e.error, text: textById.get(e.studentId) };
            });
            (data?.skippedStudents ?? []).forEach((s: MailIssue) => {
                next[s.studentId] = { status: 'skipped', reason: s.reason };
            });
            return next;
        });
    };

    // Gửi riêng tin Zalo cho 1 học sinh (dùng để gửi lại khi bị lỗi). Trả về true nếu gửi thành công.
    // force: quản lý đã xác nhận gửi lại dù phụ huynh đã nhận (hoặc không rõ đã nhận chưa)
    const handleSendSingleZalo = async (studentId: number, fullName: string, { silent = false, force = false } = {}) => {
        if (!token || !classId || !lessonId) return false;

        setZaloSendingStudentId(studentId);
        try {
            const data = await requestSendZalo(`studentId=${studentId}${force ? '&force=1' : ''}`);
            applyZaloResult(data);

            const skipped: MailIssue | undefined = data?.skippedStudents?.[0];
            if (skipped) {
                if (!silent) message.warning(`Không gửi Zalo cho ${fullName}: ${skipped.reason || 'thiếu SĐT phụ huynh'}`, 6);
                return false;
            }

            const failure: MailIssue | undefined = data?.errors?.[0];
            if (failure) {
                setZaloReport(prev => {
                    const failed = prev?.failed ?? [];
                    const exists = failed.some(f => f.studentId === studentId);
                    return {
                        ...prev,
                        failed: exists ? failed.map(f => (f.studentId === studentId ? failure : f)) : [...failed, failure],
                        skipped: prev?.skipped ?? [],
                    };
                });
                if (!silent) message.error(`Gửi Zalo cho ${fullName} thất bại: ${failure.reason || failure.error}`, 6);
                return false;
            }

            setZaloReport(prev => prev && { ...prev, failed: prev.failed.filter(f => f.studentId !== studentId) });
            const already: MailIssue | undefined = data?.alreadySent?.[0];
            if (already) {
                if (!silent) message.info(`Phụ huynh ${fullName} đã nhận tin lúc ${formatDateTime(already.sentAt)}, không gửi lại.`, 6);
                return true;
            }
            if (!silent) {
                if (data?.mode === 'development') message.info(`Đã gửi thử tin của ${fullName} tới SĐT quản trị viên, không tới phụ huynh.`);
                else if (data?.dryRun) message.info(`Chế độ thử: đã dựng tin Zalo cho ${fullName}, chưa gửi thật.`);
                else message.success(`Đã gửi Zalo cho phụ huynh ${fullName}`);
            }
            return true;
        } catch (err: any) {
            if (!silent) message.error(`Gửi Zalo cho ${fullName} thất bại: ${err?.message || 'Lỗi không xác định'}`, 6);
            return false;
        } finally {
            setZaloSendingStudentId(null);
        }
    };

    const handleResendAllZaloFailed = async () => {
        // Học sinh không rõ đã nhận chưa phải gửi lại từng em, có xác nhận riêng
        const targets = (zaloReport?.failed ?? []).filter(f => !f.uncertain);
        if (targets.length === 0) return;

        setZaloLoading(true);
        let ok = 0;
        try {
            for (let i = 0; i < targets.length; i++) {
                message.loading({
                    key: 'resend-zalo-progress',
                    content: `Đang gửi lại Zalo ${i + 1}/${targets.length}: ${targets[i].fullName}`,
                    duration: 0,
                });
                if (await handleSendSingleZalo(targets[i].studentId, targets[i].fullName, { silent: true })) ok++;
            }
        } finally {
            setZaloLoading(false);
        }

        const content = `Gửi lại Zalo xong: thành công ${ok}/${targets.length}`;
        if (ok === targets.length) message.success({ key: 'resend-zalo-progress', content, duration: 5 });
        else message.warning({ key: 'resend-zalo-progress', content: `${content}. Xem danh sách lỗi bên dưới.`, duration: 6 });
    };

    // Gửi tin Zalo cho cả lớp theo nhiều batch (ZNS nhanh hơn mail nên mỗi batch 10 học sinh, không cần nghỉ)
    const handleSendZalo = async () => {
        if (!token || !classId || !lessonId) {
            message.error("Bạn chưa đăng nhập hoặc thiếu classId/lessonId.");
            return;
        }
        if (!headerInfo.isLocked) {
            message.warning("Vui lòng chốt kết quả trước khi gửi Zalo.");
            return;
        }

        setZaloLoading(true);
        setZaloReport(null);

        const messageKey = 'send-zalo-progress';
        const limit = 10;
        let offset = 0;
        let totalStudents = 0;
        let totalSent = 0;
        let totalFailed = 0;
        let totalSkipped = 0;
        let totalAlready = 0;
        let mode = '';
        let dryRun = false;
        const allErrors: MailIssue[] = [];
        const allSkipped: MailIssue[] = [];

        try {
            while (true) {
                message.loading({
                    key: messageKey,
                    content: `Đang gửi Zalo... Đã xử lý ${offset}/${totalStudents || '?'}`,
                    duration: 0,
                });

                const data = await requestSendZalo(`offset=${offset}&limit=${limit}`);
                applyZaloResult(data);

                dryRun = !!data?.dryRun;
                totalStudents = data?.totalStudents ?? totalStudents;
                totalSent += data?.stats?.sent ?? 0;
                totalFailed += data?.stats?.failed ?? 0;
                totalSkipped += data?.stats?.skippedNoPhone ?? 0;
                totalAlready += data?.stats?.alreadySent ?? 0;
                mode = data?.mode ?? '';
                if (Array.isArray(data?.errors)) allErrors.push(...data.errors);
                if (Array.isArray(data?.skippedStudents)) allSkipped.push(...data.skippedStudents);

                offset = data?.batch?.nextOffset ?? offset + limit;
                if (!(data?.batch?.hasMore ?? false)) break;
            }

            if (dryRun || allErrors.length > 0 || allSkipped.length > 0) {
                setZaloReport({ failed: allErrors, skipped: allSkipped, dryRun });
            }

            const summary = `Thành công: ${totalSent} | Đã gửi từ trước, bỏ qua: ${totalAlready} | Lỗi: ${totalFailed} | Thiếu/sai SĐT: ${totalSkipped}`;
            if (dryRun) {
                message.info({
                    key: messageKey,
                    content: `Chế độ thử: đã dựng ${totalSent} tin Zalo, CHƯA gửi thật. Di chuột vào ô "Gửi Zalo" để xem nội dung tin.`,
                    duration: 8,
                });
            } else if (totalFailed > 0) {
                message.warning({ key: messageKey, content: `${summary}. Xem danh sách lỗi phía trên bảng để gửi lại.`, duration: 8 });
            } else {
                message.success({
                    key: messageKey,
                    content: `${mode === 'development' ? 'Đã gửi thử tới SĐT quản trị viên, không tới phụ huynh.' : 'Đã gửi Zalo xong.'} ${summary}`,
                    duration: 6,
                });
            }
        } catch (error: any) {
            console.error(error);
            setZaloReport({
                failed: allErrors,
                skipped: allSkipped,
                dryRun,
                abortedMessage: `${error?.message || 'Lỗi khi gửi Zalo'} - đã dừng ở học sinh thứ ${offset + 1}/${totalStudents || '?'}. Các học sinh từ đó trở đi chưa được gửi, hãy gửi riêng hoặc bấm "Gửi Zalo" lại.`,
            });
            message.error({ key: messageKey, content: error?.message || 'Lỗi khi gửi Zalo!', duration: 6 });
        } finally {
            setZaloLoading(false);
        }
    };

    const zaloBusy = zaloLoading || zaloSendingStudentId !== null;
    const zaloAlreadySentCount = studentPerformances.filter(s => {
        const st = zaloStatus[s.id];
        return s.attendance && st?.status === 'sent' && !st.dryRun && !st.testSend;
    }).length;
    const zaloResendableCount = (zaloReport?.failed ?? []).filter(f => !f.uncertain).length;

    const columns: ColumnsType<StudentPerformance> = [
        {
            title: 'STT',
            key: 'index',
            align: 'center',
            width: 60,
            render: (_, __, index) => index + 1,
        },
        {
            title: 'Tên học sinh',
            dataIndex: 'fullName',
            key: 'fullName',
            fixed: 'left',
            sorter: (a, b) => a.fullName.localeCompare(b.fullName),
            width: screens.sm ? 200 : 140,
        },
        {
            title: 'Email phụ huynh',
            dataIndex: 'parentEmail',
            key: 'parentEmail',
            align: 'center',
            render: (email: string | null) => email ? <a href={`mailto:${email}`}>{email}</a> : <Text type="secondary">-</Text>
        },
        {
            title: 'Tham gia',
            dataIndex: 'attendance',
            key: 'attendance',
            align: 'center',
            width: 120,
            filters: [
                { text: 'Có mặt', value: true },
                { text: 'Vắng', value: false },
            ],
            onFilter: (value, record) => record.attendance === value,
            render: (attendance: boolean, record: StudentPerformance) => (
                <Switch
                    checked={attendance}
                    onChange={(checked) => handleAttendanceChange(record.id, checked)}
                    checkedChildren="Có mặt"
                    unCheckedChildren="Vắng"
                    style={{ minWidth: 90 }}
                />
            ),
        },
        {
            title: 'Tổng số BTVN đã làm',
            dataIndex: ['performance', 'doneTask'],
            key: 'doneTask',
            align: 'center',
            sorter: (a, b) => (a.performance?.doneTask ?? -1) - (b.performance?.doneTask ?? -1),
            // Chưa nhập điểm = chưa nộp BTVN, mail gửi phụ huynh sẽ ghi 0
            render: (done: number | null | undefined) => done != null ? done : (
                <Tooltip title="Chưa nhập điểm – email sẽ ghi 0">
                    <Text type="secondary">0</Text>
                </Tooltip>
            ),
        },
        {
            title: 'Tổng số BTVN làm đúng',
            dataIndex: ['performance', 'totalScore'],
            key: 'totalScore',
            align: 'center',
            sorter: (a, b) => (a.performance?.totalScore ?? -1) - (b.performance?.totalScore ?? -1),
            render: (score: number | null | undefined) => score != null ? score : (
                <Tooltip title="Chưa nhập điểm – email sẽ ghi 0">
                    <Text type="secondary">0</Text>
                </Tooltip>
            ),
        },
        {
            title: 'Tên bài sai',
            dataIndex: ['performance', 'incorrectTasks'],
            key: 'incorrectTasks',
            width: 200,
            render: (value: unknown) => {
                const text = tasksText(value);
                return text
                    ? <Tooltip title={text}><div style={CLAMP_2_LINES}>{text}</div></Tooltip>
                    : '';
            }
        },
        {
            title: 'Tên bài thiếu',
            dataIndex: ['performance', 'missingTasks'],
            key: 'missingTasks',
            width: 200,
            render: (value: unknown) => {
                const text = tasksText(value);
                return text
                    ? <Tooltip title={text}><div style={CLAMP_2_LINES}>{text}</div></Tooltip>
                    : '-';
            }
        },
        {
            title: 'Trình bày',
            dataIndex: ['performance', 'presentation'],
            key: 'presentation',
            render: (value: string | null) => value || <Text type="secondary">-</Text>,
        },
        {
            title: 'Kỹ năng',
            dataIndex: ['performance', 'skills'],
            key: 'skills',
            render: (value: string | null) => value || <Text type="secondary">-</Text>,
        },
        {
            title: 'Nhận xét',
            dataIndex: ['performance', 'comment'],
            key: 'comment',
            width: 360,
            // Chỉ hiện 2 dòng đầu cho gọn bảng, bấm vào ô để đọc toàn bộ nhận xét
            render: (comment: string | null, record: StudentPerformance) => {
                if (!comment) {
                    return (!record.performance || (!record.performance.doneTask && !record.performance.totalScore))
                        ? <Text type="secondary">Con chưa nộp bài tập về nhà</Text>
                        : <Text type="secondary">-</Text>;
                }
                return (
                    <Tooltip title="Bấm để xem toàn bộ nhận xét">
                        <div
                            role="button"
                            tabIndex={0}
                            style={{ ...CLAMP_2_LINES, cursor: 'pointer' }}
                            onClick={() => setCommentView({ fullName: record.fullName, comment })}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setCommentView({ fullName: record.fullName, comment });
                                }
                            }}
                        >
                            {comment}
                        </div>
                    </Tooltip>
                );
            },
        },
        {
            title: 'Sửa kết quả',
            key: 'edit',
            align: 'center',
            width: 110,
            render: (_, record: StudentPerformance) => (
                <Tooltip title={headerInfo.isLocked ? 'Buổi học đã chốt – mở khóa để sửa kết quả' : `Sửa kết quả của ${record.fullName}`}>
                    <Button
                        size="small"
                        icon={<EditOutlined />}
                        disabled={!!headerInfo.isLocked}
                        onClick={() => setEditingStudent(record)}
                    >
                        Sửa
                    </Button>
                </Tooltip>
            ),
        },
        {
            title: 'Bài chấm',
            dataIndex: 'gradedFile',
            key: 'gradedFile',
            align: 'center',
            width: 100,
            render: (gradedFile: StudentPerformance['gradedFile']) => gradedFile
                ? (
                    <Tooltip title={gradedFile.name || 'Xem bài chấm (sẽ đính kèm khi gửi mail)'}>
                        <a href={gradedFile.url} target="_blank" rel="noopener noreferrer">
                            <FilePdfOutlined /> Xem
                        </a>
                    </Tooltip>
                )
                : <Text type="secondary">-</Text>,
        },
        {
            title: 'Gửi mail',
            key: 'mail',
            align: 'center',
            width: 140,
            render: (_, record: StudentPerformance) => {
                const st = mailStatus[record.id];
                const disabledReason = !headerInfo.isLocked
                    ? 'Vui lòng chốt kết quả trước khi gửi email'
                    : !record.attendance
                        ? 'Học sinh vắng không nhận mail'
                        : !record.parentEmail
                            ? 'Học sinh chưa có email phụ huynh'
                            : null;
                const busy = emailLoading || resendingAll || (sendingStudentId !== null && sendingStudentId !== record.id);

                return (
                    <Space direction="vertical" size={4} align="center">
                        {st?.status === 'sent' && <Tag color="success" style={{ margin: 0 }}>Đã gửi</Tag>}
                        {st?.status === 'failed' && (
                            <Tooltip title={`${st.reason || ''}${st.error ? ` (${st.error})` : ''}`}>
                                <Tag color="error" style={{ margin: 0 }}>Gửi lỗi</Tag>
                            </Tooltip>
                        )}
                        {st?.status === 'skipped' && <Tag color="warning" style={{ margin: 0 }}>Thiếu email</Tag>}
                        <Tooltip title={disabledReason || `Gửi mail riêng tới ${record.parentEmail}`}>
                            <Button
                                size="small"
                                danger={st?.status === 'failed'}
                                icon={st?.status === 'failed' ? <RedoOutlined /> : <SendOutlined />}
                                loading={sendingStudentId === record.id}
                                disabled={!!disabledReason || busy}
                                onClick={() => openTemplatePicker({
                                    title: `Gửi mail riêng cho phụ huynh ${record.fullName}`,
                                    description: `Mail kết quả buổi học sẽ được gửi tới ${record.parentEmail}.`,
                                    okText: 'Gửi',
                                    onPick: t => handleSendSingleEmail(record.id, record.fullName, t),
                                })}
                            >
                                {st?.status === 'failed' ? 'Gửi lại' : 'Gửi riêng'}
                            </Button>
                        </Tooltip>
                    </Space>
                );
            },
        },
        {
            title: 'Gửi Zalo',
            key: 'zalo',
            align: 'center',
            width: 150,
            render: (_, record: StudentPerformance) => {
                const st = zaloStatus[record.id];
                const disabledReason = !headerInfo.isLocked
                    ? 'Vui lòng chốt kết quả trước khi gửi Zalo'
                    : !record.attendance
                        ? 'Học sinh vắng không nhận tin Zalo'
                        : !record.parentPhoneNumber
                            ? 'Học sinh chưa có SĐT phụ huynh'
                            : null;
                const busy = zaloLoading || (zaloSendingStudentId !== null && zaloSendingStudentId !== record.id);
                const reallySent = st?.status === 'sent' && !st.dryRun && !st.testSend;
                const needForce = reallySent || st?.status === 'unknown';
                const statusTitle = (
                    <>
                        {st?.sentAt && <div>Đã gửi lúc {formatDateTime(st.sentAt)}</div>}
                        {st?.text && <div style={{ whiteSpace: 'pre-line' }}>{st.text}</div>}
                        {st?.reason && <div>{st.reason}{st.error && st.error !== st.reason ? ` (${st.error})` : ''}</div>}
                    </>
                );

                return (
                    <Space direction="vertical" size={4} align="center">
                        {st && (
                            <Tooltip title={statusTitle}>
                                {st.status === 'sent'
                                    ? (st.dryRun
                                        ? <Tag color="processing" style={{ margin: 0 }}>Thử (chưa gửi)</Tag>
                                        : st.testSend
                                            ? <Tag color="processing" style={{ margin: 0 }}>Đã gửi thử</Tag>
                                            : <Tag color="success" style={{ margin: 0 }}>Đã gửi</Tag>)
                                    : st.status === 'failed'
                                        ? <Tag color="error" style={{ margin: 0 }}>Gửi lỗi</Tag>
                                        : st.status === 'unknown'
                                            ? <Tag color="warning" style={{ margin: 0 }}>Không rõ</Tag>
                                            : <Tag color="warning" style={{ margin: 0 }}>Thiếu/sai SĐT</Tag>}
                            </Tooltip>
                        )}
                        <Popconfirm
                            title={needForce ? `Gửi LẠI Zalo cho phụ huynh ${record.fullName}?` : `Gửi Zalo riêng cho phụ huynh ${record.fullName}?`}
                            description={
                                <div style={{ maxWidth: 300 }}>
                                    {reallySent
                                        ? `Phụ huynh đã nhận tin của buổi này${st?.sentAt ? ` lúc ${formatDateTime(st.sentAt)}` : ''}. Gửi lại thì phụ huynh nhận thêm 1 tin và bị tính phí lần nữa.`
                                        : st?.status === 'unknown'
                                            ? `${ZALO_UNKNOWN_TEXT} Gửi lại có thể bị trùng và tính phí lần nữa.`
                                            : `Tin tóm tắt kết quả sẽ được gửi tới SĐT ${record.parentPhoneNumber}.`}
                                </div>
                            }
                            okText={needForce ? 'Vẫn gửi lại' : 'Gửi'}
                            okButtonProps={{ danger: needForce }}
                            cancelText="Hủy"
                            placement="left"
                            disabled={!!disabledReason || busy}
                            onConfirm={() => handleSendSingleZalo(record.id, record.fullName, { force: needForce })}
                        >
                            {/* Chỉ hiện tooltip khi nút bị khoá (để giải thích lý do): khi nút bấm được,
                                tooltip sẽ đè lên nút "Gửi" của hộp xác nhận. Tooltip bọc trực tiếp Button
                                để antd vẫn hiện được khi nút disabled. */}
                            <Tooltip title={disabledReason}>
                                <Button
                                    size="small"
                                    danger={st?.status === 'failed'}
                                    icon={st?.status === 'failed' ? <RedoOutlined /> : <MessageOutlined />}
                                    loading={zaloSendingStudentId === record.id}
                                    disabled={!!disabledReason || busy}
                                >
                                    {st?.status === 'failed' || needForce ? 'Gửi lại' : 'Gửi riêng'}
                                </Button>
                            </Tooltip>
                        </Popconfirm>
                    </Space>
                );
            },
        },
    ];

    // Bảng các học sinh gửi Zalo bị lỗi, để quản lý gửi lại riêng
    const zaloFailedColumns: ColumnsType<MailIssue> = [
        {
            title: 'STT',
            key: 'index',
            align: 'center',
            width: 60,
            render: (_, __, index) => index + 1,
        },
        {
            title: 'Học sinh',
            key: 'student',
            render: (_, r) => (
                <>
                    <Text strong>{r.fullName}</Text>
                    {r.school && <div><Text type="secondary" style={{ fontSize: 12 }}>{r.school}</Text></div>}
                </>
            ),
        },
        {
            title: 'SĐT phụ huynh',
            dataIndex: 'parentPhoneNumber',
            key: 'parentPhoneNumber',
            render: (phone: string | null) => phone || <Text type="secondary">-</Text>,
        },
        {
            title: 'Lý do lỗi',
            key: 'reason',
            render: (_, r) => (
                <>
                    <Text type="danger">{r.reason || 'Lỗi không xác định'}</Text>
                    {r.error && r.error !== r.reason && <div><Text type="secondary" style={{ fontSize: 12 }}>{r.error}</Text></div>}
                </>
            ),
        },
        {
            title: 'Thao tác',
            key: 'action',
            align: 'center',
            width: 110,
            render: (_, r) => {
                const disabled = zaloLoading || (zaloSendingStudentId !== null && zaloSendingStudentId !== r.studentId);
                return (
                    <Popconfirm
                        title={`Gửi lại Zalo cho phụ huynh ${r.fullName}?`}
                        description={r.uncertain
                            ? <div style={{ maxWidth: 300 }}>{ZALO_UNKNOWN_TEXT} Gửi lại có thể bị trùng và tính phí lần nữa.</div>
                            : undefined}
                        okText={r.uncertain ? 'Vẫn gửi lại' : 'Gửi lại'}
                        cancelText="Hủy"
                        placement="left"
                        disabled={disabled}
                        onConfirm={() => handleSendSingleZalo(r.studentId, r.fullName, { force: !!r.uncertain })}
                    >
                        <Button size="small" type="primary" icon={<RedoOutlined />} loading={zaloSendingStudentId === r.studentId} disabled={disabled}>
                            Gửi lại
                        </Button>
                    </Popconfirm>
                );
            },
        },
    ];

    // Bảng chi tiết các học sinh gửi mail bị lỗi, để quản lý liên hệ / gửi lại riêng
    const failedColumns: ColumnsType<MailIssue> = [
        {
            title: 'STT',
            key: 'index',
            align: 'center',
            width: 60,
            render: (_, __, index) => index + 1,
        },
        {
            title: 'Học sinh',
            key: 'student',
            render: (_, r) => (
                <>
                    <Text strong>{r.fullName}</Text>
                    {r.school && <div><Text type="secondary" style={{ fontSize: 12 }}>{r.school}</Text></div>}
                </>
            ),
        },
        {
            title: 'Email phụ huynh',
            dataIndex: 'email',
            key: 'email',
            render: (email: string | null) => email ? <a href={`mailto:${email}`}>{email}</a> : <Text type="secondary">-</Text>,
        },
        {
            title: 'SĐT phụ huynh',
            dataIndex: 'parentPhoneNumber',
            key: 'parentPhoneNumber',
            render: (phone: string | null) => phone || <Text type="secondary">-</Text>,
        },
        {
            title: 'Lý do lỗi',
            key: 'reason',
            render: (_, r) => (
                <>
                    <Text type="danger">{r.reason || 'Lỗi không xác định'}</Text>
                    {r.error && <div><Text type="secondary" style={{ fontSize: 12 }}>{r.error}</Text></div>}
                    {r.hasGradedFile && <div><Text type="secondary" style={{ fontSize: 12 }}>Mail có đính kèm bài chấm</Text></div>}
                </>
            ),
        },
        {
            title: 'Thao tác',
            key: 'action',
            align: 'center',
            width: 110,
            render: (_, r) => (
                <Button
                    size="small"
                    type="primary"
                    icon={<RedoOutlined />}
                    loading={sendingStudentId === r.studentId}
                    disabled={emailLoading || resendingAll || (sendingStudentId !== null && sendingStudentId !== r.studentId)}
                    onClick={() => openTemplatePicker({
                        title: `Gửi lại mail cho phụ huynh ${r.fullName}`,
                        description: `Mail kết quả buổi học sẽ được gửi tới ${r.email || 'email phụ huynh'}.`,
                        okText: 'Gửi lại',
                        onPick: t => handleSendSingleEmail(r.studentId, r.fullName, t),
                    })}
                >
                    Gửi lại
                </Button>
            ),
        },
    ];

    const hasMailReport = !!mailReport && (mailReport.failed.length > 0 || mailReport.skipped.length > 0 || !!mailReport.abortedMessage);

    const presentCount = studentPerformances.filter(student => student.attendance).length;

    return (
        <div className="page-wrapper" style={{ backgroundColor: '#fff' }}>

            {!loading && (
                <div style={{ marginBottom: 30 }}>
                    {/* Header + Nút Chốt Kết Quả + Nút Gửi Email */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8, marginBottom: 20, position: 'relative' }}>
                        <Title level={3} style={{ textTransform: 'uppercase', margin: 0, textAlign: 'center' }}>
                            {headerInfo.className ? `LỚP ${headerInfo.className}` : '...'} :
                            Ngày {headerInfo.lessonDate ? formatDate(headerInfo.lessonDate) : '...'}
                        </Title>

                        {/* Nút nằm bên phải */}
                        <div style={{ position: screens.xl ? 'absolute' : 'static', right: 0, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
                            {/* Gửi email */}
                            <Tooltip title={!headerInfo.isLocked ? 'Vui lòng chốt kết quả trước khi gửi email' : 'Gửi email kết quả buổi học cho phụ huynh các học sinh có mặt'}>
                                <Button
                                    type="primary"
                                    icon={<MailOutlined />}
                                    loading={emailLoading}
                                    disabled={!headerInfo.isLocked || resendingAll || sendingStudentId !== null}
                                    onClick={() => openTemplatePicker({
                                        title: 'Gửi email kết quả buổi học',
                                        description: 'Hệ thống sẽ gửi email tới phụ huynh của các học sinh có mặt (học sinh vắng không nhận mail).',
                                        okText: 'Gửi ngay',
                                        onPick: handleSendEmails,
                                    })}
                                >
                                    Gửi email
                                </Button>
                            </Tooltip>

                            {/* Gửi Zalo (ZNS) */}
                            <Popconfirm
                                title="Gửi Zalo kết quả buổi học?"
                                description={
                                    <div style={{ maxWidth: 320 }}>
                                        Tin Zalo tóm tắt (số bài làm được / làm đúng, hoặc &quot;Con chưa nộp bài tập về nhà&quot;) sẽ được gửi tới SĐT phụ huynh của các học sinh có mặt. Mỗi tin gửi thành công bị tính phí.
                                        {zaloAlreadySentCount > 0 && <div style={{ marginTop: 8 }}><Text strong>{zaloAlreadySentCount} phụ huynh đã nhận tin của buổi này sẽ được bỏ qua.</Text></div>}
                                    </div>
                                }
                                okText="Gửi ngay"
                                cancelText="Hủy"
                                disabled={!headerInfo.isLocked || zaloBusy}
                                onConfirm={handleSendZalo}
                            >
                                {/* Chỉ hiện tooltip khi chưa chốt: khi bấm được, hộp xác nhận đã giải thích đủ */}
                                <Tooltip title={!headerInfo.isLocked ? 'Vui lòng chốt kết quả trước khi gửi Zalo' : null}>
                                    <Button
                                        type="primary"
                                        icon={<MessageOutlined />}
                                        loading={zaloLoading}
                                        disabled={!headerInfo.isLocked || zaloBusy}
                                        style={headerInfo.isLocked ? { backgroundColor: '#0068ff', borderColor: '#0068ff' } : undefined}
                                    >
                                        Gửi Zalo
                                    </Button>
                                </Tooltip>
                            </Popconfirm>

                            {/* Chốt/Mở khóa */}
                            {headerInfo.isLocked ? (
                                <Popconfirm
                                    title="Mở khóa buổi học?"
                                    description="Trợ giảng sẽ có thể chỉnh sửa lại nội dung."
                                    onConfirm={handleToggleLock}
                                    okText="Mở khóa"
                                    cancelText="Hủy"
                                >
                                    <Button
                                        type="primary"
                                        danger
                                        icon={<LockOutlined />}
                                        loading={buttonLoading}
                                    >
                                        Đã chốt (Mở lại)
                                    </Button>
                                </Popconfirm>
                            ) : (
                                <Popconfirm
                                    title="Chốt kết quả buổi học?"
                                    description="Sau khi chốt, trợ giảng sẽ KHÔNG thể chỉnh sửa nội dung."
                                    onConfirm={handleToggleLock}
                                    okText="Chốt ngay"
                                    cancelText="Hủy"
                                >
                                    <Button
                                        type="primary"
                                        style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
                                        icon={<UnlockOutlined />}
                                        loading={buttonLoading}
                                    >
                                        Chốt kết quả
                                    </Button>
                                </Popconfirm>
                            )}
                        </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginBottom: 8 }}>
                        {isEditingInfo ? (
                            <>
                                <Button onClick={() => setIsEditingInfo(false)} disabled={savingInfo}>Hủy</Button>
                                <Button type="primary" icon={<SaveOutlined />} loading={savingInfo} onClick={handleSaveLessonInfo}>
                                    Lưu
                                </Button>
                            </>
                        ) : (
                            <Button icon={<EditOutlined />} onClick={startEditingInfo}>Chỉnh sửa</Button>
                        )}
                    </div>

                    <Descriptions
                        bordered
                        column={descColumn}
                        size={screens.sm ? 'middle' : 'small'}
                        layout={screens.sm ? 'horizontal' : 'vertical'}
                        labelStyle={{ fontWeight: 'bold', backgroundColor: '#fafafa', width: '150px' }}
                    >
                        <Descriptions.Item label="Nội dung bài học" span={descColumn}>
                            {isEditingInfo ? (
                                <Input.TextArea
                                    autoSize={{ minRows: 1, maxRows: 6 }}
                                    value={infoDraft.lessonContent}
                                    onChange={e => setInfoDraft(d => ({ ...d, lessonContent: e.target.value }))}
                                />
                            ) : (
                                <span style={{ fontSize: 16 }}>{headerInfo.lessonContent || "Chưa cập nhật"}</span>
                            )}
                        </Descriptions.Item>
                        <Descriptions.Item label="Nội dung buổi trước">
                            {isEditingInfo ? (
                                <Input.TextArea
                                    autoSize={{ minRows: 1, maxRows: 6 }}
                                    placeholder="Không có"
                                    value={infoDraft.previousLessonContent}
                                    onChange={e => setInfoDraft(d => ({ ...d, previousLessonContent: e.target.value }))}
                                />
                            ) : (
                                headerInfo.previousLessonContent || "Không có"
                            )}
                        </Descriptions.Item>
                        <Descriptions.Item label="Tổng số BTVN">
                            {isEditingInfo ? (
                                <Space>
                                    <InputNumber
                                        min={0}
                                        max={500}
                                        precision={0}
                                        value={infoDraft.totalTaskLength}
                                        onChange={v => setInfoDraft(d => ({ ...d, totalTaskLength: v }))}
                                    />
                                    ý
                                </Space>
                            ) : (
                                <>{headerInfo.previousHomeworkCount ?? 0} ý</>
                            )}
                        </Descriptions.Item>
                        <Descriptions.Item label="BTVN tuần sau">
                            {isEditingInfo ? (
                                <Input.TextArea
                                    autoSize={{ minRows: 1, maxRows: 6 }}
                                    placeholder="Thầy gửi qua Zalo"
                                    value={infoDraft.nextHomework}
                                    onChange={e => setInfoDraft(d => ({ ...d, nextHomework: e.target.value }))}
                                />
                            ) : (
                                headerInfo.nextHomework || "Thầy gửi qua Zalo"
                            )}
                        </Descriptions.Item>
                    </Descriptions>
                </div>
            )}

            {loading && (
                <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
                    <Spin size="large" tip="Đang tải dữ liệu..." />
                </div>
            )}

            {!loading && hasMailReport && mailReport && (
                <div style={{ marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {mailReport.abortedMessage && (
                        <Alert type="error" showIcon message="Gửi email bị dừng giữa chừng" description={mailReport.abortedMessage} />
                    )}

                    {mailReport.failed.length > 0 && (
                        <Alert
                            type="error"
                            showIcon
                            message={
                                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                    <Text strong>Có {mailReport.failed.length} học sinh chưa gửi được email kết quả</Text>
                                    <Button
                                        danger
                                        icon={<RedoOutlined />}
                                        loading={resendingAll}
                                        disabled={emailLoading || (sendingStudentId !== null && !resendingAll)}
                                        onClick={() => openTemplatePicker({
                                            title: `Gửi lại cho ${mailReport.failed.length} học sinh bị lỗi`,
                                            description: 'Mail sẽ được gửi lại lần lượt cho từng học sinh trong danh sách lỗi.',
                                            okText: 'Gửi lại',
                                            onPick: handleResendAllFailed,
                                        })}
                                    >
                                        Gửi lại tất cả
                                    </Button>
                                </div>
                            }
                            description={
                                <Table
                                    columns={failedColumns}
                                    dataSource={mailReport.failed}
                                    rowKey="studentId"
                                    size="small"
                                    pagination={false}
                                    scroll={{ x: 'max-content' }}
                                    style={{ marginTop: 8 }}
                                />
                            }
                        />
                    )}

                    {mailReport.skipped.length > 0 && (
                        <Alert
                            type="warning"
                            showIcon
                            message={`${mailReport.skipped.length} học sinh có mặt nhưng chưa có email phụ huynh nên không được gửi mail`}
                            description={
                                <ul style={{ margin: 0, paddingLeft: 20 }}>
                                    {mailReport.skipped.map(s => (
                                        <li key={s.studentId}>
                                            <Text strong>{s.fullName}</Text>
                                            {s.school && <> - {s.school}</>}
                                            {' '}- SĐT phụ huynh: {s.parentPhoneNumber || 'chưa có'}
                                        </li>
                                    ))}
                                </ul>
                            }
                        />
                    )}

                    <div style={{ textAlign: 'right' }}>
                        <Button size="small" onClick={() => setMailReport(null)}>Ẩn báo cáo gửi mail</Button>
                    </div>
                </div>
            )}

            {!loading && zaloReport && (
                <div style={{ marginBottom: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {zaloReport.dryRun && (
                        <Alert
                            type="info"
                            showIcon
                            message="Zalo đang ở chế độ thử: chưa có tin nào được gửi thật"
                            description='Hệ thống mới chỉ dựng nội dung tin, di chuột vào ô "Thử (chưa gửi)" ở cột Gửi Zalo để xem. Để gửi thật, quản trị cần cấu hình Zalo OA/ZNS ở backend (ZALO_ZNS_MODE).'
                        />
                    )}

                    {zaloReport.abortedMessage && (
                        <Alert type="error" showIcon message="Gửi Zalo bị dừng giữa chừng" description={zaloReport.abortedMessage} />
                    )}

                    {zaloReport.failed.length > 0 && (
                        <Alert
                            type="error"
                            showIcon
                            message={
                                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                                    <Text strong>Có {zaloReport.failed.length} học sinh chưa gửi được tin Zalo</Text>
                                    <Popconfirm
                                        title={`Gửi lại Zalo cho ${zaloResendableCount} học sinh bị lỗi?`}
                                        description={zaloResendableCount < zaloReport.failed.length ? 'Học sinh không rõ đã nhận tin hay chưa phải gửi lại từng em.' : undefined}
                                        okText="Gửi lại"
                                        cancelText="Hủy"
                                        disabled={zaloBusy || zaloResendableCount === 0}
                                        onConfirm={handleResendAllZaloFailed}
                                    >
                                        <Button danger icon={<RedoOutlined />} loading={zaloLoading} disabled={zaloBusy || zaloResendableCount === 0}>
                                            Gửi lại tất cả
                                        </Button>
                                    </Popconfirm>
                                </div>
                            }
                            description={
                                <Table
                                    columns={zaloFailedColumns}
                                    dataSource={zaloReport.failed}
                                    rowKey="studentId"
                                    size="small"
                                    pagination={false}
                                    scroll={{ x: 'max-content' }}
                                    style={{ marginTop: 8 }}
                                />
                            }
                        />
                    )}

                    {zaloReport.skipped.length > 0 && (
                        <Alert
                            type="warning"
                            showIcon
                            message={`${zaloReport.skipped.length} học sinh có mặt nhưng thiếu hoặc sai SĐT phụ huynh nên không được gửi Zalo`}
                            description={
                                <ul style={{ margin: 0, paddingLeft: 20 }}>
                                    {zaloReport.skipped.map(s => (
                                        <li key={s.studentId}>
                                            <Text strong>{s.fullName}</Text>
                                            {s.school && <> - {s.school}</>}
                                            {' '}- {s.reason || 'Chưa có SĐT phụ huynh'}
                                            {s.parentPhoneNumber && <> ({s.parentPhoneNumber})</>}
                                        </li>
                                    ))}
                                </ul>
                            }
                        />
                    )}

                    <div style={{ textAlign: 'right' }}>
                        <Button size="small" onClick={() => setZaloReport(null)}>Ẩn báo cáo gửi Zalo</Button>
                    </div>
                </div>
            )}

            {!loading && !error && (
                <Table
                    columns={columns}
                    dataSource={studentPerformances}
                    rowKey="id"
                    bordered
                    size="small"
                    scroll={{ x: 'max-content' }}
                    pagination={{
                        defaultPageSize: 10,
                        pageSizeOptions: ['5', '10', '20', '50', '100'],
                        showSizeChanger: true,
                        showTotal: (total) => (
                            <Text strong>
                                Số học sinh có mặt: <span style={{ color: '#52c41a' }}>{presentCount}</span> / {total}
                            </Text>
                        )
                    }}
                />
            )}

            {/* Chọn template công ty trước khi gửi mail */}
            <Modal
                open={!!templatePicker}
                title={templatePicker?.title}
                onCancel={() => setTemplatePicker(null)}
                onOk={confirmTemplatePicker}
                okText={templatePicker?.okText}
                cancelText="Hủy"
                okButtonProps={{ icon: <SendOutlined />, disabled: templatesLoading || !pickedTemplateId }}
            >
                <div style={{ marginBottom: 12 }}>{templatePicker?.description}</div>
                <Text strong>Bạn muốn gửi mail theo template công ty nào?</Text>
                <div style={{ marginTop: 12, minHeight: 60 }}>
                    {templatesLoading ? (
                        <div style={{ textAlign: 'center', padding: 16 }}><Spin /></div>
                    ) : mailTemplates.length === 0 ? (
                        <Empty description="Chưa có template nào. Hãy nhờ admin tạo template mail." />
                    ) : (
                        <Radio.Group
                            value={pickedTemplateId}
                            onChange={e => setPickedTemplateId(e.target.value)}
                            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                        >
                            {mailTemplates.map(t => (
                                <Radio key={t.id} value={t.id} style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '8px 12px', margin: 0 }}>
                                    <Space align="center">
                                        {t.logoUrl && <img src={t.logoUrl} alt={t.companyName} style={{ height: 24, maxWidth: 80, objectFit: 'contain' }} />}
                                        <div>
                                            <Text strong>{t.companyName}</Text>
                                            <div><Text type="secondary" style={{ fontSize: 12 }}>{t.subject}</Text></div>
                                        </div>
                                    </Space>
                                </Radio>
                            ))}
                        </Radio.Group>
                    )}
                </div>
            </Modal>

            <EditPerformanceModal
                open={editingStudent !== null}
                studentId={editingStudent?.id ?? null}
                fullName={editingStudent?.fullName ?? ''}
                performance={editingStudent?.performance ?? null}
                totalTasks={headerInfo.previousHomeworkCount ?? 0}
                classId={classId}
                lessonId={lessonId}
                token={token}
                onClose={() => setEditingStudent(null)}
                onSaved={(studentId: number, perf: EditablePerformance) => {
                    setStudentPerformances(prev => prev.map(s => s.id === studentId ? { ...s, performance: perf } : s));
                }}
            />

            {/* Xem toàn bộ nhận xét khi bấm vào ô trong bảng */}
            <Modal
                open={!!commentView}
                title={commentView ? `Nhận xét – ${commentView.fullName}` : ''}
                onCancel={() => setCommentView(null)}
                footer={<Button onClick={() => setCommentView(null)}>Đóng</Button>}
                width={720}
            >
                <div style={{ whiteSpace: 'pre-line', maxHeight: '60vh', overflowY: 'auto' }}>
                    {commentView?.comment}
                </div>
            </Modal>
        </div>
    );
};

export default StudentPerformancePage;
