#!/usr/bin/env python3
"""Offline publication gate for LinguaDesk. Use actual deployed bundle + renderer.
python math-preflight-13.py --bundle tex-svg.js --renderer math-typeset-12.js lesson.json [...]
"""
import argparse, json, re, shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser()
p.add_argument('--bundle',required=True)
p.add_argument('--renderer',required=True)
p.add_argument('payloads',nargs='+')
a=p.parse_args()
lessons=[]
for f in a.payloads:
    obj=json.loads(Path(f).read_text(encoding='utf-8'))
    if isinstance(obj,dict) and obj.get('type')=='courses':
        lessons.extend(obj['items'])
    elif isinstance(obj,dict) and isinstance(obj.get('lesson'),dict):
        lessons.append(obj['lesson'])
    elif isinstance(obj,dict) and 'id' in obj:
        lessons.append(obj)
    else:
        raise SystemExit('Unsupported lesson payload: '+f)
if not lessons:
    raise SystemExit('No lessons to check')
source=Path(a.renderer).read_text(encoding='utf-8')
# Use the same deployed parser, policy, and browser typesetter. No course JS runs.
source=re.sub(r'^export ', '', source, flags=re.M).replace('import.meta.url',"'https://offline.invalid/js/math-typeset-12.js'")
with sync_playwright() as pw:
    opts={'args':['--no-sandbox']}
    executable=shutil.which('chromium') or shutil.which('google-chrome')
    if executable:
        opts['executable_path']=executable
    browser=pw.chromium.launch(**opts)
    page=browser.new_page(viewport={'width':390,'height':844})
    page.route('**/*',lambda route: route.abort())
    page.set_content('<main id="fixtures"></main>')
    page.evaluate("""window.MathJax={startup:{typeset:false},tex:{packages:['base','ams'],maxBuffer:8192,maxMacros:1000,formatError:(_jax,error)=>{throw error;}},svg:{fontCache:'none'},options:{enableMenu:false}}""")
    page.add_script_tag(path=str(Path(a.bundle).resolve()))
    page.wait_for_function("window.MathJax && typeof MathJax.tex2svg === 'function'",timeout=15000)
    if page.evaluate('MathJax.version')!='3.2.2':
        raise SystemExit('Wrong MathJax version; production gate requires 3.2.2')
    page.add_script_tag(content=source+"\nwindow.ldPreflight={auditLessonFormulas,renderMathText,mountFormulaTypesetting};")
    report=page.evaluate("""async lessons=>{
      await MathJax.startup.promise;
      const results=[];
      for(const l of lessons){
        const audit=ldPreflight.auditLessonFormulas(l);
        const host=document.createElement('section');
        document.getElementById('fixtures').append(host);
        for(const f of audit.formulas){
          const div=document.createElement('div');
          div.innerHTML=ldPreflight.renderMathText((f.display?'\\\\[':'\\\\(')+f.tex+(f.display?'\\\\]':'\\\\)'));
          host.append(div);
        }
        const stats=await ldPreflight.mountFormulaTypesetting(host);
        const rendered=host.querySelectorAll('.ld-tex[data-ld-rendered="1"] svg').length;
        if(stats.failed||rendered!==audit.formulas.length) audit.issues.push('Browser typesetting count mismatch or failure');
        results.push({id:l.id,formulaCount:audit.formulas.length,rawCount:audit.rawCount,visibleCount:audit.visibleCount,rendered,issues:audit.issues});
        host.remove();
      }
      return results;
    }""",lessons)
    browser.close()
print(json.dumps(report,ensure_ascii=False,indent=2))
sys.exit(1 if any(x['issues'] for x in report) else 0)
