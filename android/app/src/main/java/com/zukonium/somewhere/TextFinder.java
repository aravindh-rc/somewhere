package com.zukonium.somewhere;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.ImageDecoder;
import android.graphics.Rect;
import android.graphics.pdf.PdfRenderer;
import android.os.BatteryManager;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.os.PowerManager;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.StringWriter;
import java.io.Writer;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONException;

/** Reads the words in pictures and PDFs on the phone itself, a file at a time and out of your way. */
final class TextFinder {

    interface Told {
        void now(int done, int total, boolean end);
    }

    /** Thrown to leave a file half way. It is read again later. */
    private static final class Stopped extends RuntimeException {}

    private static final int PAGES = 80;
    private static TextFinder one;

    final WordsCore core;
    static volatile long touched = 0;
    volatile Told told = null;
    volatile int done = 0, total = 0;
    private final Context context;
    private final FileCore files;
    private final File doing;
    private final SharedPreferences prefs;
    private final ExecutorService work = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "words");
        t.setPriority(Thread.MIN_PRIORITY);
        return t;
    });
    private TextRecognizer eyes;
    private volatile int run = 0;
    private volatile boolean front = false, job = false;
    private volatile List<FileCore.Entry> last = Collections.emptyList();

    private TextFinder(Context c) {
        context = c.getApplicationContext();
        files = new FileCore(Environment.getExternalStorageDirectory());
        // Kept out of Android's backup: these are the contents of your files
        core = new WordsCore(new File(context.getNoBackupFilesDir(), "words.tsv"));
        doing = new File(context.getNoBackupFilesDir(), "words.doing");
        prefs = context.getSharedPreferences("words", Context.MODE_PRIVATE);
    }

    static synchronized TextFinder get(Context c) {
        if (one == null) one = new TextFinder(c);
        return one;
    }

    boolean on() {
        return prefs.getBoolean("on", true);
    }

    void turn(boolean on) {
        prefs.edit().putBoolean("on", on).apply();
        run++;
        work.execute(() -> {
            try {
                if (!on()) core.clear();
            } catch (IOException e) {
                /* tried again when it is switched off once more */
            }
        });
        if (on) go(null);
        else {
            done = total = 0;
            say(true);
        }
    }

    /* ---------- when to read ---------- */

    /** The app has just looked through the storage. */
    void look(List<FileCore.Entry> all) {
        last = all;
        front = true;
        go(null);
    }

    void show(boolean yes) {
        front = yes;
        if (yes && !last.isEmpty() && done < total) go(null);
        else if (!yes && !job) run++;
    }

    /** While charging, with the app closed. */
    void startJob(Runnable end) {
        job = true;
        go(() -> {
            job = false;
            end.run();
        });
    }

    void stopJob() {
        job = false;
        if (!front) run++;
    }

    private void go(Runnable end) {
        int me = ++run;
        work.execute(() -> {
            try {
                if (me == run && on() && Environment.isExternalStorageManager()) readAll(me);
            } catch (Exception | OutOfMemoryError e) {
                /* goes on the next time */
            } finally {
                if (end != null) end.run();
            }
        });
    }

    private void say(boolean end) {
        Told t = told;
        if (t != null) t.now(done, total, end);
    }

    private boolean charging() {
        BatteryManager b = context.getSystemService(BatteryManager.class);
        return b != null && b.isCharging();
    }

    /** Your taps and swipes come first: nothing new is started until the screen has been left alone for a moment. */
    private void quiet(int me) throws InterruptedException {
        while (me == run && front && android.os.SystemClock.uptimeMillis() - touched < 2500) Thread.sleep(300);
    }

    /** Waits while the phone is hot. Stops when the battery is low. */
    private void rest(int me, long took) throws InterruptedException {
        PowerManager p = context.getSystemService(PowerManager.class);
        while (me == run && p != null && p.getCurrentThermalStatus() >= PowerManager.THERMAL_STATUS_MODERATE) Thread.sleep(3000);
        if (charging()) return;
        BatteryManager b = context.getSystemService(BatteryManager.class);
        int left = b == null ? 100 : b.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
        if (p != null && p.isPowerSaveMode() || left > 0 && left < 15) throw new Stopped();
        Thread.sleep(Math.min(600, took)); // as long a pause as the work before it
    }

    private void readAll(int me) throws Exception {
        core.load();
        if (doing.isFile()) { // the app stopped on this file last time, so it is left alone from now on
            String[] s = new String(Files.readAllBytes(doing.toPath()), StandardCharsets.UTF_8).split("\n");
            if (s.length == 3) core.add(s[0], Long.parseLong(s[1]), Long.parseLong(s[2]), "");
            doing.delete();
        }
        List<FileCore.Entry> all = last;
        if (all.isEmpty()) try (Writer w = new StringWriter()) {
            last = all = files.scan(w);
        }
        List<FileCore.Entry> l = core.todo(all);
        done = 0;
        total = l.size();
        say(total == 0);
        int n = 0;
        long said = 0;
        for (FileCore.Entry e : l) {
            quiet(me);
            if (me != run) return;
            long t = System.currentTimeMillis();
            File f = files.at(e.path);
            String text = "";
            if (e.path.indexOf('\n') < 0) Files.write(doing.toPath(), (e.path + "\n" + e.size + "\n" + e.time).getBytes(StandardCharsets.UTF_8));
            try {
                text = read(e.path, f, me);
            } catch (Stopped s) {
                doing.delete();
                return;
            } catch (Exception | OutOfMemoryError x) {
                /* can't be read, so it has no words */
            }
            if (f.lastModified() == e.time && f.length() == e.size && on()) core.add(e.path, e.size, e.time, text);
            doing.delete();
            done = ++n;
            if (System.currentTimeMillis() - said > 900) {
                said = System.currentTimeMillis();
                say(false);
            }
            try {
                rest(me, System.currentTimeMillis() - t);
            } catch (Stopped s) {
                return;
            }
        }
        core.tidy();
        done = total;
        say(true);
    }

    /* ---------- reading one file ---------- */

    /** me = 0: asked for by hand, so never left half way. */
    private String read(String path, File f, int me) throws Exception {
        switch (WordsCore.kind(path)) {
            case "picture":
                return words(picture(ImageDecoder.createSource(f)));
            case "pdf":
                return pdf(ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY), me);
            case "":
                return "";
            default:
                return WordsCore.read(path, () -> new java.io.FileInputStream(f));
        }
    }

    /** The words of one file, for "Copy text". Files from the safe folder are read in memory and never remembered. */
    String now(String path, SafeDoor door) throws Exception {
        if (SafeDoor.is(path)) {
            String id = SafeDoor.id(path), name = door.core.item(id).name;
            switch (WordsCore.kind(name)) {
                case "picture":
                    return words(picture(ImageDecoder.createSource(ByteBuffer.wrap(door.core.all(id, 150L << 20)))));
                case "pdf":
                    return pdf(door.fd(id), 0);
                default:
                    return WordsCore.read(name, () -> door.core.read(id).stream());
            }
        }
        File f = files.at(path);
        if (!f.isFile()) throw new IOException("The file is no longer there");
        long size = f.length(), time = f.lastModified();
        String t = core.known(path, size, time);
        if (t != null && !t.isEmpty()) return t;
        t = read(path, f, 0);
        if (on() && !path.startsWith(FileCore.BIN)) core.add(path, size, time, t);
        return WordsCore.squeeze(t);
    }

    /** Big enough to read small print, small enough to be quick. Long screenshots keep their full width. */
    private static Bitmap picture(ImageDecoder.Source s) throws IOException {
        return ImageDecoder.decodeBitmap(s, (d, info, x) -> {
            d.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
            d.setMutableRequired(false);
            int w = info.getSize().getWidth(), h = info.getSize().getHeight();
            double k = Math.min(1, 1500.0 / Math.min(w, h));
            k = Math.min(k, Math.sqrt(24e6 / ((double) w * h)));
            if (k < 1) d.setTargetSize(Math.max(1, (int) (w * k)), Math.max(1, (int) (h * k)));
        });
    }

    private synchronized TextRecognizer eyes() {
        if (eyes == null) eyes = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        return eyes;
    }

    private Text see(Bitmap b) throws Exception {
        return Tasks.await(eyes().process(InputImage.fromBitmap(b, 0)), 60, TimeUnit.SECONDS);
    }

    private String words(Bitmap b) throws Exception {
        try {
            int w = b.getWidth(), h = b.getHeight(), step = 2400, over = 160;
            if (w < 32 || h < 32) return "";
            if (h < 3400 || h < w * 2.6) return see(b).getText();
            // A long screenshot is read in pieces. Lines where two pieces meet are taken from one of them only.
            StringBuilder o = new StringBuilder();
            for (int y = 0; y < h; y += step - over) {
                int n = Math.min(step, h - y);
                if (n < 32) break;
                Bitmap part = Bitmap.createBitmap(b, 0, y, w, n);
                boolean end = y + n >= h;
                for (Text.TextBlock t : see(part).getTextBlocks()) for (Text.Line l : t.getLines()) {
                    Rect r = l.getBoundingBox();
                    int c = r == null ? n / 2 : r.centerY();
                    if ((y == 0 || c >= over / 2) && (end || c < n - over / 2)) o.append(l.getText()).append('\n');
                }
                part.recycle();
                if (end) break;
            }
            return o.toString();
        } finally {
            b.recycle();
        }
    }

    private String pdf(ParcelFileDescriptor file, int me) throws Exception {
        StringBuilder o = new StringBuilder();
        try (ParcelFileDescriptor d = file; PdfRenderer r = new PdfRenderer(d)) {
            for (int i = 0; i < Math.min(PAGES, r.getPageCount()) && o.length() < WordsCore.MOST; i++) {
                if (me != 0) quiet(me);
                if (me != 0 && me != run) throw new Stopped();
                Bitmap b;
                try (PdfRenderer.Page p = r.openPage(i)) {
                    double k = Math.min(1500.0 / Math.max(1, p.getWidth()), 3000.0 / Math.max(1, p.getHeight()));
                    b = Bitmap.createBitmap(Math.max(1, (int) (p.getWidth() * k)), Math.max(1, (int) (p.getHeight() * k)), Bitmap.Config.ARGB_8888);
                    b.eraseColor(Color.WHITE);
                    p.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                }
                if (i > 0) o.append(WordsCore.PAGE);
                o.append(words(b));
            }
        } catch (SecurityException e) {
            throw new IOException("This PDF is locked with a password");
        }
        return o.toString();
    }

    /** Lines of a scanned page with their places, as parts of the page's width and height. For the PDF's own text. */
    JSONArray lines(byte[] jpg) throws Exception {
        Bitmap b = picture(ImageDecoder.createSource(ByteBuffer.wrap(jpg)));
        JSONArray out = new JSONArray();
        try {
            double w = b.getWidth(), h = b.getHeight();
            for (Text.TextBlock t : see(b).getTextBlocks()) for (Text.Line l : t.getLines()) {
                Rect r = l.getBoundingBox();
                if (r != null && !r.isEmpty()) put(out, l.getText(), r.left / w, r.top / h, r.width() / w, r.height() / h);
            }
        } finally {
            b.recycle();
        }
        return out;
    }

    private static void put(JSONArray out, String t, double x, double y, double w, double h) throws JSONException {
        out.put(new JSONArray().put(t).put(x).put(y).put(w).put(h));
    }
}
