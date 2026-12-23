import React from 'react';
import Link from 'next/link';
import { CalendarOutlined, EyeOutlined } from '@ant-design/icons';
import type { NewsItem } from '@/data/newsData';
import styles from './news.module.css';

export const NewsMeta = ({ item }: { item: NewsItem }) => (
    <span className={styles.meta}>
        <span><CalendarOutlined /> {item.date}</span>
        <span><EyeOutlined /> {item.views}</span>
    </span>
);

/** Danh sách bài viết kèm ảnh, dùng ở mục "Tin tức khác" */
const NewsCards = ({ items }: { items: NewsItem[] }) => (
    <div className={styles.list}>
        {items.map((item) => (
            <Link key={item.slug} href={`/news/${item.slug}`} className={styles.item}>
                <img src={item.thumbnail} alt="" loading="lazy" />
                <div>
                    <h3>{item.title}</h3>
                    <NewsMeta item={item} />
                </div>
            </Link>
        ))}
    </div>
);

export default NewsCards;
