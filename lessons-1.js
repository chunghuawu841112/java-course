// 課程內容（一）：語言核心、維護既有程式
// 區塊種類：p 段落、h 小標、java 可執行範例、trace 逐步執行、quiz 選擇題、bug 找問題行、lab 實驗、table 表格、task 實作題
window.STAGES = [
  { id: 'a', t: '語言核心', d: '補齊語法與物件導向，先把 C 的直覺換成 Java 的' },
  { id: 'b', t: '維護既有程式', d: '讀懂、除錯、補測試，再動手改' },
  { id: 'c', t: '後端開發', d: 'Spring、REST 與 Oracle' },
  { id: 'd', t: '電文與系統整合', d: 'byte、bitmap、socket 與並行' },
  { id: 'e', t: '平台開發準備', d: '看懂平台怎麼呼叫你的程式，接上公司平台' }
];
const R = String.raw;
window.LESSONS = [
{ id: 'l1', s: 'a', t: '值、參考與字串', why: '寫過 C 的人最容易在這裡誤判：Java 沒有指標語法，但物件變數裝的正是「位址」。', b: [
  { p: 'Java 的參數傳遞只有一種：<b>複製變數裡的值</b>。基本型別（<code>int</code>、<code>long</code>、<code>boolean</code>）的值就是資料本身；物件變數的值是一個參考。所以方法可以透過複製來的參考修改同一個物件，卻不能讓呼叫端的變數改指別的物件。這和 C 傳 <code>char *p</code> 進函式，在函式裡改 <code>p</code> 不影響外面，是同一件事。' },
  { trace: { t: '逐步看 change() 做了什麼', code: R`static void change(int n, StringBuilder sb) {
    n = 99;
    sb.append("-A");
    sb = new StringBuilder("NEW");
    sb.append("-B");
}
// 呼叫端
int n = 1;
StringBuilder sb = new StringBuilder("ATM");
change(n, sb);
System.out.println(n + " " + sb);`, f: [
    [9, { 'main.n': '1', 'main.sb': '→ 物件①', '物件①': '"ATM"' }, '呼叫端準備好一個整數和一個物件。'],
    [1, { 'main.n': '1', 'main.sb': '→ 物件①', 'change.n': '1', 'change.sb': '→ 物件①', '物件①': '"ATM"' }, '進入方法：兩個變數的值都被複製一份，兩個 sb 指向同一個物件。'],
    [2, { 'main.n': '1', 'main.sb': '→ 物件①', 'change.n': '99', 'change.sb': '→ 物件①', '物件①': '"ATM"' }, '只改到複製品，main.n 不動。'],
    [3, { 'main.n': '1', 'main.sb': '→ 物件①', 'change.n': '99', 'change.sb': '→ 物件①', '物件①': '"ATM-A"' }, '沿著參考改到物件本身，呼叫端看得到。'],
    [4, { 'main.n': '1', 'main.sb': '→ 物件①', 'change.n': '99', 'change.sb': '→ 物件②', '物件①': '"ATM-A"', '物件②': '"NEW"' }, 'change.sb 改指新物件，main.sb 仍指向物件①。'],
    [5, { 'main.n': '1', 'main.sb': '→ 物件①', 'change.n': '99', 'change.sb': '→ 物件②', '物件①': '"ATM-A"', '物件②': '"NEW-B"' }, '之後的修改都落在物件②。'],
    [11, { 'main.n': '1', 'main.sb': '→ 物件①', '物件①': '"ATM-A"' }, '印出 1 ATM-A。物件②已沒有人參考，之後由 GC 回收。']
  ] } },
  { h: '== 比參考，equals 比內容' },
  { p: '<code>==</code> 用在物件上，問的是「是不是同一個物件」。字串常數會共用，所以 <code>==</code> 有時剛好成立，上線後從電文或資料庫讀進來的字串就不成立了。比內容一律用 <code>equals</code>；可能是 null 時用 <code>Objects.equals(a, b)</code>。' },
  { java: R`public class StringDemo {
    public static void main(String[] args) {
        String a = "00";
        String b = "00";
        String c = new String("00");      // 模擬從電文解析出來的字串
        System.out.println("a == b      " + (a == b));
        System.out.println("a == c      " + (a == c));
        System.out.println("a.equals(c) " + a.equals(c));

        String s = "twd";
        s.toUpperCase();                  // 回傳新字串，原本的 s 不變
        System.out.println(s);
        s = s.toUpperCase();
        System.out.println(s);
    }
}` },
  { quiz: { q: '<code>Integer a = 128, b = 128;</code> 之後，<code>a == b</code> 的結果是？', a: ['true', 'false', '編譯錯誤'], k: 1, x: '兩個 Integer 是不同物件。Java 只保證快取 -128 到 127，所以換成 127 會得到 true。這種 bug 常在序號變大之後才出現，請用 equals 或先轉成 int。' } },
  { task: { t: '安全比對回應碼', d: '寫一個 <code>sameCode(String a, String b)</code>：兩邊都可能是 null，也可能帶尾端空白（例如資料庫的 CHAR 欄位）。兩個 null 視為相同，null 與空字串視為不同。', hint: '先把「去尾端空白」抽成一個能接受 null 的小方法，再交給 Objects.equals。', sol: R`import java.util.Objects;

public class SameCode {
    static String rtrim(String s) {
        if (s == null) return null;
        int end = s.length();
        while (end > 0 && s.charAt(end - 1) == ' ') end--;
        return s.substring(0, end);
    }
    static boolean sameCode(String a, String b) {
        return Objects.equals(rtrim(a), rtrim(b));
    }
    public static void main(String[] args) {
        System.out.println(sameCode("00", "00  "));
        System.out.println(sameCode(null, null));
        System.out.println(sameCode(null, ""));
    }
}` } }
] },
{ id: 'l2', s: 'a', t: '介面與多型', why: '當交易類型越加越多，介面能讓你新增一個類別就好，不必再打開那個五百行的 switch。', b: [
  { p: '在 C 裡，依訊息代碼分流通常是 <code>switch</code> 或函式指標表。Java 的介面就是「有型別檢查的函式指標表」：呼叫端只認得介面，實際執行哪一段由物件決定。' },
  { java: R`import java.util.*;

public class HandlerDemo {
    interface TxnHandler {
        boolean supports(String mti);
        String handle(Map<String, String> msg);
    }
    static class WithdrawHandler implements TxnHandler {
        public boolean supports(String mti) { return "0200".equals(mti); }
        public String handle(Map<String, String> msg) {
            return "提款 " + msg.get("amount");
        }
    }
    static class ReversalHandler implements TxnHandler {
        public boolean supports(String mti) { return "0420".equals(mti); }
        public String handle(Map<String, String> msg) {
            return "沖正 STAN=" + msg.get("stan");
        }
    }
    static class Router {
        private final List<TxnHandler> handlers;
        Router(List<TxnHandler> handlers) { this.handlers = handlers; }
        String route(String mti, Map<String, String> msg) {
            for (TxnHandler h : handlers) {
                if (h.supports(mti)) return h.handle(msg);
            }
            throw new IllegalArgumentException("不支援的 MTI: " + mti);
        }
    }
    public static void main(String[] args) {
        Router r = new Router(List.of(new WithdrawHandler(), new ReversalHandler()));
        System.out.println(r.route("0200", Map.of("amount", "3000")));
        System.out.println(r.route("0420", Map.of("stan", "000123")));
    }
}` },
  { p: 'Router 完全不知道有哪些交易。新增交易時只加一個類別並放進清單，既有程式不必改，也就不必重測。Spring 會自動幫你組好這份清單，第 10 課會看到。' },
  { h: '介面、抽象類別、組合，怎麼選' },
  { table: { h: ['需求', '選擇', '理由'], r: [
    ['約定「能做什麼」', '介面', '一個類別可以實作多個介面，也最容易在測試中替換'],
    ['多個子類共用固定流程', '抽象類別', '流程寫在父類別，子類別只填差異步驟'],
    ['只是想重用某段功能', '組合（放一個欄位）', '不會繼承到不需要的方法，日後也容易抽換']
  ] } },
  { p: '欄位預設寫 <code>private final</code>。final 欄位在建構子之後不能改指別的物件，讀程式的人就少追一個變數，多執行緒下也比較安全。' },
  { quiz: { q: '下面這段執行 <code>new Sub()</code> 會印出什麼？', code: R`class Base {
    Base() { init(); }
    void init() { }
}
class Sub extends Base {
    String code = "00";
    void init() { System.out.println(code); }
}`, a: ['00', 'null', '空字串', 'NullPointerException'], k: 1, x: '父類別建構子先執行，這時呼叫到的是子類別的 init()，但子類別的欄位還沒初始化，所以是 null。結論：建構子裡不要呼叫可以被覆寫的方法。' } },
  { task: { t: '加入餘額查詢', d: '為 HandlerDemo 新增 MTI 為 <code>0100</code> 的 <code>InquiryHandler</code>，回傳「查詢 帳號末四碼」。限制：不能修改 Router。', hint: '帳號長度可能不足四碼，先決定這時要怎麼處理。', sol: R`import java.util.*;

public class InquiryDemo {
    interface TxnHandler {
        boolean supports(String mti);
        String handle(Map<String, String> msg);
    }
    static class InquiryHandler implements TxnHandler {
        public boolean supports(String mti) { return "0100".equals(mti); }
        public String handle(Map<String, String> msg) {
            String acct = msg.getOrDefault("account", "");
            String last4 = acct.length() <= 4 ? acct : acct.substring(acct.length() - 4);
            return "查詢 " + last4;
        }
    }
    public static void main(String[] args) {
        TxnHandler h = new InquiryHandler();
        System.out.println(h.handle(Map.of("account", "001234567890")));
        System.out.println(h.handle(Map.of("account", "12")));
    }
}` } }
] },
{ id: 'l3', s: 'a', t: '集合、泛型與 equals', why: '「明明放進 Map 了卻拿不到」幾乎都是 equals 和 hashCode 的問題。', b: [
  { table: { h: ['你要做的事', '用這個', '注意'], r: [
    ['依順序存取', 'ArrayList', '幾乎總是比 LinkedList 快'],
    ['用鍵查值', 'HashMap', '走訪順序不固定'],
    ['查值，且保留放入順序', 'LinkedHashMap', '適合輸出固定欄位順序的 JSON'],
    ['查值，且依鍵排序', 'TreeMap', '適合 ISO 8583 依欄位編號輸出'],
    ['多執行緒共用', 'ConcurrentHashMap', '鍵和值都不能是 null'],
    ['唯讀清單', 'List.of(...)', '不能修改、不能放 null（Java 9 起）']
  ] } },
  { h: 'HashMap 怎麼找到你的資料' },
  { p: 'HashMap 先用鍵的 <code>hashCode()</code> 算出在哪一格，再用 <code>equals()</code> 在那一格裡逐一比對。自訂類別若沒有覆寫這兩個方法，預設比的是「是不是同一個物件」，內容相同也找不到。覆寫時兩個必須一起覆寫；Java 16 起用 <code>record</code> 就會自動產生。' },
  { java: R`import java.util.*;

public class KeyDemo {
    static class OldKey {                     // 沒有 equals / hashCode
        final String terminal, stan;
        OldKey(String t, String s) { terminal = t; stan = s; }
    }
    record TxnKey(String terminal, String stan) { }   // 自動產生

    public static void main(String[] args) {
        Map<OldKey, String> m1 = new HashMap<>();
        m1.put(new OldKey("T001", "000123"), "原交易");
        System.out.println(m1.get(new OldKey("T001", "000123")));

        Map<TxnKey, String> m2 = new HashMap<>();
        m2.put(new TxnKey("T001", "000123"), "原交易");
        System.out.println(m2.get(new TxnKey("T001", "000123")));
    }
}` },
  { h: '泛型的兩個重點' },
  { p: '第一，泛型只在編譯期檢查，執行時 <code>List&lt;String&gt;</code> 和 <code>List&lt;Integer&gt;</code> 是同一個類別。看到「unchecked」警告，代表編譯器已經無法保證型別，之後可能在別的地方爆出 ClassCastException。' },
  { p: '第二，<code>List&lt;Integer&gt;</code> 不是 <code>List&lt;Number&gt;</code> 的子型別。方法只讀取時寫 <code>List&lt;? extends Number&gt;</code>，只寫入時寫 <code>List&lt;? super Integer&gt;</code>，呼叫端就能傳入更多種清單。' },
  { quiz: { q: '<code>List&lt;Integer&gt; list = new ArrayList&lt;&gt;(List.of(5, 1, 3)); list.remove(1);</code> 之後 list 是？', a: ['[5, 3]', '[5, 1, 3]', '[1, 3]', '拋出例外'], k: 0, x: '傳入 int 會選到 remove(int index)，移除的是索引 1 的元素。要移除「值為 1」的元素得寫 list.remove(Integer.valueOf(1))。' } },
  { task: { t: '各幣別加總', d: '給一串「幣別,金額」字串，統計每個幣別的總額，並依幣別代碼排序印出。金額用 BigDecimal。', hint: 'Map.merge(key, value, BigDecimal::add) 會處理「第一次出現」與「已經存在」兩種情況。', sol: R`import java.math.BigDecimal;
import java.util.*;

public class SumByCurrency {
    static Map<String, BigDecimal> sum(List<String> lines) {
        Map<String, BigDecimal> total = new TreeMap<>();
        for (String line : lines) {
            String[] p = line.split(",");
            total.merge(p[0], new BigDecimal(p[1]), BigDecimal::add);
        }
        return total;
    }
    public static void main(String[] args) {
        System.out.println(sum(List.of("USD,100.50", "JPY,10000", "USD,20.25")));
    }
}` } }
] },
{ id: 'l4', s: 'a', t: '例外與資源管理', why: 'C 靠回傳碼，忘了檢查就繼續跑；Java 靠例外，忘了處理會停下來。真正危險的是把例外吞掉。', b: [
  { p: '例外分兩類。<b>Checked</b>（如 <code>IOException</code>、<code>SQLException</code>）編譯器強迫你處理，代表外部環境可能失敗。<b>Unchecked</b>（<code>RuntimeException</code> 的子類）多半是程式錯誤，或上層才有能力處理的狀況。' },
  { table: { h: ['情況', '做法'], r: [
    ['這一層能補救（重試、改用預設值）', '在這裡 catch，並記錄發生了什麼'],
    ['這一層無法補救', '不要 catch，讓它往上傳'],
    ['想換成對上層有意義的例外', '包裝後再拋，第二個參數一定要放原例外'],
    ['最外層（執行緒、控制器、主迴圈）', 'catch 全部，記 log，回覆錯誤碼，確保服務不中斷']
  ] } },
  { h: 'try-with-resources 取代 goto cleanup' },
  { p: '只要類別實作 <code>AutoCloseable</code>，宣告在 <code>try (...)</code> 裡就一定會被關閉，順序與開啟相反，而且<b>在 catch 執行之前</b>就關好。' },
  { trace: { t: '關閉與 catch 的順序', code: R`try (Res conn = new Res("連線");
     Res stmt = new Res("敘述")) {
    System.out.println("執行 SQL");
    throw new IllegalStateException("逾時");
} catch (IllegalStateException e) {
    System.out.println("catch: " + e.getMessage());
} finally {
    System.out.println("finally");
}`, f: [
    [1, { '連線': '開啟' }, '第一個資源開啟。'],
    [2, { '連線': '開啟', '敘述': '開啟' }, '第二個資源開啟。'],
    [3, { '連線': '開啟', '敘述': '開啟', '輸出': '執行 SQL' }, '進入 try 區塊。'],
    [4, { '連線': '開啟', '敘述': '開啟', '例外': '逾時' }, '拋出例外，準備離開區塊。'],
    [2, { '連線': '開啟', '敘述': '已關閉', '例外': '逾時' }, '後開的先關。'],
    [1, { '連線': '已關閉', '敘述': '已關閉', '例外': '逾時' }, '再關先開的。'],
    [6, { '連線': '已關閉', '敘述': '已關閉', '輸出': 'catch: 逾時' }, '資源都關好之後才進 catch，所以 catch 裡不能再用 conn。'],
    [8, { '連線': '已關閉', '敘述': '已關閉', '輸出': 'finally' }, '最後執行 finally。']
  ] } },
  { java: R`public class WrapDemo {
    static class TxnException extends RuntimeException {
        final String code;
        TxnException(String code, String msg, Throwable cause) {
            super(msg, cause);            // 保留原因，stack trace 才會有 Caused by
            this.code = code;
        }
    }
    static int parseAmount(String s) {
        try {
            return Integer.parseInt(s);
        } catch (NumberFormatException e) {
            throw new TxnException("E101", "金額欄位格式錯誤: [" + s + "]", e);
        }
    }
    public static void main(String[] args) {
        try {
            parseAmount("12A0");
        } catch (TxnException e) {
            System.out.println(e.code + " " + e.getMessage());
            System.out.println("原因: " + e.getCause().getMessage());
        }
    }
}` },
  { quiz: { q: '這個方法回傳什麼？', code: R`static int f() {
    try {
        throw new RuntimeException("失敗");
    } finally {
        return 1;
    }
}`, a: ['拋出 RuntimeException', '回傳 1，例外消失', '編譯錯誤'], k: 1, x: 'finally 裡的 return 會蓋掉正在往外拋的例外，錯誤就這樣無聲消失。finally 只做清理，不要 return。' } },
  { bug: { q: '這段程式讓線上問題查不到原因。最該修的是哪一行？', code: R`String send(String req) {
    try (Socket s = new Socket(host, port)) {
        return exchange(s, req);
    } catch (Exception e) {
        log.error("send error: " + e.getMessage());
        return "";
    }
}`, k: [5], x: '只記 getMessage() 會丟掉 stack trace，而且許多例外的 message 是 null。應寫 log.error("send error", e)。第 6 行回傳空字串也有問題：上層分不出「對方回空」和「連線失敗」，應改為拋出例外。' } },
  { task: { t: '修好 send()', d: '改寫上面的 send()：保留完整原因，並讓上層能分辨「連不上」（可以安全重送）與「送出後沒收到回應」（結果未知，不能直接重送）。', hint: '建立連線與交換資料分成兩個 try；SocketTimeoutException 是 IOException 的子類。', sol: R`import java.io.*;
import java.net.*;

public class SafeSend {
    static class NotSentException extends RuntimeException {
        NotSentException(String m, Throwable c) { super(m, c); }
    }
    static class UnknownResultException extends RuntimeException {
        UnknownResultException(String m, Throwable c) { super(m, c); }
    }
    static String send(String host, int port, String req) {
        Socket s = new Socket();
        try {
            s.connect(new InetSocketAddress(host, port), 1000);
        } catch (IOException e) {
            try { s.close(); } catch (IOException ignored) { }
            throw new NotSentException("連線失敗 " + host + ":" + port, e);
        }
        try (s) {                          // Java 9 起可直接放既有變數
            s.setSoTimeout(1000);
            PrintWriter w = new PrintWriter(s.getOutputStream(), true);
            w.println(req);
            BufferedReader r = new BufferedReader(new InputStreamReader(s.getInputStream()));
            String line = r.readLine();
            if (line == null) throw new EOFException("對方關閉連線");
            return line;
        } catch (IOException e) {
            throw new UnknownResultException("已送出但未收到回應", e);
        }
    }
    public static void main(String[] args) throws Exception {
        int freePort;
        try (ServerSocket tmp = new ServerSocket(0)) { freePort = tmp.getLocalPort(); }
        try {
            send("127.0.0.1", freePort, "HELLO");
        } catch (NotSentException e) {
            System.out.println("可重送: " + e.getCause().getClass().getSimpleName());
        }
    }
}` } }
] },
{ id: 'l5', s: 'a', t: 'Java 8 到 21 的語法', why: '老系統停在 Java 8、新平台多半要求 17 以上，你會同時維護兩個世代的寫法。', b: [
  { table: { h: ['版本', 'class 檔版本', '最常用到的新東西'], r: [
    ['8', '52', 'lambda、Stream、Optional、java.time'],
    ['11', '55', 'var（10 起）、HttpClient、String.isBlank()'],
    ['17', '61', 'switch 運算式、文字區塊、record、instanceof 型別樣式、sealed'],
    ['21', '65', 'switch 型別樣式、虛擬執行緒']
  ] } },
  { p: '看到 <code>UnsupportedClassVersionError ... class file version 61.0 ... up to 52.0</code>，意思是「用 Java 17 編譯，卻拿 Java 8 執行」。解法是換執行環境，或以 <code>javac --release 8</code> 重新編譯；相依套件也必須支援該版本。' },
  { h: '一個例子看完四種寫法' },
  { java: R`import java.math.BigDecimal;
import java.util.*;
import java.util.stream.*;

public class StreamDemo {
    record Txn(String ccy, BigDecimal amt, String rc) { }

    static String describe(String rc) {
        return switch (rc) {                       // switch 運算式
            case "00" -> "成功";
            case "51" -> "餘額不足";
            default -> "其他(" + rc + ")";
        };
    }
    public static void main(String[] args) {
        var txns = List.of(
            new Txn("USD", new BigDecimal("100.50"), "00"),
            new Txn("JPY", new BigDecimal("10000"), "51"),
            new Txn("USD", new BigDecimal("20.25"), "00"));

        Map<String, BigDecimal> ok = txns.stream()
            .filter(t -> "00".equals(t.rc()))
            .collect(Collectors.groupingBy(Txn::ccy, TreeMap::new,
                Collectors.reducing(BigDecimal.ZERO, Txn::amt, BigDecimal::add)));
        System.out.println(ok);

        txns.stream().map(t -> t.ccy() + " " + describe(t.rc()))
            .forEach(System.out::println);

        Optional<Txn> eur = txns.stream().filter(t -> t.ccy().equals("EUR")).findFirst();
        System.out.println(eur.map(Txn::amt).orElse(BigDecimal.ZERO));

        Object o = txns.get(0);
        if (o instanceof Txn t && t.amt().signum() > 0) {   // 免再轉型
            System.out.println("第一筆 " + t.ccy());
        }
    }
}` },
  { p: 'Stream 適合「篩選、轉換、彙總」。需要中途跳出、處理 checked exception 或同時更新多個變數時，用一般迴圈更清楚。<code>Optional</code> 適合當回傳值，不要拿來當欄位或參數。' },
  { quiz: { q: '這段會印出什麼？', code: R`Stream.of("A", "B")
      .map(s -> { System.out.println(s); return s; });`, a: ['A 和 B', '什麼都沒有', '只有 A'], k: 1, x: 'Stream 是延遲執行的，沒有 collect、forEach、count 這類終端操作就不會動。看到「log 沒印」時，先檢查有沒有終端操作。' } },
  { task: { t: '改寫成 Stream，再判斷值不值得', d: '把「找出金額大於 1000 的交易，取終端機代號，去重後排序」寫成 Stream。寫完後用一句話說明它比迴圈好在哪裡，或不好在哪裡。', hint: '順序是 filter → map → distinct → sorted → toList（Java 16 起；較舊版本用 collect(Collectors.toList())）。', sol: R`import java.util.*;

public class BigTerminals {
    record Txn(String terminal, long amount) { }
    static List<String> find(List<Txn> txns) {
        return txns.stream()
            .filter(t -> t.amount() > 1000)
            .map(Txn::terminal)
            .distinct()
            .sorted()
            .toList();
    }
    public static void main(String[] args) {
        System.out.println(find(List.of(new Txn("T02", 3000), new Txn("T01", 5000),
            new Txn("T02", 9000), new Txn("T03", 500))));
    }
}` } }
] },
{ id: 'l6', s: 'b', t: '讀懂別人的程式', why: '接手系統時，目標不是讀完每一行，而是能說出「一筆交易從哪裡進來、經過誰、從哪裡出去」。', b: [
  { h: '用一筆交易當線索' },
  { table: { h: ['順序', '找什麼', '怎麼找'], r: [
    ['一', '入口', 'main、@RestController、排程、ServerSocket.accept'],
    ['二', '設定', 'application.yml、properties、啟動腳本的 -D 與 -cp'],
    ['三', '出口', '搜尋 JDBC、HttpClient、Socket、MQ 的呼叫點'],
    ['四', '主線', '從入口走到出口，只記類別名稱與資料型別的轉換'],
    ['五', '例外路徑', '逾時、重複、格式錯誤時會走到哪裡']
  ] } },
  { p: 'Eclipse 裡最省時間的四個鍵：<b>F3</b> 跳到定義、<b>Ctrl+Shift+G</b> 找誰用到它、<b>Ctrl+Alt+H</b> 看呼叫階層、<b>F4</b> 看型別階層。遇到介面時 F3 只會停在介面，按 <b>Ctrl+T</b> 才列得出實作類別。' },
  { h: 'stack trace 從「Caused by」讀起' },
  { p: '最上面是最後包裝的例外，<b>最下面的 Caused by 才是起點</b>。在那一段裡，由上往下找到第一個屬於自己專案的 package，通常就是該打開的檔案。' },
  { bug: { q: '自己的程式在 <code>demo.gateway</code> 底下。你應該先打開哪一行指到的位置？', code: R`java.lang.IllegalStateException: 處理回應失敗
    at demo.gateway.ReplyService.handle(ReplyService.java:48)
    at demo.gateway.Main.main(Main.java:12)
Caused by: org.json.JSONException: A JSONObject text must begin with '{'
    at org.json.JSONTokener.syntaxError(JSONTokener.java:507)
    at org.json.JSONObject.<init>(JSONObject.java:222)
    at demo.gateway.ReplyParser.parse(ReplyParser.java:31)
    at demo.gateway.ReplyService.handle(ReplyService.java:45)
    ... 1 more`, k: [7], x: 'ReplyParser.java 第 31 行是根因段落裡第一個自己的程式。org.json 本身通常沒壞，要看的是傳進去的字串：把前幾個 byte 印成十六進位，檢查是否有 BOM、空回應或錯誤頁。' } },
  { h: '只有 JAR、沒有原始碼時' },
  { java: R`# 列出內容，先看 package 結構與設定檔
jar tf app.jar

# 看啟動類別與相依路徑
unzip -p app.jar META-INF/MANIFEST.MF

# 看某個類別有哪些方法；-v 可看到 major version（61 就是 Java 17）
javap -cp app.jar -p demo.gateway.ReplyParser
javap -cp app.jar -v demo.gateway.ReplyParser | grep major

# 執行中的程式卡住時，印出所有執行緒正在做什麼
jps -l
jstack <pid>`, lang: 'sh' },
  { quiz: { q: '編譯成功，執行時卻出現 <code>NoSuchMethodError</code>，最可能的原因是？', a: ['方法名稱打錯', '執行時載入的套件版本和編譯時不同', '方法是 private', '記憶體不足'], k: 1, x: '名稱打錯在編譯時就會失敗。執行時才找不到，代表 classpath 上先載入了另一個版本的類別。用 mvn dependency:tree 找出重複的套件。' } },
  { task: { t: '三十分鐘畫出系統地圖', d: '挑一個你手上的 Java 專案，用上面的五個步驟追一筆交易，寫下：入口類別、三個關鍵類別、所有對外連線、設定檔位置、逾時時會發生什麼。寫不出來的那一項，就是下一步要問人的問題。', hint: '限制時間很重要。看到有趣但不在主線上的程式，先記下來，不要點進去。' } }
] },
{ id: 'l7', s: 'b', t: '除錯與常見地雷', why: '金額、日期、固定長度字串，是金融系統的 Java 程式最常出錯的三個地方。', b: [
  { h: '先重現，再縮小範圍' },
  { p: '固定流程：用最小輸入重現 → 說出「預期」與「實際」→ 對半切找出第一個出錯的位置 → 改一件事 → 用同一筆輸入驗證。在 Eclipse 可對中斷點按右鍵設條件，例如 <code>stan.equals("000123")</code>，就不必在迴圈裡一直按 F8。' },
  { java: R`import java.math.BigDecimal;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

public class TrapDemo {
    public static void main(String[] args) {
        // 金額：用 double 建構會帶進二進位誤差
        System.out.println(new BigDecimal(0.1));
        System.out.println(new BigDecimal("0.1"));
        // 金額：equals 連小數位數都比，要用 compareTo
        BigDecimal a = new BigDecimal("1.0"), b = new BigDecimal("1.00");
        System.out.println(a.equals(b) + " " + (a.compareTo(b) == 0));

        // 日期：YYYY 是「週所屬年」，年底會跳到隔年
        LocalDate d = LocalDate.of(2026, 12, 28);
        System.out.println(d.format(DateTimeFormatter.ofPattern("YYYYMMdd", Locale.US)));
        System.out.println(d.format(DateTimeFormatter.ofPattern("yyyyMMdd", Locale.US)));

        // 時間：hh 是 12 小時制
        LocalTime t = LocalTime.of(15, 30);
        System.out.println(t.format(DateTimeFormatter.ofPattern("hhmm")));
        System.out.println(t.format(DateTimeFormatter.ofPattern("HHmm")));

        // 時區：同一瞬間，在不同時區是不同的日期
        Instant i = Instant.parse("2026-12-27T16:30:00Z");
        System.out.println(i.atZone(ZoneId.of("UTC")).toLocalDate());
        System.out.println(i.atZone(ZoneId.of("Asia/Taipei")).toLocalDate());
    }
}` },
  { bug: { q: '點出會讓下午的交易時間錯 12 小時的那一行。', code: R`String toHostTime(LocalDateTime now) {
    String date = now.format(ofPattern("yyyyMMdd"));
    String time = now.format(ofPattern("hhmmss"));
    return date + time;
}`, k: [3], x: 'hh 會把 15 點格式化成 03。24 小時制要用 HH。上午測試永遠不會發現這個錯誤，所以測試案例要包含下午的時間。' } },
  { bug: { q: '對方偶爾會送來較短的電文，哪一行會拋出 <code>StringIndexOutOfBoundsException</code>？', code: R`String parseRc(String msg) {
    if (msg == null) return "96";
    String body = msg.trim();
    String rc = body.substring(20, 22);
    return rc;
}`, k: [4], x: '長度不足 22 就會拋例外。真正的陷阱在第 3 行：trim() 會去掉固定長度電文的前後空白，使長度改變、位置位移。固定長度電文不要 trim 整串，先切欄位，再修剪各欄。' } },
  { quiz: { q: '外幣換算要保留兩位小數，<code>amt.divide(rate)</code> 有時會拋出 ArithmeticException，原因是？', a: ['rate 太小', '商是無限小數，沒有指定位數與進位方式', 'BigDecimal 不支援除法'], k: 1, x: '寫成 amt.divide(rate, 2, RoundingMode.HALF_UP)。進位方式屬於業務規則，要依規格決定，不要自己猜。' } },
  { task: { t: '解析電文金額', d: '寫 <code>parseAmount(String digits, int scale)</code>，把 <code>"000000012345"</code> 和 2 轉成 <code>123.45</code>。日圓的 scale 是 0。空白、null、非數字都要拋出看得懂的例外。過程中不能使用 double。', hint: 'BigDecimal 有接受 (BigInteger, int scale) 的建構子。', sol: R`import java.math.*;

public class ParseAmount {
    static BigDecimal parseAmount(String digits, int scale) {
        if (digits == null || !digits.matches("[0-9]+"))
            throw new IllegalArgumentException("金額欄位不是數字: [" + digits + "]");
        return new BigDecimal(new BigInteger(digits), scale);
    }
    public static void main(String[] args) {
        System.out.println(parseAmount("000000012345", 2));
        System.out.println(parseAmount("000000012345", 0));
        try { parseAmount("   ", 2); }
        catch (IllegalArgumentException e) { System.out.println(e.getMessage()); }
    }
}` } }
] },
{ id: 'l8', s: 'b', t: '單元測試', why: '改舊程式最怕的是「不知道改壞了什麼」。測試把這個問題變成一次幾秒鐘的執行。', b: [
  { h: 'JUnit 5 的基本形狀' },
  { java: R`import static org.junit.jupiter.api.Assertions.*;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class ParseAmountTest {
    @Test
    void 兩位小數幣別() {
        assertEquals(new BigDecimal("123.45"),
            ParseAmount.parseAmount("000000012345", 2));
    }
    @Test
    void 日圓沒有小數() {
        assertEquals(new BigDecimal("12345"),
            ParseAmount.parseAmount("000000012345", 0));
    }
    @Test
    void 空白欄位要拋出例外() {
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class,
            () -> ParseAmount.parseAmount("   ", 2));
        assertTrue(e.getMessage().contains("不是數字"));
    }
}`, lib: 1 },
  { p: '每個測試只驗證一件事，名稱寫出規則，失敗時不看程式碼就知道哪條規則壞了。測試資料優先挑邊界：零、最大長度、少一碼、跨日、下午時間。' },
  { h: '舊程式先寫「現況測試」' },
  { p: '接手沒有測試的程式時，先不要判斷對錯。拿幾筆實際輸入執行，把目前的輸出原樣寫成預期值，這叫 characterization test。它的任務是在你重構時發出警報。發現現況本身是錯的，就另外記下來，分開修改。' },
  { h: '讓時間與外部系統可以替換' },
  { p: '程式裡直接呼叫 <code>LocalDateTime.now()</code> 或 <code>new Socket()</code>，測試就無法控制結果。做法是從建構子把它們傳進來。Java 內建的 <code>Clock</code> 專門處理時間。' },
  { java: R`import java.time.*;

public class ClockDemo {
    static class CutoffService {
        private final Clock clock;
        CutoffService(Clock clock) { this.clock = clock; }
        /** 15:30（含）以後算次一帳務日。未處理假日。 */
        LocalDate businessDate() {
            LocalDateTime now = LocalDateTime.now(clock);
            return now.toLocalTime().isBefore(LocalTime.of(15, 30))
                ? now.toLocalDate() : now.toLocalDate().plusDays(1);
        }
    }
    static Clock at(String isoLocal) {
        ZoneId tpe = ZoneId.of("Asia/Taipei");
        return Clock.fixed(LocalDateTime.parse(isoLocal).atZone(tpe).toInstant(), tpe);
    }
    public static void main(String[] args) {
        System.out.println(new CutoffService(at("2026-12-28T15:29:59")).businessDate());
        System.out.println(new CutoffService(at("2026-12-28T15:30:00")).businessDate());
        // 正式環境：new CutoffService(Clock.system(ZoneId.of("Asia/Taipei")))
    }
}` },
  { quiz: { q: '哪一個測試最有價值？', a: ['驗證 getter 會回傳 setter 設定的值', '驗證截止時間前一秒與當下的帳務日不同', '呼叫方法但沒有任何 assert', '驗證私有方法被呼叫了三次'], k: 1, x: '它鎖住一條業務規則的邊界。只測 getter 或只計算呼叫次數，程式改壞了可能照樣通過；沒有 assert 的測試只能證明沒有拋例外。' } },
  { task: { t: '替 businessDate() 補齊案例', d: '列出至少五個測試案例，再用 JUnit 寫出來。提示方向：截止前後、跨月、跨年、午夜。寫完後故意把 isBefore 改成 isAfter，確認測試真的會失敗。', hint: '最後一步很重要：沒看過它失敗的測試，不能確定它有在檢查。', sol: R`import static org.junit.jupiter.api.Assertions.assertEquals;
import java.time.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class CutoffServiceTest {
    @ParameterizedTest
    @CsvSource({
        "2026-12-28T00:00:00, 2026-12-28",
        "2026-12-28T15:29:59, 2026-12-28",
        "2026-12-28T15:30:00, 2026-12-29",
        "2026-11-30T16:00:00, 2026-12-01",
        "2026-12-31T23:59:59, 2027-01-01"
    })
    void 帳務日(String now, String expected) {
        ClockDemo.CutoffService s = new ClockDemo.CutoffService(ClockDemo.at(now));
        assertEquals(LocalDate.parse(expected), s.businessDate());
    }
}`, lib: 1 } }
] },
{ id: 'l9', s: 'b', t: '小步重構', why: '重構的定義是「行為不變、結構變好」。每一步都小到能立刻驗證，才不會變成重寫。', b: [
  { p: '安全的節奏：先有測試 → 只做一種改動 → 跑測試 → commit。重構和改功能分成不同的 commit，出事時才找得到是哪一個造成的。' },
  { h: '從巢狀 if 到看得懂的規則' },
  { java: R`public class RefactorDemo {
    // 改之前
    static String before(String type, int amt, boolean vip) {
        String r = "";
        if (type != null) {
            if (type.equals("W")) {
                if (amt > 0) {
                    if (amt <= 20000 || (vip && amt <= 50000)) {
                        r = "00";
                    } else { r = "61"; }
                } else { r = "13"; }
            } else { r = "40"; }
        } else { r = "30"; }
        return r;
    }

    // 改之後：先排除、再說規則，數字有名字
    static final int LIMIT = 20_000;
    static final int VIP_LIMIT = 50_000;
    static String after(String type, int amt, boolean vip) {
        if (type == null) return "30";
        if (!type.equals("W")) return "40";
        if (amt <= 0) return "13";
        int limit = vip ? VIP_LIMIT : LIMIT;
        return amt <= limit ? "00" : "61";
    }

    public static void main(String[] args) {
        int checked = 0, diff = 0;
        for (String type : new String[] { null, "W", "X" })
            for (int amt : new int[] { -1, 0, 1, 20000, 20001, 50000, 50001 })
                for (boolean vip : new boolean[] { true, false }) {
                    checked++;
                    if (!before(type, amt, vip).equals(after(type, amt, vip))) diff++;
                }
        System.out.println("比對 " + checked + " 組，不一致 " + diff + " 組");
    }
}` },
  { p: '這個 main 把新舊版本並排執行，比對所有邊界組合。舊程式難以寫測試時，這是最快的驗證方式。' },
  { table: { h: ['看到這個', '改成這樣', 'Eclipse 快捷鍵'], r: [
    ['一段需要註解才懂的程式', '抽成方法，用名稱代替註解', 'Alt+Shift+M'],
    ['意義不明的變數名', '重新命名', 'Alt+Shift+R'],
    ['重複出現的運算式', '抽成區域變數', 'Alt+Shift+L'],
    ['三個以上總是一起傳的參數', '包成 record 或類別', '選單 Refactor'],
    ['依類型分流、還在增加的 switch', '介面加多個實作（第 2 課）', '手動']
  ] } },
  { quiz: { q: '重構途中發現舊程式有一個計算錯誤，最好的處理是？', a: ['順手一起修好', '先完成重構並維持原行為，再用另一個 commit 修正並補測試', '不理會'], k: 1, x: '混在一起時，若上線後金額不同，無法分辨是刻意修正還是重構失誤。分開處理也讓審查的人看得懂。' } },
  { task: { t: '拆開一個長方法', d: '找一個超過 80 行的方法（自己的專案即可），用 Alt+Shift+M 抽出至少三個方法，每次抽完就執行一次。完成後主方法應該讀起來像流程說明：驗證 → 轉換 → 送出 → 記錄。', hint: '抽出來的方法如果需要傳五個以上參數，代表切的位置不對，換個範圍試試。' } }
] }
];
