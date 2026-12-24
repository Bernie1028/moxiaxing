# 墨俠行 — 第一章 楓林晚照

武俠橫向動作遊戲。three.js 真 3D 場景（黃昏秋景、茂密隨風植被、光束與景深），角色是 Blender 腳本產生的 3D 卡通渲染模型（分階明暗＋描邊）。

## 遊玩

直接雙擊 `index.html`（免安裝、免伺服器、可離線）。

| 操作 | 按鍵 |
|---|---|
| 移動（點按走、按住約 0.13 秒自動疾行） | ← → ／ A D |
| 輕功（長按跳更高） | 空白 ／ Z ／ ↑ |
| 拔刀斬（連按三段） | X ／ J ／ C |
| 暫停 ／ 音樂 ／ 畫質 | P ／ M ／ Q |

手把亦可遊玩。

**血量**：左上直式血條共 28 格。碰到小兵扣 3 格、魔王招式扣 4～8 格，受傷會被擊退並短暫無敵（前方是坑時不會被推下去）；血量歸零才失去一條命，重生時回滿。踩到竹樁扣 8 格並傳回最近站穩的地面；掉坑仍是一擊斃命。擊倒小兵有機率掉落回氣丹（小顆 +4、大顆 +10）。數值在 `js/health.js` 開頭調整。

**刀法**：連按斬可接三段，前兩刀快、收招能用跳躍取消；第三刀傷害加倍並可破盾，但揮空時收招長、不能跳開（`js/combat.js`）。按住前進方向出刀會順勢滑斬、不煞車；斬中後可立刻接招或跳開。疾行中的一刀與第三刀會把小怪擊飛，撞倒後面的敵人。3 秒內接連命中會累積連擊、加分，受傷就中斷（`js/impact.js`）。刀剛揮出就碰到攻擊算「彈刀」：火球會飛回去打魔王，墨俑會踉蹌約一秒。

**持盾墨俑**（驛站之後，3 滴血）：正面擋下前兩刀。用第三刀破盾、看準出矛彈刀，或跳到背後斬（`js/guard.js`；模型由 `npm run model:guard` 產生）。

**時辰與評等**：每條命限時 180 秒。過關依用時、銅錢收集率、受傷與失手次數評為甲／乙／丙，並在瀏覽器保存最佳分數與最快用時（`js/results.js`）。魔王戰的斬擊可以斬破震波與火球；重試魔王戰時會略過大部分登場演出。

### 手機觸控

手機、平板會自動顯示觸控按鈕（建議橫向持握）：

| 操作 | 按鈕 |
|---|---|
| 移動 | 左下 ◀ ▶：手指靠內圈是走、往外圈滑是疾行（按住後可直接滑動換方向） |
| 輕功（長按跳更高） | 躍 |
| 拔刀斬（連按三段） | 斬 |
| 暫停 ／ 音樂 ／ 畫質 | 右上 暫停 ／ 音 ／ 畫 |

標題與結算畫面輕觸任何地方即可繼續。操作模式依「最後使用的輸入」自動切換：碰觸螢幕就顯示按鈕，按實體鍵盤或手把就隱藏。預設高畫質，手機若卡頓會自動降低解析度（`src/render3d/autoscale.js`），也可按右上「畫」切換成流暢畫質。

## 修改程式

- `js/`：遊戲邏輯（一般 script）——物理、敵人、魔王饕餮、音樂音效、介面。改完直接重新整理即可。
- `src/render3d/`：3D 繪圖（ES module）——場景、光影、後製、角色造型。**改完需要重新打包**：

```bash
npm install
npm run build
```

打包結果在 `dist/render3d.js`（`index.html` 載入的就是它）。開發時可用 `npm run watch` 自動重新打包。

`npm run build` 也會依檔案內容為 `index.html` 裡的程式檔加上版本號（`?v=…`），避免瀏覽器和手機快取到舊版。只改了 `js/` 時，提交前執行 `npm run stamp` 更新版本號即可。

