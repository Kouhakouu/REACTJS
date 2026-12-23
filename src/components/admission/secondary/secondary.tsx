import type { AdmissionContent } from '../admissionFloor'

export const secondaryContent: AdmissionContent = {
    path: '/admission/secondary',
    courseHref: '/courses/middle-basic',
    hero: {
        title: 'Toán THCS',
        subtitle: 'Nắm chắc nền tảng,\nbứt tốc tư duy',
        lead: 'Chương trình được thiết kế cho học sinh THCS muốn học bài bản, hiểu sâu bản chất và tiến tới những mục tiêu cao hơn như học vượt, thi chuyên hoặc thi học sinh giỏi.',
        tags: ['Theo chuyên đề', 'Tư duy logic', 'Luyện thi chọn lọc'],
    },
    overview: {
        title: 'Học bài bản để tiến xa',
        text: 'Không chỉ giải được bài, học sinh còn hiểu cách phân tích, phương pháp làm bài và cách trình bày lời giải chặt chẽ.',
        facts: [
            { term: 'Trọng tâm', value: 'THCS', note: 'Từ nền tảng đến nâng cao' },
            { term: 'Mục tiêu', value: 'Bứt tốc', note: 'Học chắc và thi tốt hơn' },
        ],
        fit: {
            title: 'Phù hợp với',
            items: [
                'Học sinh cần củng cố kiến thức',
                'Học sinh muốn học nâng cao',
                'Học sinh chuẩn bị thi chuyên / HSG',
            ],
        },
    },
    highlights: {
        title: 'Chương trình được thiết kế cho giai đoạn học quan trọng',
        text: 'THCS là giai đoạn học sinh bắt đầu chuyển từ tiếp thu cơ bản sang tư duy phân tích và tổng hợp. Vì vậy, chương trình học tập tại CMATH đảm bảo lượng kiến thức đủ chắc, đủ sâu và có định hướng rõ ràng.',
        items: [
            {
                title: 'Củng cố nền tảng THCS',
                description: 'Hệ thống lại kiến thức cốt lõi, khắc phục lỗ hổng và xây dựng kiến thức nền tảng vững chắc.',
                model: 'blocks',
                color: '#12a150',
            },
            {
                title: 'Nâng cao tư duy giải toán',
                description: 'Rèn luyện khả năng phân tích bài toán, tư duy logic và trình bày bài cẩn thận.',
                model: 'icosahedron',
                color: '#1f6bff',
            },
            {
                title: 'Hướng đến kết quả nổi bật',
                description: 'Phù hợp cho cả học sinh muốn học chắc kiến thức trên lớp và học sinh muốn thi chuyên, thi học sinh giỏi hoặc vượt trước chương trình.',
                model: 'trophy',
                color: '#ffd60a',
            },
        ],
    },
    roadmap: {
        title: 'Học theo từng bước rõ ràng',
        text: 'Mỗi học sinh sẽ có điểm xuất phát khác nhau, nhưng đều cần một lộ trình học, luyện tập hợp lí, có chiến lược và tăng tốc đúng thời điểm.',
        steps: [
            {
                title: 'Rà soát kiến thức',
                description: 'Đánh giá trình độ của học sinh dựa trên bài test đầu vào và lựa chọn lộ trình phù hợp.',
            },
            {
                title: 'Học theo chuyên đề',
                description: 'Chia nhỏ nội dung học thành các chuyên đề trọng tâm.',
            },
            {
                title: 'Luyện tập có chọn lọc',
                description: 'Bài tập được sắp xếp từ cơ bản đến nâng cao.',
            },
            {
                title: 'Tăng tốc',
                description: 'Luyện đề, tối ưu chiến lược làm bài và củng cố sự tự tin trước các kỳ thi quan trọng.',
            },
        ],
    },
    tracks: {
        title: 'Phù hợp với nhiều mục tiêu khác nhau',
        items: [
            {
                title: 'Học chắc kiến thức trên lớp',
                items: ['Bám sát chương trình THCS', 'Củng cố kiến thức trọng tâm', 'Tăng độ tự tin khi học ở trường'],
            },
            {
                title: 'Nâng cao và học vượt',
                items: [
                    'Tiếp cận bài toán khó hơn',
                    'Rèn tư duy tổng hợp và biến đổi',
                    'Phù hợp học sinh muốn học nhanh, học sâu',
                ],
            },
            {
                title: 'Ôn thi chuyên / học sinh giỏi',
                items: [
                    'Tập trung các dạng bài phân loại',
                    'Luyện kỹ năng trình bày và lập luận',
                    'Chuẩn bị cho các kỳ thi cạnh tranh cao',
                ],
            },
        ],
    },
    closing: { title: 'Sẵn sàng bước vào giai đoạn học tập bứt phá?' },
}
