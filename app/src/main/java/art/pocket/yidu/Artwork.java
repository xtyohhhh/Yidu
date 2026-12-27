package art.pocket.yidu;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import java.io.IOException;
import java.io.OutputStream;
import java.util.concurrent.atomic.AtomicBoolean;

/** Publish one PNG to the gallery without reading the user's photos. */
public final class Artwork {
    private static final String HEADER = "data:image/png;base64,";
    private final Context context;
    private final AtomicBoolean saving = new AtomicBoolean();

    Artwork(Context context) { this.context = context; }

    @JavascriptInterface public void savePng(String dataUrl) {
        if (!saving.compareAndSet(false, true)) return;
        new Thread(() -> {
            try {
                if (dataUrl == null || dataUrl.length() > 24000000 || !dataUrl.startsWith(HEADER))
                    throw new IOException("Invalid PNG data");
                byte[] bytes = Base64.decode(dataUrl.substring(HEADER.length()), Base64.DEFAULT);
                BitmapFactory.Options meta = new BitmapFactory.Options();
                meta.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(bytes, 0, bytes.length, meta);
                if (!"image/png".equals(meta.outMimeType) || meta.outWidth < 1 || meta.outHeight < 1
                        || (long) meta.outWidth * meta.outHeight > 20000000L)
                    throw new IOException("Invalid PNG bounds");
                publish(bytes);
                report(R.string.saved);
            } catch (IOException | RuntimeException e) {
                Log.w("Artwork", "Gallery save failed", e);
                report(R.string.save_error);
            } finally {
                saving.set(false);
            }
        }, "GalleryExport").start();
    }

    private void publish(byte[] bytes) throws IOException {
        ContentResolver store = context.getContentResolver();
        ContentValues props = new ContentValues();
        props.put(MediaStore.Images.Media.DISPLAY_NAME, "Yidu-" + System.currentTimeMillis() + ".png");
        props.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
        props.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Yidu");
        props.put(MediaStore.Images.Media.IS_PENDING, 1);
        Uri uri = store.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, props);
        if (uri == null) throw new IOException("No destination");
        boolean published = false;
        try {
            try (OutputStream out = store.openOutputStream(uri)) {
                if (out == null) throw new IOException("No stream");
                out.write(bytes);
            }
            props.clear();
            props.put(MediaStore.Images.Media.IS_PENDING, 0);
            if (store.update(uri, props, null, null) != 1) throw new IOException("Publish failed");
            published = true;
        } finally {
            if (!published) store.delete(uri, null, null);
        }
    }

    private void report(int message) {
        new Handler(Looper.getMainLooper()).post(() ->
            Toast.makeText(context, message, Toast.LENGTH_SHORT).show());
    }
}
