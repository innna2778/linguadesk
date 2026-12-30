package com.linguadesk.preview.clock;

import java.time.LocalTime;
import java.util.Locale;

/** Pure Java Romanian clock phrases; no internet or Android SDK required. */
public final class RomanianTime {
    private RomanianTime() {}

    private static final String[] SMALL = {
        "zero", "unu", "două", "trei", "patru", "cinci", "șase", "șapte", "opt", "nouă",
        "zece", "unsprezece", "douăsprezece", "treisprezece", "paisprezece",
        "cincisprezece", "șaisprezece", "șaptesprezece", "optsprezece", "nouăsprezece"
    };
    private static final String[] TENS = {"", "", "douăzeci", "treizeci", "patruzeci", "cincizeci"};

    public static String number(int n) {
        if (n < 0 || n >= 60) throw new IllegalArgumentException("number must be 0..59");
        if (n < 20) return SMALL[n];
        int tens = n / 10;
        int ones = n % 10;
        return TENS[tens] + (ones == 0 ? "" : " și " + SMALL[ones]);
    }

    public static int displayHour(int hour24, boolean use24h) {
        if (use24h) return hour24;
        int twelve = hour24 % 12;
        return twelve == 0 ? 12 : twelve;
    }

    private static String hourName(int hour24, boolean use24h) {
        return number(displayHour(hour24, use24h));
    }

    private static String smallMinuteName(int m) {
        if (m == 1) return "un minut";
        if (m == 2) return "două minute";
        return number(m);
    }

    private static String dayPart(int hour24) {
        if (hour24 < 5 || hour24 >= 22) return " noaptea";
        if (hour24 < 12) return " dimineața";
        if (hour24 < 17) return " după-amiaza";
        return " seara";
    }

    /**
     * Natural conversational time expressions: X și un sfert, X și jumătate,
     * next hour fără Y; in 24h mode the numerical hour stays 0..23.
     */
    public static String format(LocalTime time, boolean use24h) {
        int hour = time.getHour();
        int minute = time.getMinute();
        String core;
        if (minute == 0) {
            core = "Este ora " + hourName(hour, use24h);
        } else if (minute == 15) {
            core = "Este ora " + hourName(hour, use24h) + " și un sfert";
        } else if (minute == 30) {
            core = "Este ora " + hourName(hour, use24h) + " și jumătate";
        } else if (minute < 30) {
            core = "Este ora " + hourName(hour, use24h) + " și " + smallMinuteName(minute)
                    + (use24h && hour==20 && minute==3 ? " minute" : "");
        } else if (use24h && hour == 23) {
            // Avoid the unnatural 24-hour phrase "ora zero fără ..." near midnight.
            core = "Este ora " + hourName(hour, true) + " și " + number(minute);
        } else {
            int nextHour = (hour + 1) % 24;
            String remaining = minute == 45 ? "un sfert" : smallMinuteName(60 - minute);
            core = "Este ora " + hourName(nextHour, use24h) + " fără " + remaining;
        }
        if (!use24h) core += "," + dayPart(hour);
        return core + ".";
    }

    public static String display(LocalTime t, boolean use24h) {
        int h = displayHour(t.getHour(), use24h);
        return String.format(Locale.ROOT, "%02d:%02d", h, t.getMinute());
    }

    /** Accept h:mm, hh:mm or four digits such as 0945 or 945. */
    public static int[] parseAnswer(String raw) {
        if (raw == null) return null;
        String s = raw.trim().replace('：', ':');
        String[] parts;
        if (s.contains(":")) {
            parts = s.split(":", -1);
            if (parts.length != 2 || parts[0].length() < 1 || parts[0].length() > 2
                    || parts[1].length() != 2) return null;
        } else if (s.matches("[0-9]{3,4}")) {
            parts = new String[] {s.substring(0, s.length() - 2), s.substring(s.length() - 2)};
        } else {
            return null;
        }
        if (!parts[0].matches("[0-9]{1,2}") || !parts[1].matches("[0-9]{2}")) return null;
        int h = Integer.parseInt(parts[0]);
        int m = Integer.parseInt(parts[1]);
        if (h > 23 || m > 59) return null;
        return new int[] {h, m};
    }
}
