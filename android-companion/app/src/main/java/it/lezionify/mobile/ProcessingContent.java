package it.lezionify.mobile;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.json.JSONObject;

final class ProcessingContent {
    private static final DateTimeFormatter SNAPSHOT_DATE = DateTimeFormatter.ofPattern("d MMM uuuu · HH:mm", Locale.ITALIAN);

    final boolean available;
    final String statusHeadline;
    final String progressSummary;
    final String currentLine;
    final String transcriptionLine;
    final String notesLine;
    final String translationLine;
    final String queuedLine;
    final String footer;

    private ProcessingContent(
            boolean available,
            String statusHeadline,
            String progressSummary,
            String currentLine,
            String transcriptionLine,
            String notesLine,
            String translationLine,
            String queuedLine,
            String footer) {
        this.available = available;
        this.statusHeadline = statusHeadline;
        this.progressSummary = progressSummary;
        this.currentLine = currentLine;
        this.transcriptionLine = transcriptionLine;
        this.notesLine = notesLine;
        this.translationLine = translationLine;
        this.queuedLine = queuedLine;
        this.footer = footer;
    }

    static ProcessingContent fromSnapshot(JSONObject snapshot, Instant now) {
        if (snapshot == null) {
            return new ProcessingContent(
                    false,
                    "Abbina il PC nell’app",
                    "Nessun dato di elaborazione disponibile.",
                    "",
                    "",
                    "",
                    "",
                    "",
                    "Apri Lezionify");
        }
        ZonedDateTime generated = Instant.parse(snapshot.optString("generatedAt", now.toString()))
                .atZone(ZoneId.of(snapshot.optString("timeZone", "UTC")));
        String footer = "Dati del " + SNAPSHOT_DATE.format(generated);
        JSONObject processing = snapshot.optJSONObject("processing");
        if (processing == null) {
            return new ProcessingContent(
                    false,
                    "Elaborazione non sincronizzata",
                    "Attiva «Sincronizza anche Elaborazione» nelle Impostazioni sul PC.",
                    "",
                    "",
                    "",
                    "",
                    "",
                    footer);
        }

        String status = processing.optString("status", "idle");
        String activeStage = processing.isNull("activeStage") ? null : processing.optString("activeStage", null);
        String startedAt = processing.isNull("startedAt") ? null : processing.optString("startedAt", null);
        String updatedAt = processing.optString("updatedAt", snapshot.optString("generatedAt", now.toString()));
        String completedAt = processing.isNull("completedAt") ? null : processing.optString("completedAt", null);
        String currentTitle = processing.isNull("currentTitle") ? null : processing.optString("currentTitle", null);
        boolean includeTranslation = processing.optBoolean("includeTranslation", true);
        int queuedImports = processing.optInt("queuedImports", 0);
        int totalTasks = processing.optInt("totalTasks", 0);
        int doneTasks = processing.optInt("doneTasks", 0);
        int remainingTasks = processing.optInt("remainingTasks", 0);
        int failedTasks = processing.optInt("failedTasks", 0);

        boolean running = "running".equals(status) || "planning".equals(status);
        String elapsed = formatElapsed(startedAt, running ? now : parseInstantOr(completedAt, parseInstantOr(updatedAt, now)));
        String headline = statusLabel(status, elapsed);

        String progress;
        if (totalTasks <= 0) {
            progress = "Nessuna attività in coda";
        } else {
            StringBuilder pb = new StringBuilder();
            pb.append(doneTasks).append("/").append(totalTasks).append(" fatte");
            if (remainingTasks > 0) {
                pb.append(" · ").append(remainingTasks == 1 ? "manca 1" : "mancano " + remainingTasks);
            }
            if (failedTasks > 0) {
                pb.append(" · ").append(failedTasks == 1 ? "1 errore" : failedTasks + " errori");
            }
            progress = pb.toString();
        }

        String currentLine = "";
        if (currentTitle != null && !currentTitle.isEmpty() && (running || "paused".equals(status))) {
            String stagePrefix = activeStage != null ? stageName(activeStage) + " · " : "";
            currentLine = "Ora: " + stagePrefix + currentTitle;
        } else if (activeStage != null && running) {
            currentLine = "Fase attiva: " + stageName(activeStage);
        }

        JSONObject stages = processing.optJSONObject("stages");
        String transcriptionLine = formatStage(stages != null ? stages.optJSONObject("transcription") : null, true);
        String notesLine = formatStage(stages != null ? stages.optJSONObject("notes") : null, true);
        String translationLine = formatStage(stages != null ? stages.optJSONObject("translation") : null, includeTranslation);

        String queuedLine = queuedImports > 0
                ? (queuedImports == 1
                        ? "+1 import in attesa della coda successiva"
                        : "+" + queuedImports + " import in attesa della coda successiva")
                : "";

        return new ProcessingContent(
                true,
                headline,
                progress,
                currentLine,
                transcriptionLine,
                notesLine,
                translationLine,
                queuedLine,
                footer);
    }