- `legacy-2d/`：改成 3D 之前的 2D 版本備份，同樣可雙擊 `legacy-2d/index.html` 遊玩。

### 分段景色

全關依位置分六段，天色由金黃黃昏漸變到暗紅暮色：楓林農舍、溪谷斷橋、驛站小鎮、竹海山亭、荒村古戰場、饕餮古廟（魔王場地）。

- `src/render3d/zones.js`：各段範圍、天色、光色與樹種比例。
- `src/render3d/sets/`：各段佈景。`index.js` 是擺放位置，`pieces.js` 是建築部件，`kit.js` 是組裝工具。佈景都在可玩平面後方，不影響碰撞；坑洞與魔王場地後方的佈景要染淡（`haze`），避免被當成落腳點或干擾招式判讀。
- `src/render3d/pits.js`：坑洞位置與坑後緩坡的高度（地坪、佈景、樹、溪流共用）；`chasm.js`：坑洞的立體岩壁與各坑細節（沖垮的田埂、溪谷裂口、主河谷斷崖、驛道塌方、地裂）。掉坑即死，坑內下半部要保持全黑，不放亮霧、水面或平台狀的東西；坑後也不擺底部會被坑緣切到的物件。

### 角色模型

角色由 `tools/blender/` 的腳本建模、綁骨架、做動作，輸出到 `assets/models/*.glb`，打包時內嵌進 `dist/render3d.js`（離線可玩）。只有要改模型或動作時才需要安裝 [Blender](https://www.blender.org/)（指令以 macOS 預設安裝路徑為準）：

| 角色 | 指令 | 腳本 |
|---|---|---|
| 主角 | `npm run model:hero` | `build_hero.py`、`hero_*.py` |
| 持盾墨俑 | `npm run model:guard` | `build_guard.py`、`guard_actions.py` |
| 墨魘 | `npm run model:wraith` | `build_wraith.py`、`wraith_actions.py` |
| 骷髏鴉 | `npm run model:crow` | `build_crow.py`、`crow_actions.py` |
| 饕餮 | `npm run model:taotie` | `build_taotie.py`、`taotie_*.py` |

主角的底色寫在頂點上，布、纏布、草編、皮革、麻繩、金屬等材質貼圖由 `src/render3d/chars/heroTextures.js` 繪製，五官與表情由 `heroFace.js` 繪製；只改這兩個檔案不必重新產生模型。新增材質時，`tools/blender/hero_palette.py` 的 `SURFACES` 與 `heroTextures.js` 的 `LAYERS` 順序要一致。

產生模型後要再執行 `npm run build`。墨魘、骷髏鴉、饕餮共用 `creature_kit.py`；遊戲端由 `src/render3d/chars/creature.js` 載入，動作進度跟著遊戲狀態走，改動作不會影響判定時間。

### 介面字型

介面用兩套內嵌字型（存在 `js/fonts.js`，離線也能顯示，皆為 SIL Open Font License 1.1，授權見 `licenses/`）：

- **大字用行書**（標題、章節名、暫停、勝敗、魔王名號、「躍」「斬」）：**正風毛筆**（MasaFont Medium，以青柳衡山「衡山毛筆フォント行書」為基礎補齊繁體字）。
- **小字用楷書**（分數、時辰、操作說明、小按鈕）：**霞鶩文楷 TC**，繁體字形完整、好辨識。

`js/hud.js` 的 `text()` 依字級自動選字型：14 以上用行書，以下用楷書。介面新增文字後要重新產生字型子集：先下載 [masafont](https://github.com/max32002/masafont) 的 `tw/MasaFont-Medium.ttf` 與 Google Fonts 的 `LXGWWenKaiTC-Regular.ttf`，再執行：

```bash
python3 -I tools/font/build_fonts.py 下載的/MasaFont-Medium.ttf 下載的/LXGWWenKaiTC-Regular.ttf
```
