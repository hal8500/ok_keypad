# ok_keypad

Raspberry Pi Pico（RP2040 / RP2350）ベースのカスタムUSB HIDキーパッド／自動入力デバイスと、ブラウザ上から WebSerial 経由で設定を編集・書き込みできる Web アプリのプロジェクトです。

- **設定用 Web アプリ（GitHub Pages）**: https://hal8500.github.io/ok_keypad/
  - WebSerial API を使用するため、PC版 **Google Chrome** または **Microsoft Edge** などの Chromium 系ブラウザでご利用ください。

---

## 主な特徴

- **複数デバイス構成への統一対応**: 12ボタン型キーパッド（`keypad_12`）とボタンなし自動実行デバイス（`auto_key`）を単一の統合ファームウェア＋単一のWebアプリで管理できます。
- **直感的なキーマップ＆GUI編集**: 物理キーパッド図からボタンを選び、文字列入力（`type`）・キー/マウス割当（`button`）・マウスクリック（`click`）・複数ステップマクロをダイアログで編集できます。
- **JSON Schema 連携エディタ**: Monaco Editor 上で `version: 2` 設定JSONの入力補完・構文/スキーマ検証ができます（旧配列形式 v1 も自動変換して読み込み可能）。
- **ブラウザへのマクロ保存（`localStorage`）**: 作成したマクロをブラウザに保存し、一覧管理・複製・スロットへの割当・同期/非同期状態の管理・JSONエクスポート/インポートができます。
- **日本語キーボード配列＆LED制御**: 日本語配列（JIS記号対応）での文字列入力・HID Usage ID 指定に加え、実行中ステータスやマクロ内の `led` アクション（NeoPixel フルカラー / 単色LED）に対応しています。

---

## 対応デバイス

| `deviceType` | 想定ハードウェア | スロット数 | 動作概要 |
| --- | --- | --- | --- |
| `keypad_12` | 秋月電子通商 RP2040マイコンボードセット等（RP2040） | 9 スロット（`1`〜`9`） | 4×3 キーパッドで実行。`*` でキャンセル、`0` で設定URL出力、`#` で改行。実行中は `_ACT_LED` 点灯。 |
| `auto_key` | Waveshare RP2040-One / RP2350-One | 1 スロット（`Slot 1`） | USB接続から約1秒後に `Slot 1` を1回自動実行。GP16 オンボード NeoPixel で実行状態・指定色を表示（輝度は約10%に抑制）。 |

---

## リポジトリ構成

```text
ok_keypad/
├─ arduino/
│  └─ ok_keypad/              # 統合ファームウェアスケッチ
│     ├─ ok_keypad.ino        # 共通メイン処理・シリアルコマンド・LittleFS保存
│     ├─ board_config.h       # デバイス種別選択・ピン/LED/スロット定数
│     ├─ device_driver.h      # デバイス固有処理・LED制御の共通インターフェース
│     ├─ device_keypad.cpp    # keypad_12 用ドライバ (Keypad + 単色LED)
│     ├─ device_autokey.cpp   # auto_key 用ドライバ (NeoPixel + 起動時自動実行)
│     ├─ slot_executor.h/.cpp # 設定JSON解析・マクロ/アクション実行エンジン
│     ├─ keyboard_jp.h/.cpp   # arduino-pico 6.x (<USB.h>) 対応 日本語キーボード実装
│     └─ SerialReader.h/.cpp  # シリアル行受信バッファ
├─ src/
│  ├─ lib/
│  │  ├─ types.ts             # 設定JSON(v2)型定義・互換変換・バリデーション
│  │  ├─ config_schema.json   # Monaco Editor 用 JSON Schema (自動生成)
│  │  ├─ device_profiles.ts   # デバイスプロファイル定義
│  │  ├─ serial_client.svelte.ts # WebSerial 通信・デバイス別編集状態管理
│  │  ├─ macro_store.svelte.ts   # localStorage マクロライブラリ管理
│  │  └─ action_editor.ts     # GUI アクション編集用変換ヘルパー
│  └─ routes/
│     ├─ +page.svelte         # メイン画面（Workbench UI）
│     ├─ DeviceVisualPad.svelte # 4×3キーパッド / ドングル図
│     ├─ SlotListView.svelte  # スロット一覧（ドラッグ並替・同期バッジ）
│     ├─ SlotView.svelte      # 折りたたみ対応スロットプレビュー
│     ├─ SlotEditDialog.svelte # スロットGUI編集ダイアログ
│     ├─ MacroLibrary.svelte  # 保存済みマクロ一覧・割当・JSON入出力
│     ├─ MacroEditDialog.svelte # マクロGUI編集ダイアログ
│     ├─ ActionListEditor.svelte # 共通アクション列編集コンポーネント
│     ├─ SerialConsole.svelte # シリアルコマンド送信・送受信ログコンソール
│     ├─ TestBenchDialog.svelte # 実機テスト・キー/マウス入力モニターダイアログ
│     ├─ JsonEdit.svelte      # Monaco Editor モーダル
│     └─ playground/+page.svelte # 開発実験用ページ
├─ .github/workflows/deploy.yml # main ブランチへのプッシュで GitHub Pages へ自動公開
├─ package.json
└─ vite.config.ts             # Vite / SvelteKit (@sveltejs/adapter-static) 設定
```

