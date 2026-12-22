package com.zukonium.somewhere;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * The safe folder: files locked with AES-256-GCM in a hidden folder on the phone's own storage, so they survive an uninstall.
 * No Android code here, so it can be tested on any computer (test/SafeCoreTest.java).
 *
 * How the keys fit together: the PIN, made slow to guess by scrypt, unlocks the main key (file "key"). The main key unlocks the
 * first part of each locked file, which holds its name, place and own random key. That key unlocks the contents, in pieces of
 * 64 KB, so a video can be played from any point without unlocking all of it.
 *
 * The main rule: an original is removed only after its locked copy was written, read back and found identical.
 */
public final class SafeCore {

    public static final String DIR = ".somewhere-safe";
    private static final String END = ".safe";
    private static final byte[] MAGIC = "SWSAFE1\n".getBytes(StandardCharsets.US_ASCII);
    private static final String HEAD = "SOMEWHERE-SAFE 1";
    private static final int PIECE = 1 << 16, TAG = 16, NONCE = 12;
    private static final long SPARE = 20L << 20;

    /** The PIN was wrong. Anything else that goes wrong is a plain IOException. */
    public static final class WrongPin extends IOException {

        WrongPin() {
            super("Wrong PIN");
        }
    }

    public static final class Item {

        public String id, name, path, note;
        public long size, time, added;
        private byte[] key;
        private long from; // where the contents start
    }

    public final File dir;
    private final int logN;
    private final SecureRandom random = new SecureRandom();
    private final Map<String, Item> items = new ConcurrentHashMap<>();
    private volatile byte[] master;
    private int unreadable = 0;

    public SafeCore(File root, int logN) {
        this.dir = new File(root, DIR);
        this.logN = logN;
    }

    /* ---------- PIN and main key ---------- */

    private File keyFile() {
        return new File(dir, "key");
    }

    private File keyCopy() {
        return new File(dir, "key.copy");
    }

    public boolean exists() {
        return keyFile().isFile() || keyCopy().isFile();
    }

    public boolean isOpen() {
        return master != null;
    }

    /** Forgets every key. Files being moved right now still finish. */
    public synchronized void lock() {
        byte[] m = master;
        master = null;
        items.clear();
        if (m != null) Arrays.fill(m, (byte) 0);
    }

    public synchronized void create(String pin) throws IOException {
        if (exists()) throw new IOException("There is already a safe folder");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Can’t create the safe folder");
        // Other apps can see this folder, so it says what it is
        Files.write(new File(dir, "READ ME.txt").toPath(), "These are your locked files from the Somewhere app.\nIf you delete or change anything in this folder, those files are gone for good.\nTo get them back, open the Safe folder in Somewhere and enter your PIN.\n".getBytes(StandardCharsets.UTF_8));
        new File(dir, ".nomedia").createNewFile();
        byte[] m = bytes(32);
        saveKey(m, pin);
        master = m;
    }

    public synchronized void open(String pin) throws IOException {
        openKey(pin);
        tidy();
    }

    private void openKey(String pin) throws IOException {
        String text = readable(keyFile()), copy = readable(keyCopy());
        if (text == null && copy == null) throw new IOException("The key of the safe folder is missing or damaged");
        byte[] m = unwrap(text != null ? text : copy, pin);
        if (text == null) write(keyFile(), copy);
        else if (!text.equals(copy)) write(keyCopy(), text);
        master = m;
    }

    /** The main key, for the fingerprint lock to keep. */
    public synchronized byte[] key() throws IOException {
        if (master == null) throw new IOException("The safe folder is locked");
        return master.clone();
    }

    /** Opens with a main key that the fingerprint lock kept. */
    public synchronized void openWith(byte[] m) throws IOException {
        if (m == null || m.length != 32) throw new IOException("Use your PIN");
        String t = readable(keyFile());
        if (t == null) t = readable(keyCopy());
        if (t == null || !field(t, "check").equals(check(m))) throw new IOException("Use your PIN");
        master = m.clone();
        tidy();
    }

