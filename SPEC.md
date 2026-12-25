
# TangoJuku

ドイツ語の語彙を効率的に暗記するための、高品質なPWA対応Webアプリ「TangoJuku」を開発してください。

武田塾式の短期暗記法と、FSRSによる長期記憶管理を融合し、さらに連続音声再生による聞き流し機能を搭載してください。

単なるプロトタイプではなく、日常的に数千〜数万単語を学習するための実用的なアプリとして開発してください。

## 1. 基本仕様

- App name: TangoJuku
- Application type: Progressive Web App（PWA）
- UI language: English
- Learning language: German
- Translation language: English
- Theme: Dark mode
- Mobile-first responsive design
- Frontend only
- Local-first architecture
- No backend server
- No account registration
- No login
- No subscription
- No external database
- No paid API dependency
- Offline learning support
- iPhone・Androidのホーム画面に追加して使用可能
- 日ごとの学習単語数に上限を設けない

すべての学習データ、設定、FSRSの記憶状態、音声再生位置を端末内に保存すること。

単語データはユーザーがZIPファイルで提供するため、特定の単語帳を最初から大量に組み込む必要はない。

## 2. 技術スタック

原則として以下を使用すること。

- React
- TypeScript
- Vite
- Tailwind CSS
- IndexedDB
- Dexie.js
- ts-fsrs または互換性のある安定したFSRS実装
- Papa Parse
- JSZip
- Lucide Icons
- PWA Service Worker
- Web App Manifest
- Web Speech APIまたはブラウザで利用可能な音声再生手段

既存のライブラリの仕様と互換性を確認してから採用すること。

FSRSを自作の簡易忘却曲線やSM-2によって代替してはならない。

状態管理、データ層、UI、学習エンジン、FSRS、音声再生エンジンは適切に分離すること。

## 3. アプリのビジュアルデザイン

シンプルで落ち着いた、学習に集中できるプレミアムなダークモードUIを採用する。

カラーパレット：

- Background: #101113
- Surface: #1B1D21
- Elevated Surface: #24262B
- Border: #303238
- Primary Text: #F5F5F5
- Secondary Text: #919398
- Accent / Correct: #72DDB3
- Incorrect: #EA7777
- Warning: #DAB36B

余計な装飾、過度なグラデーション、ゲーミフィケーション、キャラクター、ランキング、バッジ、広告を使用しない。

学習画面は余白を広く取り、ドイツ語の単語を大きく中央に表示する。

スマートフォンでは片手で操作できるようにする。

すべての操作ボタン、設定、画面タイトル、通知、エラーメッセージは英語で表示する。

## 4. アプリアイコンとPWA

TangoJukuという塾・学習機関をイメージしたオリジナルのアプリアイコンをデザインする。

アイコンの方向性：

- 日本の学習塾や私塾をイメージした知的なデザイン
- 開いた本、学び舎、または校章をモチーフとする
- ミニマルで視認性の高いシンボル
- ダーク背景とミントグリーン、またはアイボリーの組み合わせ
- 小さいサイズでも識別しやすい
- 既存の塾やブランドのロゴをコピーしない

PWAに必要なアイコンを適切なサイズで用意する。

- 192×192
- 512×512
- Apple Touch Icon
- Maskable Icon
- Favicon

Manifestのnameとshort_nameにはTangoJukuを使用する。

ホーム画面から起動した場合はstandaloneモードで表示する。

iOSのsafe area、スマートフォンの画面下部、ノッチ、ホームインジケーターに対応する。

Service Workerによってアプリの基本機能と学習データをオフラインでも利用できるようにする。

更新時に学習履歴が消失しないようにする。

## 5. ナビゲーション

メインナビゲーションは以下の4項目を基本とする。

1. Home
2. Decks
3. Stats
4. Settings

ホーム画面には以下を表示する。

- 所有するデッキ
- デッキの総単語数
- 未学習単語数
- 復習対象単語数
- 初期暗記完了数
- 長期定着単語数
- Today's Study
- Start Study
- Review
- Listening
- Continue Session

1日の学習上限、強制的なストップ、次の日まで待つ制限を設けない。

## 6. 学習モード

以下の4種類を実装する。

### Auto Study

FSRS復習、新規単語の事前テスト、武田塾式暗記、小テスト、中間テスト、総テストを自動進行する。

### Review