    String toDetailText() {
        StringBuilder sb = new StringBuilder();
        sb.append(statusHeadline).append("\n").append(progressSummary);
        if (!currentLine.isEmpty()) sb.append("\n\n").append(currentLine);
        if (available) {
            sb.append("\n\nTrascrizioni: ").append(transcriptionLine);
            sb.append("\nDispense / Schemi: ").append(notesLine);
            sb.append("\nTraduzioni ENG: ").append(translationLine);
        }
        if (!queuedLine.isEmpty()) sb.append("\n\n").append(queuedLine);
        sb.append("\n\n").append(footer);
        return sb.toString();
    }

    private static Instant parseInstantOr(String iso, Instant fallback) {
        if (iso == null || iso.isEmpty()) return fallback;
        try {
            return Instant.parse(iso);
        } catch (Exception ignored) {
            return fallback;
        }
    }

    static String formatElapsed(String startedAtIso, Instant end) {
        if (startedAtIso == null || startedAtIso.isEmpty() || end == null) return "";
        try {
            Instant start = Instant.parse(startedAtIso);
            long seconds = Math.max(0, Duration.between(start, end).getSeconds());
            if (seconds < 60) return "< 1 min";
            long minutes = seconds / 60;
            if (minutes < 60) return minutes + " min";
            long hours = minutes / 60;
            long remMin = minutes % 60;
            return String.format(Locale.ITALIAN, "%d h %02d min", hours, remMin);
        } catch (Exception ignored) {
            return "";
        }
    }

    private static String statusLabel(String status, String elapsed) {
        switch (status) {
            case "running":
            case "planning":
                return elapsed.isEmpty() ? "Elaborazione in corso" : "In corso · da " + elapsed;
            case "paused":
                return elapsed.isEmpty() ? "Elaborazione in pausa" : "In pausa · " + elapsed;
            case "stopped":
                return elapsed.isEmpty() ? "Elaborazione interrotta" : "Interrotta · " + elapsed;
            case "completed":
                return elapsed.isEmpty() ? "Elaborazione completata" : "Completata · " + elapsed;
            case "completed_with_errors":
                return elapsed.isEmpty() ? "Completata con errori" : "Con errori · " + elapsed;
            default:
                return "Nessuna elaborazione attiva";
        }
    }

    private static String stageName(String stage) {
        if ("transcription".equals(stage)) return "Trascrizione";
        if ("notes".equals(stage)) return "Dispensa ITA";
        if ("translation".equals(stage)) return "Traduzione ENG";
        return stage;
    }

    private static String formatStage(JSONObject stage, boolean enabled) {
        if (!enabled) return "Non richieste";
        if (stage == null) return "—";
        int total = stage.optInt("total", 0);
        int done = stage.optInt("done", 0);
        int remaining = stage.optInt("remaining", 0);
        int failed = stage.optInt("failed", 0) + stage.optInt("blocked", 0);
        if (total <= 0) return "0/0";
        StringBuilder sb = new StringBuilder();
        sb.append(done).append("/").append(total);
        if (remaining > 0) {
            sb.append(" · ").append(remaining == 1 ? "manca 1" : "mancano " + remaining);
        } else if (failed == 0) {
            sb.append(" · ok");
        }
        if (failed > 0) {
            sb.append(" · ").append(failed == 1 ? "1 err." : failed + " err.");
        }
        return sb.toString();
    }
}
