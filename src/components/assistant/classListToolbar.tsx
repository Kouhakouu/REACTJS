'use client'

import { Button, Input, Select, Space, Typography } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { classWeekday, weekdayLabel } from '@/utils/classList';
import type { ClassListFilter, ClassListItem } from '@/utils/classList';

const { Text } = Typography;

interface Props {
    classes: ClassListItem[]; // toàn bộ lớp, chưa lọc
    matchedCount: number;
    filter: ClassListFilter;
    onFilterChange: (filter: ClassListFilter) => void;
}

const ClassListToolbar = ({ classes, matchedCount, filter, onFilterChange }: Props) => {
    const grades = Array.from(new Set(classes.filter(c => c.gradeLevel).map(c => String(c.gradeLevel))))
        .sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
    const days = Array.from(new Set(classes.map(classWeekday)))
        .filter((d): d is number => d !== null)
        .sort((a, b) => a - b);

    const filtering = !!filter.keyword.trim() || filter.grade !== undefined || filter.day !== undefined;

    return (
        <Space wrap style={{ marginBottom: 8 }}>
            <Input
                allowClear
                prefix={<SearchOutlined />}
                placeholder="Tìm tên lớp"
                aria-label="Tìm tên lớp"
                style={{ width: 200 }}
                value={filter.keyword}
                onChange={e => onFilterChange({ ...filter, keyword: e.target.value })}
            />
            <Select
                allowClear
                placeholder="Tất cả khối"
                aria-label="Lọc theo khối"
                style={{ width: 130 }}
                value={filter.grade}
                options={grades.map(g => ({ value: g, label: `Khối ${g}` }))}
                onChange={grade => onFilterChange({ ...filter, grade })}
            />
            <Select
                allowClear
                placeholder="Tất cả ngày học"
                aria-label="Lọc theo ngày học"
                style={{ width: 150 }}
                value={filter.day}
                options={days.map(d => ({ value: d, label: weekdayLabel(d) }))}
                onChange={day => onFilterChange({ ...filter, day })}
            />
            {filtering && (
                <>
                    <Text type="secondary">
                        {matchedCount > 0 ? `Khớp ${matchedCount}/${classes.length} lớp` : 'Không có lớp nào khớp'}
                        {' (lớp đang mở luôn được giữ lại)'}
                    </Text>
                    <Button type="link" style={{ padding: 0 }} onClick={() => onFilterChange({ keyword: '' })}>
                        Xoá lọc
                    </Button>
                </>
            )}
        </Space>
    );
};

export default ClassListToolbar;
