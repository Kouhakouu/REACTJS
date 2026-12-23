import React from 'react'
import Link from 'next/link'
import { HOTLINE, HOTLINE_HREF } from '@/components/common/contactInfo'
import type { ModelKind } from '@/components/common/three/models'
import type { Floor, FloorGroup, FloorItem, FloorLook, PropSpec } from '@/components/tower/types'
import ui from '@/components/tower/tower.module.css'

interface TitledText {
    title: string
    text?: string
}

interface CheckList {
    title: string
    items: string[]
}

interface Highlight {
    title: string
    description: string
    model: ModelKind
    color: string
}

export interface AdmissionContent {
    path: '/admission/primary' | '/admission/secondary' | '/admission/high'
    hero: { title: string; subtitle: string; lead: string; tags?: string[] }
    overview: TitledText & {
        facts: { term: string; value: string; note?: string }[]
        fit: CheckList
    }
    /** Ba nguyên tắc ngắn, chỉ có ở trang THPT */
    principles?: Highlight[]
    highlights: TitledText & { items: Highlight[] }
    roadmap?: TitledText & { steps: { title: string; description: string }[] }
    tracks?: { title: string; items: CheckList[] }
    outcomes?: TitledText & { items: string[] }
    closing: TitledText
    /** Trang danh mục khóa học tương ứng */
    courseHref: string
}

interface Room {
    name: string
    look: FloorLook
    decor: PropSpec[]
    overview: PropSpec
    /** Chỗ đặt mô hình của ba điểm nổi bật và ba nguyên tắc */
    highlights: Partial<PropSpec>[]
    principles?: Partial<PropSpec>[]
    roadmap?: PropSpec
    tracks?: PropSpec
    outcomes?: PropSpec
    register: PropSpec
}

const ROOMS: Record<AdmissionContent['path'], Room> = {
    // Phòng chơi của học sinh nhỏ
    '/admission/primary': {
        name: 'Tuyển sinh Tiểu học',
        look: { wall: '#fff0b3', accent: '#ffc400', ground: '#f3c98b', ink: '#1f6bff' },
        decor: [
            { kind: 'rug', at: [-1.1, 0, 1.2], width: 6, color: '#ff8fb0' },
            { kind: 'bunting', at: [1.6, 4.9, -3], width: 5 },
            { kind: 'window', at: [2.2, 2.9, -3], width: 2.2, height: 2 },
            { kind: 'pedestal', at: [0.6, 0, -1.7], width: 1.5, height: 0.9, color: '#3aa0ff' },
            { kind: 'table', at: [3, 0, 1.6], width: 1.5, height: 0.95 },
        ],
        overview: { kind: 'backpack', at: [-3.1, 0, -1.7], color: '#1f6bff', scale: 1.15 },
        highlights: [
            { at: [-0.9, 0, 1.6], height: 1.6 },
            { at: [-3.1, 0, 1.3], height: 1.5 },
            { at: [0.6, 0.9, -1.7], height: 1.25 },
        ],
        outcomes: { kind: 'flipchart', at: [2.7, 0, -1.6], turn: -12, color: '#12a150' },
        register: { kind: 'retroPhone', at: [3, 0.95, 1.6], color: '#e0202f', scale: 0.9 },
    },
    // Lớp học THCS
    '/admission/secondary': {
        name: 'Tuyển sinh THCS',
        look: { wall: '#c9eed9', accent: '#12a150', ground: '#9fc7a8', ink: '#07693a' },
        decor: [
            { kind: 'rug', at: [-0.4, 0, 1.4], width: 5.6, color: '#ffd60a' },
            { kind: 'shelf', at: [1.9, 3.3, -3], width: 3.9, color: '#c98a55' },
            { kind: 'plant', at: [3.4, 0, -2], color: '#ffffff', scale: 0.75 },
            { kind: 'table', at: [3, 0, 1.6], width: 1.5, height: 0.95 },
        ],
        overview: { kind: 'desk', at: [0.55, 0, -1.2], color: '#12a150' },
        highlights: [
            { at: [0.65, 3.3, -2.5], height: 1.1 },
            { at: [1.95, 3.3, -2.5], height: 1.25 },
            { at: [3.2, 3.3, -2.5], height: 1.3 },
        ],
        roadmap: { kind: 'toy', model: 'steps', color: '#ffd60a', height: 1.9, at: [-0.5, 0, 1.6] },
        tracks: { kind: 'signpost', at: [-3.2, 0, -0.6] },
        register: { kind: 'retroPhone', at: [3, 0.95, 1.6], color: '#ff7a14', scale: 0.9 },
    },
    // Phòng luyện thi THPT
    '/admission/high': {
        name: 'Tuyển sinh THPT',
        look: { wall: '#27337f', accent: '#8fa0ff', ground: '#5b68c4', ink: '#ff9a3d' },
        decor: [
            { kind: 'rug', at: [-0.4, 0, 1.4], width: 5.6, color: '#ff7a14' },
            { kind: 'shelf', at: [1.9, 3.35, -3], width: 3.9, color: '#dfe5ff' },
            { kind: 'shelf', at: [-0.05, 1.5, -3], width: 3.6, color: '#dfe5ff' },
            { kind: 'pedestal', at: [2.75, 0, -1.7], width: 1.7, height: 0.9, color: '#ffd60a' },
            { kind: 'table', at: [3.1, 0, 1.7], width: 1.4, height: 0.95 },
        ],
        overview: { kind: 'toy', model: 'surface', height: 1.5, at: [2.75, 0.9, -1.7] },
        highlights: [
            { at: [0.6, 3.35, -2.5], height: 1.05 },
            { at: [1.9, 3.35, -2.5], height: 1.25 },
            { at: [3.15, 3.35, -2.5], height: 1.25 },
        ],
        principles: [
            { at: [-1.25, 1.5, -2.5], height: 1.1 },
            { at: [-0.05, 1.5, -2.5], height: 1.1 },
            { at: [1.15, 1.5, -2.5], height: 1.25 },
        ],
        roadmap: { kind: 'toy', model: 'hanoi', height: 1.3, at: [0.6, 0, 1.6] },
        tracks: { kind: 'signpost', at: [-3.3, 0, -0.9] },
        outcomes: { kind: 'gradcap', at: [-1.7, 0, 1.3], color: '#0b1f6b', scale: 0.9 },
        register: { kind: 'retroPhone', at: [3.1, 0.95, 1.7], color: '#e0202f', scale: 0.85 },
    },
}

