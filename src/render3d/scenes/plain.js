// ===== 預設景色：關卡沒有指定景色時使用。只有天色、楓松與草地，適合先試玩關卡再做佈景 =====
export default {
  zones: [{ name: '原野', from: 0, to: Infinity, maple: 0.6, pine: 0.5, bare: 0, leaves: [1, 2, 3], ground: '#ffffff', hills: ['#a8583a', '#b87a40', '#bc9448', '#94503a', '#7a6a3a'] }],
  moods: [
    { x: 0, sky: ['#4a4f8e', '#8a7ab8', '#e8a090', '#f6b070', '#ffd090'], fog: '#e8b890', hemi: '#9a90c8', bounce: '#8a6a42', hemiI: 1.1, sun: '#ffb070', sunI: 2.5, rim: '#ff9a5a', disc: '#fff4d8', backdrop: '#ffffff', lantern: 0.35 },
  ],
  sets: [],
  chasms: [],
  fields: [],
  groves: [],
  stream: null,
};
