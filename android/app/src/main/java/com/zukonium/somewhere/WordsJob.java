package com.zukonium.somewhere;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** Goes on reading words while the phone charges, so search is ready when you need it. */
public class WordsJob extends JobService {

    private static final int ID = 4108;

    static void plan(Context c) {
        try {
            JobScheduler s = c.getSystemService(JobScheduler.class);
            if (s == null || s.getPendingJob(ID) != null) return;
            s.schedule(new JobInfo.Builder(ID, new ComponentName(c, WordsJob.class)).setRequiresCharging(true).setPeriodic(6 * 3600_000L).build());
        } catch (RuntimeException e) {
            /* then it only reads while the app is open */
        }
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        TextFinder t = TextFinder.get(this);
        if (!t.on()) return false;
        t.startJob(() -> jobFinished(p, false));
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        TextFinder.get(this).stopJob();
        return false;
    }
}
