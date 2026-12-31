// 이 기기에만 저장하는 값
const P = 'todohub:', mem = {};
export const store = {
  get(k, d = null) { try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* 저장 공간을 못 쓰면 이번 실행에만 유지 */ } },
  del(k) { delete mem[k]; try { localStorage.removeItem(P + k); } catch { /* 무시 */ } },
};
