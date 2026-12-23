'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Button,
    Col,
    DatePicker,
    Input,
    Modal,
    Popconfirm,
    Row,
    Select,
    Space,
    Spin,
    Table,
    Typography,
    message
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { Dayjs } from 'dayjs';
import { FileExcelOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { authHeaders } from '@/utils/authHeaders';
import ImportClassStudentsFromExcelModal from './importClassStudentsFromExcelModal';
import StudentHomeworkDrawer from './studentHomeworkDrawer';

const { Title, Text } = Typography;

interface Student {
    id: number;
    fullName: string;
    school: string;
    parentPhoneNumber: string;
    parentEmail: string;
    DOB: string;
}

interface AvailableStudent extends Student {
    classes?: {
        id: number;
        className: string;
        gradeLevel: string;
    }[];
}

interface ClassOption {
    id: number;
    className: string;
    gradeLevel: string;
}

interface ClassDetail {
    id: number;
    className: string;
    students: Student[];
}

const formatDOB = (dob?: string) => {
    if (!dob) return '';
    const date = new Date(dob);
    return Number.isNaN(date.getTime()) ? dob : date.toLocaleDateString('vi-VN');
};

const Class = ({ params }: { params: { id: string } }) => {
    const [classDetail, setClassDetail] = useState<ClassDetail | null>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [availableStudents, setAvailableStudents] = useState<AvailableStudent[]>([]);
    const [availableSearchTerm, setAvailableSearchTerm] = useState('');
    const [selectedStudentIds, setSelectedStudentIds] = useState<React.Key[]>([]);
    const [availableLoading, setAvailableLoading] = useState(false);
    const [addingStudents, setAddingStudents] = useState(false);
    const [removingStudentId, setRemovingStudentId] = useState<number | null>(null);
    // Ngày vào lớp / ngày rời lớp: chỉ các buổi chưa chốt từ ngày này trở đi bị thay đổi
    const [joinDate, setJoinDate] = useState<Dayjs>(() => dayjs());
    const [leaveDate, setLeaveDate] = useState<Dayjs>(() => dayjs());
    // Hộp thoại chuyển lớp
    const [transferring, setTransferring] = useState<Student | null>(null);
    const [classOptions, setClassOptions] = useState<ClassOption[]>([]);
    const [classOptionsLoading, setClassOptionsLoading] = useState(false);
    const [toClassId, setToClassId] = useState<number | null>(null);
    const [transferDate, setTransferDate] = useState<Dayjs>(() => dayjs());
    const [transferSubmitting, setTransferSubmitting] = useState(false);
    const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
    // Học sinh đang mở khung kết quả BTVN
    const [drawerStudent, setDrawerStudent] = useState<number | null>(null);

    const classId = params.id;

    const fetchClassDetail = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/students/${classId}`,
                { headers: authHeaders() }
            );

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.message || 'Failed to fetch class detail');
            }

            const data: ClassDetail = await res.json();
            setClassDetail(data);
            setFilteredStudents(data.students);
        } catch (error) {
            console.error('Error fetching class detail:', error);
            message.error('Không thể tải thông tin lớp học!');
        } finally {
            setLoading(false);
        }
    }, [classId]);

    const fetchAvailableStudents = async () => {
        setAvailableLoading(true);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/available-students`,
                { headers: authHeaders() }
            );

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.message || 'Failed to fetch available students');
            }

            const data: AvailableStudent[] = await res.json();
            setAvailableStudents(data);
        } catch (error) {
            console.error('Error fetching available students:', error);
            message.error('Không thể tải danh sách học sinh có thể thêm.');
        } finally {
            setAvailableLoading(false);
        }
    };

    useEffect(() => {
        fetchClassDetail();
    }, [fetchClassDetail]);

    useEffect(() => {
        const q = searchTerm.trim().toLowerCase();
        const students = classDetail?.students || [];
        setFilteredStudents(
            q
                ? students.filter((student) => student.fullName.toLowerCase().includes(q))
                : students
        );
    }, [searchTerm, classDetail]);

    const filteredAvailableStudents = useMemo(() => {
        const q = availableSearchTerm.trim().toLowerCase();
        if (!q) return availableStudents;

        return availableStudents.filter((student) =>
            [
                student.fullName,
                student.school,
                student.parentPhoneNumber,
                student.parentEmail,
                ...(student.classes || []).map((cls) => cls.className)
            ]
                .filter(Boolean)
                .some((value) => value.toLowerCase().includes(q))
        );
    }, [availableSearchTerm, availableStudents]);

    const openAddModal = () => {
        setIsAddModalOpen(true);
        setJoinDate(dayjs());
        setAvailableSearchTerm('');
        setSelectedStudentIds([]);
        fetchAvailableStudents();
    };

    const closeAddModal = () => {
        setIsAddModalOpen(false);
        setAvailableSearchTerm('');
        setSelectedStudentIds([]);
    };

    const handleAddStudents = async () => {
        if (selectedStudentIds.length === 0) {
            message.warning('Vui lòng chọn ít nhất một học sinh.');
            return;
        }

        setAddingStudents(true);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/students`,
                {
                    method: 'POST',
                    headers: authHeaders({ 'Content-Type': 'application/json' }),
                    body: JSON.stringify({
                        studentIds: selectedStudentIds,
                        effectiveDate: joinDate.format('YYYY-MM-DD')
                    })
                }
            );

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || 'Failed to add students');
            }

            const addedCount = data.addedStudentIds?.length ?? selectedStudentIds.length;
            message.success(`Đã thêm ${addedCount} học sinh vào lớp.`);
            closeAddModal();
            fetchClassDetail();
        } catch (error: any) {
            console.error('Error adding students:', error);
            message.error(error.message || 'Không thể thêm học sinh vào lớp.');
        } finally {
            setAddingStudents(false);
        }
    };

    const handleRemoveStudent = async (studentId: number) => {
        setRemovingStudentId(studentId);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/students/${studentId}?effectiveDate=${leaveDate.format('YYYY-MM-DD')}`,
                {
                    method: 'DELETE',
                    headers: authHeaders()
                }
            );

            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(data.message || 'Failed to remove student');
            }

            message.success('Đã xoá học sinh khỏi lớp.');
            fetchClassDetail();
        } catch (error: any) {
            console.error('Error removing student:', error);
            message.error(error.message || 'Không thể xoá học sinh khỏi lớp.');
        } finally {
            setRemovingStudentId(null);
        }
    };

    const openTransferModal = async (student: Student) => {
        setTransferring(student);
        setToClassId(null);
        setTransferDate(dayjs());
        setClassOptionsLoading(true);
        try {
            const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes`, { headers: authHeaders() });
            const data = await res.json().catch(() => null);
            if (!res.ok || !Array.isArray(data)) throw new Error(data?.message);
            setClassOptions(
                (data as ClassOption[])
                    .filter((cls) => String(cls.id) !== String(classId))
                    .sort((a, b) => a.className.localeCompare(b.className, 'vi'))
            );
        } catch (error: any) {
            message.error(error?.message || 'Không thể tải danh sách lớp.');
        } finally {
            setClassOptionsLoading(false);
        }
    };

    const handleTransfer = async () => {
        if (!transferring || !toClassId) return;
        setTransferSubmitting(true);
        try {
            const res = await fetch(
                `${process.env.NEXT_PUBLIC_BACKEND_PORT}/manager/classes/${classId}/students/${transferring.id}/transfer`,
                {
                    method: 'POST',
                    headers: authHeaders({ 'Content-Type': 'application/json' }),
                    body: JSON.stringify({ toClassId, effectiveDate: transferDate.format('YYYY-MM-DD') })
                }
            );
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message);
            message.success(data.message || 'Đã chuyển lớp.');
            setTransferring(null);
            fetchClassDetail();
        } catch (error: any) {
            message.error(error?.message || 'Không thể chuyển lớp.');
        } finally {
            setTransferSubmitting(false);
        }
    };

    const studentColumns: ColumnsType<Student> = [
        {
            title: 'Họ và tên',
            dataIndex: 'fullName',
            key: 'fullName',
            render: (name: string, record) => (
                <Button type="link" style={{ padding: 0, height: 'auto' }} onClick={() => setDrawerStudent(record.id)}>
                    {name}
                </Button>
            )
        },
        {
            title: 'Ngày sinh',
            dataIndex: 'DOB',
            key: 'DOB',
            render: formatDOB
        },
        {
            title: 'Trường',
            dataIndex: 'school',
            key: 'school'
        },
        {
            title: 'SĐT phụ huynh',
            dataIndex: 'parentPhoneNumber',
            key: 'parentPhoneNumber'
        },
        {
            title: 'Email phụ huynh',
            dataIndex: 'parentEmail',
            key: 'parentEmail'
        },
        {
            title: 'Thao tác',
            key: 'action',
            fixed: 'right',
            width: 230,
            render: (_: unknown, record) => (
                <Space size={0}>
                <Button type="link" onClick={() => openTransferModal(record)}>Chuyển lớp</Button>
                <Popconfirm
                    title={`Xoá ${record.fullName} khỏi lớp?`}
                    description={
                        <div style={{ maxWidth: 300 }}>
                            <div style={{ marginBottom: 8 }}>
                                Nghỉ từ ngày:{' '}
                                <DatePicker
                                    size="small"
                                    format="DD/MM/YYYY"
                                    allowClear={false}
                                    value={leaveDate}
                                    onChange={(d) => d && setLeaveDate(d)}
                                    disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                                />
                            </div>
                            <Text type="secondary">
                                Các buổi trước ngày này và các buổi đã có kết quả vẫn được giữ.
                            </Text>
                        </div>
                    }
                    onOpenChange={(open) => { if (open) setLeaveDate(dayjs()); }}
                    okText="Xoá"
                    cancelText="Huỷ"
                    okButtonProps={{ danger: true }}
                    onConfirm={() => handleRemoveStudent(record.id)}
                >
                    <Button
                        danger
                        type="link"
                        loading={removingStudentId === record.id}
                    >
                        Xoá khỏi lớp
                    </Button>
                </Popconfirm>
                </Space>
            )
        }
    ];

    const availableStudentColumns: ColumnsType<AvailableStudent> = [
        {
            title: 'Họ và tên',
            dataIndex: 'fullName',
            key: 'fullName'
        },
        {
            title: 'Ngày sinh',
            dataIndex: 'DOB',
            key: 'DOB',
            render: formatDOB
        },
        {
            title: 'Trường',
            dataIndex: 'school',
            key: 'school'
        },
        {
            title: 'Lớp đang học',
            dataIndex: 'classes',
            key: 'classes',
            render: (classes: AvailableStudent['classes']) =>
                classes?.length ? classes.map((cls) => cls.className).join(', ') : 'Chưa có lớp'
        },
        {
            title: 'SĐT phụ huynh',
            dataIndex: 'parentPhoneNumber',
            key: 'parentPhoneNumber'
        }
    ];

    if (loading || !classDetail) {
        return (
            <Spin
                tip="Đang tải..."
                style={{ display: 'flex', justifyContent: 'center', padding: 20 }}
            />
        );
    }

    return (
        <div className="page-wrapper">
            <Row justify="space-between" align="middle" gutter={[16, 16]} style={{ marginBottom: 16 }}>
                <Col>
                    <Title level={2} style={{ marginBottom: 4 }}>
                        {classDetail.className}
                    </Title>
                    <Text type="secondary">Sĩ số: {classDetail.students.length} học sinh</Text>
                </Col>
                <Col>
                    <Space wrap>
                        <Button icon={<FileExcelOutlined />} onClick={() => setIsExcelModalOpen(true)}>
                            Cập nhật danh sách từ Excel
                        </Button>
                        <Button type="primary" icon={<PlusOutlined />} onClick={openAddModal}>
                            Thêm học sinh vào lớp
                        </Button>
                    </Space>
                </Col>
            </Row>

            <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
                <Col>
                    <Input
                        placeholder="Tìm kiếm học sinh theo họ và tên"
                        prefix={<SearchOutlined />}
                        style={{ width: 300, maxWidth: '100%' }}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        allowClear
                    />
                </Col>
            </Row>

            <Table
                dataSource={filteredStudents}
                columns={studentColumns}
                rowKey="id"
                pagination={{ defaultPageSize: 10, pageSizeOptions: ['5', '10', '20', '50', '100'] }}
                scroll={{ x: 'max-content' }}
            />

            <Modal
                title={`Thêm học sinh vào ${classDetail.className}`}
                open={isAddModalOpen}
                onCancel={closeAddModal}
                onOk={handleAddStudents}
                okText="Thêm vào lớp"
                cancelText="Huỷ"
                confirmLoading={addingStudents}
                width={900}
                destroyOnClose
            >
                <Space wrap style={{ marginBottom: 16 }}>
                    <span>Ngày vào lớp:</span>
                    <DatePicker
                        format="DD/MM/YYYY"
                        allowClear={false}
                        value={joinDate}
                        onChange={(d) => d && setJoinDate(d)}
                        disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                    />
                    <Text type="secondary">Học sinh được thêm vào các buổi chưa chốt từ ngày này trở đi.</Text>
                </Space>
                <Input
                    placeholder="Tìm theo tên, trường, số điện thoại hoặc lớp đang học"
                    prefix={<SearchOutlined />}
                    style={{ marginBottom: 16 }}
                    value={availableSearchTerm}
                    onChange={(e) => setAvailableSearchTerm(e.target.value)}
                    allowClear
                />

                <Table
                    dataSource={filteredAvailableStudents}
                    columns={availableStudentColumns}
                    rowKey="id"
                    loading={availableLoading}
                    pagination={{ defaultPageSize: 5, pageSizeOptions: ['5', '10', '20', '50', '100'] }}
                    scroll={{ x: 'max-content' }}
                    rowSelection={{
                        selectedRowKeys: selectedStudentIds,
                        onChange: setSelectedStudentIds
                    }}
                />
            </Modal>

            <Modal
                title={`Chuyển lớp: ${transferring?.fullName ?? ''}`}
                open={transferring !== null}
                onCancel={() => setTransferring(null)}
                onOk={handleTransfer}
                okText="Chuyển lớp"
                cancelText="Huỷ"
                okButtonProps={{ disabled: !toClassId }}
                confirmLoading={transferSubmitting}
                destroyOnClose
            >
                <Space direction="vertical" size={16} style={{ width: '100%' }}>
                    <div>
                        <div style={{ marginBottom: 4 }}>Từ {classDetail.className} sang lớp:</div>
                        <Select
                            style={{ width: '100%' }}
                            placeholder="Chọn lớp mới"
                            showSearch
                            optionFilterProp="label"
                            loading={classOptionsLoading}
                            value={toClassId}
                            onChange={(value) => setToClassId(value)}
                            options={classOptions.map((cls) => ({
                                value: cls.id,
                                label: `${cls.className} (khối ${cls.gradeLevel})`
                            }))}
                        />
                    </div>
                    <div>
                        <div style={{ marginBottom: 4 }}>Học lớp mới từ ngày:</div>
                        <DatePicker
                            style={{ width: '100%' }}
                            format="DD/MM/YYYY"
                            allowClear={false}
                            value={transferDate}
                            onChange={(d) => d && setTransferDate(d)}
                            disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                        />
                    </div>
                    <Text type="secondary">
                        Các buổi chưa chốt từ ngày này được chuyển sang lớp mới. Buổi đã học và buổi đã có kết quả ở {classDetail.className} vẫn được giữ.
                    </Text>
                </Space>
            </Modal>

            <StudentHomeworkDrawer studentId={drawerStudent} onClose={() => setDrawerStudent(null)} />

            <ImportClassStudentsFromExcelModal
                open={isExcelModalOpen}
                classId={classId}
                onCancel={() => setIsExcelModalOpen(false)}
                onSuccess={() => {
                    setIsExcelModalOpen(false);
                    fetchClassDetail();
                }}
            />
        </div>
    );
};

export default Class;
