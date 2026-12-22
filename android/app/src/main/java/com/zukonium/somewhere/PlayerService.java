package com.zukonium.somewhere;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.MediaMetadataRetriever;
import android.media.MediaPlayer;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/**
 * Plays audio, also with the app in the background or the screen off. Android shows its controls in the notification area
 * and on the lock screen, and headset buttons work. Everything here runs on the main thread, except reading titles.
 */
public class PlayerService extends Service {

    interface Listener {
        void hear(JSObject state);
    }

    static volatile Listener listener;
    private static PlayerService live;
    private static List<String> wanted = new ArrayList<>();
    private static int wantedAt = 0;
    private static float wantedRate = 1f;
    private static String root = "";

    private static final String CHANNEL = "playing", TOGGLE = "toggle", NEXT = "next", PREV = "prev", STOP = "stop";
    private static final long REST = 10 * 60 * 1000L; // after this long paused, the player puts itself away

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable rest = this::finish;
    private List<String> queue = new ArrayList<>();
    private int at = 0;
    private float rate = 1f;
    private MediaPlayer player;
    private MediaSession session;
    private AudioManager audio;
    private AudioFocusRequest focus;
    private boolean ready = false, playing = false, resumeAfterCall = false, ending = false;
    private String title = "", artist = "";
    private Bitmap cover;

    /* ---------- from the app ---------- */

    static void play(Context c, String base, List<String> paths, int i, float rate) {
        root = base;
        wanted = new ArrayList<>(paths);
        wantedAt = i;
        wantedRate = rate;
        if (live != null) live.take();
        else ContextCompat.startForegroundService(c, new Intent(c, PlayerService.class));
    }

    static void command(String what, double v) {
        PlayerService s = live;
        if (s == null) {
            Listener l = listener;
            if (l != null) l.hear(over());
            return;
        }
        switch (what) {
            case TOGGLE:
                if (s.playing) s.pause();
                else s.resume();
                break;
            case "pause":
                s.pause();
                break;
            case NEXT:
                s.next();
                break;
            case PREV:
                s.previous();
                break;
            case "seek":
                s.seek((long) (v * 1000));
                break;
            case "rate":
                s.speed((float) v);
                break;
            case STOP:
                s.finish();
                break;
            default:
                break;
        }
    }

    static JSObject state() {
        return live == null ? over() : live.now(null);
    }

    private static JSObject over() {
        JSObject o = new JSObject();
        o.put("end", true);
        return o;
    }

