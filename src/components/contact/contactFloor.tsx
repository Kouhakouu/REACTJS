import React from 'react'
import { BRANCHES, EMAIL, HOTLINE, HOTLINE_HREF, ONLINE_CHANNELS } from '@/components/common/contactInfo'
import type { Floor, PropSpec } from '@/components/tower/types'
import ui from '@/components/tower/tower.module.css'

const BRANCH_PROPS: PropSpec[] = [
    { kind: 'house', digit: 1, color: '#e0202f', at: [-3.2, 0, 1.4], scale: 0.85 },
    { kind: 'house', digit: 2, color: '#ff7a14', at: [-1.2, 0, 1.4], scale: 0.85 },
    { kind: 'house', digit: 3, color: '#1f6bff', at: [0.8, 0, 1.4], scale: 0.85 },
    { kind: 'house', digit: 4, color: '#12a150', at: [2.8, 0, 1.4], scale: 0.85 },
]

const CHANNEL_PROPS: Record<(typeof ONLINE_CHANNELS)[number]['name'], PropSpec> = {
    Website: { kind: 'laptop', at: [0.4, 1.35, -1.8], scale: 0.95 },
    Facebook: { kind: 'likeBadge', at: [0.75, 3.4, -2.5], scale: 0.8 },
    Youtube: { kind: 'television', at: [2.55, 1.35, -1.9], scale: 0.85 },
    Tiktok: { kind: 'smartphone', at: [2.5, 3.4, -2.5], scale: 0.72 },
}

const mapUrl = (mapName: string) =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapName)}`

export const contactFloor: Floor = {
    path: '/contact',
    name: 'Liên hệ',
    headline: 'CMATH luôn sẵn sàng lắng nghe',
    lead: 'Gọi hotline, gửi email hoặc ghé cơ sở gần nhà bạn nhất.',
    actions: <a href={HOTLINE_HREF} className={ui.primary}>Gọi {HOTLINE}</a>,
    look: { wall: '#ffd9e6', accent: '#19b3a6', ground: '#a9dba4', ink: '#d1306b' },
    decor: [
        { kind: 'shelf', at: [1.7, 3.4, -3], width: 3.6, color: '#ffffff' },
        { kind: 'pedestal', at: [-0.95, 0, -1.8], width: 1.35, height: 1.35, color: '#ffffff' },
        { kind: 'pedestal', at: [0.6, 0, -1.8], width: 1.85, height: 1.35, color: '#ffffff' },
        { kind: 'pedestal', at: [2.55, 0, -1.8], width: 1.95, height: 1.35, color: '#ffffff' },
    ],
    groups: [
        {
            items: [
                {
                    id: 'hotline',
                    title: 'Hotline',
                    prop: { kind: 'retroPhone', color: '#12a150', at: [-0.95, 1.35, -1.8], scale: 0.9 },
                    detail: (
                        <>
                            <p className={ui.quote}>{HOTLINE}</p>
                            <div className={ui.actions}>
                                <a href={HOTLINE_HREF} className={ui.primary}>Gọi ngay</a>
                            </div>
                        </>
                    ),
                },
                {
                    id: 'email',
                    title: 'Email',
                    prop: { kind: 'mailbox', color: '#1f6bff', at: [-3, 0, -1.6], turn: 18, scale: 1.05 },
                    detail: (
                        <>
                            <p className={ui.quote}>{EMAIL}</p>
                            <div className={ui.actions}>
                                <a href={`mailto:${EMAIL}`} className={ui.primary}>Gửi email</a>
                            </div>
                        </>
                    ),
                },
            ],
        },
        {
            title: 'Bốn cơ sở tại Hà Nội',
            items: BRANCHES.map(({ address, mapName }, i) => ({
                id: `co-so-${i + 1}`,
                title: `Cơ sở ${i + 1}`,
                prop: BRANCH_PROPS[i],
                detail: (
                    <>
                        <p className={ui.key}>{address}</p>
                        <div className={ui.actions}>
                            <a href={mapUrl(mapName)} target="_blank" rel="noopener noreferrer" className={ui.primary}>Xem bản đồ</a>
                        </div>
                    </>
                ),
            })),
        },
        {
            title: 'Trò chuyện với CMATH',
            items: ONLINE_CHANNELS.map(({ name, address }) => ({
                id: name.toLowerCase(),
                title: name,
                prop: CHANNEL_PROPS[name],
                detail: (
                    <>
                        <p className={ui.key}>{address}</p>
                        <div className={ui.actions}>
                            <a href={`https://${address}`} target="_blank" rel="noopener noreferrer" className={ui.primary}>Mở {name}</a>
                        </div>
                    </>
                ),
            })),
        },
    ],
}
