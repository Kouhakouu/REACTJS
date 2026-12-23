import type { Person } from '@/components/tower/People'

export const subjects = [
    {
        title: 'Toán Tiểu học',
        description: 'Các con được học từ lớp 2, từ cơ bản đến nâng cao, rèn luyện tư duy logic, khơi gợi sự sáng tạo và niềm say mê môn học, đồng thời chuẩn bị tốt cho kỳ thi vào lớp 6.',
    },
    {
        title: 'Tiếng Việt Tiểu học',
        description: 'Giúp các con phát triển kỹ năng nghe, nói, đọc, viết; hình thành tư duy ngôn ngữ; biết giao tiếp và truyền đạt cảm xúc, tư tưởng một cách chính xác, biểu cảm.',
    },
    {
        title: 'Toán THCS',
        description: 'Học sinh được tiếp cận với Số học, Hình học, Đại số, Tổ hợp, Thuật toán, Logic, Thống kê… theo lộ trình từ đơn giản đến phức tạp, phù hợp từng độ tuổi từ lớp 6 đến lớp 9.',
    },
    {
        title: 'Văn THCS',
        description: 'Định hướng chuyên sâu, nâng cao năng lực cảm thụ văn học, phát triển kỹ năng nói và viết, vững vàng kiến thức để sẵn sàng cho các kỳ thi của Sở GD Hà Nội và Bộ Giáo dục.',
    },
    {
        title: 'Toán THPT',
        description: 'Đội ngũ giáo viên của CMATH giảng dạy Toán chất lượng cao cho khối 10, 11, 12, giúp học sinh vững kiến thức trên lớp và tự tin trong các kỳ thi THPT, Đại học.',
    },
]

export const reasons = [
    {
        title: 'Triết lý giáo dục truyền cảm hứng',
        description: 'CMATH không chỉ dạy kiến thức mà còn truyền ngọn lửa học tập, giúp học sinh làm chủ tư duy, yêu việc học và xây dựng niềm vui học tập bền vững.',
    },
    {
        title: 'Chương trình được biên soạn kỹ lưỡng',
        description: 'Chương trình học do thầy Võ Quốc Bá Cẩn cùng các thầy cô trực tiếp biên soạn, cập nhật hàng năm để phù hợp với từng lứa tuổi và mục tiêu học tập.',
    },
    {
        title: 'Theo sát từng học sinh',
        description: 'CLB thường xuyên trao đổi với phụ huynh, đánh giá định kỳ, phân lớp theo năng lực và theo dõi tiến bộ của các con theo ngày, tháng, năm.',
    },
    {
        title: 'Đội ngũ giáo viên tâm huyết',
        description: 'Giáo viên tại CLB đến từ các trường uy tín tại Hà Nội, có chuyên môn tốt, nhiều năm kinh nghiệm, tận tâm và nhiệt huyết với nghề.',
    },
]

export const teachingMethods = [
    'Chương trình học được cập nhật hàng năm, phù hợp với từng độ tuổi học sinh.',
    'Giáo trình kết hợp hài hòa giữa Toán cơ bản, Toán chuyên Việt Nam và định hướng từ Singapore, Mỹ.',
    'Bài học thiết kế theo hướng tư duy chiều sâu, khuyến khích nhiều cách giải, tránh học máy móc.',
    'Hệ thống bài tập trực quan, phong phú, gợi mở để kích thích sự sáng tạo và niềm đam mê học tập.',
    'Củng cố chắc kiến thức cơ bản và nâng cao dần theo năng lực từng học sinh.',
    'Phân lớp đồng đều để tăng hiệu quả học tập và giúp mỗi học sinh phát triển đúng lộ trình.',
    'Sau mỗi buổi học, CLB gửi nhận xét và tình hình học tập cho phụ huynh.',
    'Định kỳ 2 tháng có bài kiểm tra đánh giá để điều chỉnh lớp học và tốc độ giảng dạy phù hợp.',
]

