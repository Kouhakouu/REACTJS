'use client'

import { useEffect, useState, useContext, useRef } from 'react';
import type { CSSProperties } from 'react';
import { Button, Card, Typography, message, Table, Tabs, Collapse, Input, Space, Row, Col, AutoComplete, Tooltip, Popconfirm, Select, Upload, Modal } from 'antd';
import { CloseOutlined, RobotOutlined, ThunderboltOutlined, SaveOutlined, UploadOutlined, DeleteOutlined, FilePdfOutlined, CloudUploadOutlined } from '@ant-design/icons';
import { AuthContext } from '@/library/authContext';
import * as XLSX from 'xlsx';
import { formatDate } from '@/utils/formatDate';
import { buildComment } from '@/utils/homeworkComment';
import { uploadGradedFile, MAX_GRADED_FILE_SIZE } from '@/utils/gradedFileUpload';
import BulkResultImport from './bulkResultImport';
import ClassListToolbar from './classListToolbar';
import DraggableClassTabBar, { TAB_PADDING } from './draggableClassTabBar';
import { loadClassOrder, matchesClassFilter, saveClassOrder, sortClasses } from '@/utils/classList';
import type { ClassListFilter, ClassListItem } from '@/utils/classList';
import { tasksText } from '@/utils/tasksText';

const { Title, Text } = Typography;

// Ô nhận xét trong bảng chỉ hiện tối đa 2 dòng để chiều cao mỗi dòng luôn nhỏ;
// bấm vào ô sẽ mở khung soạn thảo toàn văn.
const COMMENT_CELL_STYLE: CSSProperties = {
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    whiteSpace: 'pre-line',
    lineHeight: '20px',
    height: 40,
    wordBreak: 'break-word',
    padding: '2px 8px',
    border: '1px solid #d9d9d9',
    borderRadius: 6,
    cursor: 'pointer'
};

// Các kiểu dữ liệu
type AssistantClass = ClassListItem;

interface Lesson {
    id: number;
    lessonContent: string;
    nextHomework?: string | null;
    totalTaskLength: number;
    lessonDate: string;
    isLocked?: boolean;
}

interface Performance {
    doneTask: number;
    totalScore: number;
    incorrectTasks: string;
    missingTasks: string;
    presentation: string;
    skills: string;
    comment: string;
}

interface StudentPerformance {
    id: number;
    fullName: string;
    school: string;
    attendance: boolean;
    // File PDF bài đã chấm (Cloudinary), gửi kèm mail kết quả cho phụ huynh
    gradedFile: { url: string; name: string | null } | null;
    performance: Performance | null;
}

interface EditablePerformanceFields {
    presentation: string;
    skills: string;
    comment: string;
}

const scores: number[] = [0, 0.25, 0.5, 0.75, 1];
const evaluationOptions = ['Tốt', 'Khá', 'Trung bình', 'Yếu'].map(value => ({ value, label: value }));

