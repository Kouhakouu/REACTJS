import type { AdmissionContent } from '../admissionFloor'

export const highContent: AdmissionContent = {
    path: '/admission/high',
    courseHref: '/courses',
    hero: {
        title: 'Toán THPT',
        subtitle: 'Học bản lĩnh,\nthi hiệu quả',
        lead: 'Chương trình dành cho học sinh THPT muốn học một cách nghiêm túc, có chiều sâu và định hướng rõ ràng cho các kỳ thi quan trọng như thi đại học.',
    },
    overview: {
        title: 'Học nghiêm túc cho giai đoạn quyết định',
        text: 'Ở bậc THPT, hiệu quả không đến từ việc học nhiều hơn một cách dàn trải, mà đến từ việc học đúng trọng tâm, đúng chiến lược và đủ bền bỉ.',
        facts: [
            { term: 'Trọng tâm', value: 'THPT', note: 'Kiến thức và chiến lược' },
            { term: 'Mục tiêu', value: 'Hiệu quả', note: 'Học chắc và thi tốt' },
        ],
        fit: {
            title: 'Phù hợp với',
            items: [
                'Học sinh muốn nâng điểm rõ rệt',
                'Học sinh cần lộ trình học bài bản',
                'Học sinh hướng đến các mục tiêu cao hơn',
            ],
        },
    },
    principles: [
        {
            title: 'Học có định hướng',
            description: 'Xác định mục tiêu ngay từ đầu để lộ trình học có trọng tâm và hiệu quả.',
            model: 'steps',
            color: '#ff7a14',
        },
        {
            title: 'Học có chiều sâu',
            description: 'Không dừng ở việc giải được bài, mà hiểu được bản chất và phương pháp làm bài.',
            model: 'blocks',
            color: '#12a150',
        },
        {
            title: 'Học để đạt kết quả',
            description: 'Rèn luyện chiến lược làm bài cụ thể để vào phòng thi một cách tự tin, vững vàng nhất.',
            model: 'trophy',
            color: '#ffd60a',
        },
    ],
    highlights: {
        title: 'Chương trình được thiết kế dành cho giai đoạn học tập quan trọng nhất',
        text: 'Chương trình THPT cần vừa giữ được sự chắc chắn của kiến thức nền, vừa phát triển khả năng xử lý các dạng toán nâng cao trong bối cảnh thi cử.',
        items: [
            {
                title: 'Kiến thức chuẩn hóa',
                description: 'Hệ thống lại kiến thức THPT theo các mạch nội dung quan trọng, bảo đảm học sinh học chắc và không hổng nền tảng.',
                model: 'book',
                color: '#e0202f',
            },
            {
                title: 'Tư duy phân tích',
                description: 'Rèn luyện năng lực nhìn cấu trúc bài toán, chọn hướng giải phù hợp và tối ưu hóa quá trình xử lý.',
                model: 'icosahedron',
                color: '#1f6bff',
            },
            {
                title: 'Hiệu suất phòng thi',
                description: 'Luyện đề có chiến lược, kiểm soát thời gian và duy trì độ chính xác trong các bài kiểm tra quan trọng.',
                model: 'target',
                color: '#ff7a14',
            },
        ],
    },
    roadmap: {
        title: 'Đi từng bước nhỏ, chậm và chắc',
        text: 'Lộ trình không chỉ để học sinh biết mình đang học gì, mà còn để duy trì sự tiến bộ có cấu trúc và tránh việc học dàn trải, thiếu định hướng.',
        steps: [
            {
                title: 'Đánh giá học lực và mục tiêu',
                description: 'Xác định điểm mạnh, lỗ hổng kiến thức và đích đến cụ thể để xây dựng lộ trình học sát nhu cầu thực tế.',
            },
            {
                title: 'Học theo chuyên đề trọng yếu',
                description: 'Tập trung vào các phần kiến thức có vai trò nền tảng và xuất hiện nhiều trong bài kiểm tra, bài thi.',
            },
            {
                title: 'Luyện tập và nâng độ khó',
                description: 'Đi từ mức cơ bản đến nâng cao, giúp học sinh vừa chắc nền, vừa tăng được năng lực xử lý các bài toán khó.',
            },
            {
                title: 'Luyện đề và tối ưu chiến lược',
                description: 'Hoàn thiện bản lĩnh làm bài thông qua luyện đề định kỳ, quản lý thời gian và sửa lỗi có hệ thống.',
            },
        ],
    },
    tracks: {
        title: 'Không phải mọi học sinh đều cần cùng một lộ trình',
        items: [
            {
                title: 'Học vững để duy trì điểm số cao',
                items: [
                    'Củng cố toàn bộ phần kiến thức cốt lõi',
                    'Tăng độ chắc ở các chuyên đề trọng tâm',
                    'Ổn định kết quả học tập trên lớp',
                ],
            },
            {
                title: 'Tăng tốc để thi tốt hơn',
                items: [
                    'Luyện các dạng bài có tính phân loại',
                    'Rèn chiến lược xử lý đề hiệu quả',
                    'Cải thiện tốc độ và độ chính xác',
                ],
            },
            {
                title: 'Chuẩn bị cho mục tiêu cao hơn',
                items: [
                    'Phù hợp học sinh muốn bứt phá mạnh',
                    'Tăng chiều sâu tư duy và trình bày',
                    'Hướng đến những môi trường cạnh tranh',
                ],
            },
        ],
    },
    outcomes: {
        title: 'Kết quả hướng đến',
        text: 'Mục tiêu của chương trình không chỉ là hoàn thành bài học, mà là tạo ra sự chuyển biến rõ ràng về mức độ hiểu, năng lực làm bài và sự tự tin của học sinh.',
        items: [
            'Nắm chắc kiến thức quan trọng của chương trình THPT',
            'Tăng năng lực xử lý bài toán ở mức độ phân loại',
            'Hình thành tư duy học tập chặt chẽ và ổn định hơn',
            'Chuẩn bị tốt cho các kỳ thi và mục tiêu tuyển sinh',
        ],
    },
    closing: { title: 'Sẵn sàng bước vào giai đoạn học tập quan trọng?' },
}
