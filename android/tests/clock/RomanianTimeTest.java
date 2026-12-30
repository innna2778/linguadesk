import com.linguadesk.preview.clock.RomanianTime;
import java.time.LocalTime;

public class RomanianTimeTest {
    private static void eq(String expected, String actual) {
        if (!expected.equals(actual)) throw new AssertionError("expected: " + expected + "; actual: " + actual);
    }
    private static void check(boolean result) {
        if (!result) throw new AssertionError("Test failed");
    }
    public static void main(String[] args) {
        eq("Este ora nouă fără un sfert.", RomanianTime.format(LocalTime.of(8,45), true));
        eq("Este ora opt și un sfert.", RomanianTime.format(LocalTime.of(8,15), true));
        eq("Este ora opt și jumătate.", RomanianTime.format(LocalTime.of(8,30), true));
        eq("Este ora opt.", RomanianTime.format(LocalTime.of(8,0), true));
        eq("Este ora nouă fără zece.", RomanianTime.format(LocalTime.of(8,50), true));
        eq("Este ora douăzeci și trei și patruzeci și cinci.", RomanianTime.format(LocalTime.of(23,45), true));
        eq("Este ora unu, noaptea.", RomanianTime.format(LocalTime.of(1,0), false));
        eq("Este ora douăsprezece, după-amiaza.", RomanianTime.format(LocalTime.NOON, false));
        eq("09:45", RomanianTime.display(LocalTime.of(9,45), true));
        eq("09:45", RomanianTime.display(LocalTime.of(21,45), false));
        eq("nouăsprezece", RomanianTime.number(19));
        eq("cincizeci și cinci", RomanianTime.number(55));
        int[] a = RomanianTime.parseAnswer("9:45");
        check(a[0] == 9 && a[1] == 45);
        int[] b = RomanianTime.parseAnswer("0945");
        check(b[0] == 9 && b[1] == 45);
        int[] c = RomanianTime.parseAnswer("945");
        check(c[0] == 9 && c[1] == 45);
        check(RomanianTime.parseAnswer("99:99") == null);
        check(RomanianTime.parseAnswer("09:5") == null);
        System.out.println("PASS: RomanianTime 16 checks");
    }
}