const StudentHomework = () => {
    const { token, user } = useContext(AuthContext);

    // State cho danh sách lớp, buổi học và dữ liệu học sinh (lấy từ DB)
    const [assistantClasses, setAssistantClasses] = useState<AssistantClass[]>([]);
    // Thứ tự lớp do người dùng kéo thả (nhớ trên trình duyệt theo tài khoản) và bộ lọc lớp
    const [classOrder, setClassOrder] = useState<number[]>([]);
    const [classFilter, setClassFilter] = useState<ClassListFilter>({ keyword: '' });
    const [selectedClass, setSelectedClass] = useState<AssistantClass | null>(null);
    const [lessons, setLessons] = useState<Lesson[]>([]);
    const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
    const [lessonPerformance, setLessonPerformance] = useState<StudentPerformance[]>([]);

    // State cho phần chỉnh sửa nội dung buổi học
    const [editedLessonContent, setEditedLessonContent] = useState<string>('');
    const [editedNextHomework, setEditedNextHomework] = useState<string>('');

    // State cho phần chấm bài
    const [customTasks, setCustomTasks] = useState<string>('');
    const [initialTasks, setInitialTasks] = useState<string[]>([]);
    const lessonExpandRequestRef = useRef(0);
    const [taskScores, setTaskScores] = useState<Record<string, number>>({});
    const [studentName, setStudentName] = useState<string>('');
    // Lưu id học sinh đã chọn từ danh sách để xử lý đúng trường hợp trùng tên
    const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);

    // State cho AI nhận xét
    const [aiLoadingIds, setAiLoadingIds] = useState<Set<number>>(new Set());
    const [aiBulkLoading, setAiBulkLoading] = useState<boolean>(false);

    // Nhận xét đang mở toàn văn (bấm vào ô Nhận xét trong bảng)
    const [commentEditor, setCommentEditor] = useState<{ student: StudentPerformance; value: string } | null>(null);
    const [savingComment, setSavingComment] = useState(false);

    // State chỉnh sửa trực tiếp các cột Trình bày, Kĩ năng và Nhận xét
    const [performanceDrafts, setPerformanceDrafts] = useState<Record<number, EditablePerformanceFields>>({});
    const [savingPerformanceIds, setSavingPerformanceIds] = useState<Set<number>>(new Set());

    // State upload file PDF bài đã chấm
    const [gradedFileLoadingIds, setGradedFileLoadingIds] = useState<Set<number>>(new Set());

    // Modal nhập hàng loạt kết quả (file Excel nhận xét + các file PDF bài chấm)
    const [bulkImportOpen, setBulkImportOpen] = useState<boolean>(false);

    const buildPerformanceDrafts = (data: StudentPerformance[]) => {
        return Object.fromEntries(
            data.map((student) => [
                student.id,
                {
                    presentation: student.performance?.presentation || '',
                    skills: student.performance?.skills || '',
                    comment: student.performance?.comment || ''
                }
            ])
        );
    };

    const updatePerformanceDraft = (
        studentId: number,
        field: keyof EditablePerformanceFields,
        value: string
    ) => {
        setPerformanceDrafts(prev => ({
            ...prev,
            [studentId]: {
                presentation: prev[studentId]?.presentation || '',
                skills: prev[studentId]?.skills || '',
                comment: prev[studentId]?.comment || '',
                [field]: value
            }
        }));
    };

    // Khi danh sách bài tập thay đổi, reset điểm của từng bài
    useEffect(() => {
        setTaskScores(Object.fromEntries(initialTasks.map((task: string) => [task, -1])));
    }, [initialTasks]);

    // Tính toán thông tin chấm bài
    const doneTasks = Object.entries(taskScores).filter(([_key, score]) => score > -1);
    const totalScore = doneTasks.reduce((sum, [_key, score]) => sum + score, 0);
    const incorrectTasks = doneTasks.filter(([_key, score]) => score > -1 && score < 1).map(([task]) => task);
    const missingTasks = Object.entries(taskScores).filter(([_key, score]) => score === -1).map(([task]) => task);

    // Các hàm xử lý chấm bài
    const handleScoreChange = (task: string, score: number) => {
        setTaskScores(prev => ({
            ...prev,
            [task]: prev[task] === -1 ? score : Math.min(prev[task] + score, 1)
        }));
    };

    const resetScoreForTask = (task: string) => {
        setTaskScores(prev => ({ ...prev, [task]: -1 }));
    };

    const resetScores = () => {
        setTaskScores(Object.fromEntries(initialTasks.map((task: string) => [task, -1])));
    };

    // Hàm xuất dữ liệu ra Excel (giữ lại theo bố cục cũ)
    const exportToExcel = () => {
        const exportData = lessonPerformance.map((item: StudentPerformance) => ({
            'Họ và Tên': item.fullName.replace(/"/g, ''),
            'Tổng số BTVN đã làm': item.performance
                ? `${item.performance.doneTask} / ${initialTasks.length}`.replace(/"/g, '')
                : `0 / ${initialTasks.length}`,
            'Tổng số BTVN làm đúng': item.performance
                ? `${item.performance.totalScore} / ${item.performance.doneTask}`.replace(/"/g, '')
                : '0 / 0',
            'Tên bài sai': tasksText(item.performance?.incorrectTasks),
            'Tên bài thiếu': tasksText(item.performance?.missingTasks),
            'Trình bày': item.performance && item.performance.presentation
                ? item.performance.presentation.replace(/"/g, '')
                : '',
            'Kĩ năng': item.performance && item.performance.skills
                ? item.performance.skills.replace(/"/g, '')
                : '',
            'Nhận xét': item.performance && item.performance.comment
                ? item.performance.comment.replace(/"/g, '')
                : ''
        }));
        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Homework Results");
        XLSX.writeFile(wb, "Homework_Results.xlsx");
    };

    // Lấy danh sách lớp học từ API
    useEffect(() => {
        const fetchClasses = async () => {
            try {
                const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/assistant/classes`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (!res.ok) throw new Error('Error fetching classes');
                const data: AssistantClass[] = await res.json();
                setAssistantClasses(data);
                const order = loadClassOrder(user?.id);
                setClassOrder(order);
                if (data.length > 0) {
                    // Tự động chọn lớp đầu tiên theo thứ tự người dùng đã xếp
                    fetchLessonsForClass(sortClasses(data, order)[0]);
                }
            } catch (error) {
                console.error(error);
            }
        };
        fetchClasses();
    }, [token]);

    const sortedClasses = sortClasses(assistantClasses, classOrder);
    const matchedClasses = sortedClasses.filter(c => matchesClassFilter(c, classFilter));
    // Giữ lại lớp đang mở dù không khớp bộ lọc, để không ẩn mất phần đang chấm dở
    const visibleClasses = sortedClasses.filter(c => c.id === selectedClass?.id || matchedClasses.includes(c));

    // Thả tab lên lớp nào thì chiếm vị trí của lớp đó (tính trên toàn bộ danh sách, kể cả lớp đang bị lọc ẩn)
    const moveClass = (fromKey: string, toKey: string) => {
        const order = sortedClasses.map(c => c.id);
        const from = order.indexOf(Number(fromKey));
        const to = order.indexOf(Number(toKey));
        if (from < 0 || to < 0 || from === to) return;
        order.splice(to, 0, order.splice(from, 1)[0]);
        setClassOrder(order);
        if (!saveClassOrder(user?.id, order)) {
            message.warning('Trình duyệt không lưu được thứ tự lớp, thứ tự này chỉ dùng cho lần mở trang hiện tại.');
        }
    };

    // Hàm lấy danh sách buổi học cho lớp đã chọn
    const fetchLessonsForClass = async (assistantClass: AssistantClass) => {
        if (!token) return;
        setSelectedClass(assistantClass);
        setSelectedLesson(null);
        setLessonPerformance([]);
        setPerformanceDrafts({});
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/assistant/classes/${assistantClass.id}/lessons`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) throw new Error('Error fetching lessons');
            const data: Lesson[] = await res.json();
            // Buổi học mới nhất lên đầu, cũ nhất xuống cuối
            setLessons([...data].sort(
                (a, b) => new Date(b.lessonDate).getTime() - new Date(a.lessonDate).getTime() || b.id - a.id
            ));
        } catch (error) {
            console.error(error);
            message.error('Không thể lấy danh sách buổi học');
        }
    };

    // Hàm fetch danh sách bài tập của lesson từ DB
    const loadHomeworkList = async (lesson: Lesson): Promise<string[]> => {
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/lessons/${lesson.id}/homeworklist`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (res.ok) {
                const data = await res.json();
                if (data.homeworkList && data.homeworkList.trim() !== '') {
                    return data.homeworkList.split(',').map((task: string) => task.trim());
                }
            }
        } catch (err) {
            console.error("Error fetching homework list", err);
        }
        return Array.from({ length: lesson.totalTaskLength }, (_, i: number) => `Bài ${i + 1}`);
    };

    // Xử lý chuyển tab (chọn lớp)
    const handleTabChange = (activeKey: string) => {
        const classId: number = Number(activeKey);
        const assistantClass = assistantClasses.find((item: AssistantClass) => item.id === classId);
        if (assistantClass) {
            fetchLessonsForClass(assistantClass);
        }
    };

    // Khi mở một panel (buổi học) trong Collapse, gọi API lấy dữ liệu học sinh và load danh sách bài tập
    const handleLessonExpand = async (activeKey: string | string[] | null) => {
        // Collapse accordion trả về mảng ([] khi đóng, ['12'] khi mở) hoặc chuỗi tuỳ phiên bản
        const key = Array.isArray(activeKey) ? activeKey[0] : activeKey;
        // Mỗi lần mở/đóng tăng mã yêu cầu; phản hồi của lần mở cũ về muộn sẽ bị bỏ qua,
        // tránh chấm buổi B nhưng danh sách bài / kết quả lại là của buổi A.
        const requestId = ++lessonExpandRequestRef.current;
        if (!key) {
            setSelectedLesson(null);
            setLessonPerformance([]);
            setPerformanceDrafts({});
            return;
        }
        const lessonId: number = Number(key);
        const lesson = lessons.find((item: Lesson) => item.id === lessonId);
        if (lesson && selectedClass) {
            setLessonPerformance([]);
            setPerformanceDrafts({});
            setSelectedLesson(lesson);
            setEditedLessonContent(lesson.lessonContent);
            setEditedNextHomework(lesson.nextHomework || '');
            const tasks: string[] = await loadHomeworkList(lesson);
            if (requestId !== lessonExpandRequestRef.current) return;
            setInitialTasks(tasks);
            setTaskScores(Object.fromEntries(tasks.map((task: string) => [task, -1])));
            try {
                const res = await fetch(
                    `${process.env.NEXT_PUBLIC_BACKEND_PORT}/assistant/classes/${selectedClass.id}/lessons/${lesson.id}/students-performance`,
                    { headers: { 'Authorization': `Bearer ${token}` } }
                );
                if (!res.ok) throw new Error('Error fetching lesson performance');
                const data: StudentPerformance[] = await res.json();
                if (requestId !== lessonExpandRequestRef.current) return;
                setLessonPerformance(data);
                setPerformanceDrafts(buildPerformanceDrafts(data));
            } catch (error) {
                if (requestId !== lessonExpandRequestRef.current) return;
                console.error(error);
                message.error('Không thể lấy hiệu suất học sinh của buổi học');
            }
        }
    };

    // Hàm cập nhật nội dung buổi học vào DB
    const updateLessonContent = async () => {
        if (!selectedClass || !selectedLesson) {
            message.error('Chưa chọn lớp hoặc buổi học');
            return;
        }
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/assistant/classes/${selectedClass.id}/lessons/${selectedLesson.id}`,
                {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({ lessonContent: editedLessonContent })
                }
            );

            // Đọc data để lấy message lỗi từ backend (nếu có)
            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.message || 'Error updating lesson content');
            }

            setLessons(ls =>
                ls.map(l =>
                    l.id === selectedLesson.id
                        ? { ...l, lessonContent: editedLessonContent }
                        : l
                )
            );
            message.success('Cập nhật nội dung buổi học thành công');
        } catch (err: any) {
            console.error(err);
            message.error(err.message || 'Không lưu được nội dung buổi học');

            // === RESET STATE KHI LỖI ===
            // Quay về nội dung cũ của buổi học đang chọn
            if (selectedLesson) {
                setEditedLessonContent(selectedLesson.lessonContent);
            }
        }
    };

    // Hàm cập nhật "BTVN tuần sau" (văn bản tự do) vào DB
    const updateNextHomework = async () => {
        if (!selectedClass || !selectedLesson) {
            message.error('Chưa chọn lớp hoặc buổi học');
            return;
        }
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/assistant/classes/${selectedClass.id}/lessons/${selectedLesson.id}`,
                {
                    method: 'PUT',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({ nextHomework: editedNextHomework })
                }
            );
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.message || 'Error updating next homework');
            }

            const saved: string = data.lesson?.nextHomework ?? editedNextHomework;
            setLessons(ls => ls.map(l => l.id === selectedLesson.id ? { ...l, nextHomework: saved } : l));
            setSelectedLesson(prev => prev ? { ...prev, nextHomework: saved } : null);
            setEditedNextHomework(saved);
            message.success('Cập nhật BTVN tuần sau thành công');
        } catch (err: any) {
            console.error(err);
            message.error(err.message || 'Không lưu được BTVN tuần sau');
            setEditedNextHomework(selectedLesson.nextHomework || '');
        }
    };

    // Các option cho AutoComplete dựa trên danh sách học sinh lấy từ DB.
    // value PHẢI là id (duy nhất) — nếu dùng fullName thì học sinh trùng tên sẽ
    // tạo các option trùng key, khiến AntD render sai/lặp và lọc nhầm.
    const autoCompleteOptions = lessonPerformance.map((item: StudentPerformance) => ({
        value: String(item.id),
        name: item.fullName,
        label: (
            <div style={{ color: item.performance && item.performance.doneTask > 0 ? 'red' : 'black' }}>
                {item.fullName}
                {item.school ? (
                    <span style={{ color: '#999', marginLeft: 8 }}>({item.school})</span>
                ) : null}
            </div>
        )
    }));

    // Hàm lấy dữ liệu kết quả học tập
    const fetchStudentPerformance = async () => {
        if (!selectedLesson || !selectedClass) return;
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/assistant/classes/${selectedClass.id}/lessons/${selectedLesson.id}/students-performance`,
                { headers: { 'Authorization': `Bearer ${token}` } }
            );
            if (!res.ok) throw new Error('Error fetching lesson performance');
            const data: StudentPerformance[] = await res.json();
            setLessonPerformance(data);
            setPerformanceDrafts(buildPerformanceDrafts(data));
        } catch (error) {
            console.error(error);
            message.error('Không thể cập nhật dữ liệu hiệu suất học sinh');
        }
    };

    // Hàm xử lý khi người dùng nhấn nút Submit
    const handleSubmit = async () => {
        if (!studentName) {
            message.error("Vui lòng nhập tên học sinh!");
            return;
        }
        if (!selectedLesson || !selectedClass) {
            message.error("Chưa chọn lớp hoặc buổi học!");
            return;
        }
        // Ưu tiên học sinh đã chọn từ danh sách (theo id) để tránh nhầm khi trùng tên.
        let studentRecord = selectedStudentId != null
            ? lessonPerformance.find((item) => item.id === selectedStudentId)
            : undefined;

        // Nếu chỉ gõ tay (không chọn từ danh sách): tìm theo tên.
        if (!studentRecord) {
            const matches = lessonPerformance.filter((item) => item.fullName === studentName);
            if (matches.length > 1) {
                message.error("Có nhiều học sinh trùng tên, vui lòng chọn đúng học sinh trong danh sách!");
                return;
            }
            studentRecord = matches[0];
        }

        if (!studentRecord) {
            message.error("Học sinh không tồn tại trong danh sách buổi học!");
            return;
        }

        const avgScore: number = initialTasks.length > 0 ? totalScore / initialTasks.length : 0;
        let presentation = "";
        let skills = "";
        if (avgScore <= 0.3) {
            presentation = "Khá"; skills = "Trung bình";
        } else if (avgScore > 0.3 && avgScore < 0.7) {
            presentation = "Khá"; skills = "Khá";
        } else {
            presentation = "Tốt"; skills = "Tốt";
        }
        // Nhận xét gồm 2 dòng: quá trình học trên lớp + BTVN
        const comment = buildComment(skills, presentation);

        const updatedPerformance = {
            doneTask: doneTasks.length,
            totalScore,
            incorrectTasks: incorrectTasks.length > 0 ? incorrectTasks.join("; ") : "",
            missingTasks: missingTasks.length > 0 ? missingTasks.join("; ") : "",
            presentation,
            skills,
            comment,
        };

        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/assistant/classes/${selectedClass.id}/lessons/${selectedLesson.id}/students-performance`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        studentId: studentRecord.id,
                        lessonId: selectedLesson.id,
                        performance: updatedPerformance
                    })
                }
            );

            // Đọc message lỗi từ backend
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || "Lỗi khi lưu kết quả chấm bài");

            await fetchStudentPerformance();
            message.success("Lưu kết quả chấm bài thành công!");
            setStudentName('');
            setSelectedStudentId(null);
            resetScores();
        } catch (error: any) {
            console.error(error);
            message.error(error.message || "Không thể lưu kết quả chấm bài");

            // === RESET STATE KHI LỖI ===
            // Xóa tên học sinh và reset bảng điểm để tránh người dùng tưởng đã lưu rồi
            setStudentName('');
            setSelectedStudentId(null);
            resetScores();
        }
    };

    // Hàm xử lý khi người dùng xác nhận danh sách bài tập mới nhập
    const handleHomeworkConfirm = async () => {
        const tasks: string[] = customTasks
            .split(',')
            .map((task) => task.trim())
            .filter((task) => task !== '');

        if (tasks.length > 0 && selectedLesson) {
            try {
                const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/lessons/${selectedLesson.id}/homeworklist`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        homeworkList: customTasks
                    })
                });

                const data = await res.json();
                if (!res.ok) throw new Error(data.message || 'Cập nhật danh sách bài tập thất bại');

                // === THÀNH CÔNG THÌ MỚI CẬP NHẬT STATE ===
                const newTaskLength = data.totalTaskLength || tasks.length;

                setInitialTasks(tasks);
                setTaskScores(Object.fromEntries(tasks.map((task) => [task, -1])));

                setLessons(prevLessons =>
                    prevLessons.map(l =>
                        l.id === selectedLesson.id
                            ? { ...l, totalTaskLength: newTaskLength }
                            : l
                    )
                );
                setSelectedLesson(prev => prev ? { ...prev, totalTaskLength: newTaskLength } : null);

                message.success(`Đã cập nhật danh sách và tổng số bài tập (${newTaskLength} bài)!`);
            } catch (error: any) {
                console.error(error);
                message.error(error.message || "Lỗi khi cập nhật danh sách bài tập!");

                // === RESET STATE KHI LỖI, Quay về danh sách cũ đang có
                setCustomTasks(initialTasks.join(', '));
            }
        } else {
            message.error("Danh sách bài tập không hợp lệ!");
        }
    };

    // Lưu riêng các trường được chỉnh sửa trực tiếp trong bảng kết quả
    // overrideDraft: dùng khi lưu ngay từ cửa sổ nhận xét (state drafts cập nhật bất đồng bộ)
    const handleSaveEditablePerformance = async (
        student: StudentPerformance,
        overrideDraft?: { presentation: string; skills: string; comment: string }
    ) => {
        if (!selectedClass || !selectedLesson) {
            message.error('Chưa chọn lớp hoặc buổi học.');
            return;
        }

        if (!student.performance) {
            message.warning('Học sinh này chưa có dữ liệu chấm bài. Hãy Submit kết quả trước.');
            return;
        }

        const draft = overrideDraft || performanceDrafts[student.id] || {
            presentation: student.performance.presentation || '',
            skills: student.performance.skills || '',
            comment: student.performance.comment || ''
        };

        setSavingPerformanceIds(prev => {
            const next = new Set(prev);
            next.add(student.id);
            return next;
        });

        try {
            const updatedPerformance: Performance = {
                ...student.performance,
                presentation: draft.presentation,
                skills: draft.skills,
                comment: draft.comment
            };

            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/assistant/classes/${selectedClass.id}/lessons/${selectedLesson.id}/students-performance`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        studentId: student.id,
                        lessonId: selectedLesson.id,
                        performance: updatedPerformance
                    })
                }
            );

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.message || 'Không thể lưu phần chỉnh sửa.');
            }

            setLessonPerformance(prev => prev.map(item =>
                item.id === student.id
                    ? { ...item, performance: updatedPerformance }
                    : item
            ));

            message.success(`Đã cập nhật kết quả của ${student.fullName}.`);
        } catch (error: any) {
            console.error(error);
            message.error(error.message || 'Không thể lưu phần chỉnh sửa.');
        } finally {
            setSavingPerformanceIds(prev => {
                const next = new Set(prev);
                next.delete(student.id);
                return next;
            });
        }
    };

    const setGradedFileLoading = (studentId: number, loading: boolean) => {
        setGradedFileLoadingIds(prev => {
            const next = new Set(prev);
            if (loading) next.add(studentId); else next.delete(studentId);
            return next;
        });
    };

    // Upload (hoặc thay) file PDF bài đã chấm của 1 học sinh
    const handleUploadGradedFile = async (student: StudentPerformance, file: File) => {
        if (!selectedClass || !selectedLesson) return;
        const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        if (!isPdf) {
            message.error('Chỉ nhận file PDF.');
            return;
        }
        if (file.size > MAX_GRADED_FILE_SIZE) {
            message.error('File quá lớn, tối đa 10MB.');
            return;
        }

        setGradedFileLoading(student.id, true);
        try {
            const gradedFile = await uploadGradedFile({
                classId: selectedClass.id,
                lessonId: selectedLesson.id,
                studentId: student.id,
                file,
                token
            });

            setLessonPerformance(prev => prev.map(s =>
                s.id === student.id ? { ...s, gradedFile } : s
            ));
            message.success(`Đã upload bài chấm của ${student.fullName}`);
        } catch (err: any) {
            console.error(err);
            message.error(err.message || 'Không upload được file bài chấm');
        } finally {
            setGradedFileLoading(student.id, false);
        }
    };

    const handleDeleteGradedFile = async (student: StudentPerformance) => {
        if (!selectedClass || !selectedLesson) return;
        setGradedFileLoading(student.id, true);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/assistant/classes/${selectedClass.id}/lessons/${selectedLesson.id}/students/${student.id}/graded-file`,
                {
                    method: 'DELETE',
                    headers: { 'Authorization': `Bearer ${token}` }
                }
            );
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Không xoá được file bài chấm');

            setLessonPerformance(prev => prev.map(s =>
                s.id === student.id ? { ...s, gradedFile: null } : s
            ));
            message.success(`Đã xoá bài chấm của ${student.fullName}`);
        } catch (err: any) {
            console.error(err);
            message.error(err.message || 'Không xoá được file bài chấm');
        } finally {
            setGradedFileLoading(student.id, false);
        }
    };

    // Gọi AI sinh nhận xét cho 1 học sinh
    const handleAiCommentSingle = async (student: StudentPerformance) => {
        if (!selectedClass || !selectedLesson) return;
        if (!student.performance) {
            message.warning('Học sinh này chưa có dữ liệu chấm bài, hãy Submit trước.');
            return;
        }
        setAiLoadingIds(prev => {
            const next = new Set(prev);
            next.add(student.id);
            return next;
        });
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/assistant/classes/${selectedClass.id}/lessons/${selectedLesson.id}/students/${student.id}/ai-comment`,
                {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` }
                }
            );
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Lỗi khi tạo nhận xét AI');
            setLessonPerformance(prev => prev.map(s =>
                s.id === student.id && s.performance
                    ? { ...s, performance: { ...s.performance, comment: data.comment } }
                    : s
            ));
            updatePerformanceDraft(student.id, 'comment', data.comment);
            message.success(`Đã tạo nhận xét AI cho ${student.fullName}`);
        } catch (err: any) {
            console.error(err);
            message.error(err.message || 'Không tạo được nhận xét AI');
        } finally {
            setAiLoadingIds(prev => {
                const next = new Set(prev);
                next.delete(student.id);
                return next;
            });
        }
    };

    // Gọi AI sinh nhận xét cho toàn bộ học sinh đã chấm
    const handleAiCommentBulk = async () => {
        if (!selectedClass || !selectedLesson) return;
        setAiBulkLoading(true);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/assistant/classes/${selectedClass.id}/lessons/${selectedLesson.id}/ai-comment-all`,
                {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` }
                }
            );
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Lỗi khi tạo nhận xét AI hàng loạt');
            await fetchStudentPerformance();
            message.success(data.message || 'Đã tạo nhận xét AI cho cả lớp');
            if (data.failed && data.failed.length > 0) {
                message.warning(`Có ${data.failed.length} nhận xét không tạo được, vui lòng thử lại từng học sinh.`);
            }
        } catch (err: any) {
            console.error(err);
            message.error(err.message || 'Không tạo được nhận xét AI cho cả lớp');
        } finally {
            setAiBulkLoading(false);
        }
    };

    // Định nghĩa columns cho bảng kết quả (Summary)
    const columns = [
        { title: 'Họ và Tên', dataIndex: 'fullName', key: 'fullName' },
        {
            title: 'Tổng số BTVN đã làm',
            dataIndex: ['performance', 'doneTask'],
            key: 'doneTask',
            render: (_: any, record: StudentPerformance) =>
                record.performance ? `${record.performance.doneTask} / ${initialTasks.length}` : `0 / ${initialTasks.length}`
        },
        {
            title: 'Tổng số BTVN làm đúng',
            dataIndex: ['performance', 'totalScore'],
            key: 'totalScore',
            render: (_: any, record: StudentPerformance) =>
                record.performance ? `${record.performance.totalScore} / ${record.performance.doneTask}` : '0 / 0'
        },
        {
            title: 'Tên bài sai',
            dataIndex: ['performance', 'incorrectTasks'],
            key: 'incorrectTasks',
            render: (tasks: unknown) => tasksText(tasks) || 'Không có'
        },
        {
            title: 'Tên bài thiếu',
            dataIndex: ['performance', 'missingTasks'],
            key: 'missingTasks',
            render: (tasks: unknown) => tasksText(tasks) || 'Không có'
        },
        {
            title: 'Trình bày',
            dataIndex: ['performance', 'presentation'],
            key: 'presentation',
            width: 150,
            render: (_value: string, record: StudentPerformance) => (
                <Select
                    style={{ width: '100%' }}
                    placeholder={record.performance ? 'Chọn mức độ' : 'Chưa chấm'}
                    value={performanceDrafts[record.id]?.presentation || undefined}
                    options={evaluationOptions}
                    allowClear
                    disabled={!record.performance || !!selectedLesson?.isLocked}
                    onChange={(value) => updatePerformanceDraft(record.id, 'presentation', value || '')}
                />
            )
        },
        {
            title: 'Kĩ năng',
            dataIndex: ['performance', 'skills'],
            key: 'skills',
            width: 150,
            render: (_value: string, record: StudentPerformance) => (
                <Select
                    style={{ width: '100%' }}
                    placeholder={record.performance ? 'Chọn mức độ' : 'Chưa chấm'}
                    value={performanceDrafts[record.id]?.skills || undefined}
                    options={evaluationOptions}
                    allowClear
                    disabled={!record.performance || !!selectedLesson?.isLocked}
                    onChange={(value) => updatePerformanceDraft(record.id, 'skills', value || '')}
                />
            )
        },
        {
            title: 'Nhận xét',
            dataIndex: ['performance', 'comment'],
            key: 'comment',
            width: 320,
            // Chỉ hiện 2 dòng cho gọn bảng; bấm vào ô để xem / sửa toàn bộ nhận xét
            render: (_value: string, record: StudentPerformance) => {
                const text = performanceDrafts[record.id]?.comment || '';
                const locked = !!selectedLesson?.isLocked;
                const disabled = !record.performance;
                const placeholder = disabled ? 'Hãy Submit kết quả trước' : (locked ? 'Chưa có nhận xét' : 'Nhấn để nhập nhận xét');

                if (disabled) {
                    return <div style={{ ...COMMENT_CELL_STYLE, cursor: 'not-allowed', color: '#bfbfbf' }}>{placeholder}</div>;
                }

                return (
                    <Tooltip title={locked ? 'Buổi học đã chốt – bấm để xem toàn bộ' : 'Bấm để xem / sửa toàn bộ nhận xét'}>
                        <div
                            role="button"
                            tabIndex={0}
                            style={{ ...COMMENT_CELL_STYLE, color: text ? undefined : '#bfbfbf' }}
                            onClick={() => setCommentEditor({ student: record, value: text })}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setCommentEditor({ student: record, value: text });
                                }
                            }}
                        >
                            {text || placeholder}
                        </div>
                    </Tooltip>
                );
            }
        },
        {
            title: 'Lưu',
            key: 'save',
            width: 80,
            align: 'center' as const,
            render: (_: any, record: StudentPerformance) => (
                <Tooltip
                    title={
                        selectedLesson?.isLocked
                            ? 'Buổi học đã chốt, không thể chỉnh sửa'
                            : record.performance
                                ? 'Lưu Trình bày, Kĩ năng và Nhận xét'
                                : 'Hãy Submit kết quả trước'
                    }
                >
                    <Button
                        type="primary"
                        icon={<SaveOutlined />}
                        loading={savingPerformanceIds.has(record.id)}
                        disabled={!record.performance || !!selectedLesson?.isLocked}
                        onClick={() => handleSaveEditablePerformance(record)}
                    />
                </Tooltip>
            )
        },
        {
            title: 'Bài chấm (PDF)',
            key: 'gradedFile',
            width: 200,
            render: (_: any, record: StudentPerformance) => {
                const locked = !!selectedLesson?.isLocked;
                const loading = gradedFileLoadingIds.has(record.id);
                return (
                    <Space size={4}>
                        {record.gradedFile && (
                            <Tooltip title={record.gradedFile.name || 'Xem bài chấm'}>
                                <Button
                                    type="link"
                                    icon={<FilePdfOutlined />}
                                    href={record.gradedFile.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ paddingInline: 4 }}
                                >
                                    Xem
                                </Button>
                            </Tooltip>
                        )}
                        <Upload
                            accept=".pdf,application/pdf"
                            showUploadList={false}
                            disabled={locked || loading}
                            beforeUpload={(file) => {
                                handleUploadGradedFile(record, file);
                                return Upload.LIST_IGNORE;
                            }}
                        >
                            <Tooltip title={locked ? 'Buổi học đã chốt, không thể thay đổi' : record.gradedFile ? 'Thay file khác' : 'Upload file PDF bài đã chấm'}>
                                <Button icon={<UploadOutlined />} loading={loading} disabled={locked}>
                                    {record.gradedFile ? 'Thay' : 'Upload'}
                                </Button>
                            </Tooltip>
                        </Upload>
                        {record.gradedFile && (
                            <Popconfirm
                                title="Xoá file bài chấm?"
                                okText="Xoá"
                                cancelText="Huỷ"
                                disabled={locked || loading}
                                onConfirm={() => handleDeleteGradedFile(record)}
                            >
                                <Button type="text" danger icon={<DeleteOutlined />} disabled={locked || loading} />
                            </Popconfirm>
                        )}
                    </Space>
                );
            }
        },
        {
            title: 'AI',
            key: 'ai',
            width: 70,
            align: 'center' as const,
            render: (_: any, record: StudentPerformance) => {
                const hasPerformance = !!record.performance;
                return (
                    <Tooltip title={hasPerformance ? 'Dùng AI làm nhận xét cho học sinh này' : 'Hãy Submit chấm bài trước'}>
                        <Button
                            type="text"
                            icon={<RobotOutlined style={{ color: hasPerformance ? '#722ed1' : '#bfbfbf' }} />}
                            loading={aiLoadingIds.has(record.id)}
                            disabled={!hasPerformance}
                            onClick={() => handleAiCommentSingle(record)}
                        />
                    </Tooltip>
                );
            }
        }
    ];

    return (
        <div className="page-wrapper">
            {assistantClasses.length > 0 && (
                <ClassListToolbar
                    classes={sortedClasses}
                    matchedCount={matchedClasses.length}
                    filter={classFilter}
                    onFilterChange={setClassFilter}
                />
            )}
            <Tabs
                onChange={handleTabChange}
                activeKey={selectedClass ? selectedClass.id.toString() : undefined}
                type="line"
                indicator={{ size: origin => origin - 2 * TAB_PADDING }}
                renderTabBar={(props, DefaultTabBar) => (
                    <DraggableClassTabBar tabBarProps={props} DefaultTabBar={DefaultTabBar} onMove={moveClass} />
                )}
            >
                {visibleClasses.map((assistantClass) => (
                    <Tabs.TabPane tab={`${assistantClass.className}`} key={assistantClass.id.toString()}>
                        {lessons.length > 0 ? (
                            <Collapse accordion onChange={handleLessonExpand}>
                                {lessons.map((lesson) => (
                                    <Collapse.Panel
                                        header={`${formatDate(lesson.lessonDate)}: ${lesson.lessonContent}`}
                                        key={lesson.id.toString()}
                                    >
                                        {selectedLesson && selectedLesson.id === lesson.id ? (
                                            <>
                                                <Card size="small" style={{ marginBottom: 12 }}>
                                                    <Text strong>Nội dung buổi học:</Text>
                                                    <Input.TextArea
                                                        rows={2}
                                                        value={editedLessonContent}
                                                        onChange={e => setEditedLessonContent(e.target.value)}
                                                        style={{ margin: '8px 0' }}
                                                    />
                                                    <Button type="primary" size="small" onClick={updateLessonContent}>
                                                        Lưu nội dung
                                                    </Button>
                                                </Card>

                                                <Card size="small" style={{ marginBottom: 12 }}>
                                                    <Text strong>BTVN tuần sau:</Text>
                                                    <Input.TextArea
                                                        rows={2}
                                                        placeholder="Thầy gửi qua Zalo"
                                                        value={editedNextHomework}
                                                        onChange={e => setEditedNextHomework(e.target.value)}
                                                        disabled={!!selectedLesson.isLocked}
                                                        style={{ margin: '8px 0' }}
                                                    />
                                                    <Button
                                                        type="primary"
                                                        size="small"
                                                        onClick={updateNextHomework}
                                                        disabled={!!selectedLesson.isLocked}
                                                    >
                                                        Lưu BTVN tuần sau
                                                    </Button>
                                                </Card>

                                                <Row gutter={[24, 24]}>
                                                    <Col xs={24} lg={12}>
                                                        <Space direction="vertical" size={0} style={{ width: '100%' }}>
                                                            {initialTasks.map((task) => (
                                                                <Card key={task} size="small" style={{ width: '100%' }} styles={{ body: { padding: '4px 8px' } }}>
                                                                    <Space
                                                                        size="middle"
                                                                        wrap
                                                                        style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}
                                                                    >
                                                                        <Text strong>{task}</Text>
                                                                        <Space wrap>
                                                                            {taskScores[task] > -1 && (
                                                                                <Button
                                                                                    type="text"
                                                                                    danger
                                                                                    icon={<CloseOutlined />}
                                                                                    onClick={() => resetScoreForTask(task)}
                                                                                />
                                                                            )}
                                                                            {scores.map((score) => (
                                                                                <Button
                                                                                    key={score}
                                                                                    type={taskScores[task] === score ? 'primary' : 'default'}
                                                                                    onClick={() => handleScoreChange(task, score)}
                                                                                >
                                                                                    {score}
                                                                                </Button>
                                                                            ))}
                                                                        </Space>
                                                                    </Space>
                                                                </Card>
                                                            ))}
                                                        </Space>
                                                    </Col>
                                                    <Col xs={24} lg={12}>
                                                        <Card style={{ marginBottom: '20px' }}>
                                                            <Title level={4}>Nhập danh sách bài tập (cách nhau bằng dấu phẩy)</Title>
                                                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, width: '100%' }}>
                                                                <Input
                                                                    placeholder="Nhập bài tập: 1a, 2a,..."
                                                                    value={customTasks}
                                                                    onChange={(e) => setCustomTasks(e.target.value)}
                                                                    style={{ flex: 1, minWidth: '150px' }}
                                                                />
                                                                <Button type="primary" onClick={handleHomeworkConfirm}>
                                                                    Xác nhận
                                                                </Button>
                                                            </div>
                                                        </Card>

                                                        <Card>
                                                            <Title level={3}>Summary (chú ý hệ thống chấm theo nguyên tắc cộng dồn)</Title>
                                                            <Text><strong>Làm:</strong> {doneTasks.length} / {initialTasks.length}</Text><br />
                                                            <Text><strong>Đúng:</strong> {totalScore} / {doneTasks.length}</Text><br />
                                                            <Text><strong>Sai:</strong> {incorrectTasks.join(', ') || 'Không có'}</Text><br />
                                                            <Text><strong>Thiếu:</strong> {missingTasks.join(', ') || 'Không có'}</Text><br />
                                                            <AutoComplete
                                                                style={{ width: '100%', margin: '10px 0' }}
                                                                options={autoCompleteOptions}
                                                                placeholder="Nhập tên học sinh"
                                                                value={studentName}
                                                                onChange={(value) => {
                                                                    // Khi gõ tay thì coi như chưa chọn học sinh cụ thể
                                                                    setStudentName(value);
                                                                    setSelectedStudentId(null);
                                                                }}
                                                                onSelect={(_value, option: any) => {
                                                                    // Chọn từ danh sách: lưu id, hiển thị lại tên trong ô nhập
                                                                    setSelectedStudentId(Number(option.value));
                                                                    setStudentName(option.name);
                                                                }}
                                                                filterOption={(inputValue, option: any) =>
                                                                    (option?.name ?? '').toUpperCase().indexOf(inputValue.toUpperCase()) !== -1
                                                                }
                                                            />
                                                            <Button type="primary" onClick={handleSubmit} style={{ width: '100%' }}>
                                                                Submit
                                                            </Button>
                                                            <Popconfirm
                                                                title="Sinh nhận xét AI cho cả lớp?"
                                                                description="Hệ thống sẽ gọi AI cho từng học sinh đã chấm bài và ghi đè nhận xét cũ."
                                                                okText="Đồng ý"
                                                                cancelText="Huỷ"
                                                                onConfirm={handleAiCommentBulk}
                                                            >
                                                                <Button
                                                                    type="primary"
                                                                    ghost
                                                                    icon={<ThunderboltOutlined />}
                                                                    loading={aiBulkLoading}
                                                                    style={{ width: '100%', marginTop: '10px' }}
                                                                >
                                                                    Sinh AI nhận xét cho cả lớp
                                                                </Button>
                                                            </Popconfirm>
                                                            <Tooltip title={selectedLesson.isLocked ? 'Buổi học đã chốt, không thể thay đổi' : 'Nhập kết quả từ file Excel nhận xét và các file PDF bài chấm'}>
                                                                <Button
                                                                    type="default"
                                                                    icon={<CloudUploadOutlined />}
                                                                    onClick={() => setBulkImportOpen(true)}
                                                                    disabled={!!selectedLesson.isLocked}
                                                                    style={{ width: '100%', marginTop: '10px' }}
                                                                >
                                                                    Nhập hàng loạt kết quả (Excel + PDF)
                                                                </Button>
                                                            </Tooltip>
                                                            <Button type="default" onClick={exportToExcel} style={{ width: '100%', marginTop: '10px' }}>
                                                                Xuất Excel
                                                            </Button>
                                                        </Card>
                                                    </Col>
                                                </Row>

                                                <Title level={3} style={{ marginLeft: '10px', marginTop: '20px' }}>Bảng Kết Quả</Title>
                                                <Table dataSource={lessonPerformance} columns={columns} rowKey="id" size="small" scroll={{ x: 'max-content' }} />
                                            </>
                                        ) : (
                                            <Text>Chọn buổi học để xem chi tiết.</Text>
                                        )}
                                    </Collapse.Panel>
                                ))}
                            </Collapse>
                        ) : (
                            <Text>Không có buổi học nào.</Text>
                        )}
                    </Tabs.TabPane>
                ))}
            </Tabs>

            {selectedClass && selectedLesson && (
                <BulkResultImport
                    open={bulkImportOpen}
                    onClose={() => setBulkImportOpen(false)}
                    classId={selectedClass.id}
                    lessonId={selectedLesson.id}
                    token={token}
                    students={lessonPerformance.map(s => ({
                        id: s.id,
                        fullName: s.fullName,
                        school: s.school,
                        hasPerformance: !!s.performance,
                        hasGradedFile: !!s.gradedFile,
                    }))}
                    totalTaskLength={initialTasks.length}
                    onImported={fetchStudentPerformance}
                />
            )}

            {/* Xem / sửa toàn bộ nhận xét khi bấm vào ô trong bảng */}
            <Modal
                open={!!commentEditor}
                title={commentEditor ? `Nhận xét – ${commentEditor.student.fullName}` : ''}
                width={720}
                onCancel={() => setCommentEditor(null)}
                maskClosable={!savingComment}
                footer={selectedLesson?.isLocked
                    ? <Button onClick={() => setCommentEditor(null)}>Đóng</Button>
                    : [
                        <Button key="cancel" disabled={savingComment} onClick={() => setCommentEditor(null)}>Huỷ</Button>,
                        <Button
                            key="save"
                            type="primary"
                            icon={<SaveOutlined />}
                            loading={savingComment}
                            onClick={async () => {
                                if (!commentEditor) return;
                                const { student, value } = commentEditor;
                                const draft = performanceDrafts[student.id] || {
                                    presentation: student.performance?.presentation || '',
                                    skills: student.performance?.skills || '',
                                    comment: student.performance?.comment || ''
                                };
                                setSavingComment(true);
                                try {
                                    updatePerformanceDraft(student.id, 'comment', value);
                                    await handleSaveEditablePerformance(student, { ...draft, comment: value });
                                    setCommentEditor(null);
                                } finally {
                                    setSavingComment(false);
                                }
                            }}
                        >
                            Lưu nhận xét
                        </Button>
                    ]}
            >
                <Input.TextArea
                    autoSize={{ minRows: 8, maxRows: 20 }}
                    placeholder="Nhập nhận xét cho học sinh"
                    value={commentEditor?.value || ''}
                    readOnly={!!selectedLesson?.isLocked}
                    onChange={(e) => setCommentEditor(prev => prev ? { ...prev, value: e.target.value } : prev)}
                />
            </Modal>
        </div>
    );
};

export default StudentHomework;
