'use client'
import React, { useEffect, useState } from 'react'
import { Spin } from 'antd'
import styles from './courseList.module.css'

interface Course {
    id: number
    title: string
    description: string
    price: number
    teacher?: { fullName: string }
}

/** Các khóa học đang mở của một danh mục */
const CourseList = ({ tag }: { tag: string }) => {
    const [courses, setCourses] = useState<Course[] | null>(null)

    useEffect(() => {
        let cancelled = false
        fetch(`${process.env.NEXT_PUBLIC_BACKEND_PORT}/public/courses?tag=${tag}`)
            .then((response) => response.json())
            .catch(() => null)
            .then((data) => {
                if (!cancelled) setCourses(Array.isArray(data) ? data : [])
            })
        return () => {
            cancelled = true
        }
    }, [tag])

    if (!courses) return <div className={styles.status}><Spin /> Đang tải...</div>
    if (!courses.length) return <p>Chưa có khóa học nào trong danh mục này</p>

    return (
        <div className={styles.courses}>
            {courses.map((course) => (
                <article key={course.id}>
                    <h2>{course.title}</h2>
                    <p>{course.description || 'Chưa có mô tả'}</p>
                    <footer>
                        <strong>{course.price === 0 ? 'Miễn phí' : `${course.price.toLocaleString('vi-VN')} ₫`}</strong>
                        {course.teacher && <span>Giáo viên: {course.teacher.fullName}</span>}
                    </footer>
                </article>
            ))}
        </div>
    )
}

export default CourseList
