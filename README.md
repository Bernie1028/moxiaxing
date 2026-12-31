# 墨俠行

水墨武俠橫向動作遊戲，共四章：楓林晚照、寒江夜渡、空倉燈火、雪嶺曉鐘。three.js 真 3D 場景（隨風植被、光束與景深），角色是 Blender 腳本產生的 3D 卡通渲染模型（分階明暗＋描邊）。

## 遊玩

線上玩：<https://bernie1028.github.io/moxiaxing/>。或下載後直接雙擊 `index.html`（免安裝、免伺服器、可離線）。

| 操作 | 按鍵 |
|---|---|
| 移動（點按走、按住約 0.13 秒自動疾行） | ← → ／ A D |
| 輕功（長按跳更高） | 空白 ／ Z ／ ↑ |
| 拔刀斬（連按三段） | X ／ J ／ C |
| 暫停 ／ 音樂 ／ 畫質 | P ／ M ／ Q |

手把亦可遊玩：下、右鍵跳，左鍵斬，Start 暫停。

**血量**：左上一筆墨跡就是血條，共 28 格。碰到小兵扣 3 格、魔王招式扣 4～8 格，受傷會被擊退並短暫無敵（前方是坑時不會被推下去）；血量歸零才失去一條命，重生時回滿。踩到竹樁扣 8 格並傳回最近站穩的地面；掉坑仍是一擊斃命。擊倒小兵有機率掉落回氣丹（小顆 +4、大顆 +10）。數值在 `js/health.js` 開頭調整。

**刀法**：連按斬可接三段，前兩刀快、收招能用跳躍取消；第三刀傷害加倍並可破盾，但揮空時收招長、不能跳開（`js/combat.js`）。按住前進方向出刀會順勢滑斬、不煞車；斬中後可立刻接招或跳開。疾行中的一刀與第三刀會把小怪擊飛，撞倒後面的敵人。3 秒內接連命中會累積連擊、加分，受傷就中斷（`js/impact.js`）。刀剛揮出就碰到攻擊算「彈刀」：火球會飛回去打魔王，墨俑會踉蹌約一秒。

**章節與存檔**：過了一章就解鎖下一章，過關後按繼續直接進入。解鎖第二章後，標題畫面會顯示目前章節，用左右鍵或點畫面兩側換章（`js/chapters.js`）。進行到哪一章與各章紀錄存在瀏覽器裡（`js/save.js`），重新開啟會停在上次的章節；只存章節，不存一章中途的位置。

**打擊回饋**：命中停頓、慢動作、畫面震動、鏡頭推近與手機震動都列在 `js/feel.js` 的 `FEEL`，調手感改這張表；新招式或新敵人用 `feel(FEEL.名稱)` 觸發。

**絕技**（`js/arts.js`，數值都在開頭；都用「斬」觸發，忘了可在暫停畫面看）：

- **衝刺斬**：疾行中、前方不遠有敵人時按斬，穿過敵人並斬傷，衝刺中不會受傷；盾牌擋不住，穿過後正好在背後。會停在坑邊。飛行物逼近或墨俑正要出矛時改出普通斬，保留彈刀的機會。
- **反擊**：彈刀成功後約 1.7 秒內，下一刀自動變成反擊，傷害 4，一刀就能擊倒墨俑。
- **墨斬**：命中與彈刀會累積墨氣，連擊越長累積越快。滿了刀會泛金光（手機的「斬」也轉金色），按住斬約 0.3 秒放一次大範圍斬擊，傷害 5，並清掉飛行物。失去一條命時墨氣歸零。

**持盾墨俑**（驛站之後，3 滴血）：正面擋下前兩刀。用第三刀破盾、看準出矛彈刀，或衝刺、跳到背後斬（`js/guard.js`；模型由 `npm run model:guard` 產生）。

**成群的敵人**（`js/pack.js`）：墨魘三、五隻一起追上來，輪流撲擊；出手前會舉爪、雙眼發亮。**厲魘**是大一號的墨魘，一套三刀斬倒，爪擊可以彈刀；用重擊斬倒會飛出去撞倒同伴（數值在 `js/guard.js` 的 `BRUTE`）。

**圍攻戰**（`js/ambush.js`）：走進特定場地時前後會被符咒封住，敵人一波波從墨裡爬出，全部擊倒才放行，並掉一顆大回氣丹。清過的不會再觸發；中途失手則重打該場。第一章有三處：小高台、驛站、荒村；其他章也各有安排。

