// 数学复习专题：根据可核实的历史教学主题重编，不是旧对话逐字备份。
export const MATH_LESSONS = [
  {
    "id": "math-01",
    "lang": "math",
    "number": 1,
    "title": "幂和对数：互为逆运算",
    "subtitle": "从 2³ = 8 读懂 log₂8 = 3",
    "minutes": 8,
    "kind": "guided",
    "vocab": [
      {
        "term": "aˣ",
        "meaning": "指数式",
        "detail": "底数 a>0；当讨论对数时要求 a≠1"
      },
      {
        "term": "logₐx",
        "meaning": "以 a 为底 x 的对数",
        "detail": "其值是“指数是多少”"
      },
      {
        "term": "ln x",
        "meaning": "自然对数",
        "detail": "底数为 e"
      },
      {
        "term": "lg x",
        "meaning": "常用对数",
        "detail": "通常表示以 10 为底"
      }
    ],
    "grammar": "当 a>0 且 a≠1、x>0 时：aʸ=x ⇔ logₐx=y。对数不是普通除法，而是在问“要把 a 乘方多少次才等于 x”。log（无底数）需看教材约定，不能一律假设为 10 或 e。",
    "derivation": [
      {
        "label": "已知",
        "formula": "2³ = 8",
        "explanation": "2 连乘三次得到 8。"
      },
      {
        "label": "反过来问",
        "formula": "log₂8 = 3",
        "explanation": "以 2 为底的 8 的对数等于 3。"
      },
      {
        "label": "检查",
        "formula": "3⁴ = 81 ⇒ log₃81 = 4",
        "explanation": "把对数改写为指数式，就能检查答案。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "log₂8 是多少？",
        "translation": "把“幂”反过来思考。"
      },
      {
        "speaker": "答",
        "text": "3，因为 2³=8。",
        "translation": "对数的结果就是指数。"
      }
    ],
    "quiz": {
      "prompt": "log₃81 等于多少？",
      "answer": "4",
      "explanation": "因为 3⁴=81，所以 log₃81=4。",
      "choices": [
        "3",
        "4",
        "9",
        "27"
      ]
    }
  },
  {
    "id": "math-02",
    "lang": "math",
    "number": 2,
    "title": "对数运算法则与定义域",
    "subtitle": "乘法变加法，但加法不能随便拆",
    "minutes": 8,
    "kind": "guided",
    "vocab": [
      {
        "term": "logₐ(xy)",
        "meaning": "logₐx + logₐy",
        "detail": "x,y>0"
      },
      {
        "term": "logₐ(x/y)",
        "meaning": "logₐx − logₐy",
        "detail": "x,y>0"
      },
      {
        "term": "logₐ(xʳ)",
        "meaning": "r logₐx",
        "detail": "x>0；r 为实数"
      },
      {
        "term": "换底公式",
        "meaning": "logₐx = ln x / ln a",
        "detail": "a>0 且 a≠1，x>0"
      }
    ],
    "grammar": "对数定义域必须满足真数 x>0。乘、除与幂有对应规则，但 logₐ(x+y) 一般不等于 logₐx + logₐy。换底公式是联系不同对数底数的桥梁。",
    "derivation": [
      {
        "label": "拆乘积",
        "formula": "log₂(8×4)=log₂8+log₂4",
        "explanation": "两个真数都是正数，可以使用乘法法则。"
      },
      {
        "label": "计算",
        "formula": "3+2=5",
        "explanation": "所以 log₂32=5。"
      },
      {
        "label": "避免常见错误",
        "formula": "log₂(8+4) ≠ log₂8+log₂4",
        "explanation": "把“乘法法则”错用于加法会得到错误结果。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "乘法变加法，但加法不能随便拆"
      },
      {
        "speaker": "答",
        "text": "把“乘法法则”错用于加法会得到错误结果。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "log₂(8×4) 的值是？",
      "answer": "5",
      "explanation": "log₂8+log₂4=3+2=5。",
      "choices": [
        "3",
        "4",
        "5",
        "6"
      ]
    }
  },
  {
    "id": "math-03",
    "lang": "math",
    "number": 3,
    "title": "自然常数 e 从哪里来",
    "subtitle": "增长、极限以及 2.71828…",
    "minutes": 8,
    "kind": "guided",
    "vocab": [
      {
        "term": "e",
        "meaning": "2.718281828…",
        "detail": "自然对数的底数"
      },
      {
        "term": "(1+1/n)ⁿ",
        "meaning": "当 n→∞ 时趋于 e",
        "detail": "数学极限"
      },
      {
        "term": "e⁰",
        "meaning": "1",
        "detail": "任何非零数的 0 次幂为 1"
      },
      {
        "term": "eˣ",
        "meaning": "指数函数",
        "detail": "增长率等于自身的函数"
      }
    ],
    "grammar": "e 并不是随意定义的常数。一个经典表达是 e = lim(n→∞)(1+1/n)ⁿ。随着 n 变大，离散复利的表达式逼近固定常数；“复利”只是帮助理解极限的一种场景。",
    "derivation": [
      {
        "label": "一次分割",
        "formula": "(1+1)¹=2",
        "explanation": "若只分一次，表达式得到 2。"
      },
      {
        "label": "两次分割",
        "formula": "(1+1/2)²=2.25",
        "explanation": "把 n 从 1 改成 2，数值增大。"
      },
      {
        "label": "无限细分",
        "formula": "lim(n→∞)(1+1/n)ⁿ=e≈2.71828",
        "explanation": "这是极限而非有限 n 的精确结果。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "增长、极限以及 2.71828…"
      },
      {
        "speaker": "答",
        "text": "这是极限而非有限 n 的精确结果。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "当 n 越来越大，(1+1/n)ⁿ 趋近哪个数？",
      "answer": "e",
      "explanation": "这一极限是 e 的经典定义之一。",
      "choices": [
        "π",
        "e",
        "0",
        "∞"
      ]
    }
  },
  {
    "id": "math-04",
    "lang": "math",
    "number": 4,
    "title": "ln x、eˣ 与微积分",
    "subtitle": "为什么自然对数的导数是 1/x",
    "minutes": 8,
    "kind": "guided",
    "vocab": [
      {
        "term": "ln x",
        "meaning": "logₑx",
        "detail": "自然对数，定义域 x>0"
      },
      {
        "term": "eˣ",
        "meaning": "自然指数函数",
        "detail": "与 ln 互为反函数"
      },
      {
        "term": "(ln x)′",
        "meaning": "1/x",
        "detail": "x>0"
      },
      {
        "term": "(eˣ)′",
        "meaning": "eˣ",
        "detail": "导数等于函数本身"
      }
    ],
    "grammar": "因为 ln 与 eˣ 互为反函数，ln(eˣ)=x（对任意实数 x），e^(ln x)=x（x>0）。微积分里：(ln x)′=1/x，(eˣ)′=eˣ；另一个等价理解是 ln x=∫₁ˣ(1/t)dt。",
    "derivation": [
      {
        "label": "反函数",
        "formula": "e^(ln 5)=5",
        "explanation": "对数与指数互相抵消，5>0。"
      },
      {
        "label": "导数",
        "formula": "d(ln x)/dx=1/x",
        "explanation": "例如在 x=2 时斜率是 1/2。"
      },
      {
        "label": "面积",
        "formula": "∫₁ᵉ(1/t)dt=ln e=1",
        "explanation": "自然对数可以由曲线下的有向面积理解。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "为什么自然对数的导数是 1/x"
      },
      {
        "speaker": "答",
        "text": "自然对数可以由曲线下的有向面积理解。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "当 x>0 时，ln x 的导数是什么？",
      "answer": "1/x",
      "explanation": "自然对数导数为 1/x；这是它在数学分析中重要的原因。",
      "choices": [
        "x",
        "1/x",
        "ln x",
        "eˣ"
      ]
    }
  },
  {
    "id": "math-05",
    "lang": "math",
    "number": 5,
    "title": "素数有多少？π(x) 的含义",
    "subtitle": "从枚举素数到素数定理",
    "minutes": 8,
    "kind": "guided",
    "vocab": [
      {
        "term": "素数",
        "meaning": "大于 1 且只有 1 与自身两个正因数",
        "detail": "1 不是素数"
      },
      {
        "term": "π(x)",
        "meaning": "不超过 x 的素数个数",
        "detail": "这里的 π 是计数函数，不是圆周率的乘法"
      },
      {
        "term": "ln x",
        "meaning": "x 的自然对数",
        "detail": "素数定理中出现"
      },
      {
        "term": "π(x) ~ x/ln x",
        "meaning": "x 越大，相对误差越趋近 0",
        "detail": "并非所有 x 的精确等式"
      }
    ],
    "grammar": "素数定理说 π(x) ~ x/ln x，意思是当 x→∞ 时，π(x)/(x/ln x)→1。不是说每个 x 上素数数量恰好等于 x/ln x，也不代表每个数成为素数的概率恰为 1/ln x。",
    "derivation": [
      {
        "label": "枚举",
        "formula": "≤10 的素数：2、3、5、7",
        "explanation": "因此 π(10)=4。"
      },
      {
        "label": "扩大",
        "formula": "≤20 的素数：2、3、5、7、11、13、17、19",
        "explanation": "因此 π(20)=8。"
      },
      {
        "label": "长期趋势",
        "formula": "π(x) ~ x/ln x",
        "explanation": "随着 x 增大，两者的比例趋于 1。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "从枚举素数到素数定理"
      },
      {
        "speaker": "答",
        "text": "随着 x 增大，两者的比例趋于 1。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "π(20) 等于多少？",
      "answer": "8",
      "explanation": "不超过 20 的素数有 2、3、5、7、11、13、17、19，共 8 个。",
      "choices": [
        "7",
        "8",
        "9",
        "10"
      ]
    }
  },
  {
    "id": "math-06",
    "lang": "math",
    "number": 6,
    "title": "走进复数平面",
    "subtitle": "实部、虚部与临界直线",
    "minutes": 8,
    "kind": "guided",
    "vocab": [
      {
        "term": "i",
        "meaning": "i²=−1",
        "detail": "虚数单位"
      },
      {
        "term": "s=σ+it",
        "meaning": "复数的标准表示",
        "detail": "σ、t 是实数"
      },
      {
        "term": "Re(s)",
        "meaning": "复数 s 的实部",
        "detail": "Re(σ+it)=σ"
      },
      {
        "term": "临界直线",
        "meaning": "Re(s)=1/2",
        "detail": "黎曼猜想所涉及的竖直直线"
      }
    ],
    "grammar": "复数不仅有实部，还有虚部。把 s=σ+it 视为平面上的点 (σ,t)，那么 Re(s)=1/2 就是一条竖直直线。后面讨论的黎曼猜想会说“某类零点都落在这条直线上”，而不只是“所有零点都是 1/2”。",
    "derivation": [
      {
        "label": "写成标准式",
        "formula": "s=1/2+14i",
        "explanation": "实数部分是 1/2，虚数部分的系数是 14。"
      },
      {
        "label": "读实部",
        "formula": "Re(s)=1/2",
        "explanation": "这是该点的横坐标。"
      },
      {
        "label": "看几何位置",
        "formula": "所有 1/2+ti 组成一条直线",
        "explanation": "改变 t 会沿着竖直方向移动。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "实部、虚部与临界直线"
      },
      {
        "speaker": "答",
        "text": "改变 t 会沿着竖直方向移动。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "s=1/2+14i 的实部是多少？",
      "answer": "1/2",
      "explanation": "实部是没有乘 i 的数 1/2，14 是虚部系数。",
      "choices": [
        "14",
        "1/2",
        "14i",
        "0"
      ]
    }
  },
  {
    "id": "math-07",
    "lang": "math",
    "number": 7,
    "title": "认识 ζ(s) 函数",
    "subtitle": "无穷级数从哪里开始定义",
    "minutes": 8,
    "kind": "guided",
    "vocab": [
      {
        "term": "ζ(s)",
        "meaning": "黎曼 ζ 函数",
        "detail": "最初由无穷级数定义"
      },
      {
        "term": "∑n⁻ˢ",
        "meaning": "1+1/2ˢ+1/3ˢ+…",
        "detail": "这里 n 从 1 到 ∞"
      },
      {
        "term": "Re(s)>1",
        "meaning": "级数绝对收敛的区域",
        "detail": "不能把级数直接套用于 s=1"
      },
      {
        "term": "ζ(2)",
        "meaning": "π²/6",
        "detail": "著名的巴塞尔问题答案"
      }
    ],
    "grammar": "在 Re(s)>1 时，ζ(s)=∑ₙ₌₁^∞ 1/nˢ。若 s=2，得到 ζ(2)=1+1/4+1/9+…=π²/6；若 s=1，就是发散的调和级数，不能宣称用这个求和式得到有限值。",
    "derivation": [
      {
        "label": "定义",
        "formula": "ζ(s)=1+1/2ˢ+1/3ˢ+⋯",
        "explanation": "这是级数定义，要求 Re(s)>1。"
      },
      {
        "label": "取 s=2",
        "formula": "ζ(2)=1+1/4+1/9+⋯",
        "explanation": "所有项都为正且逐渐减小。"
      },
      {
        "label": "结果",
        "formula": "ζ(2)=π²/6≈1.6449",
        "explanation": "反映了素数与解析函数之间的深刻联系。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "无穷级数从哪里开始定义"
      },
      {
        "speaker": "答",
        "text": "反映了素数与解析函数之间的深刻联系。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "ζ(2) 的精确值是哪一个？",
      "answer": "π²/6",
      "explanation": "在 s=2 时，倒数平方级数的和等于 π²/6。",
      "choices": [
        "π/2",
        "π²/6",
        "e²",
        "ln 2"
      ]
    }
  },
  {
    "id": "math-08",
    "lang": "math",
    "number": 8,
    "title": "欧拉乘积：素数与 ζ 的桥梁",
    "subtitle": "为什么唯一分解会出现无穷乘积",
    "minutes": 8,
    "kind": "guided",
    "vocab": [
      {
        "term": "p",
        "meaning": "遍历所有素数",
        "detail": "2、3、5、7……"
      },
      {
        "term": "∏",
        "meaning": "连乘符号",
        "detail": "与 ∑ 的连加不同"
      },
      {
        "term": "1/(1−p⁻ˢ)",
        "meaning": "单个素数的几何级数",
        "detail": "要求 Re(s)>1"
      },
      {
        "term": "ζ(s)=∏ₚ(1−p⁻ˢ)⁻¹",
        "meaning": "欧拉乘积",
        "detail": "只在 Re(s)>1 直接使用"
      }
    ],
    "grammar": "每个正整数都能唯一分解为素数幂的乘积（算术基本定理）。将每个素数的几何级数相乘后，恰好枚举了所有整数的倒数 s 次幂，于是得到 ζ(s)=∏ₚ(1−p⁻ˢ)⁻¹（Re(s)>1）。",
    "derivation": [
      {
        "label": "单个素数",
        "formula": "1+p⁻ˢ+p⁻²ˢ+⋯=1/(1−p⁻ˢ)",
        "explanation": "它列出该素数的各个非负整数次幂。"
      },
      {
        "label": "组合素数",
        "formula": "2⁻ᵃˢ3⁻ᵇˢ5⁻ᶜˢ⋯",
        "explanation": "每种素数组合对应唯一正整数。"
      },
      {
        "label": "得到等式",
        "formula": "∑ₙ≥₁n⁻ˢ=∏ₚ(1−p⁻ˢ)⁻¹",
        "explanation": "欧拉乘积把整数求和与素数连乘联系起来。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "为什么唯一分解会出现无穷乘积"
      },
      {
        "speaker": "答",
        "text": "欧拉乘积把整数求和与素数连乘联系起来。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "欧拉乘积直接成立的条件是？",
      "answer": "Re(s)>1",
      "explanation": "欧拉乘积与原始 ζ 无穷级数在 Re(s)>1 的区域成立。",
      "choices": [
        "Re(s)>1",
        "Re(s)=1/2",
        "s=1",
        "所有复数 s"
      ]
    }
  },
  {
    "id": "math-09",
    "lang": "math",
    "number": 9,
    "title": "解析延拓与平凡零点",
    "subtitle": "为何不能把原级数直接代入负整数",
    "minutes": 8,
    "kind": "guided",
    "vocab": [
      {
        "term": "解析延拓",
        "meaning": "把函数扩展至更大区域",
        "detail": "保留原定义区域上的函数值"
      },
      {
        "term": "s=1",
        "meaning": "ζ 的简单极点",
        "detail": "不是零点"
      },
      {
        "term": "ζ(−2)=0",
        "meaning": "一个平凡零点",
        "detail": "来自延拓后的 ζ"
      },
      {
        "term": "平凡零点",
        "meaning": "−2、−4、−6、……",
        "detail": "负偶整数"
      }
    ],
    "grammar": "ζ 的级数表示只在 Re(s)>1 收敛。使用解析延拓后，ζ(s) 能作为亚纯函数扩展到整个复平面，在 s=1 只有一个简单极点。ζ(−2)=ζ(−4)=⋯=0，这些是“平凡零点”，不能通过把 −2 直接代入原级数求和得到。",
    "derivation": [
      {
        "label": "先辨区间",
        "formula": "级数 ζ(s)=Σ1/nˢ：Re(s)>1",
        "explanation": "不能把原始无穷求和式直接用于 s=−2。"
      },
      {
        "label": "向外延拓",
        "formula": "ζ(s) 延拓到除 s=1 外的复平面",
        "explanation": "这是一种精密的函数理论构造。"
      },
      {
        "label": "识别零点",
        "formula": "ζ(−2)=ζ(−4)=ζ(−6)=0",
        "explanation": "负偶整数是平凡零点。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "为何不能把原级数直接代入负整数"
      },
      {
        "speaker": "答",
        "text": "负偶整数是平凡零点。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "下面哪一个是 ζ(s) 的平凡零点？",
      "answer": "−6",
      "explanation": "平凡零点位于负偶整数：−2、−4、−6、……。",
      "choices": [
        "−3",
        "−5",
        "−6",
        "1"
      ]
    }
  },
  {
    "id": "math-10",
    "lang": "math",
    "number": 10,
    "title": "黎曼猜想究竟说什么",
    "subtitle": "临界带、非平凡零点与 1/2",
    "minutes": 8,
    "kind": "guided",
    "vocab": [
      {
        "term": "临界带",
        "meaning": "0<Re(s)<1",
        "detail": "非平凡零点所在的竖直区域"
      },
      {
        "term": "临界线",
        "meaning": "Re(s)=1/2",
        "detail": "临界带正中间的直线"
      },
      {
        "term": "非平凡零点",
        "meaning": "ζ(ρ)=0 且非负偶整数",
        "detail": "零点可具有非零虚部"
      },
      {
        "term": "黎曼猜想",
        "meaning": "所有非平凡零点都满足 Re(ρ)=1/2",
        "detail": "截至目前仍未证明"
      }
    ],
    "grammar": "黎曼猜想（Riemann Hypothesis）断言：ζ 函数的所有非平凡零点 ρ 都位于 Re(ρ)=1/2 的临界线上。这是尚未解决的数学猜想。计算机检查了大量零点并不构成对无限多个零点的数学证明。",
    "derivation": [
      {
        "label": "已知区域",
        "formula": "0<Re(ρ)<1",
        "explanation": "非平凡零点位于临界带。"
      },
      {
        "label": "猜想进一步断言",
        "formula": "Re(ρ)=1/2",
        "explanation": "每个非平凡零点都恰好落在中线上。"
      },
      {
        "label": "区分证据与证明",
        "formula": "验证很多个 ≠ 证明所有个",
        "explanation": "有限验证不能解决无限命题。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "临界带、非平凡零点与 1/2"
      },
      {
        "speaker": "答",
        "text": "有限验证不能解决无限命题。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "黎曼猜想要求所有非平凡零点满足什么条件？",
      "answer": "Re(ρ)=1/2",
      "explanation": "猜想约束的是所有非平凡零点的实部，并不是说每个零点等于实数 1/2。",
      "choices": [
        "Re(ρ)=0",
        "Re(ρ)=1/2",
        "Im(ρ)=0",
        "ρ=1/2"
      ]
    }
  },
  {
    "id": "math-11",
    "lang": "math",
    "number": 11,
    "title": "零点如何影响素数分布",
    "subtitle": "从复指数看振荡与误差",
    "minutes": 9,
    "kind": "guided",
    "vocab": [
      {
        "term": "ψ(x)",
        "meaning": "第二切比雪夫函数",
        "detail": "∑ₚᵏ≤ₓ ln p"
      },
      {
        "term": "ρ=a+bi",
        "meaning": "ζ 的一个非平凡零点",
        "detail": "a 是实部，b 是虚部"
      },
      {
        "term": "x^ρ",
        "meaning": "xᵃ(cos(b ln x)+i sin(b ln x))",
        "detail": "x>0"
      },
      {
        "term": "振荡项",
        "meaning": "包含 cos(b ln x) 与 sin(b ln x)",
        "detail": "以 ln x 为自变量振荡"
      }
    ],
    "grammar": "与 ψ(x) 有关的显式公式含有各非平凡零点的贡献，示意写作 ψ(x)≈x−Σρ x^ρ/ρ（忽略具体修正项与求和约定）。若 ρ=a+bi，则 x^ρ=xᵃ[cos(b ln x)+i sin(b ln x)]，其中 xᵃ 是振幅规模，b ln x 决定振荡。",
    "derivation": [
      {
        "label": "复指数",
        "formula": "x^(a+bi)=xᵃ·e^(ib ln x)",
        "explanation": "利用 x^s=e^(s ln x)，这里 x>0。"
      },
      {
        "label": "欧拉公式",
        "formula": "e^(iθ)=cos θ+i sin θ",
        "explanation": "复指数与周期函数相连。"
      },
      {
        "label": "合起来",
        "formula": "x^ρ=xᵃ(cos(b ln x)+i sin(b ln x))",
        "explanation": "零点的实部决定幂次尺度，虚部与振荡相关。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "从复指数看振荡与误差"
      },
      {
        "speaker": "答",
        "text": "零点的实部决定幂次尺度，虚部与振荡相关。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "若 ρ=1/2+bi，x^ρ 中振荡部分前面的幂次规模是？",
      "answer": "√x",
      "explanation": "x^ρ=x^(1/2)·(cos(b ln x)+i sin(b ln x))，因此规模因子是 √x。",
      "choices": [
        "x",
        "√x",
        "x²",
        "ln x"
      ]
    }
  },
  {
    "id": "math-12",
    "lang": "math",
    "number": 12,
    "title": "素数计数的误差与大 O",
    "subtitle": "猜想对 π(x) 的精度意味着什么",
    "minutes": 9,
    "kind": "guided",
    "vocab": [
      {
        "term": "Li(x)",
        "meaning": "对数积分函数",
        "detail": "改进的素数计数主项"
      },
      {
        "term": "π(x)",
        "meaning": "不超过 x 的素数个数",
        "detail": "回顾第 5 课"
      },
      {
        "term": "O(g(x))",
        "meaning": "误差绝对值不超过 C·g(x)（充分大的 x）",
        "detail": "常数 C 与起点可依问题而定"
      },
      {
        "term": "√x ln x",
        "meaning": "RH 关联的误差上界规模",
        "detail": "不是精确误差值"
      }
    ],
    "grammar": "黎曼猜想等价于一种精细的素数计数误差估计：π(x)=Li(x)+O(√x ln x)。这表示对足够大的 x，二者差的绝对值能被某个常数倍 √x ln x 控制；不表示误差恰好等于 √x ln x，也不表示已经证明该上界成立。",
    "derivation": [
      {
        "label": "粗近似",
        "formula": "π(x) ~ x/ln x",
        "explanation": "素数定理给出长期比例关系。"
      },
      {
        "label": "更精细的主项",
        "formula": "π(x)≈Li(x)",
        "explanation": "对数积分给出更好的描述。"
      },
      {
        "label": "RH 相关估计",
        "formula": "π(x)−Li(x)=O(√x ln x)",
        "explanation": "若猜想成立，就能将误差控制在这一量级；反之相应估计也能导出 RH。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "猜想对 π(x) 的精度意味着什么"
      },
      {
        "speaker": "答",
        "text": "若猜想成立，就能将误差控制在这一量级；反之相应估计也能导出 RH。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "π(x)=Li(x)+O(√x ln x) 中的 O 表示什么？",
      "answer": "误差可由常数倍 √x ln x 控制",
      "explanation": "大 O 表示渐近上界，不是精确等号；这里该估计与尚未解决的 RH 相关。",
      "choices": [
        "误差永远为 0",
        "误差恰好等于 √x ln x",
        "误差可由常数倍 √x ln x 控制",
        "只有有限多个素数"
      ]
    }
  },
  {
    "id": "math-13",
    "lang": "math",
    "number": 13,
    "title": "零点的对称性与研究现状",
    "subtitle": "知道什么，还不知道什么",
    "minutes": 8,
    "kind": "guided",
    "vocab": [
      {
        "term": "ρ",
        "meaning": "非平凡零点的惯用记号",
        "detail": "一般是复数"
      },
      {
        "term": "共轭对称",
        "meaning": "ρ 与 ρ̄ 相伴",
        "detail": "关于实轴镜像"
      },
      {
        "term": "函数方程对称",
        "meaning": "ρ 与 1−ρ 相关",
        "detail": "关于 Re(s)=1/2 镜像"
      },
      {
        "term": "未解决",
        "meaning": "尚无完整数学证明",
        "detail": "数值验证不能替代证明"
      }
    ],
    "grammar": "由于 ζ 的实系数结构及函数方程，非平凡零点具有关于实轴与临界线的对称性。对称并不意味着每个零点都落在临界线上：离线的零点也可以成对、成四元组出现。黎曼猜想说根本不存在这样的离线非平凡零点。",
    "derivation": [
      {
        "label": "一个假设零点",
        "formula": "ρ=a+bi，0<a<1",
        "explanation": "先不假设 a=1/2。"
      },
      {
        "label": "镜像关系",
        "formula": "ρ̄=a−bi，1−ρ=(1−a)−bi",
        "explanation": "相应对称零点与 ζ 函数结构有关。"
      },
      {
        "label": "为何仍是猜想",
        "formula": "对称性 ≠ a 必为 1/2",
        "explanation": "要排除临界线外的零点仍需证明。"
      }
    ],
    "dialogue": [
      {
        "speaker": "问",
        "text": "这一步到底在问什么？",
        "translation": "知道什么，还不知道什么"
      },
      {
        "speaker": "答",
        "text": "要排除临界线外的零点仍需证明。",
        "translation": "回顾本节最后一个推理环节。"
      }
    ],
    "quiz": {
      "prompt": "零点关于 Re(s)=1/2 的对称性能直接证明黎曼猜想吗？",
      "answer": "不能，对称的点也可能不在中线上",
      "explanation": "镜像对称允许成对分布在直线两侧，因此不足以证明全部都在中线。",
      "choices": [
        "能，因为镜像就是重合",
        "不能，对称的点也可能不在中线上",
        "能，因为计算机已经检查过",
        "不能，因为 ζ 函数没有零点"
      ]
    }
  }
];
