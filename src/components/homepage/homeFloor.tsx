import React from 'react'
import Link from 'next/link'
import type { Floor, FloorItem } from '@/components/tower/types'
import ui from '@/components/tower/tower.module.css'
import RubikPlayground from './rubikPlayground'

const COLORFUL_WORDS = ['muôn', 'màu']
const LETTER_COLORS = ['#ffd60a', '#ff9a3d', '#5fe08f', '#ffffff', '#ff8fb0', '#ffd60a', '#7cc4ff']

const headline = (
    <span role="text" aria-label="Toán học muôn màu">
        Toán học{' '}
        {COLORFUL_WORDS.map((word, wordIndex) => (
            <React.Fragment key={word}>
                {wordIndex > 0 && ' '}
                {Array.from(word).map((letter, i) => (
                    <span key={i} style={{ color: LETTER_COLORS[wordIndex * 4 + i] }}>{letter}</span>
                ))}
            </React.Fragment>
        ))}
    </span>
)

const features: FloorItem[] = [
    {
        id: 'triet-ly',
        title: 'Triết lý dạy học',
        prop: { kind: 'torch', at: [-3.75, 0, -2.2] },
        detail: <p>Tại Câu lạc bộ: Các thầy cô luôn có những phương pháp giảng dạy để truyền ngọn lửa đam mê môn học cho các con, giúp khơi gợi niềm say mê học tập.</p>,
    },
    {
        id: 'phuong-phap',
        title: 'Phương pháp giảng dạy',
        prop: { kind: 'blackboard', at: [0.75, 1.95, -3], scale: 0.9 },
        detail: <p>Các bài học được thiết kế đòi hỏi các con tư duy, suy nghĩ theo chiều sâu, hướng tới mục tiêu giải bài học theo nhiều cách giải đa dạng, không rập khuôn, máy móc.</p>,
    },
    {
        id: 'giao-vien',
        title: 'Đội ngũ giáo viên',
        prop: { kind: 'desk', at: [1.2, 0, -0.7], color: '#1f6bff' },
        detail: <p>Giáo viên tại CLB đều là các thầy cô tận tâm, nhiệt tình, yêu trẻ, chuyên môn giỏi, có nhiều năm giảng dạy cho các con luyện thi chuyên, luyện thi điều kiện.</p>,
    },
    {
        id: 'danh-gia',
        title: 'Đánh giá học sinh',
        prop: { kind: 'flipchart', at: [3.15, 0, -1.9], turn: -14, scale: 0.95 },
        detail: <p>Sau mỗi buổi học CLB đều gửi tình hình học tập của con tới Phụ huynh và cứ 2 tháng có bài kiểm tra đánh giá trình độ giúp giáo viên nắm bắt được sự tiến bộ của các con.</p>,
    },
]

const courses = [
    { grade: 5, color: '#ffd60a', description: 'Toán lớp 5 là chương trình học quan trọng ở bậc tiểu học, hầu hết các kiến thức của môn toán lớp 5 đều xuất hiện trong các bài thi chuyển cấp.' },
    { grade: 6, color: '#4aa9ea', description: 'Nội dung khóa học toán chất lượng cao, toán cận chuyên và toán chuyên lớp 6 xoay quanh những kiến thức nâng cao và mở rộng của chương trình trung học cơ sở, giúp các em làm quen dần với những dạng toán hay và khó.' },
    { grade: 7, color: '#12a150', description: 'Đến với chương trình toán chất lượng cao, toán cận chuyên và toán chuyên lớp 7, các em sẽ được giảng dạy bởi đội ngũ giáo viên tâm huyết và có nhiều năm thâm niên trong nghề.' },
    { grade: 8, color: '#e65385', description: 'Chương trình Toán lớp 8 là một trong những nội dung kiến thức vô cùng quan trọng ở bậc Trung học cơ sở. Khóa học toán chất lượng cao, toán cận chuyên, toán chuyên lớp 8 đều được giảng dạy bởi các thầy cô ưu tú của CMath.' },
    { grade: 9, color: '#ff7a14', description: 'Toán chất lượng cao, toán cận chuyên, chuyên lớp 9 đều xoay quanh các chuyên đề liên quan đến căn bậc hai, căn bậc ba, hàm số, phương trình, hệ phương trình, đường tròn, hình trụ, hình nón, hình cầu, v.v.' },
]

