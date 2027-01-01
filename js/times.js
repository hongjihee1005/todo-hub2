// 시각 계산
const pad = n => String(n).padStart(2, '0');
export const toMin = t => +t.slice(0, 2) * 60 + +t.slice(3), toTime = n => `${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
export const long = n => [n >= 60 && `${Math.floor(n / 60)}시간`, n % 60 && `${n % 60}분`].filter(Boolean).join(' ');
export const lengthOf = (t, e) => t && e > t ? toMin(e) - toMin(t) : 0;
export const addTo = (t, n) => toMin(t) + n < 1440 ? toTime(toMin(t) + n) : '';
// 고를 수 있는 길이. 시계로 맞춘 25분 같은 길이도 함께 보이고, 자정을 넘기는 것은 뺀다
export const lengths = (t, e) => [...new Set([10, 15, 20, 30, 40, 50, 60, 80, 90, 120, 180, ...(lengthOf(t, e) ? [lengthOf(t, e)] : [])])].sort((a, b) => a - b).filter(n => !t || addTo(t, n));
