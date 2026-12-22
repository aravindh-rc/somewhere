package com.zukonium.somewhere;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.ImageDecoder;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.media.MediaDataSource;
import android.net.Uri;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.ParcelFileDescriptor;
import android.os.ProxyFileDescriptorCallback;
import android.os.storage.StorageManager;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.system.ErrnoException;
import android.system.OsConstants;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.file.Files;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** The Android side of the safe folder: fingerprint, waiting after wrong PINs, and handing files to other apps. */
final class SafeDoor {

    /** Paths that start with this are ids of locked files. No file on the phone's storage can be called that. */
    static final String MARK = "safe:";
    private static final String ALIAS = "somewhere-safe";
    private static SafeDoor one;

    final SafeCore core;
    /** True while the folder is on screen. Previews are only handed out then. */
    volatile boolean shown = false;
    private final Context context;
    private final File finger;
    private final SharedPreferences tries;
    private final Handler reader;
    private final Map<String, Loan> loans = new ConcurrentHashMap<>();

    private SafeDoor(Context c, File root) {
        context = c.getApplicationContext();
        core = new SafeCore(root, 15);
        finger = new File(context.getNoBackupFilesDir(), "finger");
        tries = context.getSharedPreferences("safe", Context.MODE_PRIVATE);
        HandlerThread t = new HandlerThread("safe-reader");
        t.start();
        reader = new Handler(t.getLooper());
    }

    static synchronized SafeDoor get(Context c, File root) {
        if (one == null) one = new SafeDoor(c, root);
        return one;
    }

    static boolean is(String path) {
        return path.startsWith(MARK);
    }

    static String id(String path) {
        return path.substring(MARK.length());
    }

    /* ---------- wrong PINs ---------- */

    private static final long[] WAITS = { 30, 60, 300, 900 };

    /** Seconds to wait before the next try. */
    long waitLeft() {
        long left = tries.getLong("until", 0) - System.currentTimeMillis();
        return left <= 0 ? 0 : Math.min(900, (left + 999) / 1000);
    }

    void tried(boolean right) {
        if (right) {
            tries.edit().clear().commit();
            return;
        }
        int n = tries.getInt("wrong", 0) + 1;
        SharedPreferences.Editor e = tries.edit().putInt("wrong", n);
        if (n >= 5) e.putLong("until", System.currentTimeMillis() + WAITS[Math.min(WAITS.length - 1, n - 5)] * 1000);
        e.commit();
    }

    /* ---------- fingerprint: a key inside the phone's security chip locks a copy of the main key ---------- */

    interface No {
        void because(String message, String code);
    }

    boolean canFinger() {
        BiometricManager m = context.getSystemService(BiometricManager.class);
        return m != null && m.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS;
    }

    boolean hasFinger() {
        return finger.length() > 12;
    }

    void dropFinger() {
        finger.delete();
        try {
            KeyStore k = KeyStore.getInstance("AndroidKeyStore");
            k.load(null);
            k.deleteEntry(ALIAS);
        } catch (GeneralSecurityException | IOException e) {
            /* there was none */
        }
    }