FSRSで復習期限に到達した単語を復習する。

### Listening

採点や評価を行わず、選択したデッキの単語を連続で読み上げる。

### Free Practice

任意の単語やデッキを自由にテスト・確認できる。

Free Practiceの結果は原則としてFSRSに反映しない。

## 7. 武田塾式学習エンジン

100単語を1バッチとして学習する。

100単語は1日の上限ではなく、学習セッションの基本単位とする。

1日に複数のバッチを連続して進められるようにする。

### Step 1: Pre-test

未学習の最大100単語を取得し、ドイツ語のみを表示して事前テストを行う。

すでに意味を知っている単語は集中暗記対象から一旦除外する。

事前テストで間違えた単語を10単語ずつのグループに分ける。

### Step 2: Initial Learning

10単語のドイツ語と英語訳を確認できる学習フェーズを設ける。

続いて10単語のテストを行う。

### Step 3: Mini Test

出題は基本的にドイツ語のみ。

英語訳を表示する前に、自力で意味を思い出させる。

正解した単語は現在の修正キューから除外する。

不正解の単語は、他の単語を数問挟んでから再出題する。

同じ不正解単語を答えを見た直後に再出題しない。

再出題間隔の初期値は3〜5問程度とし、キューの残りが少ない場合は短時間の待機または別グループへの一時移動を許容する。

1つのグループですべて正解したら次のグループへ自動的に進む。

ただし、繰り返し間違える単語は一時保留できるようにする。

保留した単語は習得済みとして扱わず、後で再出題する。

### Step 4: Checkpoint Test

当日のバッチで前半50単語の集中暗記が終わった時点で、前半50単語のランダムテストを行う。

最初の事前テストで正解した単語が含まれる場合も、対象範囲全体を確認する。

後半50単語についても同様に行う。

### Step 5: Final Test

100単語のランダム総テストを行う。

不正解は再学習キューに入れる。

全問正解した場合は初期暗記完了とする。

保留している単語がある場合は、未完了単語として明示する。

### Step 6: Next Batch

バッチ完了後に以下を表示する。

- Batch Complete
- Continue Learning
- Review Mistakes
- Finish Session

Continue Learningを押した場合は、次の最大100単語へ進む。

1日に何バッチでも学習できるようにする。

残り単語が100未満の場合にも正常に動作させること。

## 8. 自動セッション管理

ユーザーが小テストや中間テストを手動で開始する必要がないようにする。

Session Controllerを実装し、以下を自動管理する。

- 復習対象の取得
- 新規単語の取得
- 事前テスト
- 10単語のグループ生成
- ランダム出題
- 不正解単語の再出題
- 50単語到達時の中間テスト
- 100単語到達時の総テスト
- セッション完了
- 次のバッチ
- 中断と再開

採点後は自動的に次の問題を表示する。

途中でブラウザを閉じても、同じ学習位置、出題キュー、セッション状態から再開できること。

## 9. テスト画面

出題時にはドイツ語の単語のみを大きく表示する。

余計な情報を表示しない。

非表示にする情報：

- 英語訳
- 例文
- 選択肢
- 画像
- 品詞
- 難易度
- 過去の正答率
- 記憶保持率
- 頭文字などのヒント

ドイツ語の発音を再生するスピーカーボタンは設置する。

問題画面にはShow Answerボタンを表示する。

解答表示後はドイツ語と英語訳を表示する。

採点ボタンは以下の2つのみ。

- Incorrect
- Correct

Incorrectは赤色、Correctはミントグリーンにする。

採点後は自動で次の問題へ進む。

スマートフォンでは親指で操作できる大きなボタンを画面下部に配置する。

PCではキーボードショートカットに対応する。

- Space: Show Answer
- Left Arrow: Incorrect
- Right Arrow: Correct
- P: Play Pronunciation
- Ctrl/Cmd + Z: Undo

キーの長押し、連続入力、ダブルタップによる重複採点を防止する。

## 10. Previous・Undo

スマートフォンとPCの両方に戻る機能を実装する。

### Previous

過去に出題された単語を確認できるようにする。

Previousによる閲覧だけではFSRS状態を変更しない。

### Undo

直前の採点処理を取り消す。

以下を原子的に元へ戻す。

- 正誤記録
- FSRS card state
- Review log
- 次回復習日時
- 正答数
- 不正解数
- 現在の出題位置
- 再出題キュー
- セッション進捗

