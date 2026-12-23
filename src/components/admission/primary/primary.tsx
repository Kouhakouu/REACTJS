import type { AdmissionContent } from '../admissionFloor'

export const primaryContent: AdmissionContent = {
    path: '/admission/primary',
    courseHref: '/courses/primary',
    hero: {
        title: 'Toán Tiểu học',
        subtitle: 'Vững gốc, tiến bộ mỗi ngày',
        lead: 'Xây dựng nền tảng tư duy toán học chắc chắn cho học sinh tiểu học với lộ trình học rõ ràng, bài giảng dễ hiểu và hệ thống bài tập được thiết kế khoa học.',
        tags: ['Nội dung chọn lọc', 'Phù hợp nhiều trình độ', 'Học tập linh hoạt'],
    },
    overview: {
        title: 'Lộ trình học tập hiệu quả',
        text: 'Giúp học sinh nắm chắc kiến thức cơ bản, tăng sự tự tin và phát triển khả năng tư duy giải quyết vấn đề.',
        facts: [
            { term: 'Phương pháp', value: 'Học từ dễ đến khó' },
            { term: 'Mục tiêu', value: 'Nắm chắc kiến thức cốt lõi' },
        ],
        fit: {
            title: 'Học sinh nhận được gì',
            items: [
                'Nền tảng vững chắc, tự tin giải quyết bài toán',
                'Bài tập đa dạng, phát triển tư duy logic và kỹ năng giải toán',
            ],
        },
    },
    highlights: {
        title: 'Vì sao nên chọn chương trình này?',
        text: 'Nội dung được xây dựng để vừa giúp học sinh học tốt hơn, vừa tạo hứng thú trong quá trình học tập.',
        items: [
            {
                title: 'Lộ trình bài bản',
                description: 'Xây nền tảng toán tiểu học vững chắc từ cơ bản đến nâng cao, học theo từng chủ đề rõ ràng.',
                model: 'steps',
                color: '#ff7a14',
            },
            {
                title: 'Phù hợp nhiều đối tượng',
                description: 'Dành cho học sinh cần củng cố kiến thức, luyện thêm và chuẩn bị tốt cho các cấp học tiếp theo.',
                model: 'blocks',
                color: '#12a150',
            },
            {
                title: 'Giảng dạy dễ hiểu',
                description: 'Bài học được thiết kế trực quan, sinh động, giúp học sinh tiếp thu nhẹ nhàng và hiệu quả hơn.',
                model: 'book',
                color: '#1f6bff',
            },
        ],
    },
    outcomes: {
        title: 'Không chỉ học kiến thức, mà còn phát triển tư duy',
        text: 'Chương trình giúp học sinh hình thành thói quen học tập tốt, tư duy logic rõ ràng và khả năng xử lý bài toán một cách tự tin hơn.',
        items: [
            'Hệ thống kiến thức bám sát chương trình học',
            'Bài tập luyện tập đa dạng với độ khó tăng dần',
            'Phát triển tư duy logic và kỹ năng giải toán',
            'Học online linh hoạt, dễ theo dõi tiến độ',
        ],
    },
    closing: {
        title: 'Sẵn sàng bắt đầu hành trình học tập?',
        text: 'Khám phá chương trình Toán Tiểu học tại CMATH ngay hôm nay',
    },
}
