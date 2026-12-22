package com.zukonium.somewhere;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.media.MediaScannerConnection;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Environment;
import android.os.StatFs;
import android.os.storage.StorageManager;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import androidx.exifinterface.media.ExifInterface;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/** The phone side of the app. The web side calls these through public/phone.js. */
@CapacitorPlugin(name = "Somewhere")
public class SomewherePlugin extends Plugin {

    /** One worker, so two changes to your files never run at the same time. */
    private final ExecutorService work = Executors.newSingleThreadExecutor();
    private final ExecutorService study = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "study");
        t.setPriority(Thread.MIN_PRIORITY);
        return t;
    });
    private FileCore core;
    private Pictures pictures;
    private SafeDoor door;
    private TextFinder words;
    private final ExecutorService asks = Executors.newFixedThreadPool(2);
    private volatile List<FileCore.Entry> last = Collections.emptyList();
    private volatile int studyRun = 0;
    private long lastTick = 0;

    @Override
    public void load() {
        core = new FileCore(Environment.getExternalStorageDirectory());
        door = SafeDoor.get(getContext(), core.root);
        door.shown = false;
        pictures = new Pictures(getContext(), core, door);
        study.execute(pictures::trim);
        words = TextFinder.get(getContext());
        words.told = (d, t, e) -> {
            JSObject o = new JSObject();
            o.put("done", d);
            o.put("total", t);
            o.put("end", e);
            notifyListeners("words", o);
        };
        WordsJob.plan(getContext());
        PlayerService.listener = s -> notifyListeners("sound", s);
        getBridge().setWebViewClient(
            new BridgeWebViewClient(getBridge()) {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                    WebResourceResponse r = pictures.answer(request);
                    return r != null ? r : super.shouldInterceptRequest(view, request);
                }
            }
        );
    }

    @Override
    protected void handleOnResume() {
        words.show(true);
        if (!door.shown) secret(false);
    }

    @Override
    protected void handleOnStop() {
        words.show(false);
        hideSafe();
        work.execute(door.core::lock); // waits for files that are being moved in or out right now
    }

    @Override
    protected void handleOnDestroy() {
        studyRun++;
        PlayerService.listener = null;
        study.execute(pictures::closeBook);
        work.shutdown();
        study.shutdown();
        words.told = null;
        words.show(false);
        asks.shutdown();
    }

    private interface Job {
        void run() throws Exception;
    }

    private void run(PluginCall call, Job job) {
        work.execute(() -> {
            try {
                job.run();
            } catch (Exception | OutOfMemoryError e) {
                call.reject(say(e));
            }
        });
    }

    private static String say(Throwable e) {
        if (e instanceof java.nio.file.AccessDeniedException) return "Android doesn’t allow changes there";
        if (e instanceof java.nio.file.NoSuchFileException) return "The file is no longer there";
        if (!(e instanceof IOException)) android.util.Log.w("Somewhere", "unexpected", e);
        String m = e.getMessage();
        return e instanceof IOException && !(e instanceof java.nio.file.FileSystemException) && m != null ? m : "Something went wrong";
    }

    private void tick(long done, long total) {
        long t = System.currentTimeMillis();
        if (t - lastTick < 150 && done < total) return;
        lastTick = t;
        JSObject o = new JSObject();
        o.put("done", done);
        o.put("total", total);
        notifyListeners("progress", o);
    }

    /** Tells the gallery and other apps that files came or went. */
    private void announce(List<String> paths) {
        if (!paths.isEmpty()) MediaScannerConnection.scanFile(getContext(), paths.toArray(new String[0]), null, null);
    }

    /* ---------- access ---------- */

    @PluginMethod
    public void info(PluginCall call) {
        JSObject o = new JSObject();
        o.put("granted", Environment.isExternalStorageManager());
        o.put("root", core.root.getPath());
        try {
            StatFs s = new StatFs(core.root.getPath());
            o.put("total", s.getTotalBytes());
            o.put("free", s.getAvailableBytes());
        } catch (RuntimeException e) {
            o.put("total", 0);
            o.put("free", 0);
        }
        try {
            o.put("version", getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionName);
        } catch (Exception e) {
            o.put("version", "");
        }
        call.resolve(o);
    }

    @PluginMethod
    public void askAccess(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + getContext().getPackageName())));
        } catch (ActivityNotFoundException e) {
            getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION));
        }
        call.resolve();
    }

    /* ---------- reading ---------- */

    @PluginMethod
    public void scan(PluginCall call) {
        run(call, () -> {
            File out = new File(getContext().getFilesDir(), "scan.json"), part = new File(getContext().getFilesDir(), "scan.part");
            try (Writer w = new BufferedWriter(new OutputStreamWriter(new FileOutputStream(part), StandardCharsets.UTF_8), 1 << 16)) {
                last = core.scan(w);
            }
            Files.move(part.toPath(), out.toPath(), StandardCopyOption.REPLACE_EXISTING);
            JSObject o = new JSObject();
            o.put("count", last.size());
            o.put("bins", new JSONArray(core.bins()));
            call.resolve(o);
        });
    }

    /** The bin, and whether there is a list from last time to show while the storage is read again. */
    @PluginMethod
    public void recall(PluginCall call) {
        run(call, () -> {
            boolean there = new File(getContext().getFilesDir(), "scan.json").length() > 0;
            JSObject o = new JSObject();
            o.put("count", there ? 1 : -1);
            o.put("bins", there ? new JSONArray(core.bins()) : new JSONArray());
            call.resolve(o);
        });
    }

    @PluginMethod
    public void loadNotes(PluginCall call) {
        run(call, () -> {
            File f = new File(getContext().getFilesDir(), "notes.json");
            JSObject o = new JSObject();
            o.put("text", f.exists() ? new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8) : "");
            call.resolve(o);
        });
    }

    @PluginMethod
    public void saveNotes(PluginCall call) {
        run(call, () -> {
            File f = new File(getContext().getFilesDir(), "notes.json"), part = new File(getContext().getFilesDir(), "notes.part");
            Files.write(part.toPath(), call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            Files.move(part.toPath(), f.toPath(), StandardCopyOption.REPLACE_EXISTING);
            call.resolve();
        });
    }

    /* ---------- changing ---------- */

    private interface Each {
        JSObject go(JSONObject item, int i, int n) throws Exception;
    }

    /** Runs a change for every item. One failure never stops the rest; each item reports for itself. */
    private void each(PluginCall call, Each job) {
        run(call, () -> {
            JSArray in = call.getArray("items");
            JSONArray out = new JSONArray();
            for (int i = 0; i < in.length(); i++) {
                JSObject r;
                try {
                    r = job.go(in.getJSONObject(i), i, in.length());
                    r.put("ok", true);
                } catch (Exception e) {
                    r = new JSObject();
                    r.put("ok", false);
                    r.put("error", say(e));
                }
                out.put(r);
                tick(i + 1, in.length());
            }
            try {
                words.core.tidy();
            } catch (IOException e) {
                /* tidied with the next change */
            }
            JSObject o = new JSObject();
            o.put("items", out);
            call.resolve(o);
        });
    }

    private JSObject told(File f) {
        JSObject r = new JSObject();
        r.put("path", core.rel(f));
        r.put("size", f.length());
        r.put("time", f.lastModified());
        return r;
    }

    @PluginMethod
    public void move(PluginCall call) {
        each(call, (o, i, n) -> {
            File a = core.at(o.getString("from")), b = core.move(a, core.at(o.getString("dir")), o.getString("name"));
            announce(java.util.Arrays.asList(a.getPath(), b.getPath()));
            words.core.moved(o.getString("from"), core.rel(b));
            return told(b);
        });
    }

    @PluginMethod
    public void copy(PluginCall call) {
        each(call, (o, i, n) -> {
            File b = core.copy(core.at(o.getString("from")), core.at(o.getString("dir")), o.getString("name"), (d, t) -> tick(i * 1000L + (t == 0 ? 0 : d * 1000 / t), n * 1000L));
            announce(Collections.singletonList(b.getPath()));
            return told(b);
        });
    }

    @PluginMethod
    public void bin(PluginCall call) {
        each(call, (o, i, n) -> {
            File f = core.at(o.getString("from"));
            JSObject r = new JSObject();
            r.put("id", core.bin(f));
            announce(Collections.singletonList(f.getPath()));
            return r;
        });
    }

    @PluginMethod
    public void restore(PluginCall call) {
        each(call, (o, i, n) -> {
            File f = core.restore(o.getString("id"), core.at(o.getString("dir")), o.getString("name"));
            announce(Collections.singletonList(f.getPath()));
            return told(f);
        });
    }

    @PluginMethod
    public void erase(PluginCall call) {
        each(call, (o, i, n) -> {
            if (o.has("safe")) door.core.erase(o.getString("safe"));
            else if (o.has("id")) core.eraseBinned(o.getString("id"));
            else {
                File f = core.at(o.getString("from"));
                core.erase(f);
                words.core.forget(o.getString("from"));
                announce(Collections.singletonList(f.getPath()));
            }
            return new JSObject();
        });
    }

    @PluginMethod
    public void makeDir(PluginCall call) {
        run(call, () -> {
            core.makeDir(call.getString("path"));
            call.resolve();
        });
    }

    @PluginMethod
    public void renameDir(PluginCall call) {
        run(call, () -> {
            String a = call.getString("from"), b = call.getString("to");
            core.renameDir(a, b);
            words.core.movedDir(a, b);
            words.core.tidy();
            List<String> l = new ArrayList<>();
            for (FileCore.Entry e : last) if (e.path.startsWith(a + "/")) {
                l.add(core.at(e.path).getPath());
                l.add(core.at(b + e.path.substring(a.length())).getPath());
            }
            announce(l);
            call.resolve();
        });
    }

    @PluginMethod
    public void removeDir(PluginCall call) {
        run(call, () -> {
            JSObject o = new JSObject();
            o.put("gone", core.removeEmpty(core.at(call.getString("path"))));
            call.resolve(o);
        });
    }

    @PluginMethod
    public void zip(PluginCall call) {
        run(call, () -> {
            JSArray in = call.getArray("items");
            List<File> f = new ArrayList<>();
            List<String> n = new ArrayList<>();
            for (int i = 0; i < in.length(); i++) {
                f.add(core.at(in.getJSONObject(i).getString("from")));
                n.add(in.getJSONObject(i).getString("as"));
            }
            File z = core.zip(f, n, core.at(call.getString("dir")), call.getString("name"), this::tick);
            announce(Collections.singletonList(z.getPath()));
            call.resolve(told(z));
        });
    }

    @PluginMethod
    public void unzip(PluginCall call) {
        run(call, () -> {
            File z = core.at(call.getString("from")), d = core.unzip(z, z.getParentFile(), this::tick);
            List<String> l = new ArrayList<>();
            Files.walk(d.toPath()).filter(Files::isRegularFile).limit(5000).forEach(p -> l.add(p.toString()));
            announce(l);
            JSObject o = new JSObject();
            o.put("path", core.rel(d));
            call.resolve(o);
        });
    }

    /** Saves a file made in the app (a scan, an edited photo). It arrives in pieces. */
    @PluginMethod
    public void write(PluginCall call) {
        run(call, () -> {
            String id = call.getString("id", "");
            if (!id.matches("[a-z0-9]+")) throw new IOException("Bad id");
            File part = new File(getContext().getCacheDir(), "new-" + id);
            try (FileOutputStream o = new FileOutputStream(part, !call.getBoolean("first", false))) {
                o.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            }
            if (!call.getBoolean("last", false)) {
                call.resolve();
                return;
            }
            try {
                File f = core.copy(part, core.at(call.getString("dir")), call.getString("name"), FileCore.QUIET);
                announce(Collections.singletonList(f.getPath()));
                call.resolve(told(f));
            } finally {
                part.delete();
            }
        });
    }

    /* ---------- looking inside, playing ---------- */

    @PluginMethod
    public void zipList(PluginCall call) {
        run(call, () -> {
            JSONArray l = new JSONArray();
            String p = call.getString("path", "");
            for (String[] e : SafeDoor.is(p) ? FileCore.zipList(door.core.read(SafeDoor.id(p)).stream(), 5000) : FileCore.zipList(core.at(p), 5000)) l.put(new JSONArray().put(e[0]).put(Long.parseLong(e[1])));
            JSObject o = new JSObject();
            o.put("items", l);
            call.resolve(o);
        });
    }

    @PluginMethod
    public void pdf(PluginCall call) {
        run(call, () -> {
            String p = call.getString("path", "");
            int[] i = SafeDoor.is(p) ? pictures.pdfInfoSafe(SafeDoor.id(p)) : pictures.pdfInfo(core.at(p));
            JSObject o = new JSObject();
            o.put("pages", i[0]);
            o.put("w", i[1]);
            o.put("h", i[2]);
            call.resolve(o);
        });
    }

    @PluginMethod
    public void soundPlay(PluginCall call) {
        run(call, () -> {
            JSArray in = call.getArray("paths");
            List<String> l = new ArrayList<>();
            for (int i = 0; i < in.length(); i++) l.add(core.at(in.getString(i)).getPath());
            int i = Math.max(0, Math.min(l.size() - 1, call.getInt("i", 0)));
            if (l.isEmpty() || !new File(l.get(i)).isFile()) throw new IOException("The file is no longer there");
            float rate = call.getFloat("rate", 1f);
            getActivity().runOnUiThread(() -> {
                try {
                    PlayerService.play(getContext(), core.root.getPath() + "/", l, i, rate);
                    call.resolve();
                } catch (RuntimeException e) {
                    call.reject("Android didn’t allow playing right now");
                }
            });
        });
    }

    @PluginMethod
    public void soundDo(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            PlayerService.command(call.getString("what", ""), call.getDouble("v", 0.0));
            call.resolve();
        });
    }

    @PluginMethod
    public void soundState(PluginCall call) {
        getActivity().runOnUiThread(() -> call.resolve(PlayerService.state()));
    }

    /** black: the strips behind the status and gesture bars. awake: keep the screen on. land: turn sideways. */
    @PluginMethod
    public void screen(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            android.view.Window w = getActivity().getWindow();
            if (call.getData().has("black") && Boolean.TRUE.equals(call.getBoolean("black"))) w.getDecorView().setBackgroundColor(android.graphics.Color.BLACK);
            if (call.getData().has("awake")) {
                if (Boolean.TRUE.equals(call.getBoolean("awake"))) w.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else w.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
            if (call.getData().has("land")) getActivity().setRequestedOrientation(Boolean.TRUE.equals(call.getBoolean("land")) ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
            call.resolve();
        });
    }

    /* ---------- other apps ---------- */

    private Uri uri(File f) {
        return FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
    }

    private void go(PluginCall call, Intent i, String none) {
        getActivity().runOnUiThread(() -> {
            try {
                getActivity().startActivity(i);
                call.resolve();
            } catch (ActivityNotFoundException | SecurityException e) {
                call.reject(none);
            }
        });
    }

    @PluginMethod
    public void open(PluginCall call) {
        run(call, () -> {
            String p = call.getString("path", ""), name;
            Uri u;
            boolean safe = SafeDoor.is(p);
            if (safe) {
                name = door.core.item(SafeDoor.id(p)).name;
                u = door.lend(SafeDoor.id(p), 0, 0);
            } else {
                File f = core.at(p);
                if (!f.isFile()) throw new IOException("The file is no longer there");
                name = f.getName();
                u = uri(f);
            }
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, Pictures.mime(name)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | (safe ? 0 : Intent.FLAG_GRANT_WRITE_URI_PERMISSION));
            i.setClipData(ClipData.newRawUri(name, u));
            go(call, call.getBoolean("choose", false) ? Intent.createChooser(i, "Open with") : i, "No app on this phone opens this kind of file");
        });
    }

    @PluginMethod
    public void share(PluginCall call) {
        run(call, () -> {
            boolean place = call.getBoolean("hidePlace", false), small = call.getBoolean("small", false);
            File out = new File(getContext().getCacheDir(), "share");
            File[] stale = out.listFiles();
            if (stale != null) for (File s : stale) if (System.currentTimeMillis() - s.lastModified() > 3600_000L) s.delete();
            out.mkdirs();
            JSONArray in = call.getArray("paths");
            if (in.length() > 0 && SafeDoor.is(in.getString(0))) {
                ArrayList<Uri> u = new ArrayList<>();
                List<String> n = new ArrayList<>();
                for (int i = 0; i < in.length(); i++) {
                    String id = SafeDoor.id(in.getString(i)), name = door.core.item(id).name, m = Pictures.mime(name);
                    boolean photo = m.startsWith("image/") && !m.equals("image/gif") && !m.equals("image/svg+xml"), again = photo && (small || place);
                    u.add(again ? door.lend(id, small ? 1920 : 4096, small ? 80 : 93) : door.lend(id, 0, 0));
                    n.add(again ? "x.jpg" : name);
                }
                send(call, u, n);
                return;
            }
            List<File> l = new ArrayList<>();
            for (int i = 0; i < in.length(); i++) {
                File f = core.at(in.getString(i));
                if (!f.isFile()) throw new IOException("A file is no longer there");
                String m = Pictures.mime(f.getName());
                boolean photo = m.startsWith("image/") && !m.equals("image/gif") && !m.equals("image/svg+xml");
                if (photo && small) f = smaller(f, out);
                else if (photo && place) f = withoutPlace(f, out);
                l.add(f);
                tick(i + 1, in.length());
            }
            if (call.getBoolean("zip", false) && l.size() > 1) {
                List<String> n = new ArrayList<>();
                for (File f : l) n.add(f.getName());
                l = Collections.singletonList(core.zip(l, n, out, "Files.zip", this::tick));
            }
            ArrayList<Uri> u = new ArrayList<>();
            List<String> n = new ArrayList<>();
            for (File f : l) {
                u.add(uri(f));
                n.add(f.getName());
            }
            send(call, u, n);
        });
    }

    private void send(PluginCall call, ArrayList<Uri> u, List<String> names) {
        String type = null;
        ClipData clip = null;
        for (int k = 0; k < u.size(); k++) {
            String m = Pictures.mime(names.get(k));
            type = type == null || type.equals(m) ? m : type.split("/")[0].equals(m.split("/")[0]) ? m.split("/")[0] + "/*" : "*/*";
            if (clip == null) clip = ClipData.newRawUri("", u.get(k));
            else clip.addItem(new ClipData.Item(u.get(k)));
        }
        Intent i = new Intent(u.size() == 1 ? Intent.ACTION_SEND : Intent.ACTION_SEND_MULTIPLE).setType(type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        if (u.size() == 1) i.putExtra(Intent.EXTRA_STREAM, u.get(0));
        else i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, u);
        i.setClipData(clip);
        go(call, Intent.createChooser(i, null), "Nothing on this phone can receive these files");
    }

    /* ---------- words inside files ---------- */

    private void ask(PluginCall call, Job job) {
        asks.execute(() -> {
            try {
                job.run();
            } catch (Exception | OutOfMemoryError e) {
                call.reject(say(e));
            }
        });
    }

    @PluginMethod
    public void wordsState(PluginCall call) {
        if (call.getData().has("on")) words.turn(Boolean.TRUE.equals(call.getBoolean("on")));
        JSObject o = new JSObject();
        o.put("on", words.on());
        o.put("done", words.done);
        o.put("total", words.total);
        call.resolve(o);
    }

    @PluginMethod
    public void wordsFind(PluginCall call) {
        ask(call, () -> {
            JSONArray l = new JSONArray();
            if (words.on()) for (WordsCore.Hit h : words.core.search(call.getString("q", ""), 2000)) l.put(new JSONArray().put(h.path).put(h.page).put(h.text));
            JSObject o = new JSObject();
            o.put("items", l);
            call.resolve(o);
        });
    }

    @PluginMethod
    public void wordsRead(PluginCall call) {
        ask(call, () -> {
            JSObject o = new JSObject();
            o.put("text", words.now(call.getString("path", ""), door));
            call.resolve(o);
        });
    }

    /** Where the words are on a scanned page, to put them into its PDF. */
    @PluginMethod
    public void wordsLines(PluginCall call) {
        ask(call, () -> {
            JSObject o = new JSObject();
            o.put("lines", words.lines(Base64.decode(call.getString("data", ""), Base64.DEFAULT)));
            call.resolve(o);
        });
    }

    /* ---------- safe folder ---------- */

    private void hideSafe() {
        door.shown = false;
        pictures.forgetSafe();
    }

    /** While on, Android keeps the screen out of screenshots and the recent apps list. */
    private void secret(boolean on) {
        if (getActivity() == null) return;
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
        });
    }

    private static void refuse(PluginCall call, Exception e) {
        call.reject(e instanceof SafeCore.WrongPin ? "Not that one. Try again" : say(e), e instanceof SafeCore.WrongPin ? "PIN" : "OTHER");
    }

    @PluginMethod
    public void safeState(PluginCall call) {
        new Thread(SafeCore::warm).start();
        run(call, () -> {
            JSObject o = new JSObject();
            o.put("exists", door.core.exists());
            o.put("open", door.core.isOpen());
            o.put("wait", door.waitLeft());
            o.put("canFinger", door.canFinger());
            o.put("finger", door.canFinger() && door.hasFinger());
            call.resolve(o);
        });
    }

    /** Makes the safe folder with this PIN, or opens it. Too many wrong tries mean waiting. */
    @PluginMethod
    public void safeOpen(PluginCall call) {
        run(call, () -> {
            String pin = call.getString("pin", "");
            if (!pin.matches("\\d{6}")) throw new IOException("The PIN has 6 digits");
            try {
                if (Boolean.TRUE.equals(call.getBoolean("make", false))) {
                    door.dropFinger();
                    door.core.create(pin);
                } else {
                    long w = door.waitLeft();
                    if (w > 0) {
                        call.reject("Too many tries", "WAIT", new JSObject().put("wait", w));
                        return;
                    }
                    door.core.open(pin);
                }
                door.tried(true);
                call.resolve();
            } catch (SafeCore.WrongPin e) {
                door.tried(false);
                long w = door.waitLeft();
                if (w > 0) call.reject("Too many tries", "WAIT", new JSObject().put("wait", w));
                else refuse(call, e);
            }
        });
    }

    @PluginMethod
    public void safeFinger(PluginCall call) {
        run(call, () -> door.openByFinger(getActivity(), () -> {
            door.tried(true);
            call.resolve();
        }, (m, c) -> call.reject(m, c)));
    }

    @PluginMethod
    public void safeFingerSet(PluginCall call) {
        run(call, () -> {
            if (!Boolean.TRUE.equals(call.getBoolean("on", false))) {
                door.dropFinger();
                call.resolve();
            } else door.keepFinger(getActivity(), call::resolve, (m, c) -> call.reject(m, c));
        });
    }

    @PluginMethod
    public void safeRenew(PluginCall call) {
        run(call, () -> {
            String pin = call.getString("pin", "");
            if (!pin.matches("\\d{6}")) throw new IOException("The PIN has 6 digits");
            door.core.renew(pin);
            call.resolve();
        });
    }

    /** The list, for the open folder on screen. From here on Android hides the screen from screenshots and recent apps. */
    @PluginMethod
    public void safeList(PluginCall call) {
        run(call, () -> {
            JSONArray l = new JSONArray();
            for (SafeCore.Item i : door.core.list()) l.put(new JSONObject().put("id", i.id).put("name", i.name).put("path", i.path).put("note", i.note).put("size", i.size).put("time", i.time));
            JSObject o = new JSObject();
            o.put("items", l);
            o.put("unreadable", door.core.unreadable());
            door.shown = true;
            secret(true);
            call.resolve(o);
        });
    }

    /** The folder left the screen. Files can still be added until the app is left. */
    @PluginMethod
    public void safeHide(PluginCall call) {
        hideSafe();
        secret(false);
        call.resolve();
    }

    /** Called when the app is left. The screen stays secret until you are back, so the recent apps screen shows nothing. */
    @PluginMethod
    public void safeLock(PluginCall call) {
        hideSafe();
        run(call, () -> {
            door.core.lock();
            call.resolve();
        });
    }

    @PluginMethod
    public void safePut(PluginCall call) {
        each(call, (o, i, n) -> {
            String from = o.getString("from");
            File f = core.at(from);
            pictures.forget(f);
            SafeCore.Item x = door.core.put(f, from, o.optString("note"), (d, t) -> tick(i * 1000L + (t == 0 ? 0 : d * 1000 / t), n * 1000L));
            pictures.forget(f);
            words.core.forget(from);
            announce(Collections.singletonList(f.getPath()));
            JSObject r = new JSObject();
            r.put("id", x.id);
            return r;
        });
    }

    @PluginMethod
    public void safeTake(PluginCall call) {
        each(call, (o, i, n) -> {
            File f = door.core.take(o.getString("id"), core, (d, t) -> tick(i * 1000L + (t == 0 ? 0 : d * 1000 / t), n * 1000L));
            announce(Collections.singletonList(f.getPath()));
            return told(f);
        });
    }

    @PluginMethod
    public void safeWipe(PluginCall call) {
        hideSafe();
        secret(false);
        run(call, () -> {
            door.dropFinger();
            door.core.wipe();
            door.tried(true);
            call.resolve();
        });
    }

    private static File jpg(File dir, String name) {
        int dot = name.lastIndexOf('.');
        return FileCore.free(dir, (dot > 0 ? name.substring(0, dot) : name) + ".jpg");
    }

    private static void save(Bitmap b, File to, int quality) throws IOException {
        try (FileOutputStream o = new FileOutputStream(to)) {
            b.compress(Bitmap.CompressFormat.JPEG, quality, o);
        }
    }

    /** A fresh, smaller JPEG. Being newly drawn, it carries no location or camera details. */
    private File smaller(File f, File dir) throws IOException {
        File to = jpg(dir, f.getName());
        save(Pictures.decode(f, 1920), to, 80);
        return to;
    }

    private static final String[] PLACE = {
        ExifInterface.TAG_GPS_LATITUDE, ExifInterface.TAG_GPS_LATITUDE_REF, ExifInterface.TAG_GPS_LONGITUDE, ExifInterface.TAG_GPS_LONGITUDE_REF, ExifInterface.TAG_GPS_ALTITUDE, ExifInterface.TAG_GPS_ALTITUDE_REF,
        ExifInterface.TAG_GPS_TIMESTAMP, ExifInterface.TAG_GPS_DATESTAMP, ExifInterface.TAG_GPS_PROCESSING_METHOD, ExifInterface.TAG_GPS_AREA_INFORMATION, ExifInterface.TAG_GPS_DEST_LATITUDE, ExifInterface.TAG_GPS_DEST_LATITUDE_REF,
        ExifInterface.TAG_GPS_DEST_LONGITUDE, ExifInterface.TAG_GPS_DEST_LONGITUDE_REF, ExifInterface.TAG_GPS_DEST_BEARING, ExifInterface.TAG_GPS_DEST_BEARING_REF, ExifInterface.TAG_GPS_DEST_DISTANCE, ExifInterface.TAG_GPS_DEST_DISTANCE_REF,
        ExifInterface.TAG_GPS_IMG_DIRECTION, ExifInterface.TAG_GPS_IMG_DIRECTION_REF, ExifInterface.TAG_GPS_SPEED, ExifInterface.TAG_GPS_SPEED_REF, ExifInterface.TAG_GPS_TRACK, ExifInterface.TAG_GPS_TRACK_REF, ExifInterface.TAG_GPS_MAP_DATUM,
        ExifInterface.TAG_GPS_SATELLITES, ExifInterface.TAG_GPS_STATUS, ExifInterface.TAG_GPS_MEASURE_MODE, ExifInterface.TAG_GPS_DOP, ExifInterface.TAG_GPS_DIFFERENTIAL, ExifInterface.TAG_GPS_H_POSITIONING_ERROR, ExifInterface.TAG_GPS_VERSION_ID, ExifInterface.TAG_XMP
    };

    /** Shares a copy with the place removed. If that can't be done safely, the picture is redrawn without any details. */
    private File withoutPlace(File f, File dir) throws IOException {
        String m = Pictures.mime(f.getName());
        if (m.equals("image/jpeg") || m.equals("image/png") || m.equals("image/webp")) {
            File to = FileCore.free(dir, f.getName());
            try {
                Files.copy(f.toPath(), to.toPath());
                ExifInterface e = new ExifInterface(to);
                boolean any = false;
                for (String t : PLACE) if (e.getAttribute(t) != null) {
                    e.setAttribute(t, null);
                    any = true;
                }
                if (any) e.saveAttributes();
                if (new ExifInterface(to).getLatLong() == null) return to;
            } catch (IOException | RuntimeException e) {
                /* redraw below */
            }
            to.delete();
        }
        File to = jpg(dir, f.getName());
        save(Pictures.decode(f, 4096), to, 93);
        return to;
    }

    @PluginMethod
    public void useAs(PluginCall call) {
        run(call, () -> {
            File f = core.at(call.getString("path"));
            Uri u = uri(f);
            Intent i = new Intent(Intent.ACTION_ATTACH_DATA).addCategory(Intent.CATEGORY_DEFAULT).setDataAndType(u, Pictures.mime(f.getName())).putExtra("mimeType", Pictures.mime(f.getName())).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri(f.getName(), u));
            go(call, Intent.createChooser(i, "Use as"), "No app on this phone can use this picture");
        });
    }

    @PluginMethod
    public void useSound(PluginCall call) {
        if (!Settings.System.canWrite(getContext())) {
            getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_WRITE_SETTINGS, Uri.parse("package:" + getContext().getPackageName())));
            call.reject("Turn on “Allow modifying system settings”, then try again");
            return;
        }
        String kind = call.getString("kind", "ringtone");
        int type = kind.equals("alarm") ? RingtoneManager.TYPE_ALARM : kind.equals("notification") ? RingtoneManager.TYPE_NOTIFICATION : RingtoneManager.TYPE_RINGTONE;
        run(call, () -> MediaScannerConnection.scanFile(getContext(), new String[] { core.at(call.getString("path")).getPath() }, null, (p, u) -> {
            try {
                if (u == null) throw new IOException("Android can’t read this sound");
                RingtoneManager.setActualDefaultRingtoneUri(getContext(), type, u);
                call.resolve();
            } catch (Exception e) {
                call.reject(say(e));
            }
        }));
    }

    @PluginMethod
    public void clearCaches(PluginCall call) {
        try {
            getActivity().startActivityForResult(new Intent(StorageManager.ACTION_CLEAR_APP_CACHE), 4107);
            call.resolve();
        } catch (ActivityNotFoundException | SecurityException e) {
            getActivity().startActivity(new Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS));
            call.resolve();
        }
    }

    @PluginMethod
    public void clip(PluginCall call) {
        ((ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Path", call.getString("text", "")));
        call.resolve();
    }

    /* ---------- finding copies, look-alikes and blurry photos ---------- */

    /** looks.tsv: path, size, time, content fingerprint, look fingerprint, blurry (1/0). "-" where there is none. */
    @PluginMethod
    public void study(PluginCall call) {
        final int run = ++studyRun;
        final List<FileCore.Entry> all = last;
        call.resolve();
        study.execute(() -> {
            try {
                study(run, all);
                if (run == studyRun) words.look(all);
            } catch (Exception | OutOfMemoryError e) {
                told(run, 1, 1, true);
            }
        });
    }

    private void told(int run, int done, int total, boolean end) {
        if (run != studyRun) return;
        JSObject o = new JSObject();
        o.put("done", done);
        o.put("total", total);
        o.put("end", end);
        notifyListeners("study", o);
    }

    private void study(int run, List<FileCore.Entry> all) throws IOException {
        File file = new File(getContext().getFilesDir(), "looks.tsv");
        Map<String, String[]> known = new HashMap<>();
        if (file.exists()) try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8))) {
            for (String s; (s = r.readLine()) != null; ) {
                String[] p = s.split("\t");
                if (p.length == 6) known.put(p[0] + "|" + p[1] + "|" + p[2], p);
            }
        }
        List<FileCore.Entry> l = new ArrayList<>();
        for (FileCore.Entry e : all) if (e.path.indexOf('\t') < 0 && e.path.indexOf('\n') < 0 && e.path.indexOf('\r') < 0) l.add(e);
        Map<String, String> hashes = new HashMap<>();
        for (Map.Entry<String, String[]> k : known.entrySet()) if (k.getValue()[3].length() > 40) hashes.put(k.getKey(), k.getValue()[3]);
        Map<String, String> same = core.duplicates(l, hashes, (d, t) -> {
            if (run != studyRun) throw new IllegalStateException("stopped");
        });
        List<FileCore.Entry> photos = new ArrayList<>();
        Map<String, String[]> rows = new HashMap<>();
        for (FileCore.Entry e : l) {
            String[] k = known.get(FileCore.key(e));
            String h = same.get(e.path);
            boolean photo = e.size > 8192 && Pictures.mime(e.path).startsWith("image/") && !e.path.endsWith(".svg") && !("/" + e.path).contains("/.");
            if (photo && (k == null || k[4].equals("?"))) photos.add(e);
            if (h != null || k != null || photo) rows.put(e.path, new String[] { e.path, "" + e.size, "" + e.time, h != null ? h : k != null ? k[3] : "-", k != null ? k[4] : photo ? "?" : "-", k != null ? k[5] : "0" });
        }
        photos.sort((a, b) -> Long.compare(b.time, a.time)); // newest first: those matter most
        write(file, rows);
        told(run, 0, photos.size(), photos.isEmpty());
        int n = 0;
        for (FileCore.Entry e : photos) {
            if (run != studyRun) {
                write(file, rows);
                return;
            }
            int[][] g = Pictures.grey(core.at(e.path));
            String[] r = rows.get(e.path);
            if (g == null) r[4] = "-";
            else {
                r[4] = FileCore.looks(g[0], g[1][0], g[1][1]);
                r[5] = FileCore.sharpness(g[0], g[1][0], g[1][1]) < 28 ? "1" : "0";
            }
            if (++n % 400 == 0) {
                write(file, rows);
                told(run, n, photos.size(), false);
            }
        }
        if (n > 0) {
            write(file, rows);
            told(run, n, n, true);
        }
    }

    private static void write(File file, Map<String, String[]> rows) throws IOException {
        File part = new File(file.getPath() + ".part");
        try (Writer w = new BufferedWriter(new OutputStreamWriter(new FileOutputStream(part), StandardCharsets.UTF_8), 1 << 16)) {
            for (String[] r : rows.values()) w.append(String.join("\t", r)).append('\n');
        }
        Files.move(part.toPath(), file.toPath(), StandardCopyOption.REPLACE_EXISTING);
    }
}
