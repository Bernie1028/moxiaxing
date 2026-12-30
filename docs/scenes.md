# 景色資料寫法

一關的 3D 景色（天色、樹種、建築、坑洞細節、溪流）是 `src/render3d/scenes/` 裡的一份資料。地形、方塊、擺設則直接由關卡資料產生，不必重寫。

## 新增一份景色

1. 新增 `src/render3d/scenes/ch2/index.js`，`export default { ... }`。可以從 [plain.js](../src/render3d/scenes/plain.js) 複製，完整範例看 [ch1](../src/render3d/scenes/ch1/index.js)。
2. 在 `src/render3d/scenes/index.js` 的 `SCENES` 登錄名稱。
3. 關卡資料寫上 `scene: 'ch2'`。
4. 執行 `npm run build`，再執行 `npm run test:stage`。

## 欄位

座標 `x` 是格，與關卡資料相同；`z` 越小越遠，可玩平面在 0。

| 欄位 | 說明 |
|---|---|
| `zones` | 由左到右的分段：`from`、`to` 範圍；`maple`、`pine`、`bare` 楓樹、松樹、枯樹的密度（0～1）；`leaves` 樹葉顏色編號（`vegetation.js` 的 `AUTUMN`）；`ground` 地面與草的染色；`hills` 遠處山坡樹叢的顏色 |
| `moods` | 天色關鍵點：鏡頭走到 `x` 時的天空（`sky` 由天頂到地平線五色）、霧、光色與強度、燈籠亮度，兩點之間漸變。只寫一個就是整關同一種天色 |
| `sets` | 建築與殘骸：位置 `x`、`z`、轉向 `ry`、大小 `s`、佔地半寬 `half`（樹會避開）、`light` 燈光、`haze` 染淡；`build` 用 `sets/pieces.js` 的部件組裝 |
| `chasms` | 由左到右各個坑的岩壁：`rim`、`rock` 顏色、`strata` 岩層、`build` 專屬細節。數量不足時沿用最後一個，空陣列則用一般土石 |
| `fields` | 遠處成片長草：`x`、`w` 寬、`z`、`color` |
| `groves` | 茂密竹林的範圍：`from`、`to`、`clumps` 叢數 |
| `stream` | 溪流：河道位置 `x`、`width`，以及落入坑洞的位置 `fall: { x, half }`；沒有溪流寫 `null` |

## 擺放規則

- 佈景比可玩平面遠，畫面上會往鏡頭中心靠；坑洞附近的物件，起跳前與落地後都要看一次。
- 坑後不放底部會被坑緣切到的東西；平台路線後方不放直柱、平頂或與平台同色的物件。
- 坑洞與魔王場地後方的佈景要染淡（`haze`），避免被當成落腳點或干擾招式判讀。
- 坑內下半部保持全黑，不放亮霧、水面或平台狀的東西。

## 換關時發生什麼事

`src/render3d/stage.js` 管理一關的所有固定景物。關卡 `id` 改變時，舊的整組釋放再建新的；同一關重新開始則沿用，不重建。新增的景物只要加進傳入的 `group`，就會一起被釋放；要跨關共用的材質或貼圖，標上 `userData.shared = true`。

各模組不直接讀取關卡或彼此的位置，地面高度、坑洞、溪流、所在段落一律問 `land`（`src/render3d/land.js`）。
