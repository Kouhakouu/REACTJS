import React from 'react'
import type { Floor, PropSpec } from '@/components/tower/types'
import { newsData } from '@/data/newsData'
import NewsArticle from './newsDetail'

/** Đồ vật riêng của từng bài. Bài mới chưa có trong bảng này thì dùng tờ báo in ảnh của bài */
const ARTICLE_PROPS: Record<string, Partial<PropSpec>> = {
    'con-hoc-toan-tieu-hoc-kem-phai-lam-sao': { kind: 'notebook', color: '#12a150', scale: 1.05 },
    'danh-sach-hoc-sinh-do-cac-truong-chuyen-2026-2027': { kind: 'gradcap', color: '#0b1f6b' },
    '5-dau-hieu-nhan-biet-con-dang-hoc-toan-cham-hon-cac-ban': { kind: 'clock', color: '#e0202f', scale: 1.05 },
}

/** Chỗ bày trong phòng, lần lượt cho các bài mới nhất. Bài cũ hơn chỉ nằm trong danh sách */
const SPOTS: [number, number, number][] = [[-2.9, 0, 1.3], [0.1, 0, 1.5], [2.9, 0, 1.3], [3.2, 0, -1.9]]

export const newsFloor: Floor = {
    path: '/news',
    name: 'Tin tức',
    headline: 'Tin tức',
    look: { wall: '#eef1ff', accent: '#7a5cff', ground: '#c5c9ee', ink: '#5a3df0' },
    decor: [
        { kind: 'rug', at: [-0.1, 0, 1.4], width: 7.6, color: '#ffd60a' },
        { kind: 'newspaper', at: [-3.1, 0, -1.9], image: '/gioithieu.png', color: '#7a5cff', scale: 1.05 },
        { kind: 'sofa', at: [0.6, 0, -1.7], color: '#3aa0ff' },
        { kind: 'window', at: [1.9, 3.5, -3], width: 3.2, height: 2.1 },
    ],
    groups: [
        {
            items: newsData.map((item, i) => ({
                id: item.slug,
                title: item.title,
                prop: SPOTS[i] && { kind: 'newspaper', image: item.thumbnail, ...ARTICLE_PROPS[item.slug], at: SPOTS[i] },
                href: `/news/${item.slug}`,
                wide: true,
                detail: <NewsArticle item={item} />,
            })),
        },
    ],
}
