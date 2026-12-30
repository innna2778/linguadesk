#!/usr/bin/env sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
SRC="$ROOT/app/src/main/java/com/linguadesk/preview/clock"
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -d "$TMP" "$SRC/RomanianTime.java" "$SRC/WidgetFit.java" "$ROOT/tests/clock/RomanianTimeTest.java" "$ROOT/tests/clock/ClockWidgetTest.java" "$SRC/ClockLanguage.java" "$ROOT/tests/clock/LanguageTest.java" "$SRC/DeskQuiz.java" "$ROOT/tests/clock/DeskQuizTest.java"
java -cp "$TMP" RomanianTimeTest
java -cp "$TMP" com.linguadesk.preview.clock.ClockWidgetTest
java -cp "$TMP" com.linguadesk.preview.clock.LanguageTest
java -ea -cp "$TMP" com.linguadesk.preview.clock.DeskQuizTest