    public synchronized void change(String old, String pin) throws IOException {
        String t = readable(keyFile());
        if (t == null) t = readable(keyCopy());
        if (t == null) throw new IOException("The key of the safe folder is missing or damaged");
        byte[] m = unwrap(t, old);
        saveKey(m, pin);
        master = m;
    }

    /** A new PIN while the folder is open, for example after opening it with a fingerprint. */
    public synchronized void renew(String pin) throws IOException {
        saveKey(key(), pin);
    }

    /** Deletes the safe folder and everything in it. */
    public synchronized void wipe() throws IOException {
        lock();
        File[] l = dir.listFiles();
        if (l != null) for (File f : l) Files.delete(f.toPath());
        Files.deleteIfExists(dir.toPath());
    }

    private void saveKey(byte[] m, String pin) throws IOException {
        byte[] salt = bytes(16), nonce = bytes(NONCE);
        String top = HEAD + "\nn=" + logN + "\nr=8\np=3\nsalt=" + b64(salt) + "\ncheck=" + check(m) + "\n";
        byte[] k = scrypt(pin.getBytes(StandardCharsets.UTF_8), salt, 1 << logN, 8, 3, 32);
        String t = top + "nonce=" + b64(nonce) + "\nkey=" + b64(gcm(Cipher.ENCRYPT_MODE, k, nonce, top.getBytes(StandardCharsets.UTF_8), m, 0, m.length)) + "\nend\n";
        // Proof before use: the text must open again with this PIN's key, and be on the storage exactly like that, twice
        byte[] sealed = un64(field(t, "key"));
        if (!Arrays.equals(m, gcm(Cipher.DECRYPT_MODE, k, un64(field(t, "nonce")), t.substring(0, t.indexOf("nonce=")).getBytes(StandardCharsets.UTF_8), sealed, 0, sealed.length))) throw new IOException("The key couldn’t be made. Try again");
        write(keyFile(), t);
        write(keyCopy(), t);
        if (!t.equals(readable(keyFile())) || !t.equals(readable(keyCopy()))) throw new IOException("The key of the safe folder couldn’t be saved");
    }

    private static boolean warmed = false;

    /** Lets Android get quick at the PIN check while you are still typing. */
    public static synchronized void warm() {
        if (warmed) return;
        warmed = true;
        try {
            for (int i = 0; i < 6; i++) scrypt(new byte[] { 1 }, new byte[16], 1 << 11, 8, 2, 32);
        } catch (IOException e) {
            /* only a rehearsal */
        }
    }

    private byte[] unwrap(String t, String pin) throws IOException {
        int n = Integer.parseInt(field(t, "n")), r = Integer.parseInt(field(t, "r")), p = Integer.parseInt(field(t, "p"));
        byte[] k = scrypt(pin.getBytes(StandardCharsets.UTF_8), un64(field(t, "salt")), 1 << n, r, p, 32), sealed = un64(field(t, "key"));
        try {
            return gcm(Cipher.DECRYPT_MODE, k, un64(field(t, "nonce")), t.substring(0, t.indexOf("nonce=")).getBytes(StandardCharsets.UTF_8), sealed, 0, sealed.length);
        } catch (Damaged e) {
            throw new WrongPin();
        }
    }

