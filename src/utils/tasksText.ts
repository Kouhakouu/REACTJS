// incorrectTasks / missingTasks là cột JSON: có thể là mảng ["b1","b2"], chuỗi JSON '["b1"]'
// hoặc chuỗi thường "b1; b2". Gọi thẳng .replace trên mảng sẽ làm sập cả bảng → luôn đi qua hàm này.
export const tasksText = (v: unknown): string => {
    if (v === null || v === undefined) return '';
    let value: unknown = v;
    if (typeof value === 'string') {
        try { value = JSON.parse(value); } catch { /* chuỗi thường */ }
    }
    const text = Array.isArray(value) ? value.map(x => String(x).trim()).filter(Boolean).join('; ') : String(value);
    return text.replace(/"/g, '').trim();
};
