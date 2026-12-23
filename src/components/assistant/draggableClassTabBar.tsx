'use client'

import { cloneElement, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import type { TabsProps } from 'antd';

type RenderTabBar = NonNullable<TabsProps['renderTabBar']>;

interface Props {
    tabBarProps: Parameters<RenderTabBar>[0];
    DefaultTabBar: Parameters<RenderTabBar>[1];
    onMove: (fromKey: string, toKey: string) => void;
}

export const TAB_PADDING = 16;

// Thanh tab cho phép kéo thả tên lớp để đổi vị trí
const DraggableClassTabBar = ({ tabBarProps, DefaultTabBar, onMove }: Props) => {
    const [draggingKey, setDraggingKey] = useState<string | null>(null);
    // Ref để onDragOver/onDrop đọc được ngay, không phải đợi render lại sau onDragStart
    const draggingRef = useRef<string | null>(null);
    // side: cạnh hiện vạch xanh, là nơi tab sẽ nằm sau khi thả
    const [target, setTarget] = useState<{ key: string; side: 'left' | 'right' } | null>(null);

    const reset = () => {
        draggingRef.current = null;
        setDraggingKey(null);
        setTarget(null);
    };

    return (
        <DefaultTabBar {...tabBarProps}>
            {(node) => {
                const key = String(node.key);
                const side = target?.key === key ? target.side : null;
                return cloneElement(node, {
                    draggable: true,
                    title: 'Kéo thả để đổi vị trí lớp',
                    style: {
                        ...node.props.style,
                        // Dùng padding thay margin để giữa các tab không có khoảng trống không nhận thả
                        margin: 0,
                        paddingInline: TAB_PADDING,
                        opacity: draggingKey === key ? 0.4 : undefined,
                        boxShadow: side ? `${side === 'left' ? -3 : 3}px 0 0 #1677ff` : undefined,
                    },
                    onDragStart: (e: DragEvent) => {
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', key); // Firefox cần có dữ liệu mới cho kéo
                        draggingRef.current = key;
                        setDraggingKey(key);
                    },
                    // Phải nhận cả dragenter, nếu không thả nhanh ngay khi vừa vào tab sẽ bị bỏ qua
                    onDragEnter: (e: DragEvent) => {
                        if (draggingRef.current !== null) e.preventDefault();
                    },
                    onDragOver: (e: DragEvent) => {
                        const dragging = draggingRef.current;
                        if (dragging === null) return;
                        e.preventDefault();
                        if (key === dragging) {
                            if (target) setTarget(null);
                        } else if (target?.key !== key) {
                            const tabs = Array.from(e.currentTarget.parentElement?.children ?? []);
                            const from = tabs.findIndex(el => el.getAttribute('data-node-key') === dragging);
                            setTarget({ key, side: from < tabs.indexOf(e.currentTarget) ? 'right' : 'left' });
                        }
                    },
                    onDrop: (e: DragEvent) => {
                        const dragging = draggingRef.current;
                        if (dragging === null) return;
                        e.preventDefault();
                        if (key !== dragging) onMove(dragging, key);
                        reset();
                    },
                    onDragEnd: reset,
                });
            }}
        </DefaultTabBar>
    );
};

export default DraggableClassTabBar;
