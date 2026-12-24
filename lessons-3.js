// 特別課：用虛構的轉帳範例講解閱讀方法與設計理由
// peel 區塊：⟦代號:程式⟧ 標出可點亮的片段，steps 為 [點亮的代號, 場景編號, 標題, 說明, C 的對照]
window.STAGES.unshift({ id: 'x', t: '先讀懂一長串程式', d: '一堆「點」怎麼讀、為什麼這樣設計，用一支轉帳程式講' });
window.LESSONS.unshift(
{ id: 'x1', n: '特別課 A', s: 'x', t: '一堆「點」，怎麼讀？', why: '它看起來嚇人，是因為把五個動作擠成一句話。拆開來，其實就是寄一封掛號信。', b: [
  { p: '先記住一個讀法：<b>點 = 「請它做」或「它的」</b>。<code>remote.callAndWait(...)</code> 讀成「請 remote 做 callAndWait」；<code>req.getRequestId()</code> 讀成「請 req 給我它的 requestId」。按「下一步」，跟著小電文走一遍。' },
  { peel: { t: '把這句話拆開', code: '⟦who:remote⟧.⟦call:callAndWait⟧(⟦su:targetAddress()⟧, ⟦key:"WITHDRAW"⟧,\n    ⟦env:Envelope.build()⟧⟦put:.setBody(⟧⟦form:new WithdrawForm(\n        req.getRequestId(), req.getSerialNo(),\n        req.getFromAccount(), req.getToAccount(), req.getAmount())⟧⟦put:)⟧,\n    ⟦res:WithdrawReceipt.class⟧);', steps: [
    [['who', 'call'], 0, '先找主角和動作', '跳過括號裡的東西，只看最外層：「請 remote 做 callAndWait」。也就是請負責遠端呼叫的物件，送出請求並等待回應。整句話就是這件事，其他都是材料。', 'call_and_wait(...);'],
    [['su', 'key', 'env', 'put', 'form', 'res'], 0, '數最外層的逗號', '括號裡有四份材料：寄到哪裡、辦什麼業務、信件內容、回條的格式。用逗號切開，就不會被長度嚇到。', 'call_and_wait(地址, 業務, 信件, 回條格式);'],
    [['form'], 1, '從最裡面讀：填一張提款單', 'new 是「拿一張新表單」。五個 req.getXxx() 把轉帳請求裡的資料抄過來：唯一碼、流水號、轉出帳號、轉入帳號、金額。', 'body.requestId = req->requestId;\nbody.serial_no = req->serial_no;  /* 其餘欄位相同 */'],
    [['env', 'put'], 2, '往外一層：裝進信封', 'Envelope.build() 拿到一個空信封，接著的 .setBody(...) 把提款單放進去。第二個點能接下去，是因為前一步「交回了一個物件」，下一步就對它繼續做。', 'r = envelope_build();\nset_body(r, &body);'],
    [['su', 'key'], 3, '寫上地址與業務名稱', 'targetAddress() 前面沒有點，代表「這個類別自己的方法」，它查出對方所在的服務單位。"WITHDRAW" 是業務代號，對方靠它找到該執行哪支程式，就像電文的交易代碼。', 'addr = target_address();\nkey = "WITHDRAW";'],
    [['who', 'call'], 4, '寄出，站在原地等', 'AndWait 表示等待：送出後停在這一行，等對方處理完才往下走。提款服務是另一支程式，不能直接呼叫它的方法，所以要靠信差。', 'rc = call_and_wait(addr, key, r, ...);'],
    [['res'], 5, '收到回條，照格式拆開', '網路傳回來的只是資料。WithdrawReceipt.class 告訴工具「請把它還原成這種物件」。這段程式沒有接回傳值：沒有拋出例外，就當作凍結成功。', '/* 類似告訴解析器：請填進這種 struct */']
  ] } },
  { h: '五種點，一眼分辨' },
  { table: { h: ['看到的樣子', '怎麼認', '讀成'], r: [
    ['req.getAmount()', '小寫開頭 . 方法()', '請 req 給我金額'],
    ['Envelope.build()', '大寫開頭 . 方法()', '請「類別本身」做，不需要先有物件'],
    ['ErrorCodes.BAD_INPUT', '大寫 . 全大寫，沒有括號', 'ErrorCodes 裡的一個常數'],
    ['a.build().setBody(x)', '方法() 後面又接點', '拿前一步交回的物件，繼續做下一步'],
    ['org.springframework.stereotype', '一串小寫，多在檔案開頭', '資料夾路徑，不是動作']
  ] } },
  { h: '拆成五行，意思完全一樣' },
  { p: '看不懂時就替每一步取名字。下面做了一套<b>假的迷你工具</b>（不是真實平台），讓你能在 Eclipse 執行，親眼確認兩種寫法結果相同。' },
  { java: R`public class ReadDemo {
    // ---- 假的迷你工具，只為了練習閱讀 ----
    static class Envelope {
        Object body;
        static Envelope build() { return new Envelope(); }
        Envelope setBody(Object b) {
            this.body = b;
            return this;                 // 交回自己，所以後面還能再接一個點
        }
    }
    record WithdrawRequest(String serialNo, int amount) { }
    record WithdrawResponse(String code) { }

    static class Courier {
        <T> T callAndWait(String addr, String key, Envelope req, Class<T> type) {
            System.out.println("寄到 " + addr + "，辦 " + key + "，內容 " + req.body);
            return type.cast(new WithdrawResponse("0"));
        }
    }
    static String targetAddress() { return "NODE1"; }

    public static void main(String[] args) {
        Courier remote = new Courier();

        // 寫法一：擠成一句
        WithdrawResponse a = remote.callAndWait(targetAddress(), "WITHDRAW",
            Envelope.build().setBody(new WithdrawRequest("S001", 3000)),
            WithdrawResponse.class);

        // 寫法二：每一步取名字
        String addr = targetAddress();
        WithdrawRequest form = new WithdrawRequest("S001", 3000);
        Envelope envelope = Envelope.build();
        envelope.setBody(form);
        WithdrawResponse b = remote.callAndWait(addr, "WITHDRAW", envelope, WithdrawResponse.class);

        System.out.println("結果相同? " + a.equals(b));
    }
}` },
  { h: 'Java 為什麼要設計成這樣？' },
  { why: [
    ['為什麼用 req.getRequestId()，不直接拿欄位？', 'C 的 struct 誰都能改。Java 把欄位藏起來，只開放方法，日後要加檢查、改名稱或改算法，呼叫的人都不用改。'],
    ['為什麼要包這麼多層？', '每一層只管一件事：表單管業務欄位，信封管傳輸，remote 管連線。明天換傳輸方式，提款單不必改。'],
    ['為什麼可以一直點下去？', '方法交回物件，就能接著做，省去一堆只用一次的變數。這叫鏈式呼叫。代價是太長會難讀，所以拆行並不丟臉。'],
    ['為什麼要傳 .class？', '程式執行時，工具要知道該把資料還原成哪種物件。傳型別進去，編譯器也能幫你檢查回傳值有沒有接錯。'],
    ['那是不是比 C 囉嗦？', '是。小程式用起來確實繁瑣。好處在幾十人改同一套系統時才明顯：改一處，不容易弄壞別處。']
  ] },
  { h: '換你讀：Handler 裡最短的一句' },
  { peel: { t: 'return tcc.tryTransfer(req).orThrow();', code: 'return ⟦a:tcc.tryTransfer(req)⟧⟦b:.orThrow()⟧;', steps: [
    [['a'], 1, '由左往右，先做第一段', '請 tcc 用 req 試著轉帳。它交回一個 Outcome，可以想成一個盒子，裡面裝著「成功的回應」或「失敗的原因」。', 'result = try_transfer(req);'],
    [['b'], 5, '再對盒子做第二段', '請盒子打開：成功就拿出回應，失敗就拋出例外。Outcome 是這個範例虛構的類別；真實專案中，在 Eclipse 對方法按 F3 就能看內容。', 'if (result.failed) goto error;\nreturn result.value;']
  ] } },
  { quiz: { q: '<code>req.getAmount().stripTrailingZeros().scale() &gt; 2</code> 在做什麼？', a: ['取金額 → 去掉小數尾端的 0 → 問有幾位小數 → 是否超過 2 位', '先問有幾位小數，再取金額', '把金額四捨五入到小數 2 位'], k: 0, x: '由左往右，一個點一個動作。例如 10.500 去掉尾端的 0 變成 10.5，只有 1 位小數，所以合格；10.555 有 3 位，會被退回。' } },
  { task: { t: '拆開存款那一句', d: '把範例中 <code>"DEPOSIT"</code> 那段呼叫，改寫成四到五行，每一步都取一個看得懂的變數名。', hint: 'Eclipse 可以代勞：選取 new DepositForm(...) 整段，按 Alt+Shift+L，會自動抽成變數。', sol: R`// 放回 tryTransfer() 裡使用，需要平台的套件
String addr = targetAddress();
DepositForm form = new DepositForm(
        req.getRequestId(), req.getSerialNo(),
        req.getFromAccount(), req.getToAccount(), req.getAmount());
var envelope = Envelope.build().setBody(form);
DepositReceipt receipt =
        remote.callAndWait(addr, "DEPOSIT", envelope, DepositReceipt.class);`, frag: 1 } }
] },
{ id: 'x2', n: '特別課 B', s: 'x', t: '一筆轉帳，為什麼拆成這樣？', why: '提款和存款在兩個服務裡，沒辦法用同一個資料庫交易包起來。這份程式的樣子，都是為了解決這件事。', b: [
  { h: '先玩一次：Try、Confirm、Cancel' },
  { p: '想像訂餐廳：先<b>保留座位</b>（Try），大家都能來就<b>確認</b>（Confirm），有人不能來就<b>取消保留</b>（Cancel）。轉帳也一樣，先凍結，不急著扣。選一種情況，按「下一步」。' },
  { lab: 'tcc' },
  { h: '兩個檔案，各管一件事' },
  { table: { h: ['檔案', '像什麼', '負責'], r: [
    ['TransferEntry', '服務台', '收下 TRANSFER 請求，交給後面，回覆結果'],
    ['TransferFlow', '承辦人', '檢查資料，依序通知提款與存款，宣告三個動作的名稱']
  ] } },
  { h: '那些 @ 是貼給框架看的便利貼' },
  { why: [
    ['@Endpoint', '「我是服務台，啟動時請把我找出來。」'],
    ['@Handles("TRANSFER")', '「這個代號的請求交給下面這個方法。」等於 C 裡 switch 的一個 case，只是由框架幫你查表。'],
    ['@Component', '「請幫我建立這個物件，誰需要就給誰。」所以你找不到 new TransferFlow(...)。'],
    ['@ThreeStep(...)', '「這三個方法是一組：先試、確認、取消。」框架看結果決定呼叫哪一個，所以在程式裡也找不到誰呼叫 confirmTransfer。']
  ] },
  { h: '為什麼這樣設計？' },
  { why: [
    ['為什麼 Handler 只有一行，還要多一個 Tcc 類別？', '接收請求和業務流程分開，各自好懂好測。另一個可能的原因：這類標註通常要「從別的物件呼叫進來」才會生效，寫在同一個類別裡自己呼叫自己，框架會攔不到（第 10 課有說明）。各平台不同，要看文件。'],
    ['為什麼 confirm 和 cancel 是空的？', '這一層沒有自己的資料要改。真正的解凍、入帳，在提款與存款服務各自的 Confirm／Cancel 裡，由協調者去呼叫。'],
    ['為什麼失敗時不自己把錢加回去？', '如果剛好在加回去之前當機，錢就卡住了。交給協調者記錄並負責收尾，比每支程式自己處理可靠。'],
    ['為什麼建構子要收 remote 和 config？', '承辦人不自己找工具，由框架發給他。測試時就能給他假的 remote，不必真的連到提款服務。'],
    ['為什麼欄位都是 private final？', '物件由所有交易共用，欄位只能放不變的工具。每筆交易的資料都從參數 req 進來，才不會互相蓋到。']
  ] },
  { h: '寫一個小型 TCC' },
  { java: R`import java.util.*;

public class TccDemo {
    interface Branch {
        boolean tryIt(int amt);
        void confirm(int amt);
        void cancel(int amt);
    }
    static class Withdraw implements Branch {
        int balance = 10000, frozen = 0;
        public boolean tryIt(int amt) {
            if (balance < amt) return false;
            balance -= amt;
            frozen += amt;                       // 先凍結，還沒真的扣掉
            return true;
        }
        public void confirm(int amt) { frozen -= amt; }
        public void cancel(int amt) { frozen -= amt; balance += amt; }
    }
    static class Deposit implements Branch {
        final boolean open;
        int balance = 500;
        Deposit(boolean open) { this.open = open; }
        public boolean tryIt(int amt) { return open; }      // 只檢查，不入帳
        public void confirm(int amt) { balance += amt; }
        public void cancel(int amt) { }
    }
    /** 協調者：全部 try 成功才 confirm，否則取消已經 try 過的。 */
    static String transfer(int amt, List<Branch> branches) {
        List<Branch> tried = new ArrayList<>();
        for (Branch b : branches) {
            if (!b.tryIt(amt)) {
                for (Branch t : tried) t.cancel(amt);
                return "取消";
            }
            tried.add(b);
        }
        for (Branch b : tried) b.confirm(amt);
        return "完成";
    }
    public static void main(String[] args) {
        for (boolean open : new boolean[] { true, false }) {
            Withdraw w = new Withdraw();
            Deposit d = new Deposit(open);
            String r = transfer(3000, List.of(w, d));
            System.out.println(r + "：轉出戶 " + w.balance + "，凍結 " + w.frozen + "，轉入戶 " + d.balance);
        }
    }
}` },
  { p: '這個版本省略了最難的部分：網路可能讓同一個 Confirm 或 Cancel 送來兩次，也可能 Cancel 比 Try 先到。真正的分支程式必須能處理重複與順序顛倒。' },
  { quiz: { q: '提款已凍結成功，接著存款服務回報帳號不存在。誰負責把凍結的錢放回去？', a: ['TransferFlow 的 catch 區塊', 'TransferFlow 的 cancelTransfer 方法', '提款服務自己的 Cancel，由協調者呼叫'], k: 2, x: 'catch 只把錯誤原樣回報，cancelTransfer 只寫 log。錢在提款服務那邊，所以由它自己的 Cancel 解凍。' } },
  { bug: { q: '範例中的檢查方法。如果 serialNo 是 null，而且框架沒有先擋下來，哪一行會先出錯？', code: R`static String validate(TransferRequest req) {
    if (req.getSerialNo().isBlank() || req.getRequestId().isBlank()) {
        return "serialNo and requestId are required";
    }
    if (req.getAmount().signum() <= 0) {
        return "amount must be greater than 0";
    }
    return null;
}`, k: [2], x: '點的左邊如果是 null，就沒有人可以做事，會拋出 NullPointerException。框架可能已先檢查欄位並擋下 null；請打開 TransferRequest，看欄位上有沒有 @NotNull 或 @NotBlank。' } },
  { task: { t: '用自己的話說一遍', d: '不看說明，對著 tryTransfer() 說出四句話：它先檢查什麼、第一個通知誰、第二個通知誰、失敗時誰收尾。說得出來，這份程式你就讀懂了。', hint: '只看每行最外層的動作：validate、callAndWait、callAndWait、catch、return。' } }
] });
// 第 18 課各題，能從這兩個檔案看出的線索
window.CLUE = {
  ver: '用了 String.isBlank()，所以至少是 Java 11；使用 @Component，底層有 Spring，但看不出版本。',
  entry: '類別加 @Endpoint，方法加 @Handles(...)。',
  life: 'TransferFlow 是 Spring 的 @Component，預設單例。範例的欄位只放工具，交易資料都走參數。',
  io: '每個事件各有一組 Request 與 Response 類別。',
  tx: '跨服務用 @ThreeStep 宣告 try、confirm、cancel 三個方法。',
  err: '用 BizException 帶 errorCode 與 errorMsg，再由 Outcome 傳回。',
  out: '用 Courier.callAndWait。範例裡沒有寫逾時在哪裡設定。',
  conf: '從建構子注入 AppSettings，再讀出目標地址。',
  test: 'validate() 是 static，且同 package 可見，可以直接寫單元測試。',
  log: '用 SLF4J，每行 log 都帶 serialNo，可以用它搜尋同一筆交易。'
};