    void keepFinger(Activity a, Runnable done, No no) throws IOException {
        byte[] m = core.key();
        Cipher c;
        try {
            KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            g.init(
                new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .setUserAuthenticationRequired(true)
                    .setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
                    .setInvalidatedByBiometricEnrollment(true)
                    .build()
            );
            c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, g.generateKey());
        } catch (GeneralSecurityException | RuntimeException e) {
            no.because("This phone can’t keep the safe folder’s key for your fingerprint", "OTHER");
            return;
        }
        ask(a, c, "Use your fingerprint", "Cancel", x -> {
            byte[] iv = x.getIV(), b = x.doFinal(m);
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            o.write(iv.length);
            o.write(iv);
            o.write(b);
            Files.write(finger.toPath(), o.toByteArray());
            Arrays.fill(m, (byte) 0);
            done.run();
        }, no);
    }

    void openByFinger(Activity a, Runnable done, No no) {
        byte[] b, iv;
        Cipher c;
        try {
            b = Files.readAllBytes(finger.toPath());
            iv = Arrays.copyOfRange(b, 1, 1 + b[0]);
            KeyStore k = KeyStore.getInstance("AndroidKeyStore");
            k.load(null);
            c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, (SecretKey) k.getKey(ALIAS, null), new GCMParameterSpec(128, iv));
        } catch (KeyPermanentlyInvalidatedException e) {
            dropFinger();
            no.because("The fingerprints on this phone changed. Enter your PIN", "GONE");
            return;
        } catch (GeneralSecurityException | IOException | RuntimeException e) {
            dropFinger();
            no.because("Enter your PIN", "GONE");
            return;
        }
        ask(a, c, "Open the safe folder", "Use PIN", x -> {
            byte[] m = x.doFinal(b, 1 + iv.length, b.length - 1 - iv.length);
            try {
                core.openWith(m);
            } catch (IOException e) {
                dropFinger(); // kept for another safe folder
                throw e;
            } finally {
                Arrays.fill(m, (byte) 0);
            }
            done.run();
        }, no);
    }

    private interface Use {
        void with(Cipher c) throws Exception;
    }

    private void ask(Activity a, Cipher c, String title, String cancel, Use use, No no) {
        a.runOnUiThread(() -> {
            try {
                new BiometricPrompt.Builder(a)
                    .setTitle(title)
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                    .setConfirmationRequired(false)
                    .setNegativeButton(cancel, a.getMainExecutor(), (d, w) -> no.because("", "CANCEL"))
                    .build()
                    .authenticate(
                        new BiometricPrompt.CryptoObject(c),
                        new CancellationSignal(),
                        a.getMainExecutor(),
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override
                            public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                                try {
                                    use.with(r.getCryptoObject().getCipher());
                                } catch (Exception e) {
                                    no.because("Enter your PIN", "OTHER");
                                }
                            }

                            @Override
                            public void onAuthenticationError(int code, CharSequence m) {
                                boolean quit = code == BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED || code == BiometricPrompt.BIOMETRIC_ERROR_CANCELED;
                                no.because(quit ? "" : m + "", quit ? "CANCEL" : "OTHER");
                            }
                        }
                    );
            } catch (RuntimeException e) {
                no.because("The fingerprint reader isn’t available. Enter your PIN", "OTHER");
            }
        });
    }

    /* ---------- reading locked files the way Android's own tools want to ---------- */

    Bitmap picture(String id, int max) throws IOException {
        return Pictures.decode(ImageDecoder.createSource(ByteBuffer.wrap(core.all(id, 150L << 20))), max);
    }

    static final class Media extends MediaDataSource {

        private final SafeCore.Reader r;

        Media(SafeCore.Reader r) {
            this.r = r;
        }

        @Override
        public int readAt(long at, byte[] b, int o, int l) throws IOException {
            return full(r, at, b, o, l);
        }

        @Override
        public long getSize() {
            return r.size;
        }

        @Override
        public void close() throws IOException {
            r.close();
        }
    }

    private static int full(SafeCore.Reader r, long at, byte[] b, int o, int l) throws IOException {
        int n = 0;
        for (int k; n < l && (k = r.read(at + n, b, o + n, l - n)) > 0; ) n += k;
        return n == 0 && l > 0 ? -1 : n;
    }

    Media media(String id) throws IOException {
        return new Media(core.read(id));
    }

    /** A file handle that unlocks as it is read. Nothing unlocked is written anywhere. */
    ParcelFileDescriptor fd(String id) throws IOException {
        SafeCore.Reader r = core.read(id);
        return handle(r.size, (at, b, l) -> Math.max(0, full(r, at, b, 0, l)), r);
    }

    private interface At {
        int read(long at, byte[] b, int l) throws IOException;
    }

    private ParcelFileDescriptor handle(long size, At source, AutoCloseable end) throws IOException {
        return context
            .getSystemService(StorageManager.class)
            .openProxyFileDescriptor(
                ParcelFileDescriptor.MODE_READ_ONLY,
                new ProxyFileDescriptorCallback() {
                    @Override
                    public long onGetSize() {
                        return size;
                    }

                    @Override
                    public int onRead(long at, int l, byte[] b) throws ErrnoException {
                        try {
                            return source.read(at, b, l);
                        } catch (IOException e) {
                            throw new ErrnoException("read", OsConstants.EIO);
                        }
                    }

                    @Override
                    public void onRelease() {
                        try {
                            if (end != null) end.close();
                        } catch (Exception e) {
                            /* nothing left to do */
                        }
                    }
                },
                reader
            );
    }

    /* ---------- lending a file to the app you picked in "Open with" or "Share" ---------- */

    final class Loan {

        final String name, mime;
        final long until = System.currentTimeMillis() + 3600_000L;
        private final SafeCore.Lent file;
        private final int max, quality;
        private byte[] drawn;

        Loan(SafeCore.Lent file, int max, int quality) {
            this.file = file;
            this.max = max;
            this.quality = quality;
            int dot = file.name.lastIndexOf('.');
            this.name = max == 0 ? file.name : (dot > 0 ? file.name.substring(0, dot) : file.name) + ".jpg";
            this.mime = max == 0 ? Pictures.mime(file.name) : "image/jpeg";
        }

        /** A photo without its place, or smaller: drawn again in memory. */
        private synchronized byte[] drawn() throws IOException {
            if (drawn == null) {
                ByteArrayOutputStream o = new ByteArrayOutputStream(1 << 18);
                Pictures.decode(ImageDecoder.createSource(ByteBuffer.wrap(file.all(150L << 20))), max).compress(Bitmap.CompressFormat.JPEG, quality, o);
                drawn = o.toByteArray();
            }
            return drawn;
        }

        long size() throws IOException {
            return max == 0 ? file.size : drawn().length;
        }

        ParcelFileDescriptor open() throws IOException {
            if (max == 0) {
                SafeCore.Reader r = file.read();
                return handle(r.size, (at, b, l) -> Math.max(0, full(r, at, b, 0, l)), r);
            }
            byte[] d = drawn();
            return handle(d.length, (at, b, l) -> {
                int n = (int) Math.max(0, Math.min(l, d.length - at));
                System.arraycopy(d, (int) Math.min(at, d.length), b, 0, n);
                return n;
            }, null);
        }
    }

    Uri lend(String id, int max, int quality) throws IOException {
        long now = System.currentTimeMillis();
        loans.values().removeIf(l -> l.until < now);
        String k = UUID.randomUUID().toString();
        Loan l = new Loan(core.lend(id), max, quality);
        loans.put(k, l);
        return new Uri.Builder().scheme("content").authority(context.getPackageName() + ".safe").appendPath(k).appendPath(l.name).build();
    }

    static Loan loan(Uri u) {
        SafeDoor d = one;
        Loan l = d == null || u.getPathSegments().isEmpty() ? null : d.loans.get(u.getPathSegments().get(0));
        return l == null || l.until < System.currentTimeMillis() ? null : l;
    }
}
