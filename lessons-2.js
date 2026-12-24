// 課程內容（二）：後端、電文整合、平台開發
window.LESSONS.push(
{ id: 'l10', s: 'c', t: 'Spring：物件交給容器管理', why: '看不到 new，也看不到誰呼叫誰，是初讀 Spring 專案最困惑的地方。先懂容器在做什麼，就不神祕了。', b: [
  { p: '啟動時，Spring 會掃描有標註的類別（<code>@Component</code>、<code>@Service</code>、<code>@Repository</code>、<code>@RestController</code>），把它們建立成物件，再依建構子的參數型別互相配對。這叫<b>依賴注入</b>：你宣告需要什麼，容器負責給你。' },
  { java: R`import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.*;

interface TxnHandler {
    boolean supports(String mti);
    String handle(Map<String, String> msg);
}

@Component
class WithdrawHandler implements TxnHandler {
    public boolean supports(String mti) { return "0200".equals(mti); }
    public String handle(Map<String, String> msg) { return "00"; }
}

@Service
public class TxnRouter {
    private final List<TxnHandler> handlers;
    private final int limit;

    // Spring 會把所有 TxnHandler 的實作收集成 List 傳進來
    public TxnRouter(List<TxnHandler> handlers,
                     @Value("\${txn.limit:20000}") int limit) {
        this.handlers = handlers;
        this.limit = limit;
    }
    public String route(String mti, Map<String, String> msg) {
        return handlers.stream().filter(h -> h.supports(mti)).findFirst()
            .map(h -> h.handle(msg)).orElse("40");
    }
}`, lib: 1 },
  { p: '這就是第 2 課的 Router。新增一個 <code>@Component</code> 類別就會自動加入清單。只有一個建構子時不需要寫 <code>@Autowired</code>；老專案常把 <code>@Autowired</code> 寫在欄位上，能運作，但不能宣告 final，也不容易測試。' },
  { h: '預設是單例，所以不能存放交易資料' },
  { bug: { q: '這個服務上線後，偶爾會把 A 客戶的序號寫到 B 客戶的交易。問題的源頭是哪一行？', code: R`@Service
public class WithdrawService {
    private final TxnDao dao;
    private String stan;

    public void process(Txn txn) {
        this.stan = txn.stan();
        dao.insert(stan, txn.amount());
    }
}`, k: [4, 7], x: 'Spring 的 bean 預設整個系統只有一個，所有請求共用同一個欄位。兩個執行緒同時執行時會互相覆蓋。請改用區域變數。服務類別的欄位應該只放 final 的相依物件與設定。' } },
  { h: '標註為什麼會「沒作用」' },
  { p: '<code>@Transactional</code>、<code>@Async</code>、<code>@Cacheable</code> 預設靠<b>代理物件</b>實現：容器給別人的是包了一層的物件，呼叫時先經過外層再進到你的方法。在同一個類別裡用 <code>this.method()</code> 呼叫，就繞過了外層。' },
  { quiz: { q: '同一個類別裡，沒有標註的 <code>run()</code> 直接呼叫標了 <code>@Transactional</code> 的 <code>save()</code>。結果是？', a: ['save() 會開啟交易', 'save() 不會開啟交易', '啟動時失敗'], k: 1, x: '呼叫沒有經過代理物件，標註等於沒寫，也不會有任何錯誤訊息。把 save() 移到另一個 bean，或把標註放到外部會呼叫的 run() 上。' } },
  { table: { h: ['世代', '最低 Java', '套件名稱'], r: [
    ['Spring Boot 2.x', '8', 'javax.servlet、javax.validation'],
    ['Spring Boot 3.x、4.x', '17', 'jakarta.servlet、jakarta.validation']
  ] } },
  { p: '網路上的範例很多是 2.x 寫的。複製後出現找不到 <code>javax.*</code> 時，先確認專案用的是哪個世代。' },
  { task: { t: '把 new 換成注入', d: '改寫下列類別，讓測試可以傳入假的 HostClient：<br><code>class PayService { HostClient c = new HostClient("10.0.0.1"); }</code><br>host 要從設定檔讀取。', hint: 'HostClient 先抽成介面；讀設定的責任放在實作類別，PayService 不需要知道 host。', sol: R`import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.*;

interface HostClient { String send(String req); }

@Component
class TcpHostClient implements HostClient {
    private final String host;
    TcpHostClient(@Value("\${host.address}") String host) { this.host = host; }
    public String send(String req) { return "由 " + host + " 回應"; }
}

@Service
public class PayService {
    private final HostClient client;
    public PayService(HostClient client) { this.client = client; }
    public String pay(String req) { return client.send(req); }
}
// 測試時：new PayService(req -> "00")`, lib: 1 } }
] },
{ id: 'l11', s: 'c', t: 'REST API 與逾時', why: 'API 寫得出來不難，難在對方沒回應時，你能不能說清楚這筆交易到底算不算數。', b: [
  { h: '三層各做一件事' },
  { p: '<b>Controller</b> 處理 HTTP：接參數、驗格式、回狀態碼。<b>Service</b> 處理業務規則與交易邊界。<b>Repository</b> 只管資料庫。業務規則寫進 Controller 之後，排程或電文入口就無法共用。' },
  { java: R`import java.math.BigDecimal;
import java.util.Map;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

record WithdrawRequest(
    @NotBlank @Size(min = 6, max = 6) String stan,
    @NotNull @Positive BigDecimal amount,
    @Pattern(regexp = "[A-Z]{3}") @NotNull String currency) { }

record WithdrawResponse(String stan, String responseCode) { }

interface WithdrawService { String withdraw(WithdrawRequest req); }

@RestController
@RequestMapping("/api/withdrawals")
class WithdrawController {
    private final WithdrawService service;
    WithdrawController(WithdrawService service) { this.service = service; }

    @PostMapping
    WithdrawResponse create(@Valid @RequestBody WithdrawRequest req) {
        return new WithdrawResponse(req.stan(), service.withdraw(req));
    }
}

@RestControllerAdvice
class ErrorHandler {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<Map<String, String>> invalid(MethodArgumentNotValidException e) {
        return ResponseEntity.badRequest().body(Map.of("code", "E400", "message", "欄位格式錯誤"));
    }
    @ExceptionHandler(Exception.class)
    ResponseEntity<Map<String, String>> other(Exception e) {
        // 這裡要 log.error("...", e)；回給外部的內容不放內部細節
        return ResponseEntity.internalServerError().body(Map.of("code", "E500", "message", "系統錯誤"));
    }
}`, lib: 1 },
  { h: '不用框架，先看清楚來回' },
  { p: '下面只用 JDK 內建功能架一個伺服器並呼叫它，可以直接在 Eclipse 執行。第二次呼叫故意讓伺服器慢於逾時設定。' },
  { java: R`import com.sun.net.httpserver.HttpServer;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.Executors;

public class RestDemo {
    public static void main(String[] args) throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var pool = Executors.newFixedThreadPool(2);
        server.setExecutor(pool);
        server.createContext("/txn", ex -> {
            String req = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            if (req.contains("SLOW")) sleep(800);
            byte[] body = "{\"responseCode\":\"00\"}".getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, body.length);
            ex.getResponseBody().write(body);
            ex.close();
        });
        server.start();

        HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2)).build();     // 連線逾時
        URI uri = URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/txn");
        for (String body : new String[] { "{\"stan\":\"000001\"}", "{\"stan\":\"SLOW\"}" }) {
            HttpRequest req = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofMillis(300))                // 等待回應逾時
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body)).build();
            try {
                HttpResponse<String> res = client.send(req, HttpResponse.BodyHandlers.ofString());
                System.out.println(res.statusCode() + " " + res.body());
            } catch (HttpTimeoutException e) {
                System.out.println("逾時，結果未知");
            }
        }
        server.stop(0);
        pool.shutdownNow();
    }
    static void sleep(long ms) {
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
}` },
  { quiz: { q: '扣款 API 等待回應逾時，下列哪個處理最安全？', a: ['立刻用新序號重送一次', '視為失敗，直接回覆客戶未扣款', '標記為結果未知，用原序號查詢或沖正', '把逾時調成無限長'], k: 2, x: '對方可能已經扣款，只是回應沒回來。用新序號重送可能重複扣款，視為失敗則會帳務不符。無限等待會耗盡執行緒，拖垮其他交易。' } },
  { p: '能安全重送的 API 要具備<b>冪等性</b>：同一個序號送兩次，結果與送一次相同。常見做法是以「終端機＋序號＋日期」建立唯一鍵，第二次進來時直接回傳第一次的結果。' },
  { task: { t: '設計重複請求的處理', d: '寫一個 <code>IdempotentService</code>：同一個鍵第一次進來執行交易並記住結果，之後直接回傳記住的結果。兩個執行緒同時送同一個鍵，也只能執行一次。', hint: 'ConcurrentHashMap.computeIfAbsent 對同一個鍵只會執行一次函式。想一想：若系統有兩台主機，這個做法還成立嗎？', sol: R`import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;

public class IdempotentService {
    private final ConcurrentMap<String, String> done = new ConcurrentHashMap<>();

    String execute(String key, Supplier<String> work) {
        return done.computeIfAbsent(key, k -> work.get());
    }
    public static void main(String[] args) throws Exception {
        IdempotentService s = new IdempotentService();
        AtomicInteger times = new AtomicInteger();
        ExecutorService pool = Executors.newFixedThreadPool(8);
        for (int i = 0; i < 100; i++)
            pool.submit(() -> s.execute("T001-000123", () -> { times.incrementAndGet(); return "00"; }));
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
        System.out.println("實際執行 " + times.get() + " 次");
        // 多台主機時記憶體不共用，要改用資料庫唯一鍵；此外這個 Map 也需要清除舊資料
    }
}` } }
] },
{ id: 'l12', s: 'c', t: 'JDBC 與 Oracle', why: 'MyBatis、JPA、JdbcTemplate 底下都是 JDBC。看懂這層，才看得懂 ORA 錯誤從哪裡來。', b: [
  { java: R`import java.math.BigDecimal;
import java.sql.*;
import javax.sql.DataSource;

public class TxnDao {
    private final DataSource ds;
    public TxnDao(DataSource ds) { this.ds = ds; }

    /** 扣款與寫交易記錄，兩者同時成功或同時失敗。回傳 false 代表重複交易。 */
    public boolean withdraw(String acct, String key, BigDecimal amt) throws SQLException {
        try (Connection c = ds.getConnection()) {
            c.setAutoCommit(false);
            try {
                try (PreparedStatement ps = c.prepareStatement(
                        "INSERT INTO txn_log (txn_key, acct_no, amount) VALUES (?, ?, ?)")) {
                    ps.setString(1, key);
                    ps.setString(2, acct);
                    ps.setBigDecimal(3, amt);
                    ps.executeUpdate();
                }
                try (PreparedStatement ps = c.prepareStatement(
                        "UPDATE account SET balance = balance - ?"
                      + " WHERE acct_no = ? AND balance >= ?")) {
                    ps.setBigDecimal(1, amt);
                    ps.setString(2, acct);
                    ps.setBigDecimal(3, amt);
                    if (ps.executeUpdate() != 1)
                        throw new SQLException("餘額不足或帳號不存在");
                }
                c.commit();
                return true;
            } catch (SQLException e) {
                c.rollback();
                if (e.getErrorCode() == 1) return false;    // ORA-00001 違反唯一鍵
                throw e;
            }
        }
    }
}` },
  { p: '三個重點：先寫有唯一鍵的記錄，重複交易就不會走到扣款；餘額檢查寫在 UPDATE 的條件裡，不要先 SELECT 再 UPDATE，否則兩筆同時進來都會通過檢查；用連線池時 <code>close()</code> 是歸還，沒關就會把池子用完。' },
  { h: 'ORA 錯誤對照' },
  { table: { h: ['現象', '常見原因', '先看哪裡'], r: [
    ['ORA-00001', '違反唯一鍵', '是重送，還是序號產生器重複；Java 端可用 getErrorCode() == 1 判斷'],
    ['ORA-01722', '文字被隱含轉成數字', 'WHERE 兩邊的型別是否相同'],
    ['ORA-12899', '欄位長度不足', '中文在 UTF-8 佔 3 bytes，欄位長度是以 BYTE 還是 CHAR 計'],
    ['查不到明明存在的資料', 'CHAR 欄位補空白', '欄位型別是 CHAR(n) 時，綁定變數與它比較不會自動補空白']
  ] } },
  { p: 'CHAR 的陷阱在於：SQL 裡寫死 <code>= \'AB\'</code> 查得到，改用 <code>setString</code> 卻查不到。前者會補空白再比，後者以 VARCHAR2 比對，不補。可以把值補到定長，或使用 Oracle 驅動程式的 <code>setFixedCHAR</code>。對欄位套 <code>RTRIM()</code> 也行得通，但一般索引會用不到。' },
  { quiz: { q: '<code>acct_no</code> 是 VARCHAR2，執行 <code>WHERE acct_no = 12345</code> 會怎樣？', a: ['Oracle 把 12345 轉成文字，正常查詢', 'Oracle 把 acct_no 逐筆轉成數字，可能報 ORA-01722，也用不到一般索引', '語法錯誤'], k: 1, x: '文字與數字比較時，Oracle 會把文字那一邊轉成數字。只要有一筆帳號含英文字母，就可能突然失敗。綁定變數請用 setString。' } },
  { bug: { q: '哪一行有 SQL injection 風險？', code: R`List<Txn> find(String acct) throws SQLException {
    String sql = "SELECT * FROM txn_log WHERE acct_no = '" + acct + "'";
    try (Connection c = ds.getConnection();
         Statement st = c.createStatement();
         ResultSet rs = st.executeQuery(sql)) {
        return map(rs);
    }
}`, k: [2], x: '輸入 \' OR \'1\'=\'1 就能查出全部資料。改用 PreparedStatement 與 ?。每次 SQL 文字都不同，也會讓 Oracle 不斷重新解析，拖慢整個資料庫。' } },
  { task: { t: '批次寫入', d: '寫一個方法，把一萬筆交易寫進 txn_log：每 500 筆送出一次，全部成功才 commit。說明中途失敗時資料庫的狀態。', hint: 'addBatch() 與 executeBatch()；別忘了迴圈結束後剩下不足 500 筆的部分。', sol: R`import java.math.BigDecimal;
import java.sql.*;
import java.util.List;
import javax.sql.DataSource;

public class BatchInsert {
    record Row(String key, String acct, BigDecimal amt) { }

    static void insertAll(DataSource ds, List<Row> rows) throws SQLException {
        try (Connection c = ds.getConnection()) {
            c.setAutoCommit(false);
            try (PreparedStatement ps = c.prepareStatement(
                    "INSERT INTO txn_log (txn_key, acct_no, amount) VALUES (?, ?, ?)")) {
                int n = 0;
                for (Row r : rows) {
                    ps.setString(1, r.key());
                    ps.setString(2, r.acct());
                    ps.setBigDecimal(3, r.amt());
                    ps.addBatch();
                    if (++n % 500 == 0) ps.executeBatch();
                }
                ps.executeBatch();
                c.commit();
            } catch (SQLException e) {
                c.rollback();          // 只 commit 一次，所以失敗時一筆都不會留下
                throw e;
            }
        }
    }
}` } }
] },
{ id: 'l13', s: 'd', t: 'byte 與字元編碼', why: 'C 的 char 是一個 byte，Java 的 char 是兩個 byte 的字元。電文的長度，算的永遠是 byte。', b: [
  { p: '收發電文時請一直保持 <code>byte[]</code>，只在要解讀文字欄位時才轉成 <code>String</code>，並且<b>明確指定編碼</b>。太早轉成字串，中文與二進位欄位就會損壞，長度也對不起來。' },
  { lab: 'bytes' },
  { h: 'byte 是有號的' },
  { java: R`import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

public class ByteDemo {
    public static void main(String[] args) {
        byte b = (byte) 0xE9;
        System.out.println(b);                    // 有號，-128 到 127
        System.out.println(b & 0xFF);             // 取回 0 到 255

        byte[] len = { 0x01, (byte) 0x90 };       // 兩個 byte 的長度，高位在前
        int wrong = (len[0] << 8) | len[1];
        int right = ((len[0] & 0xFF) << 8) | (len[1] & 0xFF);
        System.out.println(wrong + " / " + right);

        String s = "台幣A";
        byte[] utf8 = s.getBytes(StandardCharsets.UTF_8);
        byte[] big5 = s.getBytes(Charset.forName("Big5"));
        System.out.println(s.length() + " 字, UTF-8 " + utf8.length + ", Big5 " + big5.length);

        HexFormat hex = HexFormat.ofDelimiter(" ").withUpperCase();   // Java 17
        System.out.println(hex.formatHex(big5));
        System.out.println(new String(big5, StandardCharsets.UTF_8).equals(s));
    }
}` },
  { p: '不寫編碼的 <code>getBytes()</code> 在 Java 17 以前會依作業系統設定而定，所以在 Windows 正常、到 Linux 就亂碼；Java 18 起預設一律是 UTF-8。升級 JDK 時，這是一定要檢查的項目。' },
  { quiz: { q: '欄位規格是「20 bytes，右補空白，Big5」。<code>String.format("%-20s", name)</code> 遇到中文姓名會怎樣？', a: ['正確', '長度超過 20 bytes', '長度不足 20 bytes'], k: 1, x: '%-20s 是補到 20 個字元，每個中文字在 Big5 佔 2 bytes，所以總長會超過。要先轉成 byte[]，再依 byte 數補空白，截斷時還要避免切到半個中文字。' } },
  { task: { t: 'BCD 解碼與定長欄位', d: '寫兩個方法：<code>unpackBcd(byte[])</code> 把 <code>12 34 56</code>（十六進位）轉成字串 "123456"；<code>fixed(String s, int len, Charset cs)</code> 產生剛好 len bytes、右補空白的陣列，且不切斷中文字。', hint: 'BCD 每個 byte 有兩個數字：(b >> 4) & 0x0F 與 b & 0x0F。', sol: R`import java.io.ByteArrayOutputStream;
import java.nio.charset.Charset;
import java.util.Arrays;

public class FixedField {
    static String unpackBcd(byte[] in) {
        StringBuilder sb = new StringBuilder(in.length * 2);
        for (byte b : in) sb.append((b >> 4) & 0x0F).append(b & 0x0F);
        return sb.toString();
    }
    static byte[] fixed(String s, int len, Charset cs) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(len);
        for (int i = 0; i < s.length(); ) {
            int cp = s.codePointAt(i);
            byte[] one = new String(Character.toChars(cp)).getBytes(cs);
            if (out.size() + one.length > len) break;
            out.write(one, 0, one.length);
            i += Character.charCount(cp);
        }
        byte[] res = Arrays.copyOf(out.toByteArray(), len);
        Arrays.fill(res, out.size(), len, (byte) ' ');
        return res;
    }
    public static void main(String[] args) {
        System.out.println(unpackBcd(new byte[] { 0x12, 0x34, 0x56 }));
        Charset big5 = Charset.forName("Big5");
        byte[] r = fixed("王小明", 5, big5);
        System.out.println(r.length + " [" + new String(r, big5) + "]");
    }
}` } }
] },
{ id: 'l14', s: 'd', t: 'ISO 8583 bitmap', why: '同樣的位元運算你在 C 裡看過很多次。這課用 Java 寫一遍，再把它包成好用的物件。', b: [
  { p: 'Bitmap 是 64 個位元，第 n 位是 1，代表欄位 n 存在。第 1 位比較特別：它是 1 時，後面還有第二段 bitmap，涵蓋欄位 65 到 128。' },
  { lab: 'bitmap' },
  { java: R`import java.util.*;

public class BitmapDemo {
    /** hex 為 16 或 32 個十六進位字元，回傳存在的欄位編號。 */
    static List<Integer> fields(String hex) {
        List<Integer> out = new ArrayList<>();
        for (int i = 0; i < hex.length(); i++) {
            int nibble = Character.digit(hex.charAt(i), 16);
            if (nibble < 0) throw new IllegalArgumentException("第 " + (i + 1) + " 個字元不是十六進位");
            for (int b = 0; b < 4; b++) {
                if ((nibble & (8 >> b)) != 0) out.add(i * 4 + b + 1);
            }
        }
        return out;
    }
    public static void main(String[] args) {
        System.out.println(fields("7238000008C08000"));
    }
}` },
  { h: '把欄位規格寫成資料' },
  { p: '解析器不要寫成一長串 <code>if (bit == 2) ... else if (bit == 3)</code>。把每個欄位的「編號、長度型態、最大長度」放進一張表，程式只負責照表處理。各機構的欄位定義常與標準不同，規格變成資料後，換一張表就能支援另一個介面。' },
  { java: R`import java.nio.charset.StandardCharsets;
import java.util.*;

public class SpecParser {
    /** lenDigits 為 0 是定長，2 是 LLVAR，3 是 LLLVAR。 */
    record Spec(int no, String name, int lenDigits, int max) { }

    static final Map<Integer, Spec> SPECS = new HashMap<>();
    static {
        for (Spec s : List.of(
            new Spec(2, "卡號", 2, 19), new Spec(3, "處理碼", 0, 6),
            new Spec(4, "交易金額", 0, 12), new Spec(11, "序號", 0, 6),
            new Spec(39, "回應碼", 0, 2)))
            SPECS.put(s.no(), s);
    }
    static Map<Integer, String> parse(byte[] body, List<Integer> present) {
        Map<Integer, String> out = new TreeMap<>();
        int pos = 0;
        for (int no : present) {
            Spec sp = SPECS.get(no);
            if (sp == null) throw new IllegalArgumentException("未定義欄位 " + no);
            int len = sp.max();
            if (sp.lenDigits() > 0) {
                len = Integer.parseInt(text(body, pos, sp.lenDigits(), no));
                pos += sp.lenDigits();
                if (len > sp.max()) throw new IllegalArgumentException("欄位 " + no + " 過長: " + len);
            }
            out.put(no, text(body, pos, len, no));
            pos += len;
        }
        return out;
    }
    static String text(byte[] b, int pos, int len, int no) {
        if (pos + len > b.length)
            throw new IllegalArgumentException("欄位 " + no + " 資料不足，位置 " + pos);
        return new String(b, pos, len, StandardCharsets.US_ASCII);
    }
    public static void main(String[] args) {
        byte[] body = "164000001234567899010000000000300000000123".getBytes(StandardCharsets.US_ASCII);
        System.out.println(parse(body, List.of(2, 3, 4, 11)));
    }
}` },
  { p: '範例的錯誤訊息都帶欄位編號與位置，查問題時省下很多時間。寫 log 時，卡號、磁軌與 PIN 資料必須遮蔽。' },
  { quiz: { q: '解析到一個規格表沒有的欄位，為什麼要拋例外，不能跳過？', a: ['跳過會比較慢', '不知道它的長度，後面所有欄位的位置都會錯', 'Java 規定要處理'], k: 1, x: '沒有長度就無法知道下一個欄位從哪裡開始。硬解下去，可能把序號解成金額，比直接失敗危險得多。' } },
  { task: { t: '反過來：由欄位組出 bitmap', d: '寫 <code>encode(Collection&lt;Integer&gt; fields)</code>，回傳十六進位字串。有任何欄位大於 64 時，要自動產生第二段並把第 1 位設為 1。', hint: '用 boolean[128] 最直覺，之後每 4 位組成一個字元。用上面的 fields() 解回來，就能驗證自己寫的對不對。', sol: R`import java.util.*;

public class BitmapEncode {
    static String encode(Collection<Integer> fields) {
        boolean second = fields.stream().anyMatch(f -> f > 64);
        boolean[] bit = new boolean[second ? 128 : 64];
        if (second) bit[0] = true;
        for (int f : fields) {
            if (f < 2 || f > 128) throw new IllegalArgumentException("欄位編號 " + f);
            bit[f - 1] = true;
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < bit.length; i += 4) {
            int n = 0;
            for (int b = 0; b < 4; b++) if (bit[i + b]) n |= 8 >> b;
            sb.append(Character.toUpperCase(Character.forDigit(n, 16)));
        }
        return sb.toString();
    }
    public static void main(String[] args) {
        System.out.println(encode(List.of(2, 3, 4, 7, 11, 12, 13, 37, 41, 42, 49)));
        System.out.println(encode(List.of(3, 11, 70)));
    }
}` } }
] },
{ id: 'l15', s: 'd', t: 'Socket 與訊息邊界', why: '「測試環境都正常，上線偶爾解析失敗」，常常是把一次 read() 當成一筆電文。', b: [
  { p: 'TCP 只保證 byte 依順序到達，<b>不保留你送出時的分段</b>。送一次可能收到三段，送兩次也可能一次收到。所以每個協定都要自己定義邊界，最常見的是在前面加長度。' },
  { lab: 'tcp' },
  { java: R`import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;

public class FrameDemo {
    static final int MAX = 4096;

    static void writeFrame(OutputStream os, byte[] body) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream(body.length + 2);
        buf.write(body.length >> 8);
        buf.write(body.length);
        buf.write(body);
        os.write(buf.toByteArray());
        os.flush();
    }
    /** 對方正常關閉時回傳 null。 */
    static byte[] readFrame(DataInputStream in) throws IOException {
        int hi = in.read();
        if (hi < 0) return null;
        int len = (hi << 8) | in.readUnsignedByte();
        if (len == 0 || len > MAX) throw new IOException("長度不合理: " + len);
        byte[] body = new byte[len];
        in.readFully(body);                 // 收滿為止，不足會拋 EOFException
        return body;
    }
    public static void main(String[] args) throws Exception {
        try (ServerSocket ss = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
            Thread server = new Thread(() -> {
                try (Socket s = ss.accept()) {
                    DataInputStream in = new DataInputStream(new BufferedInputStream(s.getInputStream()));
                    byte[] f;
                    while ((f = readFrame(in)) != null) writeFrame(s.getOutputStream(), f);
                } catch (IOException e) { e.printStackTrace(); }
            });
            server.start();
            try (Socket c = new Socket()) {
                c.connect(ss.getLocalSocketAddress(), 1000);
                c.setSoTimeout(2000);
                writeFrame(c.getOutputStream(), "0800A".getBytes(StandardCharsets.US_ASCII));
                writeFrame(c.getOutputStream(), "0800BB".getBytes(StandardCharsets.US_ASCII));
                DataInputStream in = new DataInputStream(new BufferedInputStream(c.getInputStream()));
                System.out.println(new String(readFrame(in), StandardCharsets.US_ASCII));
                System.out.println(new String(readFrame(in), StandardCharsets.US_ASCII));
            }
            server.join();
        }
    }
}` },
  { h: '對接前要問清楚的四件事' },
  { table: { h: ['問題', '猜錯會怎樣'], r: [
    ['長度是二進位、ASCII 還是 BCD？', '第一筆就會失敗，容易發現'],
    ['長度包含自己嗎？', '每筆差幾個 byte，第二筆開始錯位'],
    ['高位在前還是低位在前？', '長度變成很大的數字，一直等不到資料'],
    ['長連線還是短連線？誰負責送心跳？', '閒置後被防火牆切斷，下一筆才發現']
  ] } },
  { quiz: { q: '<code>int n = in.read(buf);</code>，buf 長度為 100，對方送了 100 bytes。n 可能是？', a: ['一定是 100', '1 到 100 之間的任何數', '0 或 100'], k: 1, x: 'read 有多少就先給多少，至少 1 個；連線結束時回傳 -1。需要固定數量時用 readFully，或 Java 11 起的 readNBytes(int)。後者遇到結尾會回傳較短的陣列，要自己檢查長度。' } },
  { task: { t: '支援不同的長度格式', d: '把 readFrame 改成可以設定：長度格式（二進位 2 bytes 或 ASCII 4 碼）、長度是否包含標頭本身。用 ByteArrayInputStream 測試，不需要真的開連線。', hint: '把「讀出長度」抽成介面，每種格式一個實作，readFrame 本身不必改。這是第 2 課的應用。', sol: R`import java.io.*;
import java.nio.charset.StandardCharsets;

public class Framing {
    interface LengthReader { int read(DataInputStream in) throws IOException; }

    static final LengthReader BINARY2 = DataInputStream::readUnsignedShort;
    static final LengthReader ASCII4 = in -> {
        byte[] b = new byte[4];
        in.readFully(b);
        return Integer.parseInt(new String(b, StandardCharsets.US_ASCII));
    };
    static LengthReader includesHeader(LengthReader r, int headerSize) {
        return in -> r.read(in) - headerSize;
    }
    static byte[] readFrame(DataInputStream in, LengthReader lr) throws IOException {
        int len = lr.read(in);
        if (len <= 0 || len > 4096) throw new IOException("長度不合理: " + len);
        byte[] body = new byte[len];
        in.readFully(body);
        return body;
    }
    static String test(byte[] raw, LengthReader lr) throws IOException {
        return new String(readFrame(new DataInputStream(new ByteArrayInputStream(raw)), lr),
            StandardCharsets.US_ASCII);
    }
    public static void main(String[] args) throws IOException {
        System.out.println(test(new byte[] { 0, 4, '0', '2', '0', '0' }, BINARY2));
        System.out.println(test("00080200".getBytes(StandardCharsets.US_ASCII), includesHeader(ASCII4, 4)));
    }
}` } }
] },
{ id: 'l16', s: 'd', t: '多執行緒與回應配對', why: '一條長連線上同時有幾十筆交易在等回應，回來的順序還不一定。這課把它安全地做出來。', b: [
  { h: '為什麼 count++ 會少算' },
  { trace: { t: '兩個執行緒同時執行 count++', code: R`// count++ 實際上是三個步驟
int tmp = count;   // 讀
tmp = tmp + 1;     // 加
count = tmp;       // 寫`, f: [
    [1, { 'count': '10', 'A.tmp': '-', 'B.tmp': '-' }, 'A、B 都要加一，預期結果是 12。'],
    [2, { 'count': '10', 'A.tmp': '10', 'B.tmp': '-' }, 'A 讀到 10，接著被切換出去。'],
    [2, { 'count': '10', 'A.tmp': '10', 'B.tmp': '10' }, 'B 也讀到 10。'],
    [3, { 'count': '10', 'A.tmp': '10', 'B.tmp': '11' }, 'B 算出 11。'],
    [4, { 'count': '11', 'A.tmp': '10', 'B.tmp': '11' }, 'B 寫回 11。'],
    [3, { 'count': '11', 'A.tmp': '11', 'B.tmp': '11' }, 'A 用舊值算出 11。'],
    [4, { 'count': '11', 'A.tmp': '11', 'B.tmp': '11' }, 'A 也寫回 11，B 的那一次消失了。用 AtomicInteger.incrementAndGet() 可以避免。']
  ] } },
  { table: { h: ['需求', '工具'], r: [
    ['計數、產生序號', 'AtomicInteger、AtomicLong'],
    ['共用的 Map', 'ConcurrentHashMap，並用 merge、computeIfAbsent、putIfAbsent'],
    ['多個變數要一起改', 'synchronized 或 ReentrantLock'],
    ['停止旗標', 'volatile boolean'],
    ['執行很多工作', 'ExecutorService，佇列要有上限']
  ] } },
  { p: '最好的做法是<b>不共用</b>：用區域變數、record 這類不可變物件，或把工作交給單一執行緒處理。用到上表的工具之前，先問能不能不共用。' },
  { h: '用序號配對回應' },
  { p: '送出前先以 STAN 登記一個「未來的結果」，接收執行緒收到回應時，用 STAN 找到它並填入。等待的一方設逾時，而且<b>無論成功或失敗都要移除登記</b>，否則 Map 會一直長大。' },
  { java: R`import java.util.*;
import java.util.concurrent.*;

public class PendingDemo {
    static class Correlator {
        private final ConcurrentMap<String, CompletableFuture<String>> pending = new ConcurrentHashMap<>();

        String call(String stan, Runnable send, long timeoutMs) throws Exception {
            CompletableFuture<String> f = new CompletableFuture<>();
            if (pending.putIfAbsent(stan, f) != null)
                throw new IllegalStateException("序號重複使用: " + stan);
            try {
                send.run();                                   // 一定要先登記再送出
                return f.get(timeoutMs, TimeUnit.MILLISECONDS);
            } finally {
                pending.remove(stan, f);
            }
        }
        /** 由接收執行緒呼叫。回傳 false 代表遲到或不明的回應。 */
        boolean onReply(String stan, String rc) {
            CompletableFuture<String> f = pending.get(stan);
            return f != null && f.complete(rc);
        }
        int size() { return pending.size(); }
    }
    public static void main(String[] args) throws Exception {
        Correlator c = new Correlator();
        ScheduledExecutorService host = Executors.newSingleThreadScheduledExecutor();
        // 模擬主機 50ms 後回應
        System.out.println(c.call("000001",
            () -> host.schedule(() -> c.onReply("000001", "00"), 50, TimeUnit.MILLISECONDS), 1000));
        try {
            c.call("000002", () -> { }, 100);                 // 沒有人回應
        } catch (TimeoutException e) {
            System.out.println("000002 逾時");
        }
        System.out.println("遲到的回應被接受? " + c.onReply("000002", "00"));
        System.out.println("殘留登記 " + c.size());
        host.shutdownNow();
    }
}` },
  { bug: { q: '這段在高流量時偶爾產生錯誤日期，甚至拋出例外。問題在哪一行？', code: R`public class DateUtil {
    private static final SimpleDateFormat FMT =
        new SimpleDateFormat("yyyyMMddHHmmss");

    public static String format(Date d) {
        return FMT.format(d);
    }
}`, k: [2, 3], x: 'SimpleDateFormat 內部有會變動的狀態，不能多執行緒共用。DateTimeFormatter 是不可變的，可以安全地宣告成 static final。' } },
  { quiz: { q: '<code>if (!map.containsKey(k)) map.put(k, v);</code>，map 是 ConcurrentHashMap。這樣安全嗎？', a: ['安全，因為用了 ConcurrentHashMap', '不安全，兩個動作之間可能被插隊'], k: 1, x: '單一方法是安全的，兩個方法合起來就不是。改用 putIfAbsent(k, v)，並檢查回傳值。' } },
  { h: '執行緒池要設上限' },
  { p: '<code>Executors.newFixedThreadPool(n)</code> 的等待佇列沒有上限。後端變慢時，工作會一直堆積到記憶體用完。正式系統請用 <code>ThreadPoolExecutor</code> 指定佇列大小，滿了就明確拒絕。' },
  { task: { t: '建立有上限的執行緒池', d: '建立固定 2 條執行緒、佇列最多 2 個工作的池子，一次送入 6 個較慢的工作，統計接受與拒絕各幾個。', hint: '佇列滿、執行緒也滿時，預設會拋出 RejectedExecutionException。', sol: R`import java.util.concurrent.*;

public class BoundedPool {
    public static void main(String[] args) throws Exception {
        ThreadPoolExecutor pool = new ThreadPoolExecutor(2, 2, 0, TimeUnit.SECONDS,
            new ArrayBlockingQueue<>(2), new ThreadPoolExecutor.AbortPolicy());
        CountDownLatch gate = new CountDownLatch(1);
        int ok = 0, rejected = 0;
        for (int i = 0; i < 6; i++) {
            try {
                pool.execute(() -> {
                    try { gate.await(); }
                    catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                });
                ok++;
            } catch (RejectedExecutionException e) {
                rejected++;                 // 實務上：立即回覆「系統忙碌」
            }
        }
        System.out.println("接受 " + ok + "，拒絕 " + rejected);
        gate.countDown();
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
    }
}` } }
] },
{ id: 'l17', s: 'e', t: '平台怎麼呼叫你的程式', why: '在平台上開發，你寫的是零件，主程式在平台手上。自己做一個迷你平台，之後看哪一套都有概念。', b: [
  { p: '寫工具程式時，你呼叫函式庫；用平台時反過來，<b>平台呼叫你</b>。平台在啟動時找出你的類別，在適當時機呼叫約定好的方法。看不到呼叫端，是因為它藏在平台裡，靠的是三種 Java 機制。' },
  { table: { h: ['機制', '平台用它做什麼', '你會看到的樣子'], r: [
    ['標註（annotation）', '標示哪些類別或方法要被平台接管', '@Service、@Transactional'],
    ['反射（reflection）', '讀標註、建立物件、呼叫方法', 'stack trace 裡的 Method.invoke'],
    ['動態代理（proxy）', '在你的方法前後加上記錄、交易、權限', 'stack trace 裡的 $Proxy12、CGLIB']
  ] } },
  { java: R`import java.lang.annotation.*;
import java.lang.reflect.*;
import java.util.*;

public class MiniPlatform {
    // ---- 平台提供的約定 ----
    @Retention(RetentionPolicy.RUNTIME)      // 沒寫這行，執行時就讀不到標註
    @Target(ElementType.TYPE)
    @interface Txn { String value(); }

    interface Service {
        default void init() { }
        String execute(Map<String, String> input);
    }

    // ---- 你寫的零件 ----
    @Txn("balance")
    static class BalanceService implements Service {
        public void init() { System.out.println("[零件] 載入設定"); }
        public String execute(Map<String, String> in) { return "餘額 1000"; }
    }

    // ---- 平台內部 ----
    private final Map<String, Service> services = new HashMap<>();

    void register(Class<? extends Service> c) throws ReflectiveOperationException {
        Txn meta = c.getAnnotation(Txn.class);
        if (meta == null) throw new IllegalArgumentException(c.getName() + " 缺少 @Txn");
        Service target = c.getDeclaredConstructor().newInstance();
        target.init();
        services.put(meta.value(), withLog(meta.value(), target));
    }
    private static Service withLog(String name, Service target) {
        InvocationHandler h = (proxy, method, args) -> {
            if (!method.getName().equals("execute")) return method.invoke(target, args);
            System.out.println("[平台] 開始 " + name);
            try {
                return method.invoke(target, args);
            } catch (InvocationTargetException e) {
                throw e.getCause();           // 還原零件真正拋出的例外
            } finally {
                System.out.println("[平台] 結束 " + name);
            }
        };
        return (Service) Proxy.newProxyInstance(
            Service.class.getClassLoader(), new Class<?>[] { Service.class }, h);
    }
    String call(String name, Map<String, String> in) {
        Service s = services.get(name);
        if (s == null) throw new NoSuchElementException("沒有註冊: " + name);
        return s.execute(in);
    }
    public static void main(String[] args) throws Exception {
        MiniPlatform p = new MiniPlatform();
        p.register(BalanceService.class);
        System.out.println(p.call("balance", Map.of()));
    }
}` },
  { trace: { t: '一次呼叫經過的路', code: R`p.register(BalanceService.class);      // 啟動時
    讀取 @Txn 標註
    建立物件並呼叫 init()
    用代理物件包起來，存進 services
p.call("balance", in);                 // 每筆交易
    代理物件：記錄開始
    你的 execute()
    代理物件：記錄結束`, f: [
    [1, { '誰在執行': '平台', 'services': '{}' }, '平台啟動，開始處理你的類別。'],
    [2, { '誰在執行': '平台', '名稱': 'balance' }, '標註提供名稱等資訊。漏寫標註，平台就不認得這個類別。'],
    [3, { '誰在執行': '你的 init()', '名稱': 'balance' }, '生命週期方法：只執行一次，適合讀設定，不適合做交易。'],
    [4, { '誰在執行': '平台', 'services': '{balance: 代理物件}' }, '放進去的是代理物件，不是原本的物件。'],
    [5, { '誰在執行': '平台', 'services': '{balance: 代理物件}' }, '交易進來，平台依名稱找到代理物件。'],
    [6, { '誰在執行': '代理物件' }, '交易管理、權限檢查、記錄都可以在這一層做。'],
    [7, { '誰在執行': '你的 execute()' }, '終於輪到你的程式。'],
    [8, { '誰在執行': '代理物件' }, '無論成功或失敗都會執行收尾。']
  ] } },
  { quiz: { q: '你加了平台的標註，程式卻從來沒有被呼叫，啟動時也沒有錯誤。最先該查什麼？', a: ['重新安裝 JDK', '類別是否在平台掃描的範圍內，名稱是否與設定一致', '把方法改成 static'], k: 1, x: '平台只處理它找得到的類別。確認 package 在掃描範圍、類別有被打包進去、標註名稱與設定檔相符，再看啟動 log 有沒有列出你的零件。' } },
  { task: { t: '替平台加上重試', d: '新增標註 <code>@Retry(times = 3)</code>。零件標了它，execute 失敗時平台最多執行 3 次。想清楚：哪些交易絕對不能標這個？', hint: '在代理物件的 InvocationHandler 裡讀標註。查詢可以重試；扣款要先具備第 11 課的冪等性。', sol: R`import java.lang.annotation.*;
import java.lang.reflect.*;

public class RetryDemo {
    @Retention(RetentionPolicy.RUNTIME) @interface Retry { int times(); }
    interface Service { String execute(); }

    @Retry(times = 3)
    static class Flaky implements Service {
        int n = 0;
        public String execute() {
            n++;
            System.out.println("第 " + n + " 次");
            if (n < 3) throw new IllegalStateException("暫時失敗");
            return "成功";
        }
    }
    static Service wrap(Service target) {
        Retry r = target.getClass().getAnnotation(Retry.class);
        int times = r == null ? 1 : Math.max(1, r.times());
        return (Service) Proxy.newProxyInstance(Service.class.getClassLoader(),
            new Class<?>[] { Service.class }, (p, m, a) -> {
                for (int i = 1; ; i++) {
                    try { return m.invoke(target, a); }
                    catch (InvocationTargetException e) {
                        if (i >= times) throw e.getCause();
                    }
                }
            });
    }
    public static void main(String[] args) {
        System.out.println(wrap(new Flaky()).execute());
    }
}` } }
] },
{ id: 'l18', s: 'e', t: '接上公司平台，與總複習專案', why: '前面學的觀念在每個 Java 平台都有對應。帶著問題去上課，比從第一頁讀文件快得多。', b: [
  { p: '下面是任何 Java 平台都必須回答的問題。部分題目附上從特別課範例看出的<b>線索</b>。找到答案就填進來，內容會自動保存。' },
  { plat: [
    ['ver', '用哪個 Java 版本？底層是 Spring Boot 嗎，哪一版？', '決定可用的語法，以及 javax 或 jakarta', 'l5'],
    ['entry', '我的程式入口長什麼樣子？繼承類別、實作介面，還是加標註？', '找到平台與你的約定', 'l17'],
    ['life', '物件由誰建立？是單例，還是每次交易建立一個？', '決定欄位能不能存放交易資料', 'l10'],
    ['io', '輸入與輸出用什麼型別？欄位定義放在哪裡？', '對照熟悉的電文規格表', 'l14'],
    ['tx', '資料庫交易的邊界在哪裡？什麼情況會 rollback？', '避免扣款成功但記錄遺失', 'l12'],
    ['err', '要拋哪種例外？錯誤碼如何對應？', '決定對外看到的回應', 'l4'],
    ['out', '呼叫外部系統用平台元件，還是自己寫？逾時在哪裡設定？', '結果未知的交易要能處理', 'l11'],
    ['conf', '各環境的設定與密碼放在哪裡？', '避免把設定寫死在程式裡', 'l10'],
    ['test', '能在自己的電腦執行與除錯嗎？單元測試怎麼寫？', '決定每天的開發節奏', 'l8'],
    ['log', 'log 在哪裡看？如何用一個序號追完整筆交易？', '出事時最先用到', 'l6']
  ] },
  { h: '總複習：迷你電文閘道' },
  { p: '用一到兩週，把前面的零件組成一個能執行的程式。每完成一項就打勾。先自己做，再看參考實作。' },
  { steps: [
    ['s1', '收得到：以 2 bytes 長度標頭接收電文，一次連線可以處理多筆', 'l15'],
    ['s2', '解得開：解析 MTI、序號、金額；格式錯誤回覆 30，不中斷連線', 'l14'],
    ['s3', '分得對：依 MTI 交給不同的處理類別，新增交易不改 Router', 'l2'],
    ['s4', '不重複：同一序號送兩次，只執行一次，兩次回應相同', 'l11'],
    ['s5', '撐得住：執行緒池與佇列都有上限，讀取設有逾時', 'l16'],
    ['s6', '測得到：至少十個單元測試，包含短電文與重複交易', 'l8'],
    ['s7', '搬上平台：把其中一個處理類別改寫成公司平台的零件', 'l17']
  ] },
  { task: { t: '參考實作（s1 到 s5）', d: '電文格式：MTI 4 碼、序號 6 碼、金額 12 碼，全為 ASCII。回應格式：MTI 加 10、序號 6 碼、回應碼 2 碼。', hint: '先用 ByteArrayInputStream 把 handle(byte[]) 測好，再接 socket。', sol: R`import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;

public class MiniGateway {
    record Msg(String mti, String stan, long amount) {
        static Msg parse(byte[] b) {
            String s = new String(b, StandardCharsets.US_ASCII);
            if (!s.matches("[0-9]{22}")) throw new IllegalArgumentException("格式錯誤，長度 " + b.length);
            return new Msg(s.substring(0, 4), s.substring(4, 10), Long.parseLong(s.substring(10)));
        }
    }
    interface Handler {
        boolean supports(String mti);
        String handle(Msg m);
    }
    static class Withdraw implements Handler {
        public boolean supports(String mti) { return mti.equals("0200"); }
        public String handle(Msg m) {
            System.out.println("執行扣款 " + m.stan());
            return m.amount() <= 2_000_000 ? "00" : "61";
        }
    }
    private final List<Handler> handlers;
    // 練習版：正式系統要改用資料庫唯一鍵，並以「終端機＋日期＋序號」為鍵
    private final ConcurrentMap<String, String> done = new ConcurrentHashMap<>();
    MiniGateway(List<Handler> handlers) { this.handlers = handlers; }

    byte[] handle(byte[] raw) {
        String mti = "0000", stan = "000000", rc;
        try {
            Msg m = Msg.parse(raw);
            mti = m.mti();
            stan = m.stan();
            rc = done.computeIfAbsent(mti + stan, k -> route(m));
        } catch (IllegalArgumentException e) {
            rc = "30";
        } catch (RuntimeException e) {
            e.printStackTrace();
            rc = "96";
        }
        String reply = String.format("%04d", Integer.parseInt(mti) + 10) + stan + rc;
        return reply.getBytes(StandardCharsets.US_ASCII);
    }
    private String route(Msg m) {
        for (Handler h : handlers) if (h.supports(m.mti())) return h.handle(m);
        return "40";
    }
    void serve(Socket s) {
        try (s) {
            s.setSoTimeout(30_000);
            DataInputStream in = new DataInputStream(new BufferedInputStream(s.getInputStream()));
            DataOutputStream out = new DataOutputStream(new BufferedOutputStream(s.getOutputStream()));
            while (true) {
                int hi = in.read();
                if (hi < 0) return;                       // 對方正常關閉
                int len = (hi << 8) | in.readUnsignedByte();
                if (len == 0 || len > 4096) return;       // 邊界已不可信，只能斷線
                byte[] body = new byte[len];
                in.readFully(body);
                byte[] reply = handle(body);
                out.writeShort(reply.length);
                out.write(reply);
                out.flush();
            }
        } catch (IOException e) {
            System.err.println("連線中斷: " + e);
        }
    }
    public static void main(String[] args) throws Exception {
        MiniGateway g = new MiniGateway(List.of(new Withdraw()));
        ThreadPoolExecutor pool = new ThreadPoolExecutor(4, 4, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(16));
        try (ServerSocket ss = new ServerSocket(0, 50, InetAddress.getLoopbackAddress())) {
            pool.execute(() -> {
                try { g.serve(ss.accept()); } catch (IOException e) { e.printStackTrace(); }
            });
            try (Socket c = new Socket(ss.getInetAddress(), ss.getLocalPort())) {
                DataOutputStream out = new DataOutputStream(c.getOutputStream());
                DataInputStream in = new DataInputStream(c.getInputStream());
                for (String req : List.of("0200000001000000300000", "0200000001000000300000",
                                          "0200000002000009900000", "0800000003000000000000", "0200SHORT")) {
                    out.writeShort(req.length());
                    out.write(req.getBytes(StandardCharsets.US_ASCII));
                    byte[] r = new byte[in.readUnsignedShort()];
                    in.readFully(r);
                    System.out.println(req + " → " + new String(r, StandardCharsets.US_ASCII));
                }
            }
        }
        pool.shutdown();
        pool.awaitTermination(5, TimeUnit.SECONDS);
    }
}` } }
] });
// Spring 的 ${...} 在樣板字串裡寫成 \${...}，這裡還原
for (const l of window.LESSONS) for (const b of l.b) {
  if (b.java) b.java = b.java.replace(/\\\$\{/g, '${');
  if (b.task && b.task.sol) b.task.sol = b.task.sol.replace(/\\\$\{/g, '${');
}