---

## Webアプリの使い方

1. デバイスを PC に USB 接続し、Web ページ上部の **「+ ポート接続要求」** からシリアルポートを選択します（一度許可した機器は次回以降「接続」ボタンから選べます）。
2. 接続すると自動で `device_info` と `list_json` を取得し、デバイス種別（`keypad_12` / `auto_key`）が切り替わります。
3. **「実機から読込」** で現在の設定を編集中エリアに読み込みます。
4. 次のいずれかの方法で編集します：
   - 左のキーパッド図／スロット一覧の **「編集」** ボタンから GUI ダイアログで設定（`type` / `button` / `click` / `macro` / クリア）
   - 下部の **「保存済みマクロ一覧」** から作成・編集・スロットへの割当
   - **「JSON直接編集」**（Monaco Editor）で JSON を直接編集
5. 編集が終わったら **「設定を書込」** を押してデバイス内の LittleFS（`/j.json`）に保存します。
6. 実機でのテストは、ツールバーの **「入力テスト画面」** またはスロット／マクロ編集ダイアログの **「▶ テスト画面で試す」** から専用テスト画面を開いて行えます。
   - メイン画面・テスト画面ともに **ブラウザ編集中（ブルー系）** と **実機の設定（グリーン系）** をタブで切り替えられます。
   - テスト画面では **ブラウザ編集中（フラッシュ書込なし `exec_json`）** と **実機の設定（`run`）** を切り替えて、デバイスレイアウト図・キー入力テスト欄・キー/マウスイベント履歴・マウスモニター（`⏱ 2秒後に実行` カウントダウン＆開始時自動リセット付き）・シリアル応答を確認できます。
   - ステータス行の **「▶ シリアルコンソールを開く」** から任意のシリアルコマンド送信と送受信ログの確認も行えます。

---

## 設定JSONフォーマット（v2）

```json
{
  "version": 2,
  "deviceType": "keypad_12",
  "slots": [
    { "type": "hello world" },
    { "button": "a" },
    { "button": "TAB" },
    {
      "name": "sample macro",
      "description": "LEDを緑に変えてキー入力し、終了時に消灯",
      "actions": [
        { "led": "green" },
        { "press": "LEFT_GUI" },
        { "press": "r" },
        { "release": "ALL" },
        { "delay": 500 },
        { "type": "notepad\n" }
      ]
    }
  ]
}
```

### 主なアクション・割り当て

| 種類 | 記述例 | 用途 |
| --- | --- | --- |
| 文字列入力 | `{ "type": "hello\n" }` または `"hello"` | 日本語配列で文字列をタイプ |
| キー/マウス押下保持 | `{ "button": "a" }` / `{ "button": "TAB" }` / `{ "button": "LEFT" }` | ボタンを押している間だけキー/マウスを押下（`keypad_12` 向け） |
| マウスクリック | `{ "click": "LEFT" \| "RIGHT" \| "MIDDLE" }` | 単発マウスクリック |
| マウス移動 | `{ "move": { "x": 100, "y": -50 } }` | 相対カーソル移動 |
| キー操作 | `{ "tap": "RETURN" }` / `{ "press": "LEFT_CTRL" }` / `{ "release": "ALL" }` | 個別キーの押下・離上（マクロ内） |
| 待機 | `{ "delay": 500 }` または `500` | 指定ミリ秒待機（マクロ内） |
| LED制御 | `{ "led": "on" \| "off" \| "red" \| "green" \| ... }` または `{ "led": { "r": 0, "g": 255, "b": 128 } }` | マクロ実行中のLED色・点灯切替（終了/キャンセル時は自動消灯） |

