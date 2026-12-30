package com.linguadesk.preview.clock;

import java.time.LocalTime;
import java.util.HashSet;
import java.util.Set;

public class LanguageTest {
    static void check(boolean result,String message){
        if(!result)throw new AssertionError(message);
    }
    static void eq(ClockLanguage lang,boolean full,int h,int m,String expected) {
        String sentence=lang.format(LocalTime.of(h,m),full);
        check(expected.equals(sentence),lang+" "+sentence+" / "+expected);
    }
    public static void main(String[] args){
        int count=0;
        for(ClockLanguage lang:ClockLanguage.values()){
            check(ClockLanguage.find(lang.tag)==lang,"locale lookup");
            for(boolean full:new boolean[]{true,false}){
                Set<String> unique=new HashSet<>();
                for(int minute=0;minute<1440;minute++){
                    LocalTime time=LocalTime.ofSecondOfDay(minute*60L);
                    String s=lang.format(time,full);
                    check(s.length()>1&&(lang==ClockLanguage.DE||!s.contains("null"))&&!s.contains("  "),s);
                    check(unique.add(s),lang+" repetition "+time+" "+s);
                    if(lang==ClockLanguage.RO) check(s.equals(RomanianTime.format(time,full)),s);
                    count++;
                }
            }
        }
        eq(ClockLanguage.RO,true,20,3,"Este ora douăzeci și trei minute.");
        eq(ClockLanguage.RO,true,4,43,"Este ora cinci fără șaptesprezece.");
        eq(ClockLanguage.EN,false,21,5,"It’s nine oh five p.m.");
        eq(ClockLanguage.EN,true,0,0,"It’s midnight.");
        eq(ClockLanguage.JA,false,21,30,"午後九時半です。");
        eq(ClockLanguage.JA,true,23,2,"二十三時二分です。");
        eq(ClockLanguage.DE,true,1,21,"Es ist ein Uhr einundzwanzig.");
        eq(ClockLanguage.FR,true,21,45,"Il est vingt et une heures quarante-cinq.");
        eq(ClockLanguage.FR,false,12,0,"Il est midi.");
        eq(ClockLanguage.KO,false,21,15,"오후 아홉 시 십오 분입니다.");
        eq(ClockLanguage.HE,true,3,2,"השעה שלוש ושתי דקות.");
        eq(ClockLanguage.ZH,true,2,5,"现在是两点零五分。");
        System.out.println("PASS "+count+" multilingual cases and 12 reference phrases");
    }
}
