package art.pocket.yidu;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The same page also opens directly on desktop. For WebView, inline its
 * local scripts before the first paint so that every network load can be blocked.
 */
final class StageDocument {
    interface Files { InputStream open(String name) throws IOException; }
    private static final Pattern SCRIPT = Pattern.compile(
        "<script\\s+src=\"([A-Za-z0-9_-]+\\.js)\"\\s*></script>");

    private static byte[] read(Files files, String name) throws IOException {
        try (InputStream in = files.open(name); ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            for (int n; (n = in.read(buffer)) != -1;) bytes.write(buffer, 0, n);
            return bytes.toByteArray();
        }
    }

    static String assemble(Files files) throws IOException {
        String html = new String(read(files, "index.html"), StandardCharsets.UTF_8);
        String css = new String(read(files, "journal.css"), StandardCharsets.UTF_8);
        html=html.replace("<link rel=\"stylesheet\" href=\"journal.css\">", "<style>"+css+"</style>");
        Matcher scripts = SCRIPT.matcher(html);
        StringBuffer out = new StringBuffer();
        int count = 0;
        while (scripts.find()) {
            String encoded = Base64.getEncoder().encodeToString(read(files, scripts.group(1)));
            scripts.appendReplacement(out, "<script src=\"data:text/javascript;base64," + encoded + "\"></script>");
            count++;
        }
        if (count == 0) throw new IOException("No script was bundled");
        return scripts.appendTail(out).toString();
    }
    private StageDocument() {}
}