誤操作でCorrectやIncorrectを押しても修正できること。

## 11. FSRS実装

既存の安定したFSRSライブラリを使用する。

内部的には以下の評価のみ使用する。

- Incorrect = Again（Rating 1）
- Correct = Good（Rating 3）

UIにHardとEasyは表示しない。

初期目標保持率は90%とする。

目標保持率はSettingsで変更できるようにする。

各単語について以下を管理する。

- Difficulty
- Stability
- Retrievability
- Due timestamp
- Last review timestamp
- Review count
- Lapses
- Learning state
- Scheduler state
- Scheduler parameters
- Scheduler version

初期パラメーターにはライブラリの標準値を使用する。

十分な学習履歴が蓄積してから、対応ライブラリの正式な最適化機能を利用して個人最適化できる設計にする。

武田塾式の出題管理とFSRSの復習日計算は分離するが、FSRSの記憶状態は単語ごとに一元管理する。

実際に答えを隠して自力で思い出したテスト試行を、正確な時刻と評価で記録する。

事前テスト、小テスト、中間テスト、総テストなどの同日学習試行は、採用するFSRS実装の同日学習仕様に従って処理する。

同一試行の二重記録や、答えを表示しただけの操作を正解として記録してはならない。

学習キューとFSRS復習キューで同じ試行が重複しないようにする。

## 12. 休止後の自動復帰

数日または数週間アプリを利用していない場合も、実際の経過時間を使用して記憶保持状態を計算する。

休止中に忘却曲線を止めない。

復習期限を無条件に延期したり、FSRSの記憶状態をリセットしたりしない。

### Recovery Mode

復習対象が蓄積した場合にRecovery Modeを提案する。

以下を表示する。

- Days Away
- Overdue Words
- Estimated Retention
- High Priority
- Medium Priority
- Low Priority

過去の学習履歴と現在の推定想起確率を利用して、復習の優先順位を決める。

実際の復習結果と経過日時をFSRSに渡し、復帰後のスケジュールを自動調整する。

復習対象を一度に消化できない場合も、未実施の復習を消去せず保持する。

復習を優先することを推奨するが、新規単語の学習を禁止しない。

復帰時も日ごとの学習上限は設けない。

## 13. Pronunciation

ドイツ語の読み上げ音声を用意する。

ドイツ語音声の基本言語はde-DEとする。

英語訳の読み上げはen-USまたはen-GBを使用する。

以下の設定に対応する。

- German Voice
- English Voice
- Speech Speed
- Auto-play Pronunciation
- Replay Pronunciation

使用可能なシステム音声の一覧を取得し、言語に対応する音声を選択できるようにする。

指定言語の音声が存在しない場合は、適切なエラーメッセージを表示し、誤った言語の音声で無条件に読み上げない。

音声再生中に次の単語へ移動した場合は、以前の音声をキャンセルする。

音声が重複して再生されないようにする。

## 14. Listening Mode

独立した聞き流しモードを実装する。

ユーザーによる採点、正誤評価、解答操作は不要。

選択したデッキを連続再生する。

### Playback Patterns

以下の2つを選択可能にする。

**German → English**

例：

Haus  
House

**German → English → German**

例：

Haus  
House  
Haus

デフォルトはGerman → English → Germanとする。

### Playback Settings

- Playback Pattern
- German Voice
- English Voice
- German Speech Speed
- English Speech Speed
- Gap Between Languages
- Gap Between Words
- German Repetition
- Shuffle
- Repeat Deck

デフォルト値：

- Speech speed: 1.0×
- Gap Between Languages: 1 second
- Gap Between Words: 2 seconds
- Shuffle: On
- Repeat Deck: Off

### Listening Player

音楽プレイヤーに近いUIを実装する。

- 現在のドイツ語単語
- 英語訳
- デッキ名
- 現在の再生位置
- デッキ総単語数
- Play
- Pause
- Previous
- Next
- Shuffle
- Repeat
- Progress bar

### Shuffle Logic

再生開始時にデッキ全体のIDをシャッフルして再生キューを作成する。

Fisher-Yatesなど適切なシャッフルアルゴリズムを使用する。

1周するまでは同じ単語を重複再生しない。

毎回ランダムに単語を抽選する方式は採用しない。

デッキの最後に到達したら停止する。

Repeat Deckが有効な場合は次の周回へ進む。

Shuffleが有効なら周回ごとに再シャッフルする。

前の単語への移動、次の単語への移動、一時停止、途中再開に対応する。

再生キューと現在位置はIndexedDBに保存する。

### Background Playback

PWAをホーム画面に追加して使用することを前提とする。

利用可能な範囲で以下に対応する。

- バックグラウンド再生
- 画面ロック中の再生
- Media Session API
- ロック画面の再生コントロール
- イヤホンによる再生・停止

Web Speech APIの連続再生やバックグラウンド再生にはブラウザ・OSによる制約が存在するため、実機での動作を確認する。

ZIPに実際の音声ファイルが含まれている場合は、HTML Audioなど適切なメディア再生方式を優先できるようにする。

OSの制約で再生を継続できない場合は、設定やエラーメッセージで明示する。

動作確認できていないバックグラウンド再生を、完全対応として表示してはならない。

### Listening Mode Data

聞き流しの利用時間、再生単語数、周回数は専用のListening Logsとして記録する。

聞き流しで単語を再生しただけではFSRSの評価、記憶状態、次回復習日を変更しない。

## 15. Deck ZIP Import

単語帳デッキはZIPファイルとして取り込めるようにする。

推奨フォーマット：

    german_a1.zip
      manifest.json
      vocabulary.csv
      audio/
        0001_de.mp3
        0001_en.mp3
        0002_de.mp3
        0002_en.mp3

音声フォルダとmanifest.jsonは任意とする。

最低限、CSVファイルを含むZIPがあれば、新しいデッキとしてインポートできるようにする。

CSVの基本形式：

    id,german,english
    0001,das Haus,house
    0002,der Tisch,table
    0003,lernen,to learn
    0004,verstehen,to understand

必須カラム：

- german
- english

任意カラム：

- id
- article
- plural
- part_of_speech
- level
- tags
- example_german
- example_english
- audio_german
- audio_english
- tts_german
- tts_english

エイリアスとしてword、translation、meaningなどもカラムマッピングによって対応する。

必須情報が不足している場合は、Import Previewでカラムを手動指定できるようにする。

ドイツ語のウムラウト、ß、冠詞、複合語、複数形、UTF-8 BOMを正常に処理する。

カンマや改行を含む引用符付きCSVにも対応する。

manifest.jsonがある場合は、デッキ名、説明、デッキID、言語、バージョンなどを利用する。

存在しない場合はZIP名からデッキ名を取得する。

### Import Preview

取り込み前に以下を表示する。

- Deck Name
- Total Words
- Valid Rows
- Invalid Rows
- Duplicate Words
- Included Audio Files
- Import Size
- Preview Sample

不正なデータを勝手に削除せず、問題のある行と理由を表示する。

### Duplicate Handling

既存の単語帳との重複を検出する。

以下の操作を用意する。

- Create New Deck
- Update Existing Deck
- Skip Duplicates

既存デッキの更新では、安定したIDを使用する。

既存単語の学習履歴とFSRS状態を保持する。

IDがないデータに対しては安定した識別子の生成と重複確認を行う。

同じドイツ語でも異なる意味を持つエントリーを誤って統合しない。

ZIP内のファイルパス、安全な展開サイズ、ファイル件数を検証し、破損ZIPや過剰な展開サイズに対応する。

## 16. Deck Management

複数のデッキを登録・管理できるようにする。

各デッキで以下の操作を用意する。

- Study
- Review
- Listen
- Search
- Rename
- Edit Word
- Export Deck
- Export Learning Data
- Delete

デッキ一覧に進捗、単語数、未学習数、復習対象数を表示する。

デッキを削除する場合は確認ダイアログを表示する。

削除前にバックアップを作成できるようにする。

## 17. CSV Backup Export

すべての重要な学習データをCSV形式でバックアップできるようにする。

用途を分ける。

### Export Deck

単語データのみを書き出す。

### Export Learning Data

学習履歴とFSRS状態を書き出す。

### Full Backup

全デッキ、全単語、学習履歴、記憶状態、設定、セッション情報を完全に復元できるバックアップを書き出す。

Full Backupは複数のCSVファイルを1つのZIPにまとめる。