export const teachers: Person[] = [
    {
        name: 'Thầy Võ Quốc Bá Cẩn',
        image: '/images/teachers/vo-quoc-ba-can.jpg',
        facts: ['Giáo viên chuyên Toán'],
        description: 'Cựu học sinh chuyên Toán Lý Tự Trọng, Cần Thơ. Công tác tại Trường THCS Archimedes Academy. Thầy là giáo viên chủ nhiệm các lớp chuyên Toán của trường, đồng thời là tác giả và đồng tác giả của nhiều đầu sách tham khảo nổi tiếng trong nước dành cho học sinh cấp 2 và cấp 3.',
    },
    {
        name: 'Thầy Nguyễn Văn Quý',
        image: '/images/teachers/nguyen-van-quy.jpg',
        facts: ['Giáo viên chuyên Toán'],
        description: 'Thủ khoa đầu vào trường đại học Khoa học tự nhiên, Tham gia dạy đội tuyển toán của trường Archimedes Academy, Tham gia dạy đội tuyển Toán Quốc Tế (IMO), trường Thu Toán học, các đội tuyển thi HSG Quốc Gia VMO...',
    },
    {
        name: 'Thầy Nguyễn Lê Phước',
        image: '/images/teachers/nguyen-le-phuoc.jpg',
        facts: ['Giáo viên chuyên Toán'],
        description: 'Giáo viên Toán tại Trường THCS Archimedes Academy. Thầy chuyên luyện cho đội tuyển của trường và các đội tuyển thi quốc gia, đồng thời tham gia đào tạo học sinh dự thi các kỳ thi Toán quốc tế như IMC, IKMC, AMC, IGO, MYTS, AMC8,... Thầy cũng giảng dạy nhiều khóa luyện thi vào lớp 10 đạt kết quả cao.',
    },
    {
        name: 'Thầy Nguyễn Tiến Dũng',
        image: '/images/teachers/nguyen-tien-dung.jpg',
        facts: ['Giáo viên chuyên Toán'],
        description: 'Công tác tại Trường THCS Archimedes Academy. Từng đạt thủ khoa Olympic Toán sinh viên toàn quốc năm 2014, đạt giải cao tại nhiều cuộc thi VMO. Thầy là giáo viên chuyên hình, giảng dạy các lớp chuyên Toán của trường Archimedes Academy và nhiều khóa luyện thi vào lớp 10 đạt thành tích nổi bật.',
    },
    {
        name: 'Thầy Trần Đức Hiếu',
        image: '/images/teachers/tran-duc-hieu.jpg',
        facts: ['Giáo viên chuyên Toán'],
        description: 'Công tác tại Trường THCS Archimedes Academy. Từng đạt thủ khoa Olympic Toán sinh viên toàn quốc năm 2014, đạt giải cao tại nhiều cuộc thi VMO. Thầy là giáo viên chuyên hình, giảng dạy các lớp chuyên Toán của trường Archimedes Academy và nhiều khóa luyện thi vào lớp 10 đạt thành tích nổi bật.',
    },
    {
        name: 'Thầy Trần Quang Độ',
        image: '/images/teachers/tran-quang-do.jpg',
        facts: ['Giáo viên chuyên Toán'],
        description: 'Công tác tại Viện nghiên cứu cao cấp về Toán, 2 năm liên tiếp tham gia kì thi chọn đội tuyển Olympic Toán quốc tế. Tham gia giảng dạy nhiều đội tuyển Toán và TST của các trường Chuyên trên Toàn quốc',
    },
]

export const assistantHighlights = [
    {
        title: 'Là "từ điển sống" sau giờ học',
        description: 'Luôn sẵn sàng ở lại muộn hơn một chút, kiên nhẫn giảng lại từng bước giải cho đến khi các em thực sự hiểu bài.',
    },
    {
        title: 'Là cầu nối thấu hiểu',
        description: 'Với khoảng cách tuổi tác không quá lớn, các anh chị TA dễ dàng nắm bắt tâm lý, gỡ rối những "tâm tư tuổi học trò", giúp các em xua tan áp lực và thêm yêu môn Toán.',
    },
    {
        title: 'Là cánh tay đắc lực của thầy cô',
        description: 'Chăm chút từng bài tập về nhà, theo sát tiến độ của từng bạn để đảm bảo không một ai bị bỏ lại phía sau.',
    },
]

export const assistants: Person[] = [
    {
        name: 'Lê Mai Anh',
        image: '/images/assistants/le-mai-anh.jpg',
        facts: ['Cựu học sinh Chuyên Sư phạm 2022-2025', 'Giải Nhất học sinh giỏi cấp Đại học Sư phạm'],
        description: 'Mai Anh là trợ giảng nhiệt tình, luôn hỗ trợ các bạn học sinh kém ngoài giờ học và hỗ trợ các em củng cố kiến thức một cách chắc chắn, dễ hiểu.',
    },
    {
        name: 'Phạm Vũ Minh Trang',
        image: '/images/assistants/pham-vu-minh-trang.jpg',
        facts: ['Cựu học sinh Chuyên Nguyễn Trãi 2022-2025', 'Tham gia kì thi Học sinh giỏi Quốc gia năm 2025'],
        description: 'Minh Trang đặc biệt chú trọng vào việc giúp học sinh hiểu sâu bản chất bài toán, rèn kỹ năng trình bày và tư duy giải quyết vấn đề.',
    },
    {
        name: 'Nguyễn Anh Quân',
        image: '/images/assistants/nguyen-anh-quan.jpg',
        facts: ['Cựu học sinh Chuyên Lê Quý Đôn 2021-2024', 'Giải Ba Học sinh giỏi Quốc gia năm 2023'],
        description: 'Quân luôn sẵn sàng đồng hành cùng các em trong việc luyện đề, giải thích cặn kẽ từng bước và giúp các bạn xây dựng nền tảng toán học vững chắc.',
    },
    {
        name: 'Đỗ Lý Minh Hải',
        image: '/images/assistants/do-ly-minh-hai.jpg',
        facts: ['Cựu học sinh Chuyên Khoa học Tự nhiên 2018-2021', 'Tham gia kì thi chọn học sinh giỏi đội tuyển KHTN năm 2019'],
        description: 'Lâm tận tâm trong việc hướng dẫn các em nắm chắc phương pháp giải, phát triển tư duy logic và tự tin với mọi dạng bài tập.',
    },
]