**第二章「寒江夜渡」**：第一章過關後解鎖。新增可以斬斷的繩索（`js/ropes.js`：吊橋、懸木、船纜、敵船鉤索）與會放箭的墨弩手（`js/archer.js`，抓準時機可以把箭斬回去）。月夜江景、渡船與敵船在 `src/render3d/scenes/ch2/`，弩手模型用 `npm run model:archer` 產生。

**第三章「空倉燈火」**：第二章過關後解鎖。斬斷吊燈燒開墨牆、燒倒敵人（`js/lamps.js`），後半段被墨潮追逐（`js/tide.js`）。官倉的佈景在 `src/render3d/scenes/ch3/`，火與墨是即時運算的著色器（`src/render3d/fire.js`、`ink.js`）。

**第四章「雪嶺曉鐘」**：第三章過關後解鎖。一路往上爬 38 格，斬鐘震落冰簾與飛獸（`js/bells.js`），乘上升風、躲雪球與會垮的雪簷（`js/mountain.js`），最後對上會飛的窮奇（`js/bosses/qiongqi.js`，招式特效在同資料夾的 `qiongqiFx.js`；模型由 `npm run model:qiongqi` 產生）。月夜雪嶺與雲海在 `src/render3d/scenes/ch4/`，敲響最後一鐘後日出。

**劇情演出**（`js/story.js`）：主角把四十個被墨塗掉的名字送回雪嶺。第一次玩時，鏡頭會從標題一路滑到主角身上（`js/depart.js`）；第一章開場與每章終點會停下來演一小段，按任何鍵可跳過；其他字幕邊走邊看，敵人靠近就收掉。每段只播一次，也不影響計時；內容寫在關卡資料的 `story`。

**時辰與評等**：每條命有時限（各章 240～315 秒，寫在關卡資料的 `timeLimit`）。過關依用時、銅錢收集率、受傷與失手次數評為甲／乙／丙，各章分別保存最佳分數與最快用時（`js/results.js`）。魔王戰的斬擊可以斬破震波與火球；重試魔王戰時會略過大部分登場演出。

### 手機觸控

手機、平板會自動顯示觸控按鈕（建議橫向持握）：

| 操作 | 按鈕 |
|---|---|
| 移動 | 按在畫面左半邊任何位置，左右推：輕推是走、推遠是疾行 |
| 輕功（長按跳更高） | 躍 |
| 拔刀斬（連按三段） | 斬 |
| 暫停 | 右上 ❚❚（暫停後點畫面繼續，右上可回標題） |

標題、暫停與結算畫面輕觸任何地方即可繼續。操作模式依「最後使用的輸入」自動切換：碰觸螢幕就顯示按鈕，按實體鍵盤或手把就隱藏。預設高畫質，手機若卡頓會自動降低解析度（`src/render3d/autoscale.js`）。開始遊戲時會自動嘗試全螢幕。

### 介面原則

平常只顯示血量，其他資訊需要時才出現：命數變動時短暫顯示，時辰剩 30 秒才顯示，低血量時畫面邊緣泛紅。操作在第一次用到時提示一次，學會後記在瀏覽器裡不再出現。暫停、失敗與過關畫面按 T 回標題。

| 檔案 | 內容 |
|---|---|
| `js/ink.js` | 筆墨工具：文字、朱印、墨跡筆觸 |
| `js/hud.js` | 遊玩中的介面（想恢復分數飄字：`SHOW_SCORE` 改成 `true`） |
| `js/screens.js` | 標題、暫停、失敗、過關 |
| `js/hints.js` | 情境教學：在 `ACTION_HINTS` 加一筆就多一個提示 |

## 修改程式

- `js/sfx.js`：音效配方，在 `SOUNDS` 加一筆就能用 `SFX.名稱(x)` 播放；`js/audio.js`：混音；`js/motionSounds.js`：腳步、落地、收刀的時機。調音時用 `node tests/audio.js --list` 看每個音效的響度。
- `js/instruments.js`：樂器與各自的音量（`GAIN`），以真實錄音演奏；`js/ambience.js`：環境聲，各區聽到什麼寫在關卡資料的 `ambience`。
- `resources/samples.js`：樂器與環境聲的錄音，由 `python3 -I tools/audio/build_samples.py <原始錄音資料夾>` 產生。來源全部是 CC0，列在 [licenses/AUDIO-SOURCES.md](licenses/AUDIO-SOURCES.md)。
- `js/songs.js`：樂譜，用簡譜記，改旋律或加段落只要改這裡，寫法在檔案開頭；`js/music.js`：依戰況選曲、換段與加入戰鬥鼓點。
- `js/tracks.js`：播放錄好的整首配樂。一般曲、魔王曲與狂怒段用的是音檔（`resources/song-*.js`，拍點在 `js/trackData.js`，由 `python3 -I tools/audio/build_track.py <樂曲代號> <音檔>` 產生），標題曲照樂譜演奏（音檔解碼失敗時，其他曲也會改照樂譜）；戰鬥鼓點照音檔的拍點走。授權見 [licenses/AUDIO-SOURCES.md](licenses/AUDIO-SOURCES.md)。
- `js/`：遊戲邏輯（一般 script）——物理、敵人、魔王（`js/bosses/`）、音樂音效、介面。改完直接重新整理即可。
- `src/render3d/`：3D 繪圖（ES module）——場景、光影、後製、角色造型。**改完需要重新打包**：