推奨構成：

    TangoJuku_Backup_YYYY-MM-DD.zip
      manifest.json
      decks.csv
      words.csv
      card_states.csv
      review_logs.csv
      study_sessions.csv
      session_items.csv
      listening_logs.csv
      listening_state.csv
      settings.csv
      audio/

manifest.jsonには以下を保存する。

- Backup format version
- App version
- Export timestamp
- FSRS library version
- FSRS model version
- File list
- Record counts

音声ファイルを含む完全バックアップと、容量を抑えた学習データのみのバックアップを選択できるようにする。

CSVはUTF-8を使用し、Excelなどでも適切に読み込める形式にする。

CSV書き出し時は数式インジェクション対策と、復元時のデータ可逆性も考慮する。

## 18. Backup Restore

以前エクスポートしたバックアップZIPをインポートし、学習状態を復元できるようにする。

以下を復元する。

- 全単語帳
- 全単語
- 単語ごとのFSRS状態
- 正誤履歴
- 実際の学習日時
- 次回復習日時
- 学習セッション
- 中断時の学習位置
- 聞き流し履歴
- 聞き流し再生キュー
- アプリ設定
- FSRSパラメーター
- バックアップに含まれる音声ファイル

### Restore Preview

実行前に以下を表示する。

- Backup Date
- Backup Version
- Total Decks
- Total Words
- Total Review Records
- Restore Size

### Restore Modes

- Merge with Existing Data
- Replace All Data

Mergeでは一意のIDによって重複を防ぎ、同一レビュー履歴を二重に追加しない。

競合するデータを無条件で上書きしない。

Replace All Dataでは現在のデータを削除することを明示し、確認を求める。

復元はトランザクションで実行し、失敗した場合は既存データを維持する。

バックアップ内の学習日時とFSRS状態を保持し、復元した日を新規学習日として扱わない。

バックアップから復元した時点で既に復習期限を過ぎている単語は、そのまま復習期限超過として扱う。

旧バックアップとの互換性を考慮し、スキーマバージョンを管理する。

テスト用に、エクスポート→全データ削除→インポートで学習状態が一致することを検証する。

## 19. データベース設計

IndexedDBとDexie.jsを利用する。

以下のテーブルを基本とする。

- decks
- words
- cardStates
- reviewLogs
- studySessions
- sessionItems
- listeningLogs
- listeningState
- audioAssets
- settings

各デッキ、単語、セッション、レビューに安定した一意のIDを付与する。

reviewLogsには以下の情報を保存する。

- review_id
- card_id
- deck_id
- session_id
- reviewed_at
- rating
- response_time_ms
- test_type
- scheduler_version
- previous_card_state
- next_card_state

test_typeは以下を区別する。

- pre_test
- mini_test
- checkpoint_test
- final_test
- scheduled_review
- relearning
- free_practice

FSRS対象外の練習記録は明確に区別する。

日時はUTCを基本として保存し、UIでは端末のローカルタイムゾーンに変換する。

学習履歴はページ更新やアプリ終了時にも消失しないこと。

ブラウザのストレージが削除される可能性を考慮し、定期的にバックアップを推奨する。

ブラウザが対応している場合はPersistent Storageを要求する。

## 20. Stats

以下の学習統計を表示する。

- Total Words
- New Words
- Learning
- Initial Learning Complete
- Long-term Mastered
- Due Today
- Overdue
- Estimated Retention
- Actual Review Accuracy
- Initial Test Accuracy
- 1-day Review Accuracy
- 7-day Review Accuracy
- 30-day Review Accuracy
- Total Study Time
- Total Reviews
- Difficult Words
- Listening Time
- Listening Word Count
- Upcoming Reviews

グラフ：

- 学習単語数の推移
- 長期定着単語数の推移
- 日別学習時間
- 復習量の推移
- 今後の復習予定
- 実測正答率
- 聞き流し利用時間

同日中の反復テストで得られた正答率と、日をまたいだ復習正答率を分ける。

FSRSの推定値と実際に測定した正答率を混同しない。

聞き流しの回数を習得済み単語数として加算しない。

## 21. Settings

初期設定：

### Study

- Batch Size: 100
- Group Size: 10
- Checkpoint Interval: 50
- Shuffle Questions: On
- Automatic Session Progression: On
- Daily Limit: Unlimited
- Auto-play Pronunciation: On

### FSRS

