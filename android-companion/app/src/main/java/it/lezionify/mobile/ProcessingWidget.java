package it.lezionify.mobile;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import java.time.Instant;

public class ProcessingWidget extends AppWidgetProvider {
    private static final String REFRESH = "it.lezionify.mobile.PROCESSING_REFRESH";
    private static final int PENDING_FLAGS = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;

    static void display(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, ProcessingWidget.class));
        if (ids.length == 0) return;

        ProcessingContent content = ProcessingContent.fromSnapshot(StatisticsStore.memoSnapshot(context), Instant.now());
        for (int id : ids) {
            manager.updateAppWidget(id, render(context, content));
        }
    }

    private static RemoteViews render(Context context, ProcessingContent content) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.processing_widget);
        Intent refresh = new Intent(context, ProcessingWidget.class).setAction(REFRESH);
        Intent open = new Intent(context, ProcessingActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        views.setOnClickPendingIntent(R.id.processing_refresh, PendingIntent.getBroadcast(context, 10, refresh, PENDING_FLAGS));
        views.setOnClickPendingIntent(R.id.processing_root, PendingIntent.getActivity(context, 11, open, PENDING_FLAGS));

        views.setTextViewText(R.id.processing_status, content.statusHeadline);
        views.setTextViewText(R.id.processing_summary, content.progressSummary);
        views.setViewVisibility(R.id.processing_current, content.currentLine.isEmpty() ? View.GONE : View.VISIBLE);
        views.setTextViewText(R.id.processing_current, content.currentLine);

        views.setViewVisibility(R.id.processing_stages, content.available ? View.VISIBLE : View.GONE);
        views.setTextViewText(R.id.processing_transcription_value, content.transcriptionLine);
        views.setTextViewText(R.id.processing_notes_value, content.notesLine);
        views.setTextViewText(R.id.processing_translation_value, content.translationLine);

        views.setViewVisibility(R.id.processing_queued, content.queuedLine.isEmpty() ? View.GONE : View.VISIBLE);
        views.setTextViewText(R.id.processing_queued, content.queuedLine);
        views.setTextViewText(R.id.processing_footer, content.footer);
        return views;
    }

    private void refresh(Context context) {
        PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                StatisticsStore.refresh(context.getApplicationContext());
            } catch (Exception ignored) {
                // Keep the last valid cached snapshot visible when offline.
            } finally {
                try {
                    display(context);
                    StatisticsWidget.display(context);
                    MemoWidget.display(context);
                } finally {
                    pending.finish();
                }
            }
        }).start();
    }

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        display(context);
        refresh(context);
    }

    @Override public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (REFRESH.equals(intent.getAction())) {
            display(context);
            refresh(context);
        }
    }
}
