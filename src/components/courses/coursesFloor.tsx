import React from 'react'
import type { Floor, PropSpec } from '@/components/tower/types'
import CourseList from './courseList'

const categories: { tag: string; label: string; prop: PropSpec }[] = [
    { tag: 'primary', label: 'Toán Tiểu học', prop: { kind: 'letterBlocks', text: '123', at: [-2.9, 0, 1.1], scale: 1.1 } },
    { tag: 'middle-basic', label: 'Toán cơ bản Trung học cơ sở', prop: { kind: 'geometryKit', at: [-0.2, 1.2, -1.4], scale: 1.05 } },
    { tag: 'middle-advanced', label: 'Toán ôn thi cận chuyên THCS', prop: { kind: 'bookStack', at: [2.6, 0, -1.6], scale: 1.15 } },
    { tag: 'middle-specialized', label: 'Toán ôn thi chuyên THCS', prop: { kind: 'toy', model: 'hanoi', height: 1.7, at: [1.5, 0.75, 1.5] } },
]

export const coursesFloor: Floor = {
    path: '/courses',
    name: 'Khóa học',
    headline: 'Khóa học',
    lead: 'Chọn một danh mục để xem các khóa học đang mở.',
    look: { wall: '#ffe0c2', accent: '#ff8a2b', ground: '#e2a877', ink: '#d9560a' },
    decor: [
        { kind: 'rug', at: [-2.7, 0, 1.1], width: 3.4, color: '#3aa0ff' },
        { kind: 'pedestal', at: [-0.2, 0, -1.4], width: 2.3, height: 1.2, color: '#ffffff' },
        { kind: 'table', at: [1.5, 0, 1.5], width: 2.7, height: 0.75 },
        { kind: 'window', at: [1.9, 3.4, -3], width: 2.6, height: 2.3 },
        { kind: 'cactus', at: [-3.4, 0, -2], scale: 0.85 },
    ],
    groups: [
        {
            items: categories.map(({ tag, label, prop }) => ({
                id: tag,
                href: `/courses/${tag}`,
                title: label,
                prop,
                detail: <CourseList tag={tag} />,
            })),
        },
    ],
}
