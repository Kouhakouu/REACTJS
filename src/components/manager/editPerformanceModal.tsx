'use client'

// Hộp thoại quản lý sửa kết quả BTVN của 1 học sinh trong 1 buổi học.
// Gọi PUT /manager/classes/:classId/lessons/:lessonId/students/:studentId/performance

import React, { useMemo, useState } from 'react';
import { Alert, Col, Form, Input, InputNumber, Modal, Radio, Row, Select, Typography, message } from 'antd';
import { tasksText } from '@/utils/tasksText';

const { Text } = Typography;

export interface EditablePerformance {
    doneTask: number | null;
    totalScore: number | null;
    incorrectTasks: string | null;
    missingTasks: string | null;
    presentation: string | null;
    skills: string | null;
    comment: string | null;
}

interface FormValues {
    submitted: boolean;
    doneTask: number;
    totalScore: number;
    incorrectTasks: string;
    missingTasks: string;
    presentation?: string;
    skills?: string;
    comment: string;
}

const EVALUATION_OPTIONS = ['Tốt', 'Khá', 'Trung bình', 'Yếu'].map(value => ({ value, label: value }));

// incorrectTasks/missingTasks có thể là chuỗi JSON / mảng / chuỗi có dấu nháy

const EditPerformanceModal = ({
    open, studentId, fullName, performance, totalTasks, classId, lessonId, token, onClose, onSaved
}: {
    open: boolean;
    studentId: number | null;
    fullName: string;
    performance: EditablePerformance | null;
    totalTasks: number;
    classId: string | undefined;
    lessonId: string | undefined;
    token: string | null;
    onClose: () => void;
    onSaved: (studentId: number, performance: EditablePerformance) => void;
}) => {
    const [form] = Form.useForm<FormValues>();
    const [saving, setSaving] = useState(false);
    const submitted = Form.useWatch('submitted', form);
    const doneTask = Form.useWatch('doneTask', form);
    const totalScore = Form.useWatch('totalScore', form);

    // Giá trị ban đầu lấy từ kết quả hiện tại; Modal destroyOnClose nên mỗi lần mở form được tạo lại
    const initialValues = useMemo<FormValues>(() => {
        const p = performance;
        return {
            submitted: Boolean(p && ((p.doneTask ?? 0) > 0 || (p.totalScore ?? 0) > 0)),
            doneTask: p?.doneTask ?? 0,
            totalScore: p?.totalScore ?? 0,
            incorrectTasks: tasksText(p?.incorrectTasks),
            missingTasks: tasksText(p?.missingTasks),
            presentation: p?.presentation || undefined,
            skills: p?.skills || undefined,
            comment: p?.comment || ''
        };
    }, [performance]);

    const maxTasks = totalTasks > 0 ? totalTasks : 500;

    const handleSave = async () => {
        if (studentId === null) return;
        let values: FormValues;
        try {
            values = await form.validateFields();
        } catch {
            return;
        }
        // "Chưa nộp" = 0 bài, xoá các đánh giá; nhận xét vẫn giữ nếu quản lý có ghi
        const payload = values.submitted
            ? {
                doneTask: values.doneTask,
                totalScore: values.totalScore,
                incorrectTasks: values.incorrectTasks || '',
                missingTasks: values.missingTasks || '',
                presentation: values.presentation || null,
                skills: values.skills || null,
                comment: values.comment || null
            }
            : {
                doneTask: 0, totalScore: 0, incorrectTasks: '', missingTasks: '',
                presentation: null, skills: null, comment: values.comment || null
            };

        setSaving(true);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/lessons/${lessonId}/students/${studentId}/performance`,
                {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                    body: JSON.stringify(payload)
                }
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data?.message || `Lỗi HTTP: ${res.status}`);
            message.success(`Đã lưu kết quả của ${fullName}.`);
            onSaved(studentId, data.performance as EditablePerformance);
            onClose();
        } catch (err: any) {
            message.error(err?.message || 'Không lưu được kết quả.');
        } finally {
            setSaving(false);
        }
    };

    const ratePct = submitted && totalTasks > 0 && typeof totalScore === 'number'
        ? Math.round(Math.min(totalScore / totalTasks, 1) * 100)
        : null;

    return (
        <Modal
            open={open}
            title={`Sửa kết quả BTVN – ${fullName}`}
            onCancel={onClose}
            onOk={handleSave}
            okText="Lưu"
            cancelText="Huỷ"
            confirmLoading={saving}
            width={640}
            destroyOnClose
        >
            {/* clearOnDestroy: form instance sống lâu hơn Form (destroyOnClose) — không xoá store khi đóng thì
                lần mở sau sẽ hiện giá trị cũ thay vì initialValues của học sinh mới, và Lưu có thể ghi đè điểm. */}
            <Form form={form} layout="vertical" requiredMark={false} initialValues={initialValues} preserve={false} clearOnDestroy>
                <Form.Item name="submitted" label="Tình trạng nộp bài">
                    <Radio.Group
                        optionType="button"
                        buttonStyle="solid"
                        options={[{ label: 'Đã nộp', value: true }, { label: 'Chưa nộp', value: false }]}
                    />
                </Form.Item>

                {submitted ? (
                    <>
                        <Row gutter={16}>
                            <Col xs={24} sm={12}>
                                <Form.Item
                                    name="doneTask"
                                    label="Số BTVN đã làm"
                                    rules={[
                                        { required: true, message: 'Nhập số bài đã làm' },
                                        { type: 'integer', min: 0, max: maxTasks, message: `Từ 0 đến ${maxTasks}` }
                                    ]}
                                >
                                    <InputNumber min={0} max={maxTasks} precision={0} style={{ width: '100%' }}
                                        addonAfter={totalTasks > 0 ? `/ ${totalTasks} ý` : 'ý'} />
                                </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                                <Form.Item
                                    name="totalScore"
                                    label="Số BTVN làm đúng"
                                    dependencies={['doneTask']}
                                    extra={ratePct !== null ? `Tỉ lệ làm đúng: ${ratePct}%` : 'Mỗi ý chấm 0 / 0,25 / 0,5 / 0,75 / 1'}
                                    rules={[
                                        { required: true, message: 'Nhập số bài làm đúng' },
                                        ({ getFieldValue }) => ({
                                            validator(_, value: number) {
                                                const done = Number(getFieldValue('doneTask')) || 0;
                                                if (value > done) return Promise.reject(new Error('Không được lớn hơn số bài đã làm'));
                                                if (Math.abs(value * 4 - Math.round(value * 4)) > 1e-9) {
                                                    return Promise.reject(new Error('Phải là bội của 0,25'));
                                                }
                                                return Promise.resolve();
                                            }
                                        })
                                    ]}
                                >
                                    <InputNumber min={0} max={typeof doneTask === 'number' ? doneTask : maxTasks}
                                        step={0.25} precision={2} style={{ width: '100%' }} />
                                </Form.Item>
                            </Col>
                        </Row>
                        <Row gutter={16}>
                            <Col xs={24} sm={12}>
                                <Form.Item name="incorrectTasks" label="Tên bài sai">
                                    <Input placeholder="VD: 1; 3; 5" allowClear />
                                </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                                <Form.Item name="missingTasks" label="Tên bài thiếu">
                                    <Input placeholder="VD: 11; 12" allowClear />
                                </Form.Item>
                            </Col>
                        </Row>
                        <Row gutter={16}>
                            <Col xs={24} sm={12}>
                                <Form.Item name="presentation" label="Trình bày">
                                    <Select options={EVALUATION_OPTIONS} allowClear placeholder="Chọn mức" />
                                </Form.Item>
                            </Col>
                            <Col xs={24} sm={12}>
                                <Form.Item name="skills" label="Kỹ năng">
                                    <Select options={EVALUATION_OPTIONS} allowClear placeholder="Chọn mức" />
                                </Form.Item>
                            </Col>
                        </Row>
                    </>
                ) : (
                    <Alert
                        type="info"
                        showIcon
                        style={{ marginBottom: 16 }}
                        message="Lưu là chưa nộp: số bài đã làm và làm đúng về 0, xoá bài sai/thiếu, trình bày, kỹ năng."
                    />
                )}

                <Form.Item name="comment" label="Nhận xét" style={{ marginBottom: 0 }}>
                    <Input.TextArea autoSize={{ minRows: 3, maxRows: 12 }} maxLength={10000}
                        placeholder={submitted ? 'Nhận xét gửi phụ huynh' : 'Để trống: mail ghi "Con chưa nộp bài tập về nhà"'} />
                </Form.Item>
                {totalTasks <= 0 && (
                    <Text type="secondary" style={{ fontSize: 12 }}>Buổi này chưa đặt tổng số BTVN.</Text>
                )}
            </Form>
        </Modal>
    );
};

export default EditPerformanceModal;