```bash
npm install
npm run build
```

打包結果在 `dist/render3d.js`（`index.html` 載入的就是它）。開發時可用 `npm run watch` 自動重新打包。

`npm run build` 也會依檔案內容為 `index.html` 裡的程式檔加上版本號（`?v=…`），避免瀏覽器和手機快取到舊版。只改了 `js/` 時，提交前執行 `npm run stamp` 更新版本號即可。

- `legacy-2d/`：改成 3D 之前的 2D 版本備份，同樣可雙擊 `legacy-2d/index.html` 遊玩。

### 資源包

角色模型、整首配樂與錄音各自一個檔，放在 `resources/`，需要時才載入（`js/resources.js`）。用 `<script>` 標籤載入，所以雙擊 `index.html` 一樣能玩。

- 順序：這一章的角色 → 聲音 → 魔王 → 下一章。該章的角色到齊前，標題的「啟程」是淡的；先按了會記住，載完自動出發。
- `resources/` 與 `js/resourceList.js` 都由工具產生，請勿手動修改。`npm run build` 會把 `assets/models/*.glb` 轉成 `resources/model-*.js`；換了配樂或錄音後執行 `npm run stamp`。
- 新增敵人或魔王時，在 `js/resources.js` 的 `ENEMY_MODELS`（敵人）與 `src/render3d/actors.js` 的 `SOURCES` 登錄模型，漏登錄敵人時 `npm run test:resources` 會指出來。

### 關卡

每一關是 `js/levels/` 裡的一個資料檔，內容分區段寫：地面、圖塊、銅錢、敵人、浮石、擺設，以及起點、驛站、終點、魔王（可省略）和時限。欄位寫法與新增關卡的步驟見 [docs/levels.md](docs/levels.md)。資料由 `js/levelBuilder.js` 檢查並轉換，寫錯時會列出所有問題與所在區段。3D 佈景見下方「景色」。

### 測試

不需要另外安裝套件；截圖檢查會用到本機的 Chrome（位置不同時用 `CHROME_PATH` 指定）。

```bash
npm test
```

- `npm run test:levels`：關卡資料是否正確。
- `npm run test:resources`：資源包清單、載入順序，以及還沒載完時會等。
- `npm run test:stage`：3D 場景跟著關卡切換，反覆換關、重來、擊倒敵人都不累積顯示卡資源。
- `npm run test:replay`：機器人以固定操作玩遊戲，逐格比對數值是否和基準相同。
- `npm run test:chapters`：解鎖、選章、接續下一章、重新開啟後的進度，以及舊紀錄與壞掉的存檔。
- `npm run test:arts`：衝刺斬、反擊、墨斬的規則（穿過敵人不受傷、不衝下坑、時限、墨氣累積與消耗）。
- `npm run test:feel`：打擊回饋只由 `js/feel.js` 控制，以及停頓與慢動作的節奏。
- `npm run test:story`：劇情演出的停住、跳過、只播一次與不影響計時。
- `npm run test:ropes`：墨弩手與彈箭、斬索與鉤索、製作中的關卡不會出現在正式流程。
- `npm run test:lamps`：斬燈與墨牆、墨潮追逐、第三章走得完。
- `npm run test:mountain`：斬鐘、上升風與側風、雪簷、雪球、窮奇的招式與特效、第四章走得完。
- `npm run test:siege`：成群敵人輪流出手、不會卡住，以及圍攻戰的封場、波次、放行與重來。
- `npm run test:music`：樂譜格式與長度，換曲、換段、戰鬥鼓點的時機，以及音檔還沒載完時不中斷。
- `npm run test:audio`：離線算出音效與配樂，檢查響度、樂器音準、環境聲與腳步的大小、手機喇叭聽不聽得到、左右聲道與是否破音。
- `npm run test:balance`：逐段比較主旋律與全部伴奏的響度，並檢查低音夠不夠；會列出每段數值，調整配樂音量時使用。
- `npm run test:shots`：直接開啟 `index.html`，比對標題、選章、四章的代表場景、圍攻戰、魔王與過關畫面。

