'use client'
import React, { CSSProperties, useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowLeftOutlined, RightOutlined } from "@ant-design/icons";
import { useTower } from "./context";
import styles from "./tower.module.css";

const ACCENTS = ["#ff6b73", "#ff9a3d", "#ffd60a", "#5fe08f", "#7cc4ff"];

/** Nội dung của trang: danh sách các mục, hoặc chi tiết của mục đang chọn */
const FloorPanel = () => {
    const { floor, selected, hoveredId, select, hover, lastItemId } = useTower();
    const panelRef = useRef<HTMLElement>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);

    // Mở mục thì đưa tiêu điểm vào tiêu đề của mục, đóng lại thì trả về đúng dòng vừa bấm
    useEffect(() => {
        const id = selected?.id ?? null;
        const last = lastItemId.current;
        if (id === last) return;
        lastItemId.current = id;
        const panel = panelRef.current;
        if (id) {
            panel?.scrollTo({ top: 0 });
            headingRef.current?.focus({ preventScroll: true });
        } else {
            panel?.querySelector<HTMLElement>(`[data-item="${last}"]`)?.focus();
        }
    }, [selected, lastItemId]);

    if (selected) {
        return (
            <section ref={panelRef} className={styles.panel}>
                <article key={selected.id} className={styles.detail}>
                    {selected.href ? (
                        <Link href={floor.path} className={styles.back}><ArrowLeftOutlined /> {floor.name}</Link>
                    ) : (
                        <button type="button" className={styles.back} onClick={() => select(null)}>
                            <ArrowLeftOutlined /> {floor.name}
                        </button>
                    )}
                    <h1 ref={headingRef} tabIndex={-1}>{selected.title}</h1>
                    {selected.detail}
                </article>
            </section>
        );
    }

    let order = 0;
    return (
        <section ref={panelRef} className={styles.panel}>
            <div className={styles.overview}>
                <h1>{floor.headline}</h1>
                {floor.tags && (
                    <ul className={styles.tags}>
                        {floor.tags.map((tag) => <li key={tag}>{tag}</li>)}
                    </ul>
                )}
                {floor.lead && <p className={styles.lead}>{floor.lead}</p>}
                {floor.actions && <div className={styles.actions}>{floor.actions}</div>}
                {floor.groups.map((group, groupIndex) => (
                    <div key={group.title ?? groupIndex} className={styles.group}>
                        {group.title && <h2>{group.title}</h2>}
                        {group.text && <p>{group.text}</p>}
                        <ol>
                            {group.items.map((item) => {
                                const index = order++;
                                const row = {
                                    className: styles.row,
                                    "data-item": item.id,
                                    "data-active": item.id === hoveredId || undefined,
                                    onPointerEnter: () => hover(item.id),
                                    onPointerLeave: () => hover(null),
                                };
                                const content = (
                                    <>
                                        <span>{String(index + 1).padStart(2, "0")}</span>
                                        <strong>{item.title}</strong>
                                        <RightOutlined />
                                    </>
                                );
                                return (
                                    <li key={item.id} style={{ "--order": index, "--accent": ACCENTS[index % ACCENTS.length] } as CSSProperties}>
                                        {item.href
                                            ? <Link href={item.href} {...row}>{content}</Link>
                                            : <button type="button" onClick={() => select(item.id)} {...row}>{content}</button>}
                                    </li>
                                );
                            })}
                        </ol>
                    </div>
                ))}
            </div>
        </section>
    );
};

export default FloorPanel;
