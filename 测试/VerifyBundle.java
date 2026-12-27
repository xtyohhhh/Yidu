package art.pocket.yidu;
import java.util.zip.ZipFile;
import java.nio.file.Files;
import java.nio.file.Path;
public class VerifyBundle {
 public static void main(String[] args) throws Exception {
   try(ZipFile apk=new ZipFile(args[0])){
      String html=StageDocument.assemble(name->apk.getInputStream(apk.getEntry("assets/"+name)));
      Files.writeString(Path.of(args[1]), html);
   }
 }
}