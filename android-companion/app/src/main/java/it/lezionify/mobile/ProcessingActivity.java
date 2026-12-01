package it.lezionify.mobile;

import android.app.Activity;
import android.os.Bundle;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.time.Instant;

public class ProcessingActivity extends Activity {
    private TextView body;
    private TextView status;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(36, 50, 36, 36);

        TextView title = new TextView(this);
        title.setText("Lezionify · Elaborazione");
        title.setTextSize(26);
        layout.addView(title);

        body = new TextView(this);
        body.setTextSize(17);
        body.setPadding(0, 24, 0, 24);
        layout.addView(body);

        status = new TextView(this);
        status.setPadding(0, 0, 0, 16);
        layout.addView(status);

        Button refreshBtn = new Button(this);
        refreshBtn.setText("Aggiorna stato");
        refreshBtn.setOnClickListener(v -> refresh());
        layout.addView(refreshBtn);

        ScrollView scroll = new ScrollView(this);
        scroll.addView(layout);
        setContentView(scroll);
        show();
    }

    private void show() {
        ProcessingContent content = ProcessingContent.fromSnapshot(StatisticsStore.memoSnapshot(this), Instant.now());
        body.setText(content.toDetailText());
    }

    private void refresh() {
        status.setText("Aggiornamento in corso…");
        new Thread(() -> {
            String msg;
            try {
                StatisticsStore.refresh(getApplicationContext());
                msg = "Stato aggiornato.";
            } catch (Exception e) {
                msg = "Aggiornamento non riuscito. Riprova più tardi.";
            }
            String result = msg;
            runOnUiThread(() -> {
                show();
                status.setText(result);
                ProcessingWidget.display(this);
                StatisticsWidget.display(this);
                MemoWidget.display(this);
            });
        }).start();
    }
}
