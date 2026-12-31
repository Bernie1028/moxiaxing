# 景色資料寫法

一關的 3D 景色（天色、樹種、建築、坑洞細節、溪流）是 `src/render3d/scenes/` 裡的一份資料。地形、方塊、擺設則直接由關卡資料產生，不必重寫。

## 新增一份景色

1. 新增 `src/render3d/scenes/ch5/index.js`，`export default { ... }`。可以從 [plain.js](../src/render3d/scenes/plain.js) 複製，完整範例看 [ch1](../src/render3d/scenes/ch1/index.js)。
2. 在 `src/render3d/scenes/index.js` 的 `SCENES` 登錄名稱。
3. 關卡資料寫上 `scene: 'ch5'`。
4. 執行 `npm run build`，再執行 `npm run test:stage`。

## 欄位

座標 `x` 是格，與關卡資料相同；`z` 越小越遠，可玩平面在 0。

| 欄位 | 說明 |
|---|---|
| `zones` | 由左到右的分段：`from`、`to` 範圍；`maple`、`pine`、`bare` 楓樹、松樹、枯樹的密度（0～1）；`leaves` 樹葉顏色編號（`vegetation.js` 的 `AUTUMN`）；`ground` 地面與草的染色；`hills` 遠處山坡樹叢的顏色 |
| `moods` | 天色關鍵點：鏡頭走到 `x` 時的天空（`sky` 由天頂到地平線五色）、霧、光色與強度、燈籠亮度，兩點之間漸變。只寫一個就是整關同一種天色 |
| `dawn` | 日出後的天色，寫法和 `moods` 的一個點相同；敲響最後一鐘（`G.goalLit`）後約 4 秒漸變過去（可省略） |
| `sets` | 建築與殘骸：位置 `x`、`z`、轉向 `ry`、大小 `s`、佔地半寬 `half`（樹會避開）、`light` 燈光、`haze` 染淡；`build` 用 `sets/pieces.js` 的部件組裝 |
| `chasms` | 由左到右各個坑的岩壁：`rim`、`rock` 顏色、`strata` 岩層、`build` 專屬細節。數量不足時沿用最後一個，空陣列則用一般土石 |
| `fields` | 遠處成片長草：`x`、`w` 寬、`z`、`color` |
| `groves` | 茂密竹林的範圍：`from`、`to`、`clumps` 叢數 |
| `stream` | 溪流：河道位置 `x`、`width`，以及落入坑洞的位置 `fall: { x, half }`；沒有溪流寫 `null` |

### 需要時才寫的欄位

不寫就沿用第一章的做法（夕陽秋景、土坡、深淵、劍塚）。完整範例看 [ch2](../src/render3d/scenes/ch2/index.js)。

| 欄位 | 說明 |
|---|---|
| `tone` | 整體色調：`fog: [近, 遠]`、`rim` 與 `heroRim` 輪廓光顏色、`rimStrength` 與 `heroRimStrength` 輪廓光強度（夜景要調高，深色人物才看得清楚）、`ambient: { color, intensity }` 環境光、`grade` 調色（`low` 暗部、`high` 亮部、`saturation` 飽和度增減） |
| `water` | `true` 時不畫坑壁與深淵：坑裡是水面（自己在 `flora`、`backdrop` 或 `extras` 裡建），或像第三章是自己蓋的地窖 |
| `decks` | 由景色自己蓋平台的範圍：`from`、`to`（格）。這些地方不畫土坡，**要自己蓋出頂面 y=3 的地面** |
| `soil` | 土坡染色：`grass`、`dry`、`earth`、`face`（可用大於 1 的 `THREE.Color`）、`wall`（回傳正面貼圖的函式，可省略）、`mist: true`（崖底淡進雲海，數值由景色寫進 `seaMist.js` 的 `mistUniforms`），以及崖邊草簾 `fringe: { base, light, dark, edge }` |
| `ownBlocks` | `true` 時石磚 `B` 與木板 `=` 由景色在 `extras` 裡自己畫（第三章的糧袋與橫樑），位置讀 `level.grid`，頂面高度要和圖塊一致 |
| `platform` | 取代祥雲的移動平台 `(寬幾格)`，回傳 3D 物件，原點在板面中央上緣 |
| `drift` | `(tx) => 位移`：那一格的燈與驛站旗目前要左右移多遠（第二章離岸時用） |
| `backdrop` | 取代天空、遠山、霧的函式 `(group, land, level)`，回傳每格更新用的函式 |
| `flora` | 取代樹木與草叢的函式 `(group, land, look)` |
| `extras` | 額外景物的函式清單，每個 `(group, land, level)` 回傳 `{ update?(t), lights? }` |
| `goal` | 取代劍塚的終點 `(p, lights)`，回傳 `{ group, update(t) }`；`G.goalLit` 為真時要亮起來 |
| `warmLamps` | `true` 時燈籠改成暖黃色，紅色留給危險與能斬的繩索 |
| `sets[].y` | 建築的地坪高度，不寫就貼著地面 |

