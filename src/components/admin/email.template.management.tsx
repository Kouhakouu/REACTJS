'use client';

import { useContext, useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, message, Popconfirm, Space, Typography, Upload, Alert, Tabs, Image, Tooltip } from 'antd';
import { PlusOutlined, EditOutlined, CopyOutlined, DeleteOutlined, UploadOutlined, EyeOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { AuthContext } from '@/library/authContext';

const { Title, Text, Paragraph } = Typography;

const API = process.env.NEXT_PUBLIC_BACKEND_PORT;

interface EmailTemplate {
    id: number;
    companyName: string;
    subject: string;
    html: string;
    logoUrl: string | null;
    logoPublicId: string | null;
    updatedAt: string;
}

interface FormValues {
    companyName: string;
    subject: string;
    html: string;
    logoUrl?: string;
    logoPublicId?: string;
}

// Biến backend truyền vào template khi gửi mail kết quả buổi học
const VARIABLES: { name: string; desc: string }[] = [
    { name: '{{name}}', desc: 'Họ tên học sinh' },
    { name: '{{day}}', desc: 'Ngày học (dd/mm/yyyy)' },
    { name: '{{class}}', desc: 'Tên lớp' },
    { name: '{{content}}', desc: 'Nội dung bài học' },
    { name: '{{nl2br comment}}', desc: 'Nhận xét (giữ xuống dòng)' },
    { name: '{{previousContent}}', desc: 'Nội dung buổi học trước' },
    { name: '{{totalTaskLength}}', desc: 'Tổng số BTVN (ý)' },
    { name: '{{doneTask}}', desc: 'Số BTVN đã làm, vd 18/20' },
    { name: '{{totalScore}}', desc: 'Số BTVN làm đúng, vd 16/18 ý' },
    { name: '{{missingTasks}}', desc: 'Bài còn thiếu' },
    { name: '{{inCorrectTasks}}', desc: 'Bài làm sai' },
    { name: '{{presentation}}', desc: 'Trình bày' },
    { name: '{{skills}}', desc: 'Kỹ năng' },
    { name: '{{classMaxScore}}', desc: 'Số ý đúng nhiều nhất lớp' },
    { name: '{{classMinScore}}', desc: 'Số ý đúng ít nhất lớp' },
    { name: '{{#if hasGradedFile}}...{{/if}}', desc: 'Chỉ hiện khi có file bài chấm đính kèm' },
    { name: '<img src="cid:logo">', desc: 'Logo công ty đã upload ở trên' },
    { name: '<img src="cid:cmath-logo">', desc: 'Logo CMATH có sẵn' },
];

const EmailTemplateManagement = () => {
    const { token } = useContext(AuthContext);
    const [templates, setTemplates] = useState<EmailTemplate[]>([]);
    const [loading, setLoading] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<EmailTemplate | null>(null);
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [activeTab, setActiveTab] = useState('edit');
    const [preview, setPreview] = useState<{ html: string; subject: string } | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [form] = Form.useForm<FormValues>();
    const logoUrl = Form.useWatch('logoUrl', form);

    const authHeaders = { Authorization: `Bearer ${token}` };

    const fetchTemplates = async () => {
        setLoading(true);
        try {
            const res = await fetch(`${API}/admin/email-templates`, { headers: authHeaders });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.message);
            setTemplates(data);
        } catch (err: any) {
            message.error(err?.message || 'Không thể tải danh sách template');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (token) fetchTemplates();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]);

    const openModal = (tpl: EmailTemplate | null, copy = false) => {
        setEditing(copy ? null : tpl);
        setPreview(null);
        setPreviewError(null);
        setActiveTab('edit');
        form.resetFields();
        if (tpl) {
            form.setFieldsValue({
                companyName: copy ? '' : tpl.companyName,
                subject: tpl.subject,
                html: tpl.html,
                // Bản sao không dùng chung ảnh logo (xoá template này sẽ xoá luôn ảnh trên Cloudinary)
                logoUrl: copy ? undefined : tpl.logoUrl ?? undefined,
                logoPublicId: copy ? undefined : tpl.logoPublicId ?? undefined,
            });
        }
        setModalOpen(true);
    };

    const loadPreview = async () => {
        const { html, subject, logoUrl: logo } = form.getFieldsValue();
        setPreviewLoading(true);
        setPreviewError(null);
        try {
            const res = await fetch(`${API}/admin/email-templates/preview`, {
                method: 'POST',
                headers: { ...authHeaders, 'Content-Type': 'application/json' },
                body: JSON.stringify({ html: html || '', subject: subject || '', logoUrl: logo }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.message || 'Không xem trước được');
            setPreview(data);
        } catch (err: any) {
            setPreview(null);
            setPreviewError(err?.message || 'Không xem trước được');
        } finally {
            setPreviewLoading(false);
        }
    };

    const handleTabChange = (key: string) => {
        setActiveTab(key);
        if (key === 'preview') loadPreview();
    };

    const handleUploadLogo = async (file: File) => {
        setUploading(true);
        try {
            const body = new FormData();
            body.append('file', file);
            const res = await fetch(`${API}/admin/email-templates/logo`, { method: 'POST', headers: authHeaders, body });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.message || 'Upload logo thất bại');
            form.setFieldsValue({ logoUrl: data.logoUrl, logoPublicId: data.logoPublicId });
            message.success('Đã upload logo. Bấm "Lưu" để áp dụng.');
        } catch (err: any) {
            message.error(err?.message || 'Upload logo thất bại');
        } finally {
            setUploading(false);
        }
        return false; // tự upload, không để antd upload
    };

    const handleSave = async () => {
        let values: FormValues;
        try {
            values = await form.validateFields();
        } catch {
            setActiveTab('edit');
            return;
        }
        setSaving(true);
        try {
            const res = await fetch(
                editing ? `${API}/admin/email-templates/${editing.id}` : `${API}/admin/email-templates`,
                {
                    method: editing ? 'PUT' : 'POST',
                    headers: { ...authHeaders, 'Content-Type': 'application/json' },
                    body: JSON.stringify(values),
                }
            );
            const data = await res.json();
            if (!res.ok) throw new Error(data?.message || 'Lưu thất bại');
            message.success(editing ? 'Đã cập nhật template' : 'Đã tạo template mới');
            setModalOpen(false);
            fetchTemplates();
        } catch (err: any) {
            message.error(err?.message || 'Lưu thất bại', 6);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (tpl: EmailTemplate) => {
        try {
            const res = await fetch(`${API}/admin/email-templates/${tpl.id}`, { method: 'DELETE', headers: authHeaders });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data?.message || 'Xoá thất bại');
            message.success(`Đã xoá template ${tpl.companyName}`);
            fetchTemplates();
        } catch (err: any) {
            message.error(err?.message || 'Xoá thất bại');
        }
    };

    const columns: ColumnsType<EmailTemplate> = [
        {
            title: 'Logo',
            key: 'logo',
            width: 120,
            render: (_, r) => (r.logoUrl ? <Image src={r.logoUrl} alt={r.companyName} height={36} preview={false} /> : <Text type="secondary">—</Text>),
        },
        { title: 'Công ty', dataIndex: 'companyName', key: 'companyName', width: 160, render: (v: string) => <Text strong>{v}</Text> },
        { title: 'Tiêu đề mail', dataIndex: 'subject', key: 'subject', ellipsis: true },
        {
            title: 'Cập nhật',
            dataIndex: 'updatedAt',
            key: 'updatedAt',
            width: 160,
            render: (v: string) => new Date(v).toLocaleString('vi-VN'),
        },
        {
            title: 'Hành động',
            key: 'action',
            width: 320,
            render: (_, r) => (
                <Space wrap>
                    <Button size="small" icon={<EditOutlined />} onClick={() => openModal(r)}>Sửa</Button>
                    <Tooltip title="Tạo template mới bắt đầu từ nội dung của template này">
                        <Button size="small" icon={<CopyOutlined />} onClick={() => openModal(r, true)}>Nhân bản</Button>
                    </Tooltip>
                    <Popconfirm
                        title={`Xoá template ${r.companyName}?`}
                        description="Quản lý sẽ không chọn được template này khi gửi mail nữa."
                        okText="Xoá"
                        okButtonProps={{ danger: true }}
                        cancelText="Huỷ"
                        onConfirm={() => handleDelete(r)}
                    >
                        <Button size="small" danger icon={<DeleteOutlined />}>Xoá</Button>
                    </Popconfirm>
                </Space>
            ),
        },
    ];

    return (
        <div className="page-wrapper">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                <Title level={3} style={{ margin: 0 }}>Quản lý template mail kết quả</Title>
                <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal(null)}>Tạo template</Button>
            </div>
            <Paragraph type="secondary">
                Mỗi công ty (CMATH, GOMATH, EDUHUB...) có một template. Khi quản lý khối bấm &quot;Gửi email&quot;, họ sẽ chọn gửi theo template của công ty nào.
            </Paragraph>

            <Table
                dataSource={templates}
                columns={columns}
                rowKey="id"
                loading={loading}
                pagination={false}
                scroll={{ x: 900 }}
            />

            <Modal
                title={editing ? `Sửa template — ${editing.companyName}` : 'Tạo template mới'}
                open={modalOpen}
                onOk={handleSave}
                onCancel={() => setModalOpen(false)}
                okText="Lưu"
                cancelText="Huỷ"
                confirmLoading={saving}
                width={1000}
                destroyOnClose
            >
                <Tabs
                    activeKey={activeTab}
                    onChange={handleTabChange}
                    items={[
                        {
                            key: 'edit',
                            label: 'Nội dung',
                            forceRender: true,
                            children: (
                                <Form form={form} layout="vertical">
                                    <Form.Item
                                        name="companyName"
                                        label="Tên công ty"
                                        rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tên công ty' }]}
                                    >
                                        <Input placeholder="VD: GOMATH" maxLength={255} />
                                    </Form.Item>
                                    <Form.Item
                                        name="subject"
                                        label="Tiêu đề mail"
                                        tooltip="Có thể dùng biến, VD: [GOMATH] Kết quả học tập của {{name}}"
                                        rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập tiêu đề mail' }]}
                                    >
                                        <Input placeholder="[GOMATH] ĐÁNH GIÁ KẾT QUẢ HỌC TẬP" maxLength={500} />
                                    </Form.Item>

                                    <Form.Item label="Logo công ty (dùng trong template bằng <img src=&quot;cid:logo&quot;>)">
                                        <Space align="center" wrap>
                                            {logoUrl && <Image src={logoUrl} alt="logo" height={48} />}
                                            <Upload accept="image/png,image/jpeg,image/gif,image/webp" showUploadList={false} beforeUpload={handleUploadLogo}>
                                                <Button icon={<UploadOutlined />} loading={uploading}>{logoUrl ? 'Đổi logo' : 'Upload logo'}</Button>
                                            </Upload>
                                            {logoUrl && (
                                                <Button danger type="link" onClick={() => form.setFieldsValue({ logoUrl: undefined, logoPublicId: undefined })}>
                                                    Bỏ logo
                                                </Button>
                                            )}
                                        </Space>
                                    </Form.Item>
                                    <Form.Item name="logoUrl" hidden><Input /></Form.Item>
                                    <Form.Item name="logoPublicId" hidden><Input /></Form.Item>

                                    <Form.Item
                                        name="html"
                                        label="Nội dung HTML (Handlebars)"
                                        rules={[{ required: true, whitespace: true, message: 'Vui lòng nhập nội dung HTML' }]}
                                    >
                                        <Input.TextArea
                                            autoSize={{ minRows: 14, maxRows: 26 }}
                                            spellCheck={false}
                                            style={{ fontFamily: 'Consolas, Menlo, monospace', fontSize: 12 }}
                                            placeholder="<html>...</html>"
                                        />
                                    </Form.Item>

                                    <Alert
                                        type="info"
                                        showIcon
                                        message="Biến dùng được trong template"
                                        description={
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '2px 16px' }}>
                                                {VARIABLES.map(v => (
                                                    <div key={v.name}>
                                                        <Text code copyable={{ text: v.name }}>{v.name}</Text> <Text type="secondary">{v.desc}</Text>
                                                    </div>
                                                ))}
                                            </div>
                                        }
                                    />
                                </Form>
                            ),
                        },
                        {
                            key: 'preview',
                            label: <span><EyeOutlined /> Xem trước</span>,
                            children: (
                                <div>
                                    {previewLoading && <Text type="secondary">Đang tạo bản xem trước...</Text>}
                                    {previewError && <Alert type="error" showIcon message={previewError} />}
                                    {preview && !previewLoading && (
                                        <>
                                            <div style={{ marginBottom: 8 }}>
                                                <Text type="secondary">Tiêu đề: </Text><Text strong>{preview.subject}</Text>
                                                <Text type="secondary"> (dữ liệu mẫu)</Text>
                                            </div>
                                            <iframe
                                                title="Xem trước mail"
                                                srcDoc={preview.html}
                                                sandbox=""
                                                style={{ width: '100%', height: '65vh', border: '1px solid #d9d9d9', borderRadius: 6, background: '#fff' }}
                                            />
                                        </>
                                    )}
                                </div>
                            ),
                        },
                    ]}
                />
            </Modal>
        </div>
    );
};

export default EmailTemplateManagement;
