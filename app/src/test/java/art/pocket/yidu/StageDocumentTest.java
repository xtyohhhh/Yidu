package art.pocket.yidu;

import org.junit.Test;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import static org.junit.Assert.*;

public class StageDocumentTest {
    @Test public void bundleLocalFilesWithStyleAndInOrder() throws IOException {
        File root = new File("src/main/assets");
        String html = StageDocument.assemble(name -> new FileInputStream(new File(root, name)));
        assertTrue(html.contains("<style>"));
        assertFalse(html.contains("href=\"journal.css\""));
        int prev = 0;
        for(String name : new String[]{"journal","coast","sea","film","home"}){
            byte[] bytes=java.nio.file.Files.readAllBytes(new File(root,name+".js").toPath());
            int at=html.indexOf(Base64.getEncoder().encodeToString(bytes));
            assertTrue(name,at>prev);
            prev=at;
        }
    }
    @Test(expected=IOException.class) public void missingScriptIsAnError() throws IOException {
        StageDocument.assemble(name -> {
            if(name.equals("index.html"))return new ByteArrayInputStream(
                    "<script src=\"absent.js\"></script>".getBytes(StandardCharsets.UTF_8));
            if(name.equals("journal.css"))return new ByteArrayInputStream(new byte[0]);
            throw new FileNotFoundException();
        });
    }
    @Test(expected=IOException.class) public void refusesToSearchExternalScripts() throws IOException {
        StageDocument.assemble(name -> new ByteArrayInputStream(
                "<script src=\"https://example.invalid/code.js\"></script>".getBytes(StandardCharsets.UTF_8)));
    }
}
