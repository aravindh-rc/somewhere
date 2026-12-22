package com.zukonium.somewhere;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ImageDecoder;
import android.graphics.drawable.Drawable;
import android.graphics.pdf.PdfRenderer;
import android.media.ThumbnailUtils;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.util.Size;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.Semaphore;

/** Serves small previews and screen-sized photos to the app's own pages, at https://localhost/_sw/... */
final class Pictures {

    private final Context context;
    private final FileCore core;
    private final File cache;
    private final Semaphore slots = new Semaphore(4);

    final SafeDoor door;

    Pictures(Context context, FileCore core, SafeDoor door) {
        this.context = context;
        this.core = core;
        this.door = door;
        this.cache = new File(context.getCacheDir(), "pictures");
        this.cache.mkdirs();
    }

    WebResourceResponse answer(WebResourceRequest request) {
        Uri u = request.getUrl();
        String path = u.getPath();
        if (!"localhost".equals(u.getHost()) || path == null || !path.startsWith("/_sw/")) return null;
        String what = path.substring(5);
        if (what.equals("scan")) return reply("application/json", new Later(() -> new File(context.getFilesDir(), "scan.json")));
        if (what.equals("looks")) return reply("text/plain", new Later(() -> new File(context.getFilesDir(), "looks.tsv")));
        String p = u.getQueryParameter("p");
        if (p == null) return reply("text/plain", new ByteArrayInputStream(new byte[0]));
        if (p.startsWith(SafeDoor.MARK)) return locked(what, p.substring(SafeDoor.MARK.length()), u, request.getRequestHeaders());
        if (what.equals("file")) return media(() -> {
            File f = core.at(p);
            return new Body(f.getName(), f.length(), new Jumping(f));
        }, request.getRequestHeaders());
        if (what.equals("page")) return reply("image/jpeg", new Later(() -> page(core.at(p), number(u, "n", 0), Math.max(200, Math.min(2400, number(u, "w", 1200))))));
        if (what.equals("thumb")) return reply("image/jpeg", new Later(() -> thumb(core.at(p))));
        if (what.equals("view")) return reply(asIs(p) ? mime(p) : "image/jpeg", new Later(() -> view(core.at(p))));
        return reply("text/plain", new ByteArrayInputStream(new byte[0]));
    }

    private static int number(Uri u, String k, int or) {
        try {
            return Integer.parseInt(u.getQueryParameter(k));
        } catch (NumberFormatException e) {
            return or;
        }
    }

