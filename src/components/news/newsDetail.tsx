import React from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import ui from '@/components/tower/tower.module.css';
import { newsData, NewsItem } from '@/data/newsData';
import NewsCards, { NewsMeta } from './newsCards';
import styles from './news.module.css';

// Bảng kết quả kèm danh sách vài trăm học sinh, chỉ tải khi mở đúng bài
const ExamResultsTable = dynamic(() => import('./examResultsTable'));

/** Nội dung một bài viết, hiện trong cột thông tin của tầng Tin tức */
const NewsArticle = ({ item }: { item: NewsItem }) => {
    const otherNews = newsData.filter(({ slug }) => slug !== item.slug);

    return (
        <div className={styles.article}>
            <NewsMeta item={item} />
            <img className={`${ui.image} ${styles.cover}`} src={item.thumbnail} alt="" />
            {item.content.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {item.hasExamResultsTable && (
                <div className={styles.table}>
                    <ExamResultsTable />
                </div>
            )}
            {otherNews.length > 0 && (
                <>
                    <h2>Tin tức khác</h2>
                    <NewsCards items={otherNews} />
                </>
            )}
        </div>
    );
};

export const ArticleNotFound = () => (
    <section className={ui.panel}>
        <h1>Không tìm thấy bài viết</h1>
        <div className={ui.actions}>
            <Link href="/news" className={ui.primary}>Quay lại trang Tin tức</Link>
        </div>
    </section>
);

export default NewsArticle;