const Checklist = ({ items }: { items: string[] }) => (
    <ul className={ui.list}>
        {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
)

const toItems = (prefix: string, items: Highlight[], spots: Partial<PropSpec>[]): FloorItem[] =>
    items.map(({ title, description, model, color }, i) => ({
        id: `${prefix}-${i + 1}`,
        title,
        prop: { kind: 'toy', at: [0, 0, 0], model, color, ...spots[i] },
        detail: <p>{description}</p>,
    }))

/** Khung chung của ba tầng tuyển sinh Tiểu học / THCS / THPT, khác nhau ở nội dung và cách bày phòng */
export const createAdmissionFloor = (content: AdmissionContent): Floor => {
    const { path, hero, overview, principles, highlights, roadmap, tracks, outcomes, closing, courseHref } = content
    const room = ROOMS[path]

    const groups: FloorGroup[] = [
        {
            items: [
                {
                    id: 'tong-quan',
                    title: overview.title,
                    prop: room.overview,
                    detail: (
                        <>
                            {overview.text && <p>{overview.text}</p>}
                            <dl className={ui.facts}>
                                {overview.facts.map(({ term, value, note }) => (
                                    <div key={term}>
                                        <dt>{term}</dt>
                                        <dd>
                                            {value}
                                            {note && <span>{note}</span>}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            <h3>{overview.fit.title}</h3>
                            <Checklist items={overview.fit.items} />
                        </>
                    ),
                },
                ...(principles && room.principles ? toItems('nguyen-tac', principles, room.principles) : []),
            ],
        },
        {
            title: highlights.title,
            text: highlights.text,
            items: toItems('diem-noi-bat', highlights.items, room.highlights),
        },
    ]

    const more: FloorItem[] = []
    if (roadmap) {
        more.push({
            id: 'lo-trinh',
            title: roadmap.title,
            prop: room.roadmap,
            detail: (
                <>
                    {roadmap.text && <p>{roadmap.text}</p>}
                    <ol className={ui.steps}>
                        {roadmap.steps.map(({ title, description }, i) => (
                            <li key={title}>
                                <strong>{i + 1}</strong>
                                <div>
                                    <b>{title}</b>
                                    <p>{description}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </>
            ),
        })
    }
    if (tracks) {
        more.push({
            id: 'muc-tieu',
            title: tracks.title,
            prop: room.tracks,
            detail: (
                <div>
                    {tracks.items.map(({ title, items }) => (
                        <React.Fragment key={title}>
                            <h3>{title}</h3>
                            <Checklist items={items} />
                        </React.Fragment>
                    ))}
                </div>
            ),
        })
    }
    if (outcomes) {
        more.push({
            id: 'ket-qua',
            title: outcomes.title,
            prop: room.outcomes,
            detail: (
                <>
                    {outcomes.text && <p>{outcomes.text}</p>}
                    <Checklist items={outcomes.items} />
                </>
            ),
        })
    }
    more.push({
        id: 'dang-ky',
        title: closing.title,
        prop: room.register,
        detail: (
            <>
                {closing.text && <p>{closing.text}</p>}
                <div className={ui.actions}>
                    <a href={HOTLINE_HREF} className={ui.primary}>Gọi đăng ký: {HOTLINE}</a>
                    <Link href={courseHref} className={ui.secondary}>Xem chi tiết khóa học</Link>
                </div>
            </>
        ),
    })
    groups.push({ title: 'Lộ trình và đăng ký', items: more })

    return {
        path,
        name: room.name,
        headline: `${hero.title}: ${hero.subtitle.replace('\n', ' ').replace(/^./, (letter) => letter.toLowerCase())}`,
        lead: hero.lead,
        tags: hero.tags,
        actions: <Link href={courseHref} className={ui.primary}>Xem khóa học</Link>,
        look: room.look,
        decor: room.decor,
        groups,
    }
}