## 火與墨

- **火**：`src/render3d/fire.js` 的 `createFire({ w, h, sparks, smoke, flat })`，`w`、`h` 是火的寬高（格）。把回傳的 `group` 放到火底的位置，每格呼叫 `update(t, power)`（`power` 0～1 是火勢）。形狀由著色器即時算出，不用貼圖；小火苗用 `flat: true` 只畫一層。火旁邊的燈光亮度乘上 `flicker(t, seed)`，會跟著不規則跳動。
- **墨**：`src/render3d/ink.js` 的 `inkMaterial()` 與 `inkSurface()`，墨牆與墨潮共用；`update(t, burn)` 的 `burn` 0～1 是燒開的程度。
- **墨的肢體**：擋路的墨牆畫成垂下的巨手（`inkHand.js`），墨潮伸出的手在 `tideHands.js`、霧與碎屑在 `tideMist.js`、共用的臉在 `inkFace.js`。都只是畫面，擋路與傷害的範圍看 `js/lamps.js`、`js/tide.js`。

## 前後景的銜接

自己做背景的景色（`backdrop`）要顧到這幾點，不然後面會像貼上去的布景：

- **地面盡頭要化進霧裡**：地坪鋪到 `tone.fog` 的遠端之外，並立一面和 `mood.fog` 同色的霧牆；天空貼圖固定在畫面上，地平線露出的是中段的顏色，不是最底下那一格。
- **越遠越淡**：中景用 `haze` 依深度往霧色靠，遠山也混霧色，最亮、對比最強的留給遊玩的那一層。
- **同一片地面**：走道後緣接著緩坡往下（第三章的 `yardY(z)`），所有中景物件的高度都由它決定，接縫用草與殘雪壓住。
- **最前方的暗影**頂端要低於走道，不擋角色。
- **遠山要有體積**：平面貼圖怎麼畫都像紙板；第三章的雪嶺是真的有起伏的網格，前後幾重互相遮擋，光從同一側打來，山谷積霧。

第三章的做法在 `scenes/ch3/yard.js`（院子）、`skyline.js`（天空與霧）、`peaks.js`（雪嶺，可傳參數沿用）；第四章的雪坡、雲海與雲霧粒子在 `scenes/ch4/` 的 `slope.js`、`sea.js`、`puffs.js`。

## 擺放規則

- 佈景比可玩平面遠，畫面上會往鏡頭中心靠；坑洞附近的物件，起跳前與落地後都要看一次。
- 坑後不放底部會被坑緣切到的東西；平台路線後方不放直柱、平頂或與平台同色的物件。
- 坑洞與魔王場地後方的佈景要染淡（`haze`），避免被當成落腳點或干擾招式判讀。
- 坑內下半部保持全黑，不放亮霧、水面或平台狀的東西。

## 換關時發生什麼事

`src/render3d/stage.js` 管理一關的所有固定景物。關卡 `id` 改變時，舊的整組釋放再建新的；同一關重新開始則沿用，不重建。新增的景物只要加進傳入的 `group`，就會一起被釋放；要跨關共用的材質或貼圖，標上 `userData.shared = true`。

各模組不直接讀取關卡或彼此的位置，地面高度、坑洞、溪流、所在段落一律問 `land`（`src/render3d/land.js`）。