const milestones = [
    { year: '2013', description: 'Thầy giáo trẻ Bá Cẩn được mời huấn luyện cho đội tuyển Olympic Toán Việt Nam khi mới 25 tuổi.' },
    { year: '2015', description: 'Trong kỳ thi IMO, thầy đã giúp cho Đội tuyển Toán Việt Nam giành 6 huy chương (2 vàng, 3 bạc, 1 đồng) và đội tuyển Arab Saudi được 1 huy chương bạc, 3 huy chương đồng (đây là lần thứ hai đội tuyển nước bạn có huy chương bạc kể từ khi tham gia cuộc thi).' },
    { year: '2017', description: 'Đội tuyển Việt Nam đã giành 4 Huy chương Vàng Olympic Toán học quốc tế, là thành tích cao nhất từ trước đến nay.' },
]

export const homeFloor: Floor = {
    path: '/homepage',
    name: 'Trang chủ',
    headline,
    lead: 'Câu lạc bộ CMATH truyền cảm hứng Toán học, khơi dậy tiềm năng và giúp các con làm chủ kiến thức, làm chủ tư duy.',
    look: { wall: '#d3dcff', accent: '#ff5470', ground: '#e8c9b0', ink: '#1f3fd0' },
    decor: [
        { kind: 'rug', at: [-0.6, 0, 1.35], width: 5.4, color: '#3aa0ff' },
        { kind: 'shelf', at: [1.7, 3.42, -3], width: 4.6, color: '#ffffff' },
        { kind: 'table', at: [-0.75, 0, 1.5], width: 1.5, height: 0.75 },
        { kind: 'pedestal', at: [2.7, 0, 1.75], width: 0.95, height: 0.6, color: '#ffd60a' },
    ],
    groups: [
        {
            items: [
                {
                    id: 'tuyen-sinh',
                    title: 'Tuyển sinh 2026 – 2027',
                    prop: { kind: 'megaphone', at: [2.55, 0.6, 1.75], scale: 0.95 },
                    detail: (
                        <>
                            <img
                                className={ui.image}
                                src="/banner2627.jpg"
                                alt="Tuyển sinh năm học 2026 - 2027, lớp 2 đến lớp 12. Hotline 1900 368 662"
                                width={2560}
                                height={948}
                            />
                            <p>Xem thông tin tuyển sinh:</p>
                            <div className={ui.actions}>
                                <Link href="/admission/primary" className={ui.primary}>Khối Tiểu học</Link>
                                <Link href="/admission/secondary" className={ui.primary}>Khối THCS</Link>
                                <Link href="/admission/high" className={ui.primary}>Khối THPT</Link>
                            </div>
                        </>
                    ),
                },
                {
                    id: 've-chung-toi',
                    title: 'Về chúng tôi',
                    prop: { kind: 'picture', at: [-2.05, 1.95, -3], width: 1.75, image: '/gioithieu.png', color: '#ffd60a' },
                    detail: (
                        <>
                            <img className={ui.image} src="/gioithieu.png" alt="Giáo viên và học sinh tại CMATH" width={662} height={425} />
                            <p>
                                Câu lạc bộ Toán học muôn màu (CMATH) tiền thân là lớp toán của thầy Võ Quốc Bá Cẩn. Từ những năm 2012 thầy dạy gia sư cho từng học sinh, sau đó Phụ huynh thành lập nhóm mời thầy dạy, mở rộng và mời các giáo viên khác về dạy cùng. CLB thành lập và phát triển mỗi năm, đến năm 2020, CLB đã có hơn 1000 học sinh theo học. CLB thành lập với mong muốn truyền cảm hứng Toán học cho nhiều bạn trẻ, khơi dậy tiềm năng và giúp các con làm chủ kiến thức, làm chủ tư duy cũng như tương lai của bản thân các con.
                            </p>
                            <p>
                                Tại Câu lạc bộ Toán học muôn màu, các con sẽ được tiếp cận với Toán học hiện đại ở các phân môn Số học, Hình học, Đại số, Tổ hợp, Thuật toán, Logic, Thống kê... từ đơn giản đến phức tạp, phù hợp với từng lứa tuổi từ lớp 6 đến lớp 9.
                            </p>
                            <div className={ui.actions}>
                                <Link href="/info" className={ui.primary}>Xem thêm về CMATH</Link>
                            </div>
                        </>
                    ),
                },
                {
                    id: 'thay-can',
                    title: 'Người truyền cảm hứng: thầy Võ Quốc Bá Cẩn',
                    prop: { kind: 'easel', at: [-3.4, 0, 1.3], turn: 12, scale: 0.8, image: '/Can.jpg', color: '#ff7a14' },
                    detail: (
                        <>
                            <img className={ui.image} src="/Can.jpg" alt="Thầy Võ Quốc Bá Cẩn" width={640} height={461} />
                            <blockquote className={ui.quote}>“Hãy đi theo đam mê và không ngại khó, ngại khổ”</blockquote>
                            <p>Thông điệp thầy Cẩn gửi đến các bạn trẻ</p>
                            <p className={ui.key}>Thầy Võ Quốc Bá Cẩn (sinh năm 1988) – Chủ nhiệm CLB CMATH</p>
                            <p>
                                Từ những ngày học tại trường THPT chuyên Lý Tự Trọng-Cần Thơ, thầy Cẩn đã đạt được rất nhiều giải thưởng cấp Thành phố cũng như cấp Quốc gia trong suốt 3 năm học và được tuyển thẳng vào Khoa Dược của Đại học Cần Thơ.
                            </p>
                            <p>
                                Thầy vẫn luyến tiếc: “Tôi luôn bị dày vò vì đã không kiên định với niềm đam mê toán của mình khi chọn học Dược. Vì vậy, tôi đã tự giải tỏa bằng cách tiếp tục viết các chuyên đề về BẤT ĐẲNG THỨC mà tôi đã bắt đầu từ khi còn học phổ thông”. Từ đó, thầy Cẩn tiếp tục cộng tác với các tác giả nổi tiếng như: tác giả Trần Phương, Phạm Văn Thuận, Trần Quốc Anh, Trần Nam Dũng,... để viết tiếp giấc mơ còn đang dang dở của mình. Dần dần, sách của thầy được nhiều người biết đến và xuất bản tại các nước như Mỹ, Rumani,... Chưa dừng lại ở đó, thầy tiếp tục được các trường chuyên nổi tiếng mời về dạy và dần khẳng định được chuyên môn.
                            </p>
                            <ol className={ui.steps}>
                                {milestones.map(({ year, description }) => (
                                    <li key={year}>
                                        <strong>{year}</strong>
                                        <p>{description}</p>
                                    </li>
                                ))}
                            </ol>
                            <p style={{ marginTop: 20 }}>
                                CLB CMATH được thầy Cẩn thành lập với mong muốn chia sẻ kiến thức, niềm đam mê Toán học và lan tỏa được nhiệt huyết, ước mơ của thầy đến với nhiều bạn hơn, không chỉ ở riêng Việt Nam mà còn với tất cả các bạn học sinh trên khắp Thế Giới.
                            </p>
                            <div className={ui.actions}>
                                <Link href="/info" className={ui.primary}>Xem thêm</Link>
                            </div>
                        </>
                    ),
                },
                {
                    id: 'rubik',
                    title: 'Thử sức với khối Rubik',
                    prop: { kind: 'rubik', at: [-0.75, 0.68, 1.5], scale: 0.95 },
                    detail: <RubikPlayground />,
                },
            ],
        },
        { title: 'Vì sao chọn chúng tôi', items: features },
        {
            title: 'Các khóa học',
            items: courses.map(({ grade, color, description }, i) => ({
                id: `lop-${grade}`,
                title: `Ôn luyện thi Toán lớp ${grade}`,
                prop: { kind: 'toy', model: 'digit', digit: grade, color, height: 1, at: [0 + i * 0.86, 3.42, -2.5] },
                detail: (
                    <>
                        <p>{description}</p>
                        <div className={ui.actions}>
                            <Link href="/courses" className={ui.primary}>Xem khóa học</Link>
                        </div>
                    </>
                ),
            })),
        },
    ],
}
