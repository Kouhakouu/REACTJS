import { achievementFloor } from "@/components/achievement/achievementFloor";
import { createAdmissionFloor } from "@/components/admission/admissionFloor";
import { highContent } from "@/components/admission/high/high";
import { primaryContent } from "@/components/admission/primary/primary";
import { secondaryContent } from "@/components/admission/secondary/secondary";
import { memberFloor } from "@/components/auth/memberFloor";
import { contactFloor } from "@/components/contact/contactFloor";
import { coursesFloor } from "@/components/courses/coursesFloor";
import { homeFloor } from "@/components/homepage/homeFloor";
import { infoFloor } from "@/components/info/infoFloor";
import { newsFloor } from "@/components/news/newsFloor";
import type { Floor } from "../types";

/** Từ tầng 1 lên trên, cùng thứ tự với menu */
export const floors: Floor[] = [
    homeFloor,
    infoFloor,
    achievementFloor,
    coursesFloor,
    createAdmissionFloor(primaryContent),
    createAdmissionFloor(secondaryContent),
    createAdmissionFloor(highContent),
    newsFloor,
    contactFloor,
    memberFloor,
];

export const itemsOf = (floor: Floor) => floor.groups.flatMap((group) => group.items);

/** Tầng ứng với đường dẫn, kèm mục mở sẵn nếu đường dẫn trỏ thẳng tới một mục */
export const findFloor = (pathname: string): { index: number; itemId: string | null } => {
    const index = floors.findIndex((floor) => pathname === floor.path || pathname.startsWith(`${floor.path}/`));
    if (index < 0) return { index: 0, itemId: null };
    return { index, itemId: itemsOf(floors[index]).find((item) => item.href === pathname)?.id ?? null };
};
