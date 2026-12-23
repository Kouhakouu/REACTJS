import { createContext, MutableRefObject, useContext } from "react";
import type { Floor, FloorItem } from "./types";

interface TowerState {
    floor: Floor;
    selected: FloorItem | null;
    hoveredId: string | null;
    select: (itemId: string | null) => void;
    hover: (itemId: string | null) => void;
    /** Cho đồ vật đang chọn nảy lên một lần */
    nudge: () => void;
    /** Mục mở gần nhất, để đưa tiêu điểm bàn phím về đúng chỗ kể cả khi vừa đổi trang */
    lastItemId: MutableRefObject<string | null>;
}

export const TowerContext = createContext<TowerState | null>(null);

export const useTower = () => {
    const state = useContext(TowerContext);
    if (!state) throw new Error("useTower phải nằm trong TowerLayout");
    return state;
};