    /* ---------- life ---------- */

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }

    private final BroadcastReceiver unplugged = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            pause(); // headphones came out: don't play aloud
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        live = this;
        audio = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Playing audio", NotificationManager.IMPORTANCE_LOW);
        ch.setShowBadge(false);
        ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).createNotificationChannel(ch);
        session = new MediaSession(this, "Somewhere");
        session.setCallback(
            new MediaSession.Callback() {
                @Override
                public void onPlay() {
                    resume();
                }

                @Override
                public void onPause() {
                    pause();
                }

                @Override
                public void onSkipToNext() {
                    next();
                }

                @Override
                public void onSkipToPrevious() {
                    previous();
                }

                @Override
                public void onSeekTo(long ms) {
                    seek(ms);
                }

                @Override
                public void onStop() {
                    finish();
                }
            },
            main
        );
        session.setActive(true);
        ContextCompat.registerReceiver(this, unplugged, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), ContextCompat.RECEIVER_NOT_EXPORTED);
        focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(sound())
            .setOnAudioFocusChangeListener(
                change -> {
                    if (change == AudioManager.AUDIOFOCUS_GAIN) {
                        if (resumeAfterCall) resume();
                    } else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
                        boolean was = playing;
                        pause();
                        resumeAfterCall = was;
                    } else if (change == AudioManager.AUDIOFOCUS_LOSS) pause();
                },
                main
            )
            .build();
    }

    private static AudioAttributes sound() {
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        String a = i == null ? null : i.getAction();
        if (a != null) command(a, 0);
        else if (i != null) {
            live = this;
            ending = false;
            show(); // Android wants the notification at once
            take();
        } else finish();
        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent i) {
        if (!playing) finish();
    }

    @Override
    public void onDestroy() {
        live = null;
        main.removeCallbacksAndMessages(null);
        drop();
        try {
            unregisterReceiver(unplugged);
        } catch (IllegalArgumentException e) {
            /* was not registered */
        }
        audio.abandonAudioFocusRequest(focus);
        session.release();
        super.onDestroy();
    }

    private void finish() {
        if (ending) return;
        ending = true;
        playing = false;
        live = null;
        drop();
        Listener l = listener;
        if (l != null) l.hear(over());
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    /* ---------- playing ---------- */

    private void take() {
        queue = wanted;
        rate = wantedRate;
        load(wantedAt);
    }

    private void drop() {
        ready = false;
        if (player == null) return;
        player.setOnCompletionListener(null);
        player.setOnErrorListener(null);
        player.setOnPreparedListener(null);
        player.release();
        player = null;
    }

    private void load(int i) {
        if (i < 0 || i >= queue.size()) return;
        drop();
        main.removeCallbacks(rest);
        at = i;
        resumeAfterCall = false;
        playing = audio.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        File f = new File(queue.get(i));
        String n = f.getName();
        int dot = n.lastIndexOf('.');
        title = dot > 0 ? n.substring(0, dot) : n;
        artist = "";
        cover = null;
        MediaPlayer p = player = new MediaPlayer();
        try {
            p.setAudioAttributes(sound());
            p.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            p.setOnPreparedListener(x -> {
                if (player != p) return;
                ready = true;
                if (playing) begin();
                tell(null);
            });
            p.setOnCompletionListener(x -> {
                if (player != p) return;
                if (at + 1 < queue.size()) load(at + 1);
                else {
                    playing = false;
                    p.seekTo(0);
                    main.postDelayed(rest, REST);
                    tell(null);
                }
            });
            p.setOnErrorListener((x, what, extra) -> {
                if (player == p) fail();
                return true;
            });
            p.setDataSource(f.getPath());
            p.prepareAsync();
        } catch (IOException | RuntimeException e) {
            fail();
            return;
        }
        tell(null);
        new Thread(() -> read(f, i), "titles").start();
    }

    private void fail() {
        drop();
        playing = false;
        main.postDelayed(rest, REST);
        tell("This audio can’t be played here");
    }

    /** The song's own title, artist and cover, when the file carries them. */
    private void read(File f, int i) {
        String t = null, a = null;
        Bitmap c = null;
        MediaMetadataRetriever r = new MediaMetadataRetriever();
        try {
            r.setDataSource(f.getPath());
            t = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE);
            a = r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST);
            byte[] b = r.getEmbeddedPicture();
            if (b != null) {
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inJustDecodeBounds = true;
                BitmapFactory.decodeByteArray(b, 0, b.length, o);
                int s = 1;
                while (Math.max(o.outWidth, o.outHeight) / (s * 2) >= 480) s *= 2;
                o = new BitmapFactory.Options();
                o.inSampleSize = s;
                c = BitmapFactory.decodeByteArray(b, 0, b.length, o);
            }
        } catch (RuntimeException | OutOfMemoryError e) {
            /* the file name will do */
        } finally {
            try {
                r.release();
            } catch (IOException | RuntimeException e) {
                /* nothing to do */
            }
        }
        final String title2 = t, artist2 = a;
        final Bitmap cover2 = c;
        main.post(() -> {
            if (live != this || at != i || !queue.get(at).equals(f.getPath())) return;
            if (title2 != null && !title2.trim().isEmpty()) title = title2.trim();
            if (artist2 != null) artist = artist2.trim();
            cover = cover2;
            tell(null);
        });
    }

    private void begin() {
        try {
            if (rate != 1f || player.getPlaybackParams().getSpeed() != 1f) player.setPlaybackParams(player.getPlaybackParams().setSpeed(rate));
        } catch (RuntimeException e) {
            rate = 1f;
        }
        player.start();
    }

    private void resume() {
        resumeAfterCall = false;
        if (player == null) {
            load(at);
            return;
        }
        if (playing || audio.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) return;
        main.removeCallbacks(rest);
        playing = true;
        if (ready) begin();
        tell(null);
    }

    private void pause() {
        resumeAfterCall = false;
        if (!playing) return;
        playing = false;
        if (ready) player.pause();
        main.removeCallbacks(rest);
        main.postDelayed(rest, REST);
        tell(null);
    }

    private void next() {
        if (at + 1 < queue.size()) load(at + 1);
    }

    private void previous() {
        if (where() > 4000 || at == 0) seek(0);
        else load(at - 1);
    }

    private void seek(long ms) {
        if (!ready) return;
        player.seekTo(Math.max(0, Math.min(ms, player.getDuration())), MediaPlayer.SEEK_CLOSEST);
        tell(null);
    }

    private void speed(float v) {
        rate = Math.max(.5f, Math.min(3f, v));
        if (ready && playing) begin(); // a paused player would start if its speed were set now
        tell(null);
    }

    private long where() {
        return ready ? player.getCurrentPosition() : 0;
    }

    private long length() {
        return ready ? Math.max(0, player.getDuration()) : 0;
    }

    /* ---------- telling the app and Android ---------- */

    private JSObject now(String error) {
        JSObject o = new JSObject();
        String p = queue.isEmpty() ? "" : queue.get(at);
        o.put("path", p.startsWith(root) ? p.substring(root.length()) : p);
        o.put("i", at);
        o.put("n", queue.size());
        o.put("playing", playing);
        o.put("at", where() / 1000.0);
        o.put("dur", length() / 1000.0);
        o.put("rate", (double) rate);
        o.put("title", title);
        o.put("artist", artist);
        if (error != null) o.put("error", error);
        return o;
    }

    private void tell(String error) {
        if (ending) return;
        long can = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_SEEK_TO | PlaybackState.ACTION_STOP | PlaybackState.ACTION_SKIP_TO_PREVIOUS;
        if (at + 1 < queue.size()) can |= PlaybackState.ACTION_SKIP_TO_NEXT;
        session.setPlaybackState(new PlaybackState.Builder().setActions(can).setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, where(), playing ? rate : 0f).build());
        MediaMetadata.Builder m = new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, title).putString(MediaMetadata.METADATA_KEY_ARTIST, artist).putLong(MediaMetadata.METADATA_KEY_DURATION, length());
        if (cover != null) m.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, cover);
        session.setMetadata(m.build());
        show();
        Listener l = listener;
        if (l != null) l.hear(now(error));
    }

    private PendingIntent tap(String what, int code) {
        return PendingIntent.getService(this, code, new Intent(this, PlayerService.class).setAction(what), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification.Action action(int icon, String name, String what, int code) {
        return new Notification.Action.Builder(Icon.createWithResource(this, icon), name, tap(what, code)).build();
    }

    private void show() {
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification n = new Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_note)
            .setContentTitle(title)
            .setContentText(artist)
            .setLargeIcon(cover)
            .setContentIntent(PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
            .setDeleteIntent(tap(STOP, 5))
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setCategory(Notification.CATEGORY_TRANSPORT)
            .setOngoing(playing)
            .setShowWhen(false)
            .addAction(action(android.R.drawable.ic_media_previous, "Previous", PREV, 2))
            .addAction(action(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, playing ? "Pause" : "Play", TOGGLE, 3))
            .addAction(action(android.R.drawable.ic_media_next, "Next", NEXT, 4))
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2))
            .build();
        try {
            startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } catch (RuntimeException e) {
            // Android can refuse this from the background. The player is still running, so only the notice is updated.
            ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).notify(7, n);
        }
    }
}
