import React from 'react'
import People from '@/components/tower/People'
import type { Floor, PropSpec } from '@/components/tower/types'
import ui from '@/components/tower/tower.module.css'
import { assistantHighlights, assistants, reasons, subjects, teachers, teachingMethods } from './infoContent'

/** Cùng thứ tự với các môn trong infoContent.ts */
const SUBJECT_PROPS: PropSpec[] = [
    { kind: 'toy', model: 'abacus', color: '#ffd60a', height: 1.15, at: [0.15, 3.35, -2.5] },
    { kind: 'toy', model: 'letter', color: '#ffd60a', height: 1.15, at: [1.35, 3.35, -2.5] },
    { kind: 'toy', model: 'pythagoras', color: '#12a150', height: 1.25, at: [2.4, 3.35, -2.5] },
    { kind: 'quill', at: [2.85, 0.95, 1.6], turn: -8, scale: 0.85 },
    { kind: 'toy', model: 'surface', color: '#ff7a14', height: 1.05, at: [3.6, 3.35, -2.5] },
]

export const infoFloor: Floor = {
    path: '/info',
    name: 'Giới thiệu',
    headline: 'Nơi nuôi dưỡng tư duy, cảm hứng học tập và hành trình phát triển của mỗi học sinh',
    lead: 'Câu lạc bộ Toán học muôn màu (CMATH) tiền thân là lớp Toán của thầy Võ Quốc Bá Cẩn. Từ những năm 2012, thầy dạy gia sư cho từng học sinh, sau đó phụ huynh thành lập nhóm mời thầy giảng dạy. CMATH ra đời với mong muốn truyền cảm hứng học tập cho nhiều bạn trẻ, khơi dậy tiềm năng và giúp các con làm chủ kiến thức, làm chủ tư duy cũng như tương lai của chính mình.',
    tags: ['Tư duy logic', 'Phát triển toàn diện', 'Lộ trình bài bản', 'Theo sát học sinh'],
    look: { wall: '#3347a8', accent: '#cfd8ff', ground: '#8e9cf0', ink: '#ffffff' },
    decor: [
        { kind: 'rug', at: [-0.7, 0, 1], width: 6, color: '#1c2b86' },
        { kind: 'shelf', at: [1.85, 3.35, -3], width: 4.6, color: '#ffc9a3' },
        { kind: 'table', at: [2.95, 0, 1.6], width: 2, height: 0.95 },
    ],
    groups: [
        {
            items: [
                {
                    id: 'hanh-trinh',
                    title: 'Hành trình hình thành và sứ mệnh',
                    prop: { kind: 'telescope', at: [-3.4, 0, 0.9], turn: -20 },
                    detail: (
                        <>
                            <p>
                                Từ một lớp học nhỏ do thầy Võ Quốc Bá Cẩn trực tiếp giảng dạy, CMATH dần phát triển thành một môi trường học tập bài bản, nơi các con không chỉ được bồi dưỡng kiến thức mà còn được khơi mở tư duy, rèn luyện bản lĩnh và hình thành thói quen học tập tích cực.
                            </p>
                            <p>
                                Chúng tôi tin rằng giáo dục không chỉ dừng ở việc giúp học sinh làm tốt bài kiểm tra, mà còn là hành trình giúp các con hiểu mình, yêu việc học và từng bước vững vàng hơn trong tương lai.
                            </p>
                            <p>
                                CMATH luôn mong muốn trở thành nơi học sinh được học tập trong môi trường chất lượng, được truyền cảm hứng, được tôn trọng sự khác biệt và được phát triển hết tiềm năng của mình.
                            </p>
                        </>
                    ),
                },
                {
                    id: 'vi-sao',
                    title: 'Vì sao phụ huynh và học sinh lựa chọn CMATH?',
                    prop: { kind: 'plant', at: [3.3, 0, -1.7], color: '#ff7a14', scale: 0.92 },
                    detail: (
                        <>
                            <p>
                                CMATH hướng đến một môi trường học tập nghiêm túc, nhân văn, giàu cảm hứng và luôn đặt sự tiến bộ của học sinh làm trung tâm.
                            </p>
                            {reasons.map(({ title, description }) => (
                                <React.Fragment key={title}>
                                    <h3>{title}</h3>
                                    <p>{description}</p>
                                </React.Fragment>
                            ))}
                        </>
                    ),
                },
                {
                    id: 'phuong-phap',
                    title: 'Phương pháp giảng dạy tại CMATH',
                    prop: { kind: 'blackboard', at: [-0.1, 1.95, -3], scale: 0.95 },
                    detail: (
                        <>
                            <p>
                                Mỗi bài học tại CMATH đều được xây dựng để học sinh hiểu sâu, học chắc, phát triển tư duy độc lập và tiến bộ theo một lộ trình phù hợp.
                            </p>
                            <ul className={ui.list}>
                                {teachingMethods.map((method) => <li key={method}>{method}</li>)}
                            </ul>
                        </>
                    ),
                },
                {
                    id: 'triet-ly',
                    title: 'Triết lý dạy học',
                    prop: { kind: 'torch', at: [-3.1, 0, -2.1], scale: 0.95 },
                    detail: (
                        <>
                            <p>
                                CLB CMATH được thành lập với mong muốn truyền cảm hứng Toán học và học tập đến nhiều bạn trẻ, khơi dậy tiềm năng và giúp các con làm chủ kiến thức, làm chủ tư duy cũng như tương lai của bản thân.
                            </p>
                            <p>
                                Tại đây, các thầy cô không chỉ truyền đạt kiến thức mà còn hướng dẫn các con cách học, cách suy nghĩ, cách tự tin vượt qua thử thách để nuôi dưỡng niềm vui học tập suốt đời.
                            </p>
                        </>
                    ),
                },
            ],
        },
        {
            title: 'Các môn học tại CMATH',
            text: 'CMATH xây dựng lộ trình học tập xuyên suốt từ Tiểu học đến THPT, với định hướng phù hợp cho từng độ tuổi, từng năng lực và từng mục tiêu học tập.',
            items: subjects.map(({ title, description }, i) => ({
                id: `mon-${i + 1}`,
                title,
                prop: SUBJECT_PROPS[i],
                detail: <p>{description}</p>,
            })),
        },
        {
            title: 'Con người CMATH',
            items: [
                {
                    id: 'giao-vien',
                    title: 'Đội ngũ giáo viên',
                    prop: { kind: 'desk', at: [0.75, 0, -1], color: '#e0202f' },
                    detail: (
                        <>
                            <p>
                                Giáo viên giảng dạy tại CLB gồm các thầy cô đến từ những trường có chất lượng và uy tín trên địa bàn Hà Nội, có chuyên môn giỏi và nhiều năm kinh nghiệm giảng dạy, luyện thi điều kiện và luyện thi chuyên, luôn tận tâm, sát sao và đồng hành cùng học sinh trên từng chặng đường học tập.
                            </p>
                            <p>
                                Mỗi khối đều có các lớp dành cho học sinh cơ bản, nâng cao, chuyên, phù hợp để các bạn lựa chọn theo năng lực của mình.
                            </p>
                            <People people={teachers} />
                        </>
                    ),
                },
                {
                    id: 'tro-giang',
                    title: 'Đội ngũ trợ giảng – Điều tạo nên sự khác biệt ở CMATH',
                    prop: { kind: 'sofa', at: [-0.7, 0, 1.55], scale: 0.9 },
                    detail: (
                        <>
                            <p>
                                Để CMATH có được thành công và nhận được sự tin yêu của phụ huynh, học sinh như ngày hôm nay, ngoài đội ngũ giáo viên chất lượng thì không thể không kể đến đội ngũ trợ giảng siêu nhiệt tình và tận tâm. Ở CMATH, các anh chị trợ giảng đóng một vai trò vô cùng đặc biệt, không chỉ hỗ trợ học tập mà còn đồng hành, lắng nghe và tiếp thêm động lực cho các em trên hành trình chinh phục kiến thức.
                            </p>
                            {assistantHighlights.map(({ title, description }) => (
                                <React.Fragment key={title}>
                                    <h3>{title}</h3>
                                    <p>{description}</p>
                                </React.Fragment>
                            ))}
                            <People people={assistants} />
                        </>
                    ),
                },
            ],
        },
    ],
}
