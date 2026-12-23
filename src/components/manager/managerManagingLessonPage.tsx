// src/app/manager/managing/[id]/lessons/page.tsx
'use client'

import React, { useEffect, useState, useContext } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link'; // Import Link from next/link
import { AuthContext } from '@/library/authContext';
import { List, Spin, Alert, Typography, Button, Modal, Form, DatePicker, Space, Popconfirm, message } from 'antd';
import { BarChartOutlined, DeleteOutlined, FileExcelOutlined } from '@ant-design/icons';
import { formatDate } from '@/utils/formatDate';
import CreateLessonFromExcelModal from './createLessonFromExcelModal';

const { Title, Text } = Typography;

interface Lesson {
    id: number;
    lessonContent: string | null;
    totalTaskLength: number;
    lessonDate: string;
}

const ManagerManagingLessonPage = () => {
    const params = useParams();
    const { token } = useContext(AuthContext);
    const classId = params.id as string | undefined;
    const [lessons, setLessons] = useState<Lesson[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
    const [form] = Form.useForm();

    // Fetch Lessons
    const fetchLessons = async () => {
        if (!token) {
            setError("Yêu cầu xác thực.");
            setLoading(false);
            return;
        }
        if (!classId) {
            setError("Không tìm thấy ID lớp học.");
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/lessons`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || `Lỗi HTTP: ${response.status}`);
            }

            const data = await response.json();
            if (Array.isArray(data)) {
                const lessonsData: Lesson[] = data;
                // Buổi học mới nhất lên đầu, cũ nhất xuống cuối
                lessonsData.sort((a: Lesson, b: Lesson) =>
                    new Date(b.lessonDate).getTime() - new Date(a.lessonDate).getTime() || b.id - a.id
                );
                setLessons(lessonsData);
            } else {
                throw new Error("Dữ liệu buổi học không hợp lệ.");
            }
        } catch (err: any) {
            console.error(`Failed to fetch lessons for class ${classId}:`, err);
            setError(err?.message || 'Không thể tải danh sách buổi học.');
        } finally {
            setLoading(false);
        }
    };


    // Sử dụng useEffect gọi fetchLessons
    useEffect(() => {
        fetchLessons();
    }, [classId, token]);

    const handleCreateLesson = async () => {
        try {
            const values = await form.validateFields();
            const payload = {
                lessonDate: values.lessonDate,
                classId: classId,
            };

            const response = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/createLesson`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify(payload),
            });

            if (response.ok) {
                const data = await response.json().catch(() => ({}));
                message.success("Tạo buổi học thành công!");
                // Buổi đã qua lấy sĩ số theo lịch sử lớp, có thể khác danh sách lớp hiện tại
                if (data.rosterNotice) {
                    Modal.info({
                        title: "Sĩ số buổi học",
                        content: <div style={{ whiteSpace: "pre-line" }}>{data.rosterNotice}</div>,
                        okText: "Đã hiểu"
                    });
                }
                setIsModalOpen(false);
                form.resetFields();
                fetchLessons()
            } else {
                const errorData = await response.json();
                message.error("Lỗi: " + errorData.message);
            }
        } catch (error: any) {
            message.error("Có lỗi xảy ra: " + error.message);
        }
    };
    const showModal = () => {
        setIsModalOpen(true);
    };

    const handleDeleteLesson = async (lesson: Lesson) => {
        try {
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/lessons/${lesson.id}`,
                { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } }
            );
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(data.message || `Lỗi HTTP: ${response.status}`);
            }
            message.success("Đã xóa buổi học.");
            setLessons(prev => prev.filter(l => l.id !== lesson.id));
        } catch (err: any) {
            message.error("Không thể xóa buổi học: " + err.message);
        }
    };

    return (
        <>
            <Space wrap>
                <Button type="primary" onClick={showModal}>
                    Tạo buổi học
                </Button>
                <Button icon={<FileExcelOutlined />} onClick={() => setIsExcelModalOpen(true)}>
                    Tạo buổi học từ Excel
                </Button>
                <Link href={`/manager?classId=${classId}`}>
                    <Button icon={<BarChartOutlined />}>Xem kết quả BTVN của lớp</Button>
                </Link>
            </Space>

            <CreateLessonFromExcelModal
                open={isExcelModalOpen}
                classId={classId}
                token={token}
                onCancel={() => setIsExcelModalOpen(false)}
                onSuccess={() => {
                    setIsExcelModalOpen(false);
                    fetchLessons();
                }}
            />

            <Modal
                title="Tạo mới buổi học"
                open={isModalOpen}
                onCancel={() => setIsModalOpen(false)}
                onOk={handleCreateLesson}
                okText="Tạo"
            >
                <Form form={form} layout="vertical">
                    <Form.Item
                        name="lessonDate"
                        label="Ngày học"
                        rules={[{ required: true, message: "Vui lòng chọn ngày học" }]}
                    >
                        <DatePicker style={{ width: "100%" }} />
                    </Form.Item>
                </Form>
            </Modal>
            <div className="page-wrapper">

                {loading && ( // Show loading for lessons specifically if needed
                    <div style={{ textAlign: 'center', padding: '20px' }}><Spin tip="Đang tải buổi học..." /></div>
                )}

                {error && (
                    <Alert message="Lỗi" description={error} type="error" showIcon style={{ marginBottom: '20px' }} />
                )}

                {!loading && !error && (
                    <List
                        itemLayout="horizontal"
                        dataSource={lessons}
                        locale={{ emptyText: 'Chưa có buổi học nào được ghi nhận cho lớp này.' }}
                        renderItem={lesson => {
                            const performanceUrl = `/manager/managing/${classId}/lessons/${lesson.id}/students-performance`;

                            return (
                                <List.Item
                                    key={lesson.id}
                                    actions={[
                                        <Popconfirm
                                            key="delete"
                                            title="Xóa buổi học này?"
                                            description="Toàn bộ điểm danh và kết quả của buổi học sẽ bị xóa và không thể khôi phục."
                                            okText="Xóa"
                                            cancelText="Hủy"
                                            okButtonProps={{ danger: true }}
                                            onConfirm={() => handleDeleteLesson(lesson)}
                                        >
                                            <Button type="text" danger icon={<DeleteOutlined />}>Xóa</Button>
                                        </Popconfirm>
                                    ]}
                                >
                                    <List.Item.Meta
                                        title={
                                            <Link href={performanceUrl} style={{ color: 'inherit' }}> {/* Wrap title in Link */}
                                                {`Buổi học ngày: ${formatDate(lesson.lessonDate)
                                                    }`}
                                            </Link>
                                        }
                                        description={
                                            <Text type="secondary">
                                                Nội dung: {lesson.lessonContent || '(Chưa cập nhật)'}
                                            </Text>
                                        }
                                    />
                                </List.Item>
                            );
                        }}
                    />
                )}
            </div>
        </>
    );
};

export default ManagerManagingLessonPage;