    /**
     * Sends a video to the player. The player asks for it in parts so you can jump around in it. The web view itself
     * skips the stream to the part it asked for, so the stream is handed over from the start of the file.
     */
    private static WebResourceResponse media(Opener opener, Map<String, String> asked) {
        Map<String, String> h = new HashMap<>();
        h.put("Accept-Ranges", "bytes");
        h.put("Cache-Control", "no-store");
        String range = null;
        for (Map.Entry<String, String> e : asked.entrySet()) if (e.getKey().equalsIgnoreCase("range")) range = e.getValue();
        try {
            Body it = opener.open();
            long size = it.size;
            InputStream body = it.in;
            java.util.regex.Matcher m = range == null ? null : java.util.regex.Pattern.compile("bytes=(\\d+)-(\\d*)").matcher(range.trim());
            if (m == null || !m.matches()) {
                h.put("Content-Length", "" + size);
                return new WebResourceResponse(mime(it.name), null, 200, "OK", h, body);
            }
            long a = Long.parseLong(m.group(1)), b = m.group(2).isEmpty() ? size - 1 : Math.min(size - 1, Long.parseLong(m.group(2)));
            if (a >= size) {
                body.close();
                h.put("Content-Range", "bytes */" + size);
                return new WebResourceResponse("text/plain", null, 416, "Range Not Satisfiable", h, new ByteArrayInputStream(new byte[0]));
            }
            h.put("Content-Range", "bytes " + a + "-" + b + "/" + size);
            h.put("Content-Length", "" + (b - a + 1));
            return new WebResourceResponse(mime(it.name), null, 206, "Partial Content", h, body);
        } catch (IOException | NumberFormatException e) {
            return new WebResourceResponse("text/plain", null, 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
        }
    }

    private static final class Body {

        final String name;
        final long size;
        final InputStream in;

        Body(String name, long size, InputStream in) {
            this.name = name;
            this.size = size;
            this.in = in;
        }
    }

    private interface Opener {
        Body open() throws IOException;
    }

    /* ---------- the safe folder ---------- */

    /** Previews of locked files are made in memory and kept only there, until the folder is locked again. */
    private final android.util.LruCache<String, byte[]> kept = new android.util.LruCache<String, byte[]>(40 << 20) {
        @Override
        protected int sizeOf(String k, byte[] v) {
            return v.length;
        }
    };

    void forgetSafe() {
        kept.evictAll();
        synchronized (pdfLock) {
            if (bookKey.startsWith(SafeDoor.MARK)) closeBook();
        }
    }

    private WebResourceResponse locked(String what, String id, Uri u, Map<String, String> asked) {
        try {
            if (!door.shown) throw new IOException("Locked");
            SafeCore.Item i = door.core.item(id);
            if (what.equals("file")) return media(() -> new Body(i.name, i.size, door.core.read(id).stream()), asked);
            String m = mime(i.name);
            WebResourceResponse r;
            if (what.equals("view") && asIs(i.name) || ext(i.name).equals("svg")) r = reply(m, new Late(() -> door.core.read(id).stream()));
            else if (what.equals("page")) r = reply("image/jpeg", new Late(() -> made(id + "p" + number(u, "n", 0) + "-" + number(u, "w", 1200), 88, () -> render(SafeDoor.MARK + id, () -> door.fd(id), number(u, "n", 0), Math.max(200, Math.min(2400, number(u, "w", 1200)))))));
            else if (what.equals("view")) r = reply("image/jpeg", new Late(() -> made(id + "v", 90, () -> m.startsWith("video/") ? frame(id, 1280) : door.picture(id, 2600))));
            else r = reply("image/jpeg", new Late(() -> made(id + "t", 80, () -> {
                if (m.startsWith("video/")) return frame(id, 420);
                if (m.startsWith("audio/")) return cover(id);
                if (m.equals("application/pdf")) return render(SafeDoor.MARK + id, () -> door.fd(id), 0, 360);
                return m.startsWith("image/") ? door.picture(id, 360) : null;
            })));
            r.getResponseHeaders().put("Cache-Control", "no-store");
            return r;
        } catch (IOException e) {
            return reply("text/plain", new ByteArrayInputStream(new byte[0]));
        }
    }

    private InputStream made(String k, int quality, Maker maker) throws IOException {
        byte[] b = kept.get(k);
        if (b == null) {
            slots.acquireUninterruptibly();
            try {
                Bitmap x = maker.make();
                if (x == null) throw new IOException("No picture");
                java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(1 << 16);
                flat(x).compress(Bitmap.CompressFormat.JPEG, quality, o);
                b = o.toByteArray();
                if (door.shown) kept.put(k, b);
            } catch (IOException e) {
                throw e;
            } catch (Exception | OutOfMemoryError e) {
                throw new IOException("No picture", e);
            } finally {
                slots.release();
            }
        }
        return new ByteArrayInputStream(b);
    }

    private Bitmap frame(String id, int max) throws IOException {
        android.media.MediaMetadataRetriever r = new android.media.MediaMetadataRetriever();
        try (SafeDoor.Media d = door.media(id)) {
            r.setDataSource(d);
            return r.getScaledFrameAtTime(0, android.media.MediaMetadataRetriever.OPTION_CLOSEST_SYNC, max, max);
        } finally {
            r.release();
        }
    }

    private Bitmap cover(String id) throws IOException {
        android.media.MediaMetadataRetriever r = new android.media.MediaMetadataRetriever();
        try (SafeDoor.Media d = door.media(id)) {
            r.setDataSource(d);
            byte[] b = r.getEmbeddedPicture();
            return b == null ? null : BitmapFactory.decodeByteArray(b, 0, b.length);
        } finally {
            r.release();
        }
    }

    int[] pdfInfoSafe(String id) throws IOException {
        return pdfInfo(SafeDoor.MARK + id, () -> door.fd(id));
    }

    /** Removes the previews of a file that is going into the safe folder. */
    void forget(File f) throws IOException {
        String k = slot(f, "").getName();
        String start = k.substring(0, k.indexOf('-') + 1);
        File[] l = cache.listFiles((d, n) -> n.startsWith(start));
        if (l != null) for (File x : l) x.delete();
        synchronized (pdfLock) {
            if (bookKey.startsWith(f.getPath() + "|")) closeBook();
        }
    }

    /** Skipping jumps straight to the place instead of reading through gigabytes. */
    private static final class Jumping extends FileInputStream {

        Jumping(File f) throws IOException {
            super(f);
        }

        @Override
        public long skip(long n) throws IOException {
            java.nio.channels.FileChannel c = getChannel();
            long at = c.position(), to = Math.max(0, Math.min(c.size(), at + n));
            c.position(to);
            return to - at;
        }

        @Override
        public int available() throws IOException {
            long left = getChannel().size() - getChannel().position();
            return left > Integer.MAX_VALUE ? 0 : (int) left; // 0 means "not known", which is right for files over 2 GB
        }
    }

    /* ---------- PDF pages ---------- */

    private final Object pdfLock = new Object();
    private PdfRenderer book;
    private ParcelFileDescriptor bookFile;
    private String bookKey = "";

    private interface Fd {
        ParcelFileDescriptor open() throws IOException;
    }

    private static String bookName(File f) {
        return f.getPath() + "|" + f.length() + "|" + f.lastModified();
    }

    private static Fd plain(File f) {
        return () -> {
            if (!f.isFile()) throw new IOException("The file is no longer there");
            return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
        };
    }

    private PdfRenderer open(String k, Fd fd) throws IOException {
        if (book != null && k.equals(bookKey)) return book;
        closeBook();
        bookFile = fd.open();
        try {
            book = new PdfRenderer(bookFile);
            bookKey = k;
            return book;
        } catch (SecurityException e) {
            closeBook();
            throw new IOException("This PDF is locked with a password");
        } catch (IOException | RuntimeException e) {
            closeBook();
            throw new IOException("This PDF can’t be read here");
        }
    }

    void closeBook() {
        synchronized (pdfLock) {
            try {
                if (book != null) book.close();
                else if (bookFile != null) bookFile.close();
            } catch (IOException | RuntimeException e) {
                /* already closed */
            }
            book = null;
            bookFile = null;
            bookKey = "";
        }
    }

    /** {pages, width, height of the first page} */
    int[] pdfInfo(File f) throws IOException {
        return pdfInfo(bookName(f), plain(f));
    }

    private int[] pdfInfo(String k, Fd fd) throws IOException {
        synchronized (pdfLock) {
            PdfRenderer r = open(k, fd);
            try (PdfRenderer.Page p = r.openPage(0)) {
                return new int[] { r.getPageCount(), Math.max(1, p.getWidth()), Math.max(1, p.getHeight()) };
            } catch (RuntimeException e) {
                throw new IOException("This PDF can’t be read here");
            }
        }
    }

    private File page(File f, int n, int w) throws IOException {
        return keep(slot(f, "p" + n + "-" + w), 88, () -> render(bookName(f), plain(f), n, w));
    }

    private Bitmap render(String key, Fd fd, int n, int w) throws IOException {
        synchronized (pdfLock) {
            try (PdfRenderer.Page p = open(key, fd).openPage(n)) {
                double k = (double) w / Math.max(1, p.getWidth());
                if (k * p.getHeight() > 6000) k = 6000.0 / p.getHeight();
                Bitmap b = Bitmap.createBitmap(Math.max(1, (int) Math.round(p.getWidth() * k)), Math.max(1, (int) Math.round(p.getHeight() * k)), Bitmap.Config.ARGB_8888);
                b.eraseColor(Color.WHITE);
                p.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                return b;
            }
        }
    }

    private static WebResourceResponse reply(String mime, InputStream body) {
        Map<String, String> h = new HashMap<>();
        h.put("Cache-Control", mime.startsWith("image/") ? "private, max-age=86400" : "no-store");
        return new WebResourceResponse(mime, mime.startsWith("image/") ? null : "utf-8", 200, "OK", h, body);
    }

    static String mime(String name) {
        int dot = name.lastIndexOf('.');
        String m = dot < 0 ? null : MimeTypeMap.getSingleton().getMimeTypeFromExtension(name.substring(dot + 1).toLowerCase(Locale.ROOT));
        return m == null ? "application/octet-stream" : m;
    }

    private static String ext(String n) {
        int dot = n.lastIndexOf('.');
        return dot < 0 ? "" : n.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    /** Formats the web view shows better untouched: animation, transparency, drawings. */
    private static boolean asIs(String n) {
        return Arrays.asList("gif", "png", "webp", "svg", "bmp").contains(ext(n));
    }

    private File slot(File f, String kind) throws IOException {
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest((f.getPath() + "|" + f.length() + "|" + f.lastModified()).getBytes(StandardCharsets.UTF_8));
            StringBuilder s = new StringBuilder();
            for (int i = 0; i < 16; i++) s.append(Character.forDigit((d[i] >> 4) & 15, 16)).append(Character.forDigit(d[i] & 15, 16));
            return new File(cache, s + "-" + kind + ".jpg");
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
    }

    private interface Maker {
        Bitmap make() throws Exception;
    }

    private File keep(File out, int quality, Maker maker) throws IOException {
        if (out.length() > 0) return out;
        slots.acquireUninterruptibly();
        try {
            if (out.length() > 0) return out;
            Bitmap b = maker.make();
            if (b == null) throw new IOException("No picture");
            b = flat(b);
            File part = File.createTempFile("pic", null, cache);
            try (FileOutputStream o = new FileOutputStream(part)) {
                b.compress(Bitmap.CompressFormat.JPEG, quality, o);
            }
            if (!part.renameTo(out)) part.delete();
            return out;
        } catch (IOException e) {
            throw e;
        } catch (Exception | OutOfMemoryError e) {
            throw new IOException("No picture", e);
        } finally {
            slots.release();
        }
    }

    private static Bitmap flat(Bitmap b) {
        if (!b.hasAlpha()) return b;
        Bitmap flat = Bitmap.createBitmap(b.getWidth(), b.getHeight(), Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(flat);
        c.drawColor(Color.WHITE);
        c.drawBitmap(b, 0, 0, null);
        return flat;
    }

    File thumb(File f) throws IOException {
        String x = ext(f.getName()), m = mime(f.getName());
        if (x.equals("svg")) return f;
        return keep(slot(f, "t"), 80, () -> {
            if (x.equals("pdf")) return pdf(f);
            if (x.equals("apk")) return apk(f);
            if (m.startsWith("audio/")) return ThumbnailUtils.createAudioThumbnail(f, new Size(720, 720), null);
            if (m.startsWith("video/")) return ThumbnailUtils.createVideoThumbnail(f, new Size(420, 420), null);
            return ThumbnailUtils.createImageThumbnail(f, new Size(360, 360), null);
        });
    }

    File view(File f) throws IOException {
        String n = f.getName();
        if (mime(n).startsWith("video/")) return keep(slot(f, "first"), 88, () -> firstFrame(f));
        if (asIs(n) && f.length() < (16L << 20)) return f;
        return keep(slot(f, "v"), 90, () -> decode(f, 2600));
    }

    /** The picture a video starts with, so nothing jumps when it begins to play. */
    private static Bitmap firstFrame(File f) throws IOException {
        android.media.MediaMetadataRetriever r = new android.media.MediaMetadataRetriever();
        try {
            r.setDataSource(f.getPath());
            Bitmap b = r.getScaledFrameAtTime(0, android.media.MediaMetadataRetriever.OPTION_CLOSEST_SYNC, 1280, 1280);
            if (b != null) return b;
        } catch (RuntimeException e) {
            /* some formats only work the other way */
        } finally {
            r.release();
        }
        return ThumbnailUtils.createVideoThumbnail(f, new Size(1080, 1080), null);
    }

    static Bitmap decode(File f, int max) throws IOException {
        return decode(ImageDecoder.createSource(f), max);
    }

    static Bitmap decode(ImageDecoder.Source source, int max) throws IOException {
        return ImageDecoder.decodeBitmap(source, (d, info, s) -> {
            d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            int w = info.getSize().getWidth(), h = info.getSize().getHeight();
            float k = (float) max / Math.max(w, h);
            if (k < 1) d.setTargetSize(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
        });
    }

    private static Bitmap pdf(File f) throws IOException {
        try (ParcelFileDescriptor d = ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY); PdfRenderer r = new PdfRenderer(d); PdfRenderer.Page p = r.openPage(0)) {
            float k = 360f / Math.max(p.getWidth(), p.getHeight());
            Bitmap b = Bitmap.createBitmap(Math.max(1, Math.round(p.getWidth() * k)), Math.max(1, Math.round(p.getHeight() * k)), Bitmap.Config.ARGB_8888);
            b.eraseColor(Color.WHITE);
            p.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
            return b;
        }
    }

    private Bitmap apk(File f) throws IOException {
        PackageManager pm = context.getPackageManager();
        PackageInfo i = pm.getPackageArchiveInfo(f.getPath(), 0);
        if (i == null || i.applicationInfo == null) throw new IOException("No icon");
        ApplicationInfo a = i.applicationInfo;
        a.sourceDir = f.getPath();
        a.publicSourceDir = f.getPath();
        Drawable d = a.loadIcon(pm);
        Bitmap b = Bitmap.createBitmap(192, 192, Bitmap.Config.ARGB_8888);
        d.setBounds(12, 12, 180, 180);
        d.draw(new Canvas(b));
        return b;
    }

    /** Small grey version used to compare photos. Returns null when the file isn't a readable picture. */
    static int[][] grey(File f) {
        try {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(f.getPath(), o);
            if (o.outWidth <= 0 || o.outHeight <= 0) return null;
            int s = 1;
            while (o.outWidth / (s * 2) >= 240) s *= 2;
            o = new BitmapFactory.Options();
            o.inSampleSize = s;
            Bitmap b = BitmapFactory.decodeFile(f.getPath(), o);
            if (b == null) return null;
            int w = 240, h = Math.max(8, Math.min(960, Math.round(240f * b.getHeight() / b.getWidth())));
            Bitmap k = Bitmap.createScaledBitmap(b, w, h, true);
            int[] p = new int[w * h];
            k.getPixels(p, 0, w, 0, 0, w, h);
            for (int i = 0; i < p.length; i++) p[i] = (Color.red(p[i]) * 30 + Color.green(p[i]) * 59 + Color.blue(p[i]) * 11) / 100;
            if (k != b) k.recycle();
            b.recycle();
            return new int[][] { p, { w, h } };
        } catch (RuntimeException | OutOfMemoryError e) {
            return null;
        }
    }

    /** Keeps saved previews under about 300 MB, dropping the ones not used for longest. */
    void trim() {
        File[] l = cache.listFiles();
        if (l == null) return;
        long n = 0;
        for (File f : l) if (f.getName().indexOf('-') < 0) f.delete(); // named the old way, so nobody could find them again
        for (File f : l) n += f.length();
        if (n < (300L << 20)) return;
        final Map<File, Long> t = new HashMap<>();
        for (File f : l) t.put(f, f.lastModified());
        Arrays.sort(l, (a, b) -> Long.compare(t.get(a), t.get(b)));
        for (File f : l) {
            if (n < (200L << 20)) break;
            n -= f.length();
            f.delete();
        }
    }

    private interface Stream {
        InputStream open() throws IOException;
    }

    private interface Source {
        File file() throws IOException;
    }

    /** Opens the file only when the web view starts reading, so many previews load side by side. */
    private static final class Later extends Late {

        Later(Source source) {
            super(() -> new FileInputStream(source.file()));
        }
    }

    private static class Late extends InputStream {

        private final Stream source;
        private InputStream in;

        Late(Stream source) {
            this.source = source;
        }

        private synchronized InputStream in() {
            if (in == null) try {
                in = source.open();
            } catch (IOException | RuntimeException e) {
                in = new ByteArrayInputStream(new byte[0]); // the page shows an icon instead
            }
            return in;
        }

        @Override
        public int read() throws IOException {
            return in().read();
        }

        @Override
        public int read(byte[] b, int o, int l) throws IOException {
            return in().read(b, o, l);
        }

        @Override
        public int available() throws IOException {
            return in == null ? 0 : in.available();
        }

        @Override
        public void close() throws IOException {
            if (in != null) in.close();
        }
    }
}