    /** The key file's text, or null when it is missing or not whole. */
    private static String readable(File f) {
        try {
            if (!f.isFile() || f.length() > 4096) return null;
            String t = new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8);
            if (!t.startsWith(HEAD + "\n") || !t.endsWith("\nend\n")) return null;
            int n = Integer.parseInt(field(t, "n")), r = Integer.parseInt(field(t, "r")), p = Integer.parseInt(field(t, "p"));
            if (n < 4 || n > 18 || r < 1 || r > 16 || p < 1 || p > 8) return null;
            return un64(field(t, "salt")).length == 16 && un64(field(t, "nonce")).length == NONCE && un64(field(t, "key")).length == 32 + TAG && !field(t, "check").isEmpty() ? t : null;
        } catch (IOException | IllegalArgumentException e) {
            return null;
        }
    }

    private static String field(String t, String k) {
        int i = t.indexOf("\n" + k + "=");
        if (i < 0) return "";
        i += k.length() + 2;
        return t.substring(i, t.indexOf('\n', i));
    }

    /** Tells whether a main key is the right one, without giving it away. */
    private static String check(byte[] m) throws IOException {
        try {
            Mac h = Mac.getInstance("HmacSHA256");
            h.init(new SecretKeySpec(m, "HmacSHA256"));
            return b64(Arrays.copyOf(h.doFinal("somewhere safe check".getBytes(StandardCharsets.UTF_8)), 16));
        } catch (GeneralSecurityException e) {
            throw new IOException(e);
        }
    }

    private void write(File f, String t) throws IOException {
        File part = new File(dir, f.getName() + ".new");
        try (FileOutputStream o = new FileOutputStream(part)) {
            o.write(t.getBytes(StandardCharsets.UTF_8));
            o.getFD().sync();
        }
        Files.move(part.toPath(), f.toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    /** Unfinished locked copies from an interruption. Their originals were never touched. */
    private void tidy() {
        File[] l = dir.listFiles((d, n) -> n.endsWith(".part"));
        if (l != null) for (File f : l) f.delete();
    }

    /* ---------- files ---------- */

    private File sealed(String id) throws IOException {
        if (id == null || !id.matches("[0-9a-f]{32}")) throw new IOException("Bad id");
        return new File(dir, id + END);
    }

    public synchronized List<Item> list() throws IOException {
        byte[] m = key();
        List<Item> out = new ArrayList<>();
        File[] l = dir.listFiles((d, n) -> n.endsWith(END));
        unreadable = 0;
        if (l != null) for (File f : l) {
            String id = f.getName().substring(0, f.getName().length() - END.length());
            try {
                Item i = items.get(id);
                if (i == null) items.put(id, i = head(f, id, m));
                out.add(i);
            } catch (IOException e) {
                unreadable++; // left alone: never deleted because it can't be read
            }
        }
        return out;
    }

    /** How many locked files the last list() could not read. */
    public int unreadable() {
        return unreadable;
    }

    public Item item(String id) throws IOException {
        Item i = items.get(id);
        if (i != null) return i;
        i = head(sealed(id), id, key());
        if (master != null) items.put(id, i);
        return i;
    }

    private static Item head(File f, String id, byte[] m) throws IOException {
        try (DataInputStream in = new DataInputStream(new FileInputStream(f))) {
            byte[] magic = new byte[MAGIC.length], nonce = new byte[NONCE];
            in.readFully(magic);
            int n = in.readInt();
            if (!Arrays.equals(magic, MAGIC) || n < TAG || n > (1 << 20)) throw new IOException("Not a locked file");
            in.readFully(nonce);
            byte[] c = new byte[n];
            in.readFully(c);
            DataInputStream d = new DataInputStream(new ByteArrayInputStream(gcm(Cipher.DECRYPT_MODE, m, nonce, MAGIC, c, 0, n)));
            Item i = new Item();
            i.id = id;
            i.key = new byte[32];
            d.readFully(i.key);
            i.size = d.readLong();
            i.time = d.readLong();
            i.added = d.readLong();
            i.name = d.readUTF();
            i.path = d.readUTF();
            i.note = d.readUTF();
            i.from = MAGIC.length + 4 + NONCE + n;
            if (f.length() != i.from + i.size + pieces(i.size) * TAG) throw new IOException("The locked file is not whole");
            return i;
        }
    }

    private static long pieces(long size) {
        return (size + PIECE - 1) / PIECE;
    }

    private static byte[] count(long i) {
        byte[] n = new byte[NONCE];
        for (int k = 0; k < 8; k++) n[NONCE - 1 - k] = (byte) (i >>> (8 * k));
        return n;
    }

    /** Locks a file. The original goes only after the locked copy has been read back and compared. */
    public Item put(File src, String path, String note, FileCore.Progress p) throws IOException {
        byte[] m = key();
        if (!src.isFile()) throw new IOException("The file is no longer there");
        long size = src.length(), time = src.lastModified();
        if (dir.getUsableSpace() < size + SPARE) throw new IOException("Not enough free space to lock this file");
        byte[] raw = bytes(16);
        StringBuilder id = new StringBuilder();
        for (byte b : raw) id.append(String.format("%02x", b));
        Item i = new Item();
        i.id = id.toString();
        i.key = bytes(32);
        i.size = size;
        i.time = time;
        i.added = System.currentTimeMillis();
        i.name = src.getName();
        int s = path.lastIndexOf('/');
        i.path = s < 0 ? "" : path.substring(0, s);
        i.note = note == null ? "" : note;
        File out = sealed(i.id), part = new File(dir, i.id + ".part");
        try {
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            try (FileInputStream in = new FileInputStream(src); FileOutputStream fo = new FileOutputStream(part)) {
                ByteArrayOutputStream h = new ByteArrayOutputStream();
                DataOutputStream d = new DataOutputStream(h);
                d.write(i.key);
                d.writeLong(size);
                d.writeLong(time);
                d.writeLong(i.added);
                d.writeUTF(i.name);
                d.writeUTF(i.path);
                d.writeUTF(i.note);
                byte[] nonce = bytes(NONCE), c = gcm(Cipher.ENCRYPT_MODE, m, nonce, MAGIC, h.toByteArray(), 0, h.size());
                DataOutputStream o = new DataOutputStream(fo);
                o.write(MAGIC);
                o.writeInt(c.length);
                o.write(nonce);
                o.write(c);
                i.from = MAGIC.length + 4 + NONCE + c.length;
                byte[] b = new byte[PIECE];
                long done = 0;
                for (long k = 0; done < size; k++) {
                    int want = (int) Math.min(PIECE, size - done), n = fill(in, b, want);
                    if (n != want) throw new IOException("The file changed while it was being locked");
                    sha.update(b, 0, n);
                    fo.write(gcm(Cipher.ENCRYPT_MODE, i.key, count(k), null, b, 0, n));
                    done += n;
                    p.at(done, size * 2);
                }
                if (in.read() >= 0) throw new IOException("The file changed while it was being locked");
                fo.getFD().sync();
            }
            byte[] first = sha.digest();
            Item back = head(part, i.id, m);
            sha.reset();
            try (Reader r = new Reader(part, back)) {
                byte[] b = new byte[PIECE];
                long at = 0;
                for (int n; (n = r.read(at, b, 0, b.length)) > 0; ) {
                    sha.update(b, 0, n);
                    at += n;
                    p.at(size + at, size * 2);
                }
                if (at != size) throw new IOException("The locked copy is not whole");
            }
            if (!MessageDigest.isEqual(first, sha.digest())) throw new IOException("The locked copy didn’t match, so the original was kept");
            if (src.length() != size || src.lastModified() != time) throw new IOException("The file changed while it was being locked");
            Files.move(part.toPath(), out.toPath(), StandardCopyOption.ATOMIC_MOVE);
            try {
                Files.delete(src.toPath());
            } catch (IOException e) {
                out.delete(); // the original stays, so the copy must not
                throw new IOException("The original couldn’t be removed, so the file was not locked");
            }
            if (master != null) items.put(i.id, i);
            return i;
        } catch (GeneralSecurityException e) {
            throw new IOException(e);
        } finally {
            part.delete();
            Arrays.fill(m, (byte) 0);
        }
    }

    /** Unlocks a file back to where it came from. The locked copy goes only after the whole file is written. */
    public File take(String id, FileCore core, FileCore.Progress p) throws IOException {
        Item i = item(id);
        File sealed = sealed(id), to = core.at(i.path);
        if (dir.getUsableSpace() < i.size + SPARE) throw new IOException("Not enough free space to move this file out");
        core.makeDir(i.path);
        File part = new File(to, FileCore.PART + id);
        try {
            try (Reader r = new Reader(sealed, i); FileOutputStream o = new FileOutputStream(part)) {
                byte[] b = new byte[PIECE];
                long at = 0;
                for (int n; (n = r.read(at, b, 0, b.length)) > 0; ) {
                    o.write(b, 0, n);
                    at += n;
                    p.at(at, i.size);
                }
                if (at != i.size) throw new IOException("The locked file is not whole");
                o.getFD().sync();
            }
            if (part.length() != i.size) throw new IOException("The file couldn’t be written completely");
            part.setLastModified(i.time);
            File out = FileCore.free(to, i.name);
            Files.move(part.toPath(), out.toPath());
            erase(id);
            return out;
        } finally {
            part.delete();
        }
    }

    public void erase(String id) throws IOException {
        Files.deleteIfExists(sealed(id).toPath());
        items.remove(id);
    }

    public Reader read(String id) throws IOException {
        return new Reader(sealed(id), item(id));
    }

    /** One file that stays readable after the folder is locked, for the app it was handed to. */
    public static final class Lent {

        public final String name;
        public final long size;
        private final File file;
        private final Item item;

        private Lent(File file, Item item) {
            this.file = file;
            this.item = item;
            this.name = item.name;
            this.size = item.size;
        }

        public Reader read() throws IOException {
            return new Reader(file, item);
        }

        public byte[] all(long most) throws IOException {
            return whole(read(), most);
        }
    }

    public Lent lend(String id) throws IOException {
        return new Lent(sealed(id), item(id));
    }

    /** The whole file in memory, for pictures. */
    public byte[] all(String id, long most) throws IOException {
        return whole(read(id), most);
    }

    private static byte[] whole(Reader from, long most) throws IOException {
        try (Reader r = from) {
            if (r.size > most) throw new IOException("Too big to show here");
            byte[] b = new byte[(int) r.size];
            int at = 0;
            for (int n; at < b.length && (n = r.read(at, b, at, b.length - at)) > 0; ) at += n;
            if (at != b.length) throw new IOException("The locked file is not whole");
            return b;
        }
    }

    /** Reads from any point of a locked file. Every piece is checked before it is handed out. */
    public static final class Reader implements AutoCloseable {

        public final long size;
        private final RandomAccessFile f;
        private final Item item;
        private final byte[] sealed = new byte[PIECE + TAG];
        private byte[] open;
        private long at = -1;

        private Reader(File file, Item item) throws IOException {
            if (!file.isFile()) throw new FileNotFoundException("The file is no longer there");
            this.f = new RandomAccessFile(file, "r");
            this.item = item;
            this.size = item.size;
        }

        /** Returns how many bytes were read, or -1 at the end. */
        public synchronized int read(long pos, byte[] b, int o, int l) throws IOException {
            if (pos < 0 || pos >= size) return -1;
            if (l == 0) return 0;
            long k = pos / PIECE;
            if (k != at) {
                int n = (int) Math.min(PIECE, size - k * PIECE) + TAG;
                f.seek(item.from + k * (PIECE + TAG));
                f.readFully(sealed, 0, n);
                open = gcm(Cipher.DECRYPT_MODE, item.key, count(k), null, sealed, 0, n);
                at = k;
            }
            int from = (int) (pos - k * PIECE), n = Math.min(l, open.length - from);
            System.arraycopy(open, from, b, o, n);
            return n;
        }

        @Override
        public void close() throws IOException {
            f.close();
        }

        /** The contents as a stream. Skipping jumps, so a player can start anywhere. */
        public InputStream stream() {
            final Reader r = this;
            return new InputStream() {
                private long pos = 0;

                @Override
                public int read() throws IOException {
                    byte[] one = new byte[1];
                    return read(one, 0, 1) < 1 ? -1 : one[0] & 255;
                }

                @Override
                public int read(byte[] b, int o, int l) throws IOException {
                    int n = r.read(pos, b, o, l);
                    if (n > 0) pos += n;
                    return n;
                }

                @Override
                public long skip(long n) {
                    long to = Math.max(0, Math.min(r.size, pos + n)), d = to - pos;
                    pos = to;
                    return d;
                }

                @Override
                public int available() {
                    long left = r.size - pos;
                    return left > Integer.MAX_VALUE ? 0 : (int) left;
                }

                @Override
                public void close() throws IOException {
                    r.close();
                }
            };
        }
    }

    /* ---------- small tools ---------- */

    private static final class Damaged extends IOException {

        Damaged() {
            super("The locked file is damaged");
        }
    }

    private static byte[] gcm(int mode, byte[] key, byte[] nonce, byte[] extra, byte[] in, int o, int l) throws IOException {
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(mode, new SecretKeySpec(key, "AES"), new GCMParameterSpec(TAG * 8, nonce));
            if (extra != null) c.updateAAD(extra);
            return c.doFinal(in, o, l);
        } catch (AEADBadTagException e) {
            throw new Damaged();
        } catch (GeneralSecurityException e) {
            throw new IOException(e);
        }
    }

    private static int fill(InputStream in, byte[] b, int l) throws IOException {
        int at = 0;
        for (int n; at < l && (n = in.read(b, at, l - at)) >= 0; ) at += n;
        return at;
    }

    private byte[] bytes(int n) {
        byte[] b = new byte[n];
        random.nextBytes(b);
        return b;
    }

    private static String b64(byte[] b) {
        return Base64.getEncoder().encodeToString(b);
    }

    private static byte[] un64(String s) {
        return Base64.getDecoder().decode(s);
    }

    /* ---------- scrypt (RFC 7914): slow and memory-hungry on purpose, so a PIN is costly to guess ---------- */

    static byte[] scrypt(byte[] pass, byte[] salt, int n, int r, int p, int len) throws IOException {
        try {
            Mac h = Mac.getInstance("HmacSHA256");
            h.init(new SecretKeySpec(pass.length == 0 ? new byte[1] : pass, "HmacSHA256"));
            byte[] b = pbkdf2(h, salt, p * 128 * r);
            // The p parts don't depend on each other, so they run side by side: quicker for you, the same work for a guesser
            Thread[] help = new Thread[p];
            Throwable[] bad = new Throwable[1];
            boolean side = Runtime.getRuntime().availableProcessors() > 1;
            for (int k = 0; k < p; k++) {
                int part = k;
                if (!side || k == p - 1) {
                    lane(b, part, n, r);
                    continue;
                }
                help[k] = new Thread(() -> {
                    try {
                        lane(b, part, n, r);
                    } catch (Throwable e) {
                        bad[0] = e;
                    }
                });
                help[k].start();
            }
            for (Thread t : help) if (t != null) t.join();
            if (bad[0] != null) throw new IOException("Not enough memory to check the PIN. Close some apps and try again");
            return pbkdf2(h, b, len);
        } catch (GeneralSecurityException | InterruptedException e) {
            throw new IOException(e);
        }
    }

    private static void lane(byte[] b, int k, int n, int r) {
        int w = 32 * r, o = k * 128 * r;
        int[] x = new int[w], y = new int[w], v = new int[n * w], t = new int[16];
        for (int i = 0; i < w; i++) x[i] = (b[o + i * 4] & 255) | (b[o + i * 4 + 1] & 255) << 8 | (b[o + i * 4 + 2] & 255) << 16 | b[o + i * 4 + 3] << 24;
        for (int i = 0; i < n; i++) {
            System.arraycopy(x, 0, v, i * w, w);
            mix(x, y, t, r);
            int[] s = x;
            x = y;
            y = s;
        }
        for (int i = 0; i < n; i++) {
            int j = (x[w - 16] & (n - 1)) * w;
            for (int q = 0; q < w; q++) x[q] ^= v[j + q];
            mix(x, y, t, r);
            int[] s = x;
            x = y;
            y = s;
        }
        for (int i = 0; i < w; i++) {
            b[o + i * 4] = (byte) x[i];
            b[o + i * 4 + 1] = (byte) (x[i] >>> 8);
            b[o + i * 4 + 2] = (byte) (x[i] >>> 16);
            b[o + i * 4 + 3] = (byte) (x[i] >>> 24);
        }
    }

    private static byte[] pbkdf2(Mac h, byte[] salt, int len) {
        byte[] out = new byte[len];
        for (int i = 1, at = 0; at < len; i++) {
            h.update(salt);
            h.update(new byte[] { (byte) (i >>> 24), (byte) (i >>> 16), (byte) (i >>> 8), (byte) i });
            byte[] u = h.doFinal();
            int n = Math.min(u.length, len - at);
            System.arraycopy(u, 0, out, at, n);
            at += n;
        }
        return out;
    }

    private static void mix(int[] x, int[] y, int[] t, int r) {
        System.arraycopy(x, (2 * r - 1) * 16, t, 0, 16);
        for (int i = 0; i < 2 * r; i++) {
            for (int j = 0; j < 16; j++) t[j] ^= x[i * 16 + j];
            salsa(t);
            System.arraycopy(t, 0, y, (i / 2 + (i & 1) * r) * 16, 16);
        }
    }

    private static void salsa(int[] b) {
        int a0 = b[0], a1 = b[1], a2 = b[2], a3 = b[3], a4 = b[4], a5 = b[5], a6 = b[6], a7 = b[7], a8 = b[8], a9 = b[9], aa = b[10], ab = b[11], ac = b[12], ad = b[13], ae = b[14], af = b[15];
        for (int i = 0; i < 4; i++) {
            a4 ^= Integer.rotateLeft(a0 + ac, 7);
            a8 ^= Integer.rotateLeft(a4 + a0, 9);
            ac ^= Integer.rotateLeft(a8 + a4, 13);
            a0 ^= Integer.rotateLeft(ac + a8, 18);
            a9 ^= Integer.rotateLeft(a5 + a1, 7);
            ad ^= Integer.rotateLeft(a9 + a5, 9);
            a1 ^= Integer.rotateLeft(ad + a9, 13);
            a5 ^= Integer.rotateLeft(a1 + ad, 18);
            ae ^= Integer.rotateLeft(aa + a6, 7);
            a2 ^= Integer.rotateLeft(ae + aa, 9);
            a6 ^= Integer.rotateLeft(a2 + ae, 13);
            aa ^= Integer.rotateLeft(a6 + a2, 18);
            a3 ^= Integer.rotateLeft(af + ab, 7);
            a7 ^= Integer.rotateLeft(a3 + af, 9);
            ab ^= Integer.rotateLeft(a7 + a3, 13);
            af ^= Integer.rotateLeft(ab + a7, 18);
            a1 ^= Integer.rotateLeft(a0 + a3, 7);
            a2 ^= Integer.rotateLeft(a1 + a0, 9);
            a3 ^= Integer.rotateLeft(a2 + a1, 13);
            a0 ^= Integer.rotateLeft(a3 + a2, 18);
            a6 ^= Integer.rotateLeft(a5 + a4, 7);
            a7 ^= Integer.rotateLeft(a6 + a5, 9);
            a4 ^= Integer.rotateLeft(a7 + a6, 13);
            a5 ^= Integer.rotateLeft(a4 + a7, 18);
            ab ^= Integer.rotateLeft(aa + a9, 7);
            a8 ^= Integer.rotateLeft(ab + aa, 9);
            a9 ^= Integer.rotateLeft(a8 + ab, 13);
            aa ^= Integer.rotateLeft(a9 + a8, 18);
            ac ^= Integer.rotateLeft(af + ae, 7);
            ad ^= Integer.rotateLeft(ac + af, 9);
            ae ^= Integer.rotateLeft(ad + ac, 13);
            af ^= Integer.rotateLeft(ae + ad, 18);
        }
        b[0] += a0; b[1] += a1; b[2] += a2; b[3] += a3; b[4] += a4; b[5] += a5; b[6] += a6; b[7] += a7;
        b[8] += a8; b[9] += a9; b[10] += aa; b[11] += ab; b[12] += ac; b[13] += ad; b[14] += ae; b[15] += af;
    }
}