---

## ファームウェアのビルドと書き込み

### 必要環境・ライブラリ
- **ボードパッケージ**: [earlephilhower/arduino-pico](https://github.com/earlephilhower/arduino-pico)（`6.4.0` で動作確認済み）
- **Arduino IDE 設定**:
  - **ツール > ボード**: 対象ボード（`Raspberry Pi Pico` / `Waveshare RP2040 One` 等）を選択
  - **ツール > USB Stack**: **標準（Pico SDK）** を選択（`Adafruit TinyUSB` は非対応）
  - **ツール > Flash Size**: **LittleFS 領域が 0 でない構成** を選択（設定ファイル `/j.json` 保存に必要）
- **必要な外部ライブラリ**（Arduino IDE ライブラリマネージャ等で導入）:
  - `Arduino_JSON`
  - `Keypad`（`DEVICE_KEYPAD_12` 使用時）
  - `Adafruit_NeoPixel`（`DEVICE_AUTO_KEY` 使用時）
  - ※ 日本語キーボード出力（`keyboard_jp.h/.cpp`、元ライブラリ: [HisashiKato/KeyboardPicoJP](https://github.com/HisashiKato/KeyboardPicoJP)）は `arduino-pico 6.x`（`<USB.h>`）向けに修正したうえでスケッチ内に同梱しているため、外部 `KeyboardPico` ライブラリの導入は不要です。

### デバイスを切り替えて書き込む手順
1. [arduino/ok_keypad/ok_keypad.ino](arduino/ok_keypad/ok_keypad.ino) を Arduino IDE の **「ファイル > 開く」** から直接開きます。
2. [arduino/ok_keypad/board_config.h](arduino/ok_keypad/board_config.h) 先頭で書き込むデバイスを選択します（必要な場合は `KEYPAD_HW_V1` / `KEYPAD_HW_V2` も選択）。
   ```cpp
   #define DEVICE_KEYPAD_12
   // #define DEVICE_AUTO_KEY
   ```
3. 対象ボードと Flash Size を選んでビルド・書き込みします。

#### `arduino-cli` でのビルド例
```powershell
# 12ボタン型 (Raspberry Pi Pico)
arduino-cli compile --fqbn rp2040:rp2040:rpipico arduino/ok_keypad

# ボタンなし型 (Waveshare RP2040-One)
arduino-cli compile --fqbn rp2040:rp2040:waveshare_rp2040_one --build-property build.extra_flags=-DDEVICE_AUTO_KEY arduino/ok_keypad
```

### シリアルコマンド一覧（9600 bps, `\n` 区切り）
- `device_info` : デバイス種別・スロット数・対応機能・ファームウェア版を JSON で返す
- `list_json` : LittleFS（`/j.json`）に保存中の設定 JSON を返す
- `set_json <JSON>` : 設定 JSON（v2 オブジェクトまたは v1 配列）を検証して保存・適用する
- `exec_json <JSON>` : 1 スロット分の JSON をフラッシュへ書き込まず RAM 上で 1 回テスト実行する
- `list` : 現在のスロット割り当て概要を表示する
- `set <slot番号> <text>` : 指定スロットに単純テキストを設定する
- `run [slot番号]` : 指定スロット（省略時は `1`）をシリアル経由でテスト実行する
- `cancel` : 実行中のマクロや LED 表示を停止する
- `init` : 設定を初期値にリセットする
- `help` : コマンド一覧を表示する

---

## Webアプリのローカル開発・テスト

Svelte 5 + SvelteKit 3 + TypeScript + Vite + Vitest で構成され、パッケージ管理・実行環境に **Bun** を使用しています。

```bash
# 依存パッケージのインストール
bun install

# 開発サーバ起動
bun run dev

# 型チェック
bun run check

# ユニットテスト実行（※ bun test ではなく bun run test を使用）
bun run test

# JSON Schema の再生成 (src/lib/types.ts -> src/lib/config_schema.json)
bun run schema

# 本番ビルド (build/ へ静的出力)
bun run build
```