- Desired Retention: 90%
- Scheduler Parameters: Default
- Recovery Mode: On

### Listening

- Playback Pattern: German → English → German
- Shuffle: On
- Repeat Deck: Off
- German Voice: de-DE
- English Voice: en-US
- Speech Speed: 1.0×
- Gap Between Languages: 1 second
- Gap Between Words: 2 seconds

### Appearance

- Dark Mode
- Font Size
- Reduced Motion

### Data

- Import Deck ZIP
- Export Deck
- Export Learning Data
- Full Backup
- Restore Backup
- Manage Storage

## 22. パフォーマンスと品質

10,000〜50,000単語規模のデッキでも実用的に動作する設計にする。

以下を重視する。

- 大量データの効率的な検索
- IndexedDBのインデックス
- リストの仮想化
- 効率的な出題キュー
- 不要な再レンダリングの防止
- ZIP処理中の進捗表示
- 音声のメモリ管理
- 画面遷移の高速化
- スマートフォンでの軽快な動作
- エラー処理
- アクセシビリティ
- タッチ操作
- オフライン時の動作

データの読み込み、インポート、バックアップ、復元など時間のかかる処理では進捗を表示する。

## 23. 実装しないもの

以下は初期バージョンでは不要。

- 4択クイズ
- AIによる回答生成
- AIチャット
- ゲーミフィケーション
- ランキング
- キャラクター育成
- 強制的な学習ストリーク
- SNS機能
- 広告
- ログイン
- サーバー同期
- 有料APIへの依存
- 1日の新規単語数制限

## 24. 必須の動作検証

完成前に以下をテストする。

1. ZIPから新規デッキを正常に取り込める。
2. ドイツ語と英語訳が正常に表示される。
3. ドイツ語の特殊文字が壊れない。
4. 100単語の事前テストが動作する。
5. 10単語の暗記・再テストが自動進行する。
6. 不正解単語が時間差で再出題される。
7. 50単語・100単語のテストが自動開始される。
8. 1日に複数バッチ学習できる。
9. ○×評価によってFSRSの状態が更新される。
10. UndoでFSRS状態と出題状態が復元される。
11. 数日間の休止をシミュレーションして復習期限と記憶状態が正しく扱われる。
12. 中断したセッションを再開できる。
13. German → Englishの連続再生が動作する。
14. German → English → Germanの連続再生が動作する。
15. Shuffleでデッキを一周するまで単語が重複しない。
16. ListeningのPrevious・Next・Pauseが動作する。
17. 聞き流しによってFSRS状態が更新されない。
18. CSVバックアップを正常に書き出せる。
19. バックアップから完全復元できる。
20. マージ時にレビュー履歴が重複しない。
21. ブラウザ再起動後もデータが保持される。
22. 基本学習機能がオフラインで動作する。
23. スマートフォンのホーム画面から起動できる。
24. Dark ModeとEnglish UIが全画面で統一されている。
25. タイムゾーンや日付変更によって復習日付が壊れない。

iOS Safari、iOSのホーム画面追加状態、Android Chrome、デスクトップブラウザの違いを考慮する。

実機で検証できない項目は未検証として明記する。

## 25. 開発の進め方

最初にプロジェクト構成、アーキテクチャ、データベーススキーマ、セッション状態遷移、FSRSとの連携方針を整理する。

その後、以下の順序で実装する。

1. PWA基盤とデザインシステム
2. IndexedDBとデータモデル
3. ZIPデッキインポート
4. FSRSエンジン
5. 武田塾式学習エンジン
6. 自動テストセッション
7. テストUIとUndo
8. 発音・聞き流しエンジン
9. バックアップと復元
10. StatsとSettings
11. PWA・オフライン対応
12. 自動テスト、動作検証、バグ修正

見た目だけのUIを作って終了してはならない。

すべての操作を実際の機能と接続し、ダミーデータや未実装ボタンを最終成果物に残さない。

開発用サンプルデッキを提供する場合は、ユーザーの実データとは明確に分離する。

READMEに起動方法、ビルド方法、ZIP仕様、バックアップ仕様、PWAの使用方法、既知の制約を記載する。

最終的には、TangoJukuをスマートフォンのホーム画面に追加し、日々のドイツ語学習に継続して使用できる状態まで完成させること。

最も重要なのは、暗記効率、操作速度、長期記憶の定着、データの安全性である。
