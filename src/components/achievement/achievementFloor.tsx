import React from 'react'
import type { Floor, FloorItem, PropSpec } from '@/components/tower/types'
import ui from '@/components/tower/tower.module.css'

interface Student {
    id: string
    name: string
    image: string
    achievement: string
    /** Đồ vật gợi nhắc thành tích của học sinh */
    prop: PropSpec
}

const GOLD = '#ffc21a'
const SILVER = '#dfe5f2'

const currentStudents: Student[] = [
    {
        id: 'do-ngan-giang',
        name: 'Đỗ Ngân Giang',
        image: '/images/do-ngan-giang.jpg',
        achievement: 'Huy chương Bạc kỳ thi Toán học trẻ quốc tế IMC 2025',
        prop: { kind: 'medal', color: SILVER, text: '2', at: [-3.2, 0, 1.2], scale: 0.95 },
    },
    {
        id: 'tran-duy-an',
        name: 'Trần Duy An',
        image: '/images/tran-duy-an.jpg',
        achievement: 'Giải Nhất HSG TP Hà Nội',
        prop: { kind: 'cup', at: [0.35, 1.3, -1.5], height: 2 },
    },
    {
        id: 'than-ngoc-minh-chau',
        name: 'Thân Ngọc Minh Châu',
        image: '/images/than-ngoc-minh-chau.png',
        achievement: 'Huy chương Vàng kì thi Toán học Tài năng Quốc tế ITMC',
        prop: { kind: 'medal', color: GOLD, text: '1', at: [-1.1, 0, 1.6], scale: 0.95 },
    },
    {
        id: 'nguyen-khanh-gia-hoa',
        name: 'Nguyễn Khánh Gia Hòa',
        image: '/images/nguyen-khanh-gia-hoa.png',
        achievement: 'Huy chương Vàng kì thi Olympic Khoa học Châu Á ASMO môn Tiếng Anh 2025',
        prop: { kind: 'letterBlocks', text: 'ABC', at: [1, 0, 1.6], scale: 0.85 },
    },
]

const alumniStudents: Student[] = [
    {
        id: 'pham-vu-minh-trang',
        name: 'Phạm Vũ Minh Trang',
        image: '/images/pham-vu-minh-trang.jpg',
        achievement: 'Học sinh giỏi quốc gia năm học 2024-2025',
        prop: { kind: 'certificate', at: [2.7, 3.9, -3] },
    },
    {
        id: 'nguyen-le-nhat-nam',
        name: 'Nguyễn Lê Nhật Nam',
        image: '/images/nhat-nam.jpg',
        achievement: 'Thành viên đội tuyển Olympic Toán quốc Tế 2026',
        prop: { kind: 'globe', at: [-2.9, 0, -1.7], scale: 1.05 },
    },
    {
        id: 'hoang-huong-giang',
        name: 'Hoàng Hương Giang',
        image: '/images/hoang-huong-giang.jpg',
        achievement: 'Học sinh lớp 12 Toán 1 Chuyên Sư Phạm, 1600 SAT',
        prop: { kind: 'gradcap', text: '1600', at: [3.05, 0, 1.4], turn: -10, scale: 0.95 },
    },
    {
        id: 'dao-phuc-long',
        name: 'Đào Phúc Long',
        image: '/images/dao-phuc-long.jpg',
        achievement: 'Giải Nhì kì thi chọn học sinh giỏi quốc gia năm học 2021-2022',
        prop: { kind: 'cup', color: SILVER, at: [2.1, 0.85, -1.5], height: 1.8 },
    },
]

const toItem = ({ id, name, image, achievement, prop }: Student): FloorItem => ({
    id,
    title: name,
    prop,
    detail: (
        <>
            <img className={ui.portrait} src={image} alt={name} />
            <p className={ui.key}>{achievement}</p>
        </>
    ),
})

export const achievementFloor: Floor = {
    path: '/achievements',
    name: 'Thành tích',
    headline: 'Thành tích học sinh',
    lead: 'Những kết quả đáng tự hào của các học sinh đang theo học cũng như các cựu học sinh đã trưởng thành từ câu lạc bộ.',
    look: { wall: '#ffd3d8', accent: '#e0304a', ground: '#d98a95', ink: '#c3152c' },
    decor: [
        { kind: 'rug', at: [-0.4, 0, 1.3], width: 7.4, color: '#c3152c' },
        { kind: 'pedestal', at: [0.35, 0, -1.5], width: 1.6, height: 1.3 },
        { kind: 'pedestal', at: [2.1, 0, -1.5], width: 1.6, height: 0.85 },
        { kind: 'bunting', at: [0.7, 5.35, -3], width: 6.4 },
    ],
    groups: [
        { title: 'Học sinh đang học tại CLB', items: currentStudents.map(toItem) },
        { title: 'Cựu học sinh', items: alumniStudents.map(toItem) },
    ],
}
