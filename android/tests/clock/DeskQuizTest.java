package com.linguadesk.preview.clock;

import java.util.HashSet;
import java.util.Random;

public final class DeskQuizTest {
    public static void main(String[] args){
        int count=0;
        for(int t=0;t<1440;t+=5) for(int w=0;w<3;w++)for(boolean full:new boolean[]{true,false}){
            DeskQuiz q=DeskQuiz.read(t+":"+w+":-1:100",101);
            assert q!=null && q.choice==-1 && q.winner==w;
            HashSet<String> choices=new HashSet<>();
            for(int i=0;i<3;i++){
                assert choices.add(q.option(i,full));
                assert q.option(i,full).equals(RomanianTime.display(q.time(),full))==(i==w);
                DeskQuiz a=DeskQuiz.read(q.answer(i).save(),102);
                assert a.choice==i && a.answer((i+1)%3).choice==i;
                count++;
            }
            assert DeskQuiz.read(q.save(),100+DeskQuiz.MAX_AGE)==null;
            assert DeskQuiz.read(q.save(),99)==null;
        }
        assert DeskQuiz.read("oops",900)==null && DeskQuiz.read("1440:0:-1:1",900)==null;
        assert DeskQuiz.read(DeskQuiz.create(new Random(71),1000).save(),1001)!=null;
        System.out.println("PASS "+count+" desktop quiz answers, rollover, persistence and expiry");
    }
}