刻意改了手感或畫面時，確認結果符合預期後，用 `node tests/replay.js --update` 或 `node tests/shots.js --update` 更新 `tests/baseline/` 的基準。截圖基準在不同電腦或顯示卡上可能有些微差異。

### 景色

| 章 | 時刻 | 內容 |
|---|---|---|
| 一 | 黃昏到暮色 | 楓林農舍、溪谷斷橋、驛站小鎮、竹海山亭、荒村古戰場、饕餮古廟 |
| 二 | 月夜 | 蘆葦江岸、漁村、渡口與渡船 |
| 三 | 深夜 | 官倉內部、院子與遠處雪嶺 |
| 四 | 破曉前到日出 | 雪嶺、雲海與山頂 |

場景會跟著關卡切換，每章的景色是 `src/render3d/scenes/` 裡的一份資料，寫法見 [docs/scenes.md](docs/scenes.md)。

- `src/render3d/scenes/ch1/`～`ch4/`：各章的分段、天色、佈景與遠景；`scenes/plain.js` 是沒有指定景色時的預設。
- `src/render3d/stage.js`：一關的固定景物，換關時整組釋放、重建；同一關重新開始時沿用。
- `src/render3d/land.js`：地面高度、坑洞、溪流、段落的查詢，地形、佈景、樹木都用同一份。
- `src/render3d/sets/`：`pieces.js` 是建築部件，`kit.js` 是組裝工具；`chasm.js`：坑洞的立體岩壁。

### 角色模型

角色由 `tools/blender/` 的腳本建模、綁骨架、做動作，輸出到 `assets/models/*.glb`，打包時轉成 `resources/model-*.js`（離線可玩）。只有要改模型或動作時才需要安裝 [Blender](https://www.blender.org/)（指令以 macOS 預設安裝路徑為準）：

| 角色 | 指令 | 腳本 |
|---|---|---|
| 主角 | `npm run model:hero` | `build_hero.py`、`hero_*.py` |
| 持盾墨俑 | `npm run model:guard` | `build_guard.py`、`guard_actions.py` |
| 墨魘、厲魘 | `npm run model:wraith` | `build_wraith.py`、`wraith_actions.py` |
| 墨弩手 | `npm run model:archer` | `build_archer.py`、`archer_actions.py` |
| 骷髏鴉 | `npm run model:crow` | `build_crow.py`、`crow_actions.py` |
| 饕餮 | `npm run model:taotie` | `build_taotie.py`、`taotie_*.py` |
| 窮奇 | `npm run model:qiongqi` | `build_qiongqi.py`、`qiongqi_*.py` |

主角的底色寫在頂點上，布、纏布、草編、皮革、麻繩、金屬等材質貼圖由 `src/render3d/chars/heroTextures.js` 繪製，五官與表情由 `heroFace.js` 繪製；只改這兩個檔案不必重新產生模型。新增材質時，`tools/blender/hero_palette.py` 的 `SURFACES` 與 `heroTextures.js` 的 `LAYERS` 順序要一致。

產生模型後要再執行 `npm run build`。墨魘、骷髏鴉、饕餮、窮奇共用 `creature_kit.py`，遊戲端由 `src/render3d/chars/creature.js` 處理；墨俑與弩手用 `rigid.js`。動作進度跟著遊戲狀態走，改動作不會影響判定時間。

### 介面字型

介面用兩套內嵌字型（存在 `js/fonts.js`，離線也能顯示，皆為 SIL Open Font License 1.1，授權見 `licenses/`）：

- **大字用行書**（標題、章節名、暫停、勝敗、魔王名號、「躍」「斬」）：**正風毛筆**（MasaFont Medium，以青柳衡山「衡山毛筆フォント行書」為基礎補齊繁體字）。
- **小字用楷書**（章節、用時、按鍵名稱等 14 級以下的字）：**霞鶩文楷 TC**，繁體字形完整、好辨識。

`js/ink.js` 的 `text()` 依字級自動選字型：14 以上用行書，以下用楷書。介面新增文字後要重新產生字型子集：先下載 [masafont](https://github.com/max32002/masafont) 的 `tw/MasaFont-Medium.ttf` 與 Google Fonts 的 `LXGWWenKaiTC-Regular.ttf`，再執行：

```bash
python3 -I tools/font/build_fonts.py 下載的/MasaFont-Medium.ttf 下載的/LXGWWenKaiTC-Regular.ttf
```
