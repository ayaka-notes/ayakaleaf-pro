(function () {
  'use strict';

  if (window.__studioUxInitialized) {
    return;
  }
  window.__studioUxInitialized = true;

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var IS_MAC = typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPad|iPod/i.test((navigator.platform || '') + ' ' + (navigator.userAgent || ''));

  var THEMES = [
    { id: 'celadon', label: '青瓷' },
    { id: 'fresh', label: '清新绿' },
    { id: 'obsidian', label: '墨玉' },
    { id: 'cobalt', label: '青黛' },
    { id: 'forest', label: '松烟' }
  ];

  var VALID_THEMES = {
    celadon: true,
    fresh: true,
    obsidian: true,
    cobalt: true,
    forest: true
  };

  var EDITOR_FONTS = [
    { id: 'code', label: '等宽代码' },
    { id: 'wenkai', label: '霞鹜文楷' },
    { id: 'serif', label: 'Georgia 宋体' }
  ];

  var VALID_EDITOR_FONTS = {
    code: true,
    wenkai: true,
    serif: true
  };

  var EDITOR_LHS = [
    { id: '1.5', label: '1.5' },
    { id: '1.65', label: '1.65' },
    { id: '1.8', label: '1.8' }
  ];

  var VALID_EDITOR_LHS = {
    '1.5': true,
    '1.65': true,
    '1.8': true
  };

  var PDF_FILTERS = [
    { id: 'normal', label: '原色' },
    { id: 'warm', label: '暖纸' },
    { id: 'dark', label: '暗夜' }
  ];

  var VALID_PDF_FILTERS = {
    normal: true,
    warm: true,
    dark: true
  };

  var STORAGE_KEYS = {
    theme: 'studio_theme',
    pdfFilter: 'studio_pdf_filter',
    pdfFilterManual: 'studio_pdf_filter_manual',
    focusMode: 'studio_focus_mode',
    editorFont: 'studio_editor_font',
    editorSize: 'studio_editor_size',
    editorLh: 'studio_editor_lh',
    hideSpellcheck: 'studio_hide_spellcheck',
    mathPreview: 'studio_math_preview'
  };

  var MACRO_TO_PACKAGE = {
    toprule: 'booktabs',
    midrule: 'booktabs',
    bottomrule: 'booktabs',
    cmidrule: 'booktabs',
    includegraphics: 'graphicx',
    resizebox: 'graphicx',
    scalebox: 'graphicx',
    mathbb: 'amssymb',
    mathfrak: 'amssymb',
    leqslant: 'amssymb',
    geqslant: 'amssymb',
    therefore: 'amssymb',
    because: 'amssymb',
    text: 'amsmath',
    eqref: 'amsmath',
    dfrac: 'amsmath',
    tfrac: 'amsmath',
    operatorname: 'amsmath',
    boldsymbol: 'amsmath',
    href: 'hyperref',
    url: 'hyperref',
    hypersetup: 'hyperref',
    textcolor: 'xcolor',
    colorbox: 'xcolor',
    definecolor: 'xcolor',
    multirow: 'multirow',
    lstset: 'listings',
    lstinline: 'listings',
    tcolorbox: 'tcolorbox',
    newtcolorbox: 'tcolorbox',
    newtheorem: 'amsthm',
    setlist: 'enumitem',
    geometry: 'geometry',
    SI: 'siunitx',
    num: 'siunitx',
    qty: 'siunitx',
    cref: 'cleveref',
    Cref: 'cleveref'
  };

  var ENV_TO_PACKAGE = {
    tcolorbox: 'tcolorbox',
    lstlisting: 'listings',
    align: 'amsmath',
    'align*': 'amsmath',
    gather: 'amsmath',
    'gather*': 'amsmath',
    bmatrix: 'amsmath',
    pmatrix: 'amsmath',
    vmatrix: 'amsmath',
    cases: 'amsmath',
    proof: 'amsthm',
    algorithm: 'algorithm2e'
  };

  var CTEX_FONT_CMD_RE = /^(songti|heiti|kaishu|fangsong|lishu|youyuan|zihao|ctexset|CJKfamily)$/;

  var BOILERPLATE_MACROS = {
    usepackage: true,
    documentclass: true,
    RequirePackage: true,
    begin: true,
    end: true,
    LaTeX: true,
    TeX: true
  };

  // ---------------------------------------------------------------------------
  // Curated Chinese Templates (Zero Icons, Flush Hairline Strip on /project)
  // ---------------------------------------------------------------------------

  var TEMPLATES = [
    {
      id: 'thesis',
      name: '中文学术论文',
      desc: '摘要、三线表与国标文献',
      zipName: 'chinese-academic-paper.zip',
      files: [
        {
          name: 'main.tex',
          content: [
            '\\documentclass[UTF8,a4paper,11pt]{ctexart}',
            '\\usepackage[margin=2.5cm]{geometry}',
            '\\usepackage{amsmath,amssymb,amsthm}',
            '\\usepackage{booktabs}',
            '\\usepackage{gbt7714}',
            '\\usepackage[colorlinks=true,linkcolor=blue,citecolor=blue,urlcolor=blue]{hyperref}',
            '',
            '\\newtheorem{theorem}{定理}[section]',
            '\\newtheorem{lemma}[theorem]{引理}',
            '',
            '\\title{中文学术论文示例}',
            '\\author{作者姓名 \\\\ \\small 所在院系与研究机构}',
            '\\date{\\today}',
            '',
            '\\begin{document}',
            '\\maketitle',
            '',
            '\\begin{abstract}',
            '本文给出面向中文学术写作的标准 LaTeX 论文结构，涵盖摘要、关键词、公式定理、学术三线表与 GB/T 7714 国标参考文献排版。您可直接在此基础上替换正文内容并点击重新编译查看效果。',
            '',
            '\\noindent\\textbf{关键词：}中文排版；学术论文；XeLaTeX；国标参考文献',
            '\\end{abstract}',
            '',
            '\\section{引言}',
            'LaTeX 在数学公式、交叉引用与参考文献管理方面具有稳定的排版质量\\cite{knuth1984}。配合 XeLaTeX 编译器与 ctex 宏包，可直接调用系统中文字体输出出版级 PDF 文档\\cite{zhang2024}。',
            '',
            '\\section{方法与理论分析}',
            '设目标函数 $f: \\mathbb{R}^n \\to \\mathbb{R}$ 连续可微，考虑如下正则化优化目标：',
            '\\begin{equation}',
            '  \\mathcal{L}(\\theta) = \\frac{1}{N} \\sum_{i=1}^{N} \\| y_i - \\hat{y}_i(\\theta) \\|_2^2 + \\lambda \\|\\theta\\|_2^2,',
            '  \\label{eq:loss}',
            '\\end{equation}',
            '其中 $\\lambda > 0$ 为正则化系数。',
            '',
            '\\begin{theorem}',
            '当步长 $\\eta \\in (0, 1/L)$ 且目标函数满足 $L$-光滑条件时，梯度下降迭代序列的损失值单调递减。',
            '\\end{theorem}',
            '\\begin{proof}',
            '由 $L$-光滑不等式可得 $f(\\theta_{t+1}) \\le f(\\theta_t) - \\eta\\left(1 - \\frac{L\\eta}{2}\\right)\\|\\nabla f(\\theta_t)\\|_2^2 \\le f(\\theta_t)$，定理得证。',
            '\\end{proof}',
            '',
            '\\section{实验结果与分析}',
            '依据式~\\eqref{eq:loss} 在公开验证集上对比不同配置的表现，结果见表~\\ref{tab:results}。',
            '',
            '\\begin{table}[htbp]',
            '  \\centering',
            '  \\caption{不同模型配置在验证集上的定量对比}',
            '  \\label{tab:results}',
            '  \\begin{tabular}{lccc}',
            '    \\toprule',
            '    方法 & 准确率 (\\%) & 收敛步数 & 平均耗时 (s) \\\\',
            '    \\midrule',
            '    基准方法 & 89.4 & 48 & 0.84 \\\\',
            '    正则化改进 & 92.1 & 29 & 0.51 \\\\',
            '    本文方法 & \\textbf{94.8} & \\textbf{16} & \\textbf{0.33} \\\\',
            '    \\bottomrule',
            '  \\end{tabular}',
            '\\end{table}',
            '',
            '\\section{结论}',
            '实验结果表明，该方法在保持较低计算开销的同时显著提升了数值稳定性与预测精度。',
            '',
            '\\bibliographystyle{gbt7714-numerical}',
            '\\bibliography{references}',
            '\\end{document}',
            ''
          ].join('\n')
        },
        {
          name: 'references.bib',
          content: [
            '@book{knuth1984,',
            '  author    = {Knuth, Donald E.},',
            '  title     = {The TeXbook},',
            '  publisher = {Addison-Wesley},',
            '  year      = {1984},',
            '  address   = {Reading, MA}',
            '}',
            '',
            '@article{zhang2024,',
            '  author  = {张明 and 李华},',
            '  title   = {面向中文学术论文的自适应正则化优化方法研究},',
            '  journal = {计算机研究与发展},',
            '  year    = {2024},',
            '  volume  = {61},',
            '  number  = {4},',
            '  pages   = {812--824}',
            '}',
            ''
          ].join('\n')
        }
      ]
    },
    {
      id: 'fresh-notes',
      name: '清新绿学术笔记',
      desc: 'Georgia 英文与翠绿标题框风格',
      zipName: 'chinese-fresh-green-notes.zip',
      files: [
        {
          name: 'main.tex',
          content: [
            '\\documentclass[UTF8,a4paper,11pt]{ctexart}',
            '\\usepackage[margin=2.4cm]{geometry}',
            '\\usepackage{amsmath,amssymb}',
            '\\usepackage{booktabs}',
            '\\usepackage{xcolor}',
            '\\usepackage{tcolorbox}',
            '\\usepackage{titlesec}',
            '\\usepackage[colorlinks=true,linkcolor=freshgreen,citecolor=freshgreen,urlcolor=freshgreen]{hyperref}',
            '',
            '\\IfFontExistsTF{Georgia}{%',
            '  \\setmainfont{Georgia}%',
            '}{%',
            '  \\IfFontExistsTF{Gelasio}{\\setmainfont{Gelasio}}{}%',
            '}',
            '\\xeCJKsetup{AutoFakeSlant=false}',
            '',
            '\\definecolor{freshgreen}{HTML}{03694A}',
            '\\definecolor{freshemerald}{HTML}{00BB7F}',
            '\\definecolor{freshsoft}{HTML}{ECF7F3}',
            '\\definecolor{freshink}{HTML}{1A2420}',
            '',
            '\\titleformat{\\section}',
            '  {\\Large\\itshape\\bfseries\\color{freshgreen}}',
            '  {\\thesection}{0.65em}{}',
            '  [\\vspace{2pt}{\\color{freshemerald}\\hrule height 1.1pt}]',
            '\\titleformat{\\subsection}',
            '  {\\large\\itshape\\bfseries\\color{freshink}}',
            '  {\\thesubsection}{0.55em}{}',
            '',
            '\\newtcolorbox{freshnote}[1][]{%',
            '  colback=freshsoft,',
            '  colframe=freshemerald,',
            '  coltitle=freshink,',
            '  fonttitle=\\bfseries,',
            '  boxrule=0.6pt,',
            '  leftrule=2.5pt,',
            '  arc=3pt,',
            '  #1',
            '}',
            '',
            '\\title{\\color{freshgreen}清新绿学术笔记示例}',
            '\\author{笔记整理}',
            '\\date{\\today}',
            '',
            '\\begin{document}',
            '\\maketitle',
            '',
            '\\begin{freshnote}[title=排版说明 (Typography Note)]',
            '本模板融合清新绿配色与 Georgia 英文衬线体：关闭中文伪斜体后，标题中的英文术语自动呈现优雅的 Georgia Italic，中文仍保持端正宋体。',
            '\\end{freshnote}',
            '',
            '\\section{设计原则与 Typography 规范}',
            '在中英混排文档中，合理的字距与行距能显著减轻长时间阅读疲劳。对于数学推导，推荐使用标准编号公式：',
            '\\begin{equation}',
            '  \\mathcal{J}(w) = \\frac{1}{2}\\|X w - y\\|_2^2 + \\frac{\\lambda}{2}\\|w\\|_2^2.',
            '  \\label{eq:ridge}',
            '\\end{equation}',
            '',
            '\\section{实验记录与 Convergence 对比}',
            '基于式~\\eqref{eq:ridge} 记录不同正则项系数下的收敛结果，见表~\\ref{tab:fresh}。',
            '',
            '\\begin{table}[htbp]',
            '  \\centering',
            '  \\caption{不同配置下的收敛指标对比}',
            '  \\label{tab:fresh}',
            '  \\begin{tabular}{lcc}',
            '    \\toprule',
            '    配置方案 & 迭代步数 & 验证误差 \\\\',
            '    \\midrule',
            '    Baseline (SGD) & 52 & 0.0418 \\\\',
            '    Adaptive Regularization & 24 & 0.0193 \\\\',
            '    Proposed Method & \\textbf{15} & \\textbf{0.0112} \\\\',
            '    \\bottomrule',
            '  \\end{tabular}',
            '\\end{table}',
            '\\end{document}',
            ''
          ].join('\n')
        }
      ]
    },
    {
      id: 'beamer',
      name: 'Beamer 学术 PPT',
      desc: '16:9 宽屏中文汇报幻灯片',
      zipName: 'chinese-beamer-slides.zip',
      files: [
        {
          name: 'main.tex',
          content: [
            '\\documentclass[aspectratio=169,11pt]{ctexbeamer}',
            '\\usepackage{amsmath,amssymb}',
            '\\usepackage{booktabs}',
            '\\usepackage{xcolor}',
            '',
            '\\usetheme{Madrid}',
            '\\definecolor{slidegreen}{HTML}{03694A}',
            '\\definecolor{slidesoft}{HTML}{ECF7F3}',
            '\\setbeamercolor{structure}{fg=slidegreen}',
            '\\setbeamercolor{block title}{bg=slidegreen,fg=white}',
            '\\setbeamercolor{block body}{bg=slidesoft,fg=black}',
            '\\setbeamertemplate{navigation symbols}{}',
            '',
            '\\title[中文学术汇报]{中文学术汇报演示示例}',
            '\\subtitle{基于 XeLaTeX 与 Beamer 的清晰宽屏幻灯片}',
            '\\author{汇报人姓名}',
            '\\institute{所在院系与实验室}',
            '\\date{\\today}',
            '',
            '\\begin{document}',
            '',
            '\\begin{frame}',
            '  \\titlepage',
            '\\end{frame}',
            '',
            '\\begin{frame}{汇报目录}',
            '  \\tableofcontents',
            '\\end{frame}',
            '',
            '\\section{方法框架与定量结果}',
            '\\begin{frame}{核心目标函数与实验对比}',
            '  \\begin{block}{优化目标}',
            '    \\begin{equation*}',
            '      \\min_{\\theta} \\; \\frac{1}{N} \\sum_{i=1}^{N} \\ell\\big(f_{\\theta}(x_i), y_i\\big) + \\lambda \\|\\theta\\|_2^2',
            '    \\end{equation*}',
            '  \\end{block}',
            '  \\vspace{4pt}',
            '  \\begin{table}',
            '    \\centering',
            '    \\begin{tabular}{lcc}',
            '      \\toprule',
            '      对比方法 & 准确率 (\\%) & 单步耗时 (ms) \\\\',
            '      \\midrule',
            '      基准模型 & 89.4 & 18.2 \\\\',
            '      本文方法 & \\textbf{94.8} & \\textbf{11.5} \\\\',
            '      \\bottomrule',
            '    \\end{tabular}',
            '  \\end{table}',
            '\\end{frame}',
            '',
            '\\section{总结与展望}',
            '\\begin{frame}{主要结论与后续工作}',
            '  \\begin{columns}[T]',
            '    \\begin{column}{0.48\\textwidth}',
            '      \\textbf{核心贡献}',
            '      \\begin{itemize}',
            '        \\item 构建自适应正则化框架，提升收敛速度。',
            '        \\item 在多组公开数据集上验证稳定性。',
            '      \\end{itemize}',
            '    \\end{column}',
            '    \\begin{column}{0.48\\textwidth}',
            '      \\textbf{下一步计划}',
            '      \\begin{itemize}',
            '        \\item 扩展至更大规模分布式训练场景。',
            '        \\item 完善消融实验与开源代码发布。',
            '      \\end{itemize}',
            '    \\end{column}',
            '  \\end{columns}',
            '\\end{frame}',
            '',
            '\\end{document}',
            ''
          ].join('\n')
        }
      ]
    },
    {
      id: 'multifile',
      name: '多文件学位论文',
      desc: '分章目录结构与国标参考文献',
      zipName: 'chinese-thesis-multifile.zip',
      files: [
        {
          name: 'main.tex',
          content: [
            '\\documentclass[UTF8,a4paper,12pt]{ctexrep}',
            '\\usepackage[margin=2.5cm]{geometry}',
            '\\usepackage{amsmath,amssymb,amsthm}',
            '\\usepackage{booktabs}',
            '\\usepackage{gbt7714}',
            '\\usepackage[colorlinks=true,linkcolor=blue,citecolor=blue,urlcolor=blue]{hyperref}',
            '',
            '\\newtheorem{theorem}{定理}[chapter]',
            '',
            '\\title{多文件中文学位论文示例}',
            '\\author{研究生姓名}',
            '\\date{\\today}',
            '',
            '\\begin{document}',
            '\\maketitle',
            '\\tableofcontents',
            '',
            '\\input{chapters/ch1_intro}',
            '\\input{chapters/ch2_method}',
            '',
            '\\bibliographystyle{gbt7714-numerical}',
            '\\bibliography{references}',
            '\\end{document}',
            ''
          ].join('\n')
        },
        {
          name: 'chapters/ch1_intro.tex',
          content: [
            '\\chapter{绪论}',
            '\\section{研究背景与意义}',
            '长篇学位论文通常按章节拆分在独立的 \\texttt{chapters/} 子文件中，便于多人协作与版本管理\\cite{knuth1984}。',
            '',
            '\\section{论文结构安排}',
            '本文第二章介绍核心方法与定量评测结果\\cite{zhang2024}，后续章节可按需继续在 \\texttt{chapters/} 目录下新增。',
            ''
          ].join('\n')
        },
        {
          name: 'chapters/ch2_method.tex',
          content: [
            '\\chapter{核心方法与实验设计}',
            '\\section{问题建模}',
            '考虑如下带约束的优化目标：',
            '\\begin{equation}',
            '  \\min_{x \\in \\mathbb{R}^d} \\; \\frac{1}{2}\\|Ax - b\\|_2^2 + \\lambda \\|x\\|_1.',
            '  \\label{eq:lasso}',
            '\\end{equation}',
            '',
            '\\begin{theorem}',
            '在目标函数满足强凸条件时，迭代算法具有线性收敛速率。',
            '\\end{theorem}',
            '',
            '\\section{实验结果对比}',
            '依据式~\\eqref{eq:lasso} 得到的评测结果见表~\\ref{tab:thesis}。',
            '',
            '\\begin{table}[htbp]',
            '  \\centering',
            '  \\caption{分章学位论文实验对比表}',
            '  \\label{tab:thesis}',
            '  \\begin{tabular}{lcc}',
            '    \\toprule',
            '    方法 & 迭代轮数 & 相对误差 \\\\',
            '    \\midrule',
            '    标准求解器 & 64 & 1.35e-3 \\\\',
            '    本文方案 & \\textbf{22} & \\textbf{4.10e-5} \\\\',
            '    \\bottomrule',
            '  \\end{tabular}',
            '\\end{table}',
            ''
          ].join('\n')
        },
        {
          name: 'references.bib',
          content: [
            '@book{knuth1984,',
            '  author    = {Knuth, Donald E.},',
            '  title     = {The TeXbook},',
            '  publisher = {Addison-Wesley},',
            '  year      = {1984},',
            '  address   = {Reading, MA}',
            '}',
            '',
            '@article{zhang2024,',
            '  author  = {张明 and 李华},',
            '  title   = {面向中文学术论文的自适应正则化优化方法研究},',
            '  journal = {计算机研究与发展},',
            '  year    = {2024},',
            '  volume  = {61},',
            '  number  = {4},',
            '  pages   = {812--824}',
            '}',
            ''
          ].join('\n')
        }
      ]
    },
    {
      id: 'report',
      name: '课程与实验报告',
      desc: '封面、代码高亮与结果分析',
      zipName: 'chinese-lab-report.zip',
      files: [
        {
          name: 'main.tex',
          content: [
            '\\documentclass[UTF8,a4paper,11pt]{ctexart}',
            '\\usepackage[margin=2.4cm]{geometry}',
            '\\usepackage{amsmath}',
            '\\usepackage{booktabs}',
            '\\usepackage{xcolor}',
            '\\usepackage{listings}',
            '\\usepackage{tcolorbox}',
            '\\usepackage[colorlinks=true,linkcolor=blue,urlcolor=blue]{hyperref}',
            '',
            '\\definecolor{codebg}{HTML}{F5F7F6}',
            '\\definecolor{codeborder}{HTML}{CBD5D1}',
            '\\definecolor{codekw}{HTML}{145C50}',
            '\\definecolor{codecm}{HTML}{525E59}',
            '',
            '\\lstset{',
            '  backgroundcolor=\\color{codebg},',
            '  frame=single,',
            '  rulecolor=\\color{codeborder},',
            '  basicstyle=\\ttfamily\\small,',
            '  keywordstyle=\\color{codekw}\\bfseries,',
            '  commentstyle=\\color{codecm},',
            '  numbers=left,',
            '  numberstyle=\\tiny\\color{codecm},',
            '  breaklines=true,',
            '  columns=flexible',
            '}',
            '',
            '\\title{课程与实验报告示例}',
            '\\author{姓名：张同学 \\quad 学号：202601001 \\quad 课程：数值计算与程序设计}',
            '\\date{\\today}',
            '',
            '\\begin{document}',
            '\\maketitle',
            '',
            '\\begin{tcolorbox}[colback=codebg,colframe=codekw,title=实验摘要与环境配置]',
            '本次实验在本地 XeLaTeX 与 Python 3 环境下验证快速排序与归并排序在不同数据规模下的运行时间，并结合理论时间复杂度对比实测结果。',
            '\\end{tcolorbox}',
            '',
            '\\section{实验目的与原理}',
            '\\begin{enumerate}',
            '  \\item 掌握分治算法的核心递归结构与边界条件控制。',
            '  \\item 分析平均时间复杂度 $O(n \\log n)$ 与最坏情况的差异。',
            '  \\item 通过多组规模测试记录运行耗时并形成结构化实验报告。',
            '\\end{enumerate}',
            '',
            '\\section{核心实现代码}',
            '以下给出实验核心函数的简化实现示例：',
            '\\begin{lstlisting}[language=Python]',
            'def merge_sort(arr):',
            '    if len(arr) <= 1:',
            '        return arr',
            '    mid = len(arr) // 2',
            '    left = merge_sort(arr[:mid])',
            '    right = merge_sort(arr[mid:])',
            '    res, i, j = [], 0, 0',
            '    while i < len(left) and j < len(right):',
            '        if left[i] <= right[j]:',
            '            res.append(left[i]); i += 1',
            '        else:',
            '            res.append(right[j]); j += 1',
            '    return res + left[i:] + right[j:]',
            '\\end{lstlisting}',
            '',
            '\\section{实验数据与结果分析}',
            '在不同输入规模 $N$ 下各重复测试 5 次，取平均耗时如表~\\ref{tab:bench} 所示。',
            '',
            '\\begin{table}[htbp]',
            '  \\centering',
            '  \\caption{不同数据规模下排序算法平均耗时对比 (ms)}',
            '  \\label{tab:bench}',
            '  \\begin{tabular}{rrrr}',
            '    \\toprule',
            '    样本规模 $N$ & 插入排序 & 归并排序 & 快速排序 \\\\',
            '    \\midrule',
            '    1000 & 18.6 & 2.4 & 1.8 \\\\',
            '    5000 & 462.3 & 14.1 & 10.5 \\\\',
            '    20000 & 7380.0 & 64.8 & 49.2 \\\\',
            '    \\bottomrule',
            '  \\end{tabular}',
            '\\end{table}',
            '',
            '\\section{实验总结}',
            '当样本规模增大时，归并排序与快速排序的耗时增长近似呈线性对数趋势，与理论分析一致；而插入排序呈现明显的二次增长，仅适用于小规模或基本有序数组。',
            '\\end{document}',
            ''
          ].join('\n')
        }
      ]
    },
    {
      id: 'math',
      name: '数学笔记与公式',
      desc: '定理证明框、矩阵与对齐',
      zipName: 'chinese-math-notes.zip',
      files: [
        {
          name: 'main.tex',
          content: [
            '\\documentclass[UTF8,a4paper,11pt]{ctexart}',
            '\\usepackage[margin=2.4cm]{geometry}',
            '\\usepackage{amsmath,amssymb,amsthm}',
            '\\usepackage{xcolor}',
            '\\usepackage{tcolorbox}',
            '\\usepackage[colorlinks=true,linkcolor=blue]{hyperref}',
            '',
            '\\newtheorem{definition}{定义}[section]',
            '\\newtheorem{theorem}{定理}[section]',
            '\\newtheorem{remark}{注}[section]',
            '',
            '\\definecolor{noteaccent}{HTML}{1E477A}',
            '\\definecolor{notebg}{HTML}{F5F7FA}',
            '',
            '\\title{数学笔记与公式示例}',
            '\\author{课程笔记整理}',
            '\\date{\\today}',
            '',
            '\\begin{document}',
            '\\maketitle',
            '',
            '\\section{核心定义与定理}',
            '\\begin{definition}[内积空间]',
            '设 $V$ 是实数域 $\\mathbb{R}$ 上的线性空间，若映射 $\\langle \\cdot, \\cdot \\rangle: V \\times V \\to \\mathbb{R}$ 满足对称性、双线性与正定性，则称 $(V, \\langle \\cdot, \\cdot \\rangle)$ 为实内积空间。',
            '\\end{definition}',
            '',
            '\\begin{tcolorbox}[colback=notebg,colframe=noteaccent,title=核心结论：高斯积分与柯西不等式]',
            '\\begin{equation}',
            '  \\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}',
            '  \\label{eq:gaussian}',
            '\\end{equation}',
            '对任意向量 $u, v \\in V$，均有 $|\\langle u, v \\rangle| \\le \\|u\\|\\,\\|v\\|$。',
            '\\end{tcolorbox}',
            '',
            '\\begin{theorem}[Cauchy-Schwarz 不等式]',
            '对任意 $u, v \\in V$，成立 $|\\langle u, v \\rangle|^2 \\le \\langle u, u \\rangle \\langle v, v \\rangle$，等号成立当且仅当 $u, v$ 线性相关。',
            '\\end{theorem}',
            '\\begin{proof}',
            '若 $v = 0$ 则结论显然成立。若 $v \\ne 0$，对任意实数 $t \\in \\mathbb{R}$ 构造非负二次函数',
            '\\begin{align}',
            '  g(t) &= \\langle u + t v, u + t v \\rangle \\nonumber \\\\',
            '       &= \\|v\\|^2 t^2 + 2\\langle u, v \\rangle t + \\|u\\|^2 \\ge 0.',
            '\\end{align}',
            '由于该二次函数判别式 $\\Delta = 4\\langle u, v \\rangle^2 - 4\\|u\\|^2\\|v\\|^2 \\le 0$，即证得原不等式。',
            '\\end{proof}',
            '',
            '\\section{矩阵与分段函数范例}',
            '二阶旋转矩阵可写为',
            '\\begin{equation}',
            '  R(\\theta) = \\begin{bmatrix}',
            '    \\cos\\theta & -\\sin\\theta \\\\',
            '    \\sin\\theta & \\cos\\theta',
            '  \\end{bmatrix},',
            '  \\qquad',
            '  \\det R(\\theta) = 1.',
            '\\end{equation}',
            '分段函数 ReLU 表示为',
            '\\begin{equation}',
            '  \\operatorname{ReLU}(x) = \\begin{cases}',
            '    x, & x > 0, \\\\',
            '    0, & x \\le 0.',
            '  \\end{cases}',
            '\\end{equation}',
            '由式~\\eqref{eq:gaussian} 出发，可在正文输入 / 唤起斜杠命令快速插入更多公式与符号。',
            '\\end{document}',
            ''
          ].join('\n')
        }
      ]
    },
    {
      id: 'cv',
      name: '中文学术简历',
      desc: '单页紧凑学术简历版式',
      zipName: 'chinese-academic-cv.zip',
      files: [
        {
          name: 'main.tex',
          content: [
            '\\documentclass[UTF8,a4paper,10.5pt]{ctexart}',
            '\\usepackage[top=1.8cm,bottom=1.8cm,left=2.0cm,right=2.0cm]{geometry}',
            '\\usepackage{enumitem}',
            '\\usepackage{xcolor}',
            '\\usepackage[colorlinks=true,urlcolor=accent,linkcolor=accent]{hyperref}',
            '',
            '\\title{中文学术简历示例}',
            '\\definecolor{accent}{HTML}{145C50}',
            '\\definecolor{muted}{HTML}{525E59}',
            '\\pagestyle{empty}',
            '\\setlength{\\parindent}{0pt}',
            '\\setlist[itemize]{leftmargin=1.4em,itemsep=2pt,topsep=3pt,parsep=0pt}',
            '',
            '\\newcommand{\\cvsection}[1]{%',
            '  \\vspace{10pt}',
            '  {\\large\\bfseries\\color{accent}#1}\\par',
            '  \\vspace{2pt}',
            '  {\\color{accent}\\hrule height 0.7pt}',
            '  \\vspace{5pt}',
            '}',
            '',
            '\\begin{document}',
            '{\\LARGE\\bfseries 林知行} \\hfill {\\color{muted} 研究方向：人工智能与科学计算}\\\\[4pt]',
            '{\\small\\color{muted} 邮箱：linzhixing@example.edu.cn \\quad|\\quad 电话：138-0000-0000 \\quad|\\quad 个人主页：\\url{https://example.edu.cn}}',
            '',
            '\\cvsection{教育背景}',
            '\\textbf{某重点大学} \\quad 计算机科学与技术（硕士研究生） \\hfill 2024.09 至 2027.06',
            '\\begin{itemize}',
            '  \\item GPA：3.88 / 4.00（专业前 5\\%），主修统计机器学习、数值优化与分布式系统。',
            '\\end{itemize}',
            '\\vspace{3pt}',
            '\\textbf{某重点大学} \\quad 信息与计算科学（理学学士） \\hfill 2020.09 至 2024.06',
            '\\begin{itemize}',
            '  \\item 毕业论文获评校级优秀本科毕业设计，连续三年获得国家励志奖学金。',
            '\\end{itemize}',
            '',
            '\\cvsection{科研与项目经历}',
            '\\textbf{多尺度科学计算求解器加速研究} \\quad 核心参与人 \\hfill 2024.10 至 今',
            '\\begin{itemize}',
            '  \\item 设计自适应预处理迭代方案，将高维稀疏线性系统的平均求解耗时降低 38\\%。',
            '  \\item 负责实验评测基准搭建、误差收敛性证明及论文主体章节撰写。',
            '\\end{itemize}',
            '\\vspace{3pt}',
            '\\textbf{中文学术文档自动校对与排版工具} \\quad 项目负责人 \\hfill 2023.07 至 2024.05',
            '\\begin{itemize}',
            '  \\item 基于规则引擎与静态语法分析实现常见 LaTeX 编译错误自动定位与修复建议。',
            '\\end{itemize}',
            '',
            '\\cvsection{论文发表与学术成果}',
            '\\begin{itemize}',
            '  \\item \\textbf{林知行}, 张明, 李华. 面向科学计算的自适应多尺度正则化方法. \\textit{计算机研究与发展}, 2025.（已录用）',
            '  \\item Z. Lin, M. Zhang. Efficient Preconditioned Solvers for Large Sparse Systems. \\textit{IEEE Workshop on Scientific Computing}, 2025.',
            '\\end{itemize}',
            '',
            '\\cvsection{荣誉奖项与技能特长}',
            '\\begin{itemize}',
            '  \\item \\textbf{荣誉奖项：}研究生国家奖学金（2025）、全国大学生数学建模竞赛一等奖（2023）。',
            '  \\item \\textbf{编程与工具：}熟练使用 Python、C++、PyTorch、LaTeX、Git 与 Linux 开发环境。',
            '  \\item \\textbf{语言能力：}英语 CET-6 615 分，具备流畅的英文论文阅读与学术写作能力。',
            '\\end{itemize}',
            '\\end{document}',
            ''
          ].join('\n')
        }
      ]
    }
  ];

  // ---------------------------------------------------------------------------
  // Curated Slash Commands & Command Palette Snippets (17 Items)
  // ---------------------------------------------------------------------------

  var SLASH_ITEMS = [
    {
      id: 'tool-table',
      kind: 'tool',
      group: '交互工具',
      title: '可视化三线表',
      desc: '交互编辑行列与对齐，一键生成 booktabs 表格',
      alias: '/表',
      shortcut: IS_MAC ? '⌘⇧T' : 'Ctrl+Shift+T',
      keywords: ['表', '三线表', '表格', 'table', 'booktabs', 'tab', 'grid']
    },
    {
      id: 'tool-math',
      kind: 'tool',
      group: '交互工具',
      title: '数学符号与公式',
      desc: '希腊字母、运算符与选区包裹公式结构速查',
      alias: '/符号',
      shortcut: 'Alt+M',
      keywords: ['符号', '数学', '希腊', '公式', 'sym', 'symbol', 'math', 'greek']
    },
    {
      id: 'tool-cite-picker',
      kind: 'tool',
      group: '交互工具',
      title: '检索并插入文献引用 (.bib)',
      desc: '读取当前项目 .bib 文献条目，检索并插入 \\cite{}',
      alias: '/引用',
      keywords: ['引用', '文献', 'bib', 'bibtex', 'cite', 'reference', '检索']
    },
    {
      id: 'tool-md-paste',
      kind: 'tool',
      group: '交互工具',
      title: '粘贴 Markdown 转 LaTeX',
      desc: '将 Markdown 标题、表格、列表与代码块转换为 LaTeX',
      alias: '/md',
      shortcut: IS_MAC ? '⌘⇧V' : 'Ctrl+Shift+V',
      keywords: ['md', 'markdown', '粘贴', '转换', 'paste', 'mdcat']
    },
    {
      id: 'snip-equation',
      kind: 'snippet',
      group: '公式与环境',
      title: '编号公式 (equation)',
      desc: '带自动编号与 label 的独立公式',
      alias: '/eq',
      keywords: ['eq', 'equation', '公式', '编号公式'],
      code: '\\begin{equation}\n  |$|\n  \\label{eq:example}\n\\end{equation}\n',
      wrapBefore: '\\begin{equation}\n  ',
      wrapAfter: '\n  \\label{eq:example}\n\\end{equation}\n'
    },
    {
      id: 'snip-align',
      kind: 'snippet',
      group: '公式与环境',
      title: '多行对齐 (align)',
      desc: '按等号对齐的多行推导公式',
      alias: '/align',
      pkg: 'amsmath',
      keywords: ['align', '对齐', '多行', '公式'],
      code: '\\begin{align}\n  a &= b + c \\\\\n  d &= |$|\n\\end{align}\n',
      wrapBefore: '\\begin{align}\n  ',
      wrapAfter: '\n\\end{align}\n'
    },
    {
      id: 'snip-inline-math',
      kind: 'snippet',
      group: '公式与环境',
      title: '行内公式 ($...$)',
      desc: '包裹选中文本或插入行内数学环境',
      alias: '/inline',
      shortcut: IS_MAC ? '⌘⇧M' : 'Ctrl+Shift+M',
      keywords: ['inline', '行内', 'math', '公式', '$'],
      code: '$|$|$',
      wrapBefore: '$',
      wrapAfter: '$'
    },
    {
      id: 'snip-matrix',
      kind: 'snippet',
      group: '公式与环境',
      title: '矩阵 (bmatrix)',
      desc: '方括号矩阵环境',
      alias: '/矩阵',
      pkg: 'amsmath',
      keywords: ['矩阵', 'matrix', 'bmatrix'],
      code: '\\begin{bmatrix}\n  |$| & b \\\\\n  c & d\n\\end{bmatrix}'
    },
    {
      id: 'snip-cases',
      kind: 'snippet',
      group: '公式与环境',
      title: '分段函数 (cases)',
      desc: '左侧大括号分段定义环境',
      alias: '/分段',
      pkg: 'amsmath',
      keywords: ['分段', 'cases', '分段函数'],
      code: 'f(x) = \\begin{cases}\n  |$|, & x \\ge 0 \\\\\n  0, & x < 0\n\\end{cases}'
    },
    {
      id: 'snip-figure',
      kind: 'snippet',
      group: '图表与结构',
      title: '居中插图 (figure)',
      desc: '带标题与交叉引用标签的单图环境',
      alias: '/图',
      pkg: 'graphicx',
      keywords: ['图', '插图', '图片', 'fig', 'figure', 'img'],
      code: [
        '\\begin{figure}[htbp]',
        '  \\centering',
        '  \\includegraphics[width=0.75\\linewidth]{|$|}',
        '  \\caption{图片标题}',
        '  \\label{fig:example}',
        '\\end{figure}',
        ''
      ].join('\n')
    },
    {
      id: 'snip-dual-figure',
      kind: 'snippet',
      group: '图表与结构',
      title: '双图并排 (minipage)',
      desc: '两栏并排插图环境',
      alias: '/双图',
      pkg: 'graphicx',
      keywords: ['双图', '并排', 'minipage', 'subfig'],
      code: [
        '\\begin{figure}[htbp]',
        '  \\centering',
        '  \\begin{minipage}[t]{0.48\\linewidth}',
        '    \\centering',
        '    \\includegraphics[width=\\linewidth]{|$|}',
        '    \\caption{左侧图标题}',
        '    \\label{fig:left}',
        '  \\end{minipage}\\hfill',
        '  \\begin{minipage}[t]{0.48\\linewidth}',
        '    \\centering',
        '    \\includegraphics[width=\\linewidth]{image2.png}',
        '    \\caption{右侧图标题}',
        '    \\label{fig:right}',
        '  \\end{minipage}',
        '\\end{figure}',
        ''
      ].join('\n')
    },
    {
      id: 'snip-tcolorbox',
      kind: 'snippet',
      group: '图表与结构',
      title: '重点提示框 (tcolorbox)',
      desc: '带标题栏的学术重点框',
      alias: '/提示',
      pkg: 'tcolorbox',
      keywords: ['提示', '提示框', 'box', 'tcolorbox', 'callout'],
      code: '\\begin{tcolorbox}[title=重点提示]\n  |$|\n\\end{tcolorbox}\n',
      wrapBefore: '\\begin{tcolorbox}[title=重点提示]\n  ',
      wrapAfter: '\n\\end{tcolorbox}\n'
    },
    {
      id: 'snip-lstlisting',
      kind: 'snippet',
      group: '图表与结构',
      title: '代码块 (lstlisting)',
      desc: '带边框与语法高亮的代码环境',
      alias: '/代码',
      pkg: 'listings',
      keywords: ['代码', '代码块', 'code', 'listing', 'lstlisting'],
      code: '\\begin{lstlisting}[language=Python, frame=single]\n|$|\n\\end{lstlisting}\n',
      wrapBefore: '\\begin{lstlisting}[language=Python, frame=single]\n',
      wrapAfter: '\n\\end{lstlisting}\n'
    },
    {
      id: 'snip-theorem',
      kind: 'snippet',
      group: '图表与结构',
      title: '定理与证明 (theorem/proof)',
      desc: '标准定理陈述与证明环境',
      alias: '/定理',
      pkg: 'amsthm',
      extraPreamble: '\\newtheorem{theorem}{定理}\n',
      keywords: ['定理', '证明', 'thm', 'theorem', 'proof'],
      code: '\\begin{theorem}\n  |$|\n\\end{theorem}\n\\begin{proof}\n  在此填写证明过程。\n\\end{proof}\n'
    },
    {
      id: 'snip-section',
      kind: 'snippet',
      group: '章节与中文',
      title: '一级标题 (\\section)',
      desc: '插入章节一级标题',
      alias: '/标题',
      keywords: ['标题', '一级', 'sec', 'section', 'h1'],
      code: '\\section{|$|}\n',
      wrapBefore: '\\section{',
      wrapAfter: '}\n'
    },
    {
      id: 'snip-subsection',
      kind: 'snippet',
      group: '章节与中文',
      title: '二级标题 (\\subsection)',
      desc: '插入小节二级标题',
      alias: '/二级',
      keywords: ['二级', '子标题', 'sub', 'subsection', 'h2'],
      code: '\\subsection{|$|}\n',
      wrapBefore: '\\subsection{',
      wrapAfter: '}\n'
    },
    {
      id: 'snip-cite',
      kind: 'snippet',
      group: '章节与中文',
      title: '文献引用 (\\cite)',
      desc: '引用 .bib 中的参考文献条目',
      alias: '/文献',
      keywords: ['文献', '引用', 'cite', 'ref'],
      code: '\\cite{|$|}',
      wrapBefore: '\\cite{',
      wrapAfter: '}'
    },
    {
      id: 'snip-gbt7714',
      kind: 'snippet',
      group: '章节与中文',
      title: '国标参考文献区 (gbt7714)',
      desc: '插入 GB/T 7714 顺序编码制参考文献区',
      alias: '/bib',
      pkg: 'gbt7714',
      keywords: ['bib', '参考文献', '国标', 'gbt7714'],
      code: '\\bibliographystyle{gbt7714-numerical}\n\\bibliography{|$|references}\n'
    },
    {
      id: 'snip-zh-heiti',
      kind: 'snippet',
      group: '章节与中文',
      title: '中文字体 (\\heiti / \\kaishu / \\songti)',
      desc: '切换黑体、楷体或宋体（支持选中文本包裹）',
      alias: '/字体',
      shortcut: 'Alt+Shift+H',
      keywords: ['字体', '黑体', '楷体', '宋体', 'font', 'heiti', 'kaishu', 'songti'],
      code: '{\\heiti |$|}',
      wrapBefore: '{\\heiti ',
      wrapAfter: '}'
    }
  ];

  // ---------------------------------------------------------------------------
  // Math & Symbol Popover Catalog (STIX Two Math)
  // ---------------------------------------------------------------------------

  var MATH_GREEK = [
    { glyph: 'α', tex: '\\alpha' },
    { glyph: 'β', tex: '\\beta' },
    { glyph: 'γ', tex: '\\gamma' },
    { glyph: 'δ', tex: '\\delta' },
    { glyph: 'ε', tex: '\\varepsilon' },
    { glyph: 'ζ', tex: '\\zeta' },
    { glyph: 'η', tex: '\\eta' },
    { glyph: 'θ', tex: '\\theta' },
    { glyph: 'λ', tex: '\\lambda' },
    { glyph: 'μ', tex: '\\mu' },
    { glyph: 'ξ', tex: '\\xi' },
    { glyph: 'π', tex: '\\pi' },
    { glyph: 'ρ', tex: '\\rho' },
    { glyph: 'σ', tex: '\\sigma' },
    { glyph: 'τ', tex: '\\tau' },
    { glyph: 'φ', tex: '\\varphi' },
    { glyph: 'χ', tex: '\\chi' },
    { glyph: 'ψ', tex: '\\psi' },
    { glyph: 'ω', tex: '\\omega' },
    { glyph: 'Γ', tex: '\\Gamma' },
    { glyph: 'Δ', tex: '\\Delta' },
    { glyph: 'Θ', tex: '\\Theta' },
    { glyph: 'Λ', tex: '\\Lambda' },
    { glyph: 'Π', tex: '\\Pi' },
    { glyph: 'Σ', tex: '\\Sigma' },
    { glyph: 'Φ', tex: '\\Phi' },
    { glyph: 'Ψ', tex: '\\Psi' },
    { glyph: 'Ω', tex: '\\Omega' }
  ];

  var MATH_OPS = [
    { glyph: '≤', tex: '\\le' },
    { glyph: '≥', tex: '\\ge' },
    { glyph: '≠', tex: '\\ne' },
    { glyph: '≈', tex: '\\approx' },
    { glyph: '≡', tex: '\\equiv' },
    { glyph: '∼', tex: '\\sim' },
    { glyph: '±', tex: '\\pm' },
    { glyph: '∓', tex: '\\mp' },
    { glyph: '×', tex: '\\times' },
    { glyph: '·', tex: '\\cdot' },
    { glyph: '÷', tex: '\\div' },
    { glyph: '∞', tex: '\\infty' },
    { glyph: '∂', tex: '\\partial' },
    { glyph: '∇', tex: '\\nabla' },
    { glyph: '∑', tex: '\\sum' },
    { glyph: '∏', tex: '\\prod' },
    { glyph: '∫', tex: '\\int' },
    { glyph: '∈', tex: '\\in' },
    { glyph: '∉', tex: '\\notin' },
    { glyph: '⊂', tex: '\\subset' },
    { glyph: '⊆', tex: '\\subseteq' },
    { glyph: '∪', tex: '\\cup' },
    { glyph: '∩', tex: '\\cap' },
    { glyph: '∀', tex: '\\forall' },
    { glyph: '∃', tex: '\\exists' },
    { glyph: '→', tex: '\\to' },
    { glyph: '⇒', tex: '\\Rightarrow' },
    { glyph: '⇔', tex: '\\Leftrightarrow' },
    { glyph: '⊥', tex: '\\perp' },
    { glyph: '∥', tex: '\\parallel' },
    { glyph: '∝', tex: '\\propto' }
  ];

  var MATH_STRUCTS = [
    {
      name: '分式',
      preview: '\\frac{a}{b}',
      empty: '\\frac{|$|}{}',
      wrapBefore: '\\frac{',
      wrapAfter: '}{|$|}'
    },
    {
      name: '根号',
      preview: '\\sqrt{x}',
      empty: '\\sqrt{|$|}',
      wrapBefore: '\\sqrt{',
      wrapAfter: '}'
    },
    {
      name: '上标',
      preview: 'x^{n}',
      empty: '^{|$|}',
      wrapBefore: '',
      wrapAfter: '^{|$|}'
    },
    {
      name: '下标',
      preview: 'x_{i}',
      empty: '_{|$|}',
      wrapBefore: '',
      wrapAfter: '_{|$|}'
    },
    {
      name: '求和',
      preview: '\\sum',
      empty: '\\sum_{i=1}^{n} |$|',
      wrapBefore: '\\sum_{i=1}^{n} ',
      wrapAfter: ''
    },
    {
      name: '积分',
      preview: '\\int',
      empty: '\\int_{a}^{b} |$|\\,dx',
      wrapBefore: '\\int_{a}^{b} ',
      wrapAfter: '\\,dx'
    },
    {
      name: '极限',
      preview: '\\lim',
      empty: '\\lim_{x \\to \\infty} |$|',
      wrapBefore: '\\lim_{x \\to \\infty} ',
      wrapAfter: ''
    },
    {
      name: '偏导',
      preview: '\\partial / \\partial x',
      empty: '\\frac{\\partial |$|}{\\partial x}',
      wrapBefore: '\\frac{\\partial ',
      wrapAfter: '}{\\partial x}'
    },
    {
      name: '矩阵',
      preview: 'bmatrix',
      pkg: 'amsmath',
      empty: '\\begin{bmatrix}\n  |$| & b \\\\\n  c & d\n\\end{bmatrix}',
      wrapBefore: '\\begin{bmatrix}\n  ',
      wrapAfter: ' & b \\\\\n  c & d\n\\end{bmatrix}'
    },
    {
      name: '对齐',
      preview: 'align',
      pkg: 'amsmath',
      empty: '\\begin{align}\n  |$| &= b \\\\\n  c &= d\n\\end{align}\n',
      wrapBefore: '\\begin{align}\n  ',
      wrapAfter: '\n\\end{align}\n'
    },
    {
      name: '分段',
      preview: 'cases',
      pkg: 'amsmath',
      empty: '\\begin{cases}\n  |$|, & x \\ge 0 \\\\\n  0, & x < 0\n\\end{cases}',
      wrapBefore: '\\begin{cases}\n  ',
      wrapAfter: ', & x \\ge 0 \\\\\n  0, & x < 0\n\\end{cases}'
    },
    {
      name: '向量',
      preview: '\\vec{x}',
      empty: '\\vec{|$|}',
      wrapBefore: '\\vec{',
      wrapAfter: '}'
    },
    {
      name: '粗体',
      preview: '\\mathbf{x}',
      empty: '\\mathbf{|$|}',
      wrapBefore: '\\mathbf{',
      wrapAfter: '}'
    },
    {
      name: '黑板粗体',
      preview: '\\mathbb{R}',
      pkg: 'amssymb',
      empty: '\\mathbb{|$|}',
      wrapBefore: '\\mathbb{',
      wrapAfter: '}'
    },
    {
      name: '行内公式',
      preview: '$...$',
      empty: '$|$|$',
      wrapBefore: '$',
      wrapAfter: '$'
    }
  ];

  // ---------------------------------------------------------------------------
  // Storage, Environment & Utility Helpers
  // ---------------------------------------------------------------------------

  var root = document.documentElement;

  function readLS(key) {
    try {
      return window.localStorage ? window.localStorage.getItem(key) : null;
    } catch (err) {
      return null;
    }
  }

  function writeLS(key, value) {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    } catch (err) {
      // Ignore storage failures in restricted contexts
    }
  }

  function detectPage(pathname) {
    var path = (pathname || '/').replace(/\/+$/, '') || '/';
    if (path === '/login' || path === '/login/legacy') {
      return 'login';
    }
    if (path === '/register') {
      return 'register';
    }
    if (/^\/project\/[a-f0-9]{24}(?:\/.*)?$/i.test(path)) {
      return 'editor';
    }
    if (/^\/project(?:\/(?:owned|shared|archived|trashed|untagged|tags(?:\/.*)?))?$/i.test(path)) {
      return 'dashboard';
    }
    return 'other';
  }

  function getCsrfToken() {
    var meta = document.querySelector('meta[name="ol-csrfToken"]');
    if (meta && meta.content) {
      return meta.content;
    }
    var input = document.querySelector('input[name="_csrf"]');
    return input && input.value ? input.value : '';
  }

  function getProjectId() {
    var meta = document.querySelector('meta[name="ol-project_id"]');
    if (meta && meta.content) {
      return meta.content;
    }
    var match = /^\/project\/([a-f0-9]{24})/i.exec(window.location.pathname || '');
    return match ? match[1] : '';
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function clampNumber(val, min, max, fallback) {
    var num = parseInt(val, 10);
    if (isNaN(num)) {
      return fallback;
    }
    return Math.max(min, Math.min(max, num));
  }

  // ---------------------------------------------------------------------------
  // CSP3-Safe DOM & SVG Builders (Zero inline event attributes)
  // ---------------------------------------------------------------------------

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        var val = attrs[key];
        if (val === undefined || val === null || val === false) {
          continue;
        }
        if (/^on/i.test(key)) {
          continue;
        }
        if (key === 'className') {
          node.className = val;
        } else if (key === 'textContent') {
          node.textContent = val;
        } else if (key === 'hidden') {
          node.hidden = Boolean(val);
        } else if (key === 'disabled') {
          node.disabled = Boolean(val);
        } else if (key === 'checked') {
          node.checked = Boolean(val);
        } else if (key === 'value') {
          node.value = String(val);
        } else if (val === true) {
          node.setAttribute(key, '');
        } else {
          node.setAttribute(key, String(val));
        }
      }
    }
    if (children) {
      for (var j = 0; j < children.length; j++) {
        var child = children[j];
        if (child === null || child === undefined || child === false) {
          continue;
        }
        if (typeof child === 'string') {
          node.appendChild(document.createTextNode(child));
        } else {
          node.appendChild(child);
        }
      }
    }
    return node;
  }

  function svgEl(viewBox, className, width, height, innerMarkup) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    if (className) {
      svg.setAttribute('class', className);
    }
    if (width) {
      svg.setAttribute('width', String(width));
    }
    if (height) {
      svg.setAttribute('height', String(height));
    }
    svg.innerHTML = innerMarkup;
    return svg;
  }

  function buildBrandMarkSvg() {
    // Unboxed architectural stroke nib / folio mark (18x18)
    return svgEl(
      '0 0 24 24',
      'studio-brand-mark',
      18,
      18,
      '<path d="M12 3.2L19 14.2L12 20.8L5 14.2L12 3.2Z" fill="none" stroke="var(--st-accent, #145C50)" stroke-width="1.7" stroke-linejoin="round"/>' +
        '<line x1="12" y1="3.4" x2="12" y2="12.6" stroke="var(--st-accent, #145C50)" stroke-width="1.6" stroke-linecap="round"/>' +
        '<circle cx="12" cy="13.8" r="1.4" fill="var(--st-accent, #145C50)"/>'
    );
  }

  function buildChevronSvg() {
    return svgEl(
      '0 0 16 16',
      'studio-chevron',
      12,
      12,
      '<path d="M4.2 6.2L8 10L11.8 6.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
    );
  }

  // ---------------------------------------------------------------------------
  // Unified Theme, Typography, PDF Filter, Spellcheck & Focus State Controller
  // ---------------------------------------------------------------------------

  function getTheme() {
    var current = root.dataset.studioTheme || readLS(STORAGE_KEYS.theme);
    return current && VALID_THEMES[current] ? current : 'fresh';
  }

  function getThemeLabel(themeId) {
    for (var i = 0; i < THEMES.length; i++) {
      if (THEMES[i].id === themeId) {
        return THEMES[i].label;
      }
    }
    return '清新绿';
  }

  function getPdfFilter() {
    var current = root.dataset.studioPdfFilter || readLS(STORAGE_KEYS.pdfFilter);
    return current && VALID_PDF_FILTERS[current] ? current : (getTheme() === 'obsidian' ? 'dark' : 'normal');
  }

  function getEditorFont() {
    var current = root.dataset.studioEditorFont || readLS(STORAGE_KEYS.editorFont);
    return current && VALID_EDITOR_FONTS[current] ? current : 'code';
  }

  function getEditorSize() {
    return clampNumber(root.dataset.studioEditorSize || readLS(STORAGE_KEYS.editorSize), 13, 18, 14);
  }

  function getEditorLh() {
    var current = root.dataset.studioEditorLh || readLS(STORAGE_KEYS.editorLh);
    return current && VALID_EDITOR_LHS[current] ? current : '1.65';
  }

  function getHideSpellcheck() {
    return root.dataset.studioHideSpellcheck !== 'false';
  }

  function getMathPreview() {
    return root.dataset.studioMathPreview !== 'false';
  }

  function getFocusMode() {
    return root.dataset.studioFocus === 'true';
  }

  function syncBodyThemeAttr(themeId) {
    if (!document.body) {
      return;
    }
    var target = themeId === 'obsidian' ? 'default' : 'light';
    if (document.body.getAttribute('data-theme') !== target) {
      document.body.setAttribute('data-theme', target);
    }
  }

  function syncAllControls() {
    var themeId = getTheme();
    var pdfFilter = getPdfFilter();
    var editorFont = getEditorFont();
    var editorSize = getEditorSize();
    var editorLh = getEditorLh();
    var hideSpell = getHideSpellcheck();
    var focused = getFocusMode();

    // Navbar quiet theme trigger & menu items
    var triggerLabel = document.querySelector('#studio-theme-trigger .studio-theme-trigger-label');
    if (triggerLabel) {
      triggerLabel.textContent = '外观 · ' + getThemeLabel(themeId);
    }
    var menuItems = document.querySelectorAll('#studio-theme-popover .studio-theme-item');
    for (var i = 0; i < menuItems.length; i++) {
      var active = menuItems[i].getAttribute('data-theme-id') === themeId;
      menuItems[i].setAttribute('aria-checked', active ? 'true' : 'false');
    }

    // Editor prefs popover controls
    var segOpts = document.querySelectorAll('#studio-prefs-popover .studio-seg-opt');
    for (var j = 0; j < segOpts.length; j++) {
      var opt = segOpts[j];
      var pref = opt.getAttribute('data-pref');
      var val = opt.getAttribute('data-val');
      var isChecked = false;
      if (pref === 'theme') isChecked = val === themeId;
      else if (pref === 'editorFont') isChecked = val === editorFont;
      else if (pref === 'editorLh') isChecked = val === editorLh;
      else if (pref === 'pdfFilter') isChecked = val === pdfFilter;
      opt.setAttribute('aria-checked', isChecked ? 'true' : 'false');
      opt.setAttribute('tabindex', isChecked ? '0' : '-1');
    }

    var sizeValEl = document.getElementById('studio-size-val');
    if (sizeValEl) {
      sizeValEl.textContent = editorSize + 'px';
    }
    var decBtn = document.querySelector('#studio-prefs-popover .studio-step-btn[data-step="-1"]');
    var incBtn = document.querySelector('#studio-prefs-popover .studio-step-btn[data-step="1"]');
    if (decBtn) decBtn.disabled = editorSize <= 13;
    if (incBtn) incBtn.disabled = editorSize >= 18;

    var spellSwitch = document.getElementById('studio-spellcheck-switch');
    if (spellSwitch) {
      spellSwitch.setAttribute('aria-checked', hideSpell ? 'true' : 'false');
    }

    var mathPrevSwitch = document.getElementById('studio-math-preview-switch');
    if (mathPrevSwitch) {
      mathPrevSwitch.setAttribute('aria-checked', getMathPreview() ? 'true' : 'false');
    }

    var focusBtn = document.getElementById('studio-focus-toggle');
    if (focusBtn) {
      focusBtn.setAttribute('aria-pressed', focused ? 'true' : 'false');
      focusBtn.classList.toggle('is-active', focused);
    }
  }

  function setPdfFilter(filterId, isManual) {
    var safe = VALID_PDF_FILTERS[filterId] ? filterId : 'normal';
    root.dataset.studioPdfFilter = safe;
    writeLS(STORAGE_KEYS.pdfFilter, safe);
    if (isManual) {
      writeLS(STORAGE_KEYS.pdfFilterManual, 'true');
    }
    syncAllControls();
  }

  function setTheme(themeId, options) {
    var opts = options || {};
    var safe = VALID_THEMES[themeId] ? themeId : 'fresh';
    root.dataset.studioTheme = safe;
    if (!opts.skipStorage) {
      writeLS(STORAGE_KEYS.theme, safe);
    }
    syncBodyThemeAttr(safe);
    if (!opts.skipPdfSync && readLS(STORAGE_KEYS.pdfFilterManual) !== 'true') {
      setPdfFilter(safe === 'obsidian' ? 'dark' : 'normal', false);
    } else {
      syncAllControls();
    }
  }

  function setEditorFont(fontId) {
    var safe = VALID_EDITOR_FONTS[fontId] ? fontId : 'code';
    root.dataset.studioEditorFont = safe;
    writeLS(STORAGE_KEYS.editorFont, safe);
    syncAllControls();
  }

  function setEditorSize(sizeNum) {
    var clamped = clampNumber(sizeNum, 13, 18, 14);
    root.dataset.studioEditorSize = String(clamped);
    writeLS(STORAGE_KEYS.editorSize, String(clamped));
    syncAllControls();
  }

  function setEditorLh(lhId) {
    var safe = VALID_EDITOR_LHS[lhId] ? lhId : '1.65';
    root.dataset.studioEditorLh = safe;
    writeLS(STORAGE_KEYS.editorLh, safe);
    syncAllControls();
  }

  function setHideSpellcheck(hide) {
    var next = Boolean(hide);
    root.dataset.studioHideSpellcheck = next ? 'true' : 'false';
    writeLS(STORAGE_KEYS.hideSpellcheck, next ? 'true' : 'false');
    syncAllControls();
  }

  function setMathPreview(enabled) {
    var next = Boolean(enabled);
    root.dataset.studioMathPreview = next ? 'true' : 'false';
    writeLS(STORAGE_KEYS.mathPreview, next ? 'true' : 'false');
    if (!next) {
      hideMathPreview();
    }
    syncAllControls();
  }

  function setFocusMode(enabled) {
    var next = Boolean(enabled);
    root.dataset.studioFocus = next ? 'true' : 'false';
    writeLS(STORAGE_KEYS.focusMode, next ? 'true' : 'false');
    syncAllControls();
  }

  function bindRadioGroupKeys(container, selector, onSelect) {
    container.addEventListener('keydown', function (event) {
      var key = event.key;
      if (key !== 'ArrowRight' && key !== 'ArrowDown' && key !== 'ArrowLeft' && key !== 'ArrowUp' && key !== 'Home' && key !== 'End') {
        return;
      }
      var items = Array.prototype.slice.call(container.querySelectorAll(selector));
      if (!items.length) {
        return;
      }
      var idx = items.indexOf(document.activeElement);
      if (idx < 0) {
        idx = 0;
      }
      if (key === 'ArrowRight' || key === 'ArrowDown') {
        idx = (idx + 1) % items.length;
      } else if (key === 'ArrowLeft' || key === 'ArrowUp') {
        idx = (idx - 1 + items.length) % items.length;
      } else if (key === 'Home') {
        idx = 0;
      } else if (key === 'End') {
        idx = items.length - 1;
      }
      event.preventDefault();
      var target = items[idx];
      target.focus();
      onSelect(target);
    });
  }

  // ---------------------------------------------------------------------------
  // Shared Navbar: Brand Mark + Quiet Theme Menu (/login, /register, /project)
  // ---------------------------------------------------------------------------

  var themeMenuGlobalBound = false;

  function setThemePopoverOpen(open) {
    var trigger = document.getElementById('studio-theme-trigger');
    var popover = document.getElementById('studio-theme-popover');
    if (!trigger || !popover) {
      return;
    }
    var next = Boolean(open);
    popover.hidden = !next;
    trigger.setAttribute('aria-expanded', next ? 'true' : 'false');
  }

  function createThemeMenu() {
    var activeTheme = getTheme();

    var trigger = el(
      'button',
      {
        type: 'button',
        id: 'studio-theme-trigger',
        className: 'studio-theme-trigger',
        'aria-haspopup': 'menu',
        'aria-expanded': 'false',
        'aria-controls': 'studio-theme-popover'
      },
      [
        el('span', {
          className: 'studio-theme-trigger-label',
          textContent: '外观 · ' + getThemeLabel(activeTheme)
        }),
        buildChevronSvg()
      ]
    );

    var popover = el('div', {
      id: 'studio-theme-popover',
      className: 'studio-theme-popover',
      role: 'menu',
      'aria-label': '界面主题',
      hidden: true
    });

    for (var i = 0; i < THEMES.length; i++) {
      (function (themeInfo) {
        var isChecked = themeInfo.id === activeTheme;
        var item = el(
          'button',
          {
            type: 'button',
            role: 'menuitemradio',
            className: 'studio-theme-item',
            'data-theme-id': themeInfo.id,
            'aria-checked': isChecked ? 'true' : 'false'
          },
          [
            el('span', { className: 'studio-theme-dot', 'aria-hidden': 'true' }),
            el('span', { className: 'studio-theme-item-name', textContent: themeInfo.label }),
            el('span', { className: 'studio-theme-check', 'aria-hidden': 'true', textContent: '✓' })
          ]
        );
        item.addEventListener('click', function () {
          setTheme(themeInfo.id);
          setThemePopoverOpen(false);
          trigger.focus();
        });
        popover.appendChild(item);
      })(THEMES[i]);
    }

    trigger.addEventListener('click', function (event) {
      event.stopPropagation();
      var currentlyOpen = !popover.hidden;
      setThemePopoverOpen(!currentlyOpen);
    });

    if (!themeMenuGlobalBound) {
      themeMenuGlobalBound = true;
      document.addEventListener('click', function (event) {
        var menu = document.getElementById('studio-theme-menu');
        if (menu && !menu.contains(event.target)) {
          setThemePopoverOpen(false);
        }
      });
      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          var pop = document.getElementById('studio-theme-popover');
          if (pop && !pop.hidden) {
            setThemePopoverOpen(false);
            var btn = document.getElementById('studio-theme-trigger');
            if (btn) btn.focus();
          }
        }
      });
    }

    return el('div', { id: 'studio-theme-menu', className: 'studio-theme-menu' }, [
      trigger,
      popover
    ]);
  }

  function enhanceNavbar() {
    var brand = document.querySelector('nav.navbar a.navbar-brand');
    if (brand && !brand.querySelector('.studio-brand-mark')) {
      var titleEl = brand.querySelector('.navbar-title');
      var mark = buildBrandMarkSvg();
      if (titleEl) {
        brand.insertBefore(mark, titleEl);
      } else {
        brand.insertBefore(mark, brand.firstChild);
      }
    }

    var navContainer = document.querySelector('nav.navbar .navbar-container');
    if (navContainer && !document.getElementById('studio-theme-menu')) {
      var menu = createThemeMenu();
      var collapse = navContainer.querySelector('#navbar-main-collapse');
      if (collapse) {
        navContainer.insertBefore(menu, collapse);
      } else {
        navContainer.appendChild(menu);
      }
    }
  }

  function installBodyThemeGuard() {
    if (!document.body || typeof MutationObserver !== 'function') {
      return;
    }
    syncBodyThemeAttr(getTheme());
    var guard = new MutationObserver(function () {
      syncBodyThemeAttr(getTheme());
    });
    guard.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-theme']
    });
  }

  function installStorageSync() {
    window.addEventListener('storage', function (event) {
      if (!event || !event.key) {
        return;
      }
      if (event.key === STORAGE_KEYS.theme && event.newValue && VALID_THEMES[event.newValue]) {
        setTheme(event.newValue, { skipStorage: true });
      } else if (event.key === STORAGE_KEYS.pdfFilter && event.newValue && VALID_PDF_FILTERS[event.newValue]) {
        root.dataset.studioPdfFilter = event.newValue;
        syncAllControls();
      } else if (event.key === STORAGE_KEYS.editorFont && event.newValue && VALID_EDITOR_FONTS[event.newValue]) {
        root.dataset.studioEditorFont = event.newValue;
        syncAllControls();
      } else if (event.key === STORAGE_KEYS.editorSize && event.newValue) {
        root.dataset.studioEditorSize = String(clampNumber(event.newValue, 13, 18, 14));
        syncAllControls();
      } else if (event.key === STORAGE_KEYS.editorLh && event.newValue && VALID_EDITOR_LHS[event.newValue]) {
        root.dataset.studioEditorLh = event.newValue;
        syncAllControls();
      } else if (event.key === STORAGE_KEYS.hideSpellcheck && event.newValue) {
        root.dataset.studioHideSpellcheck = event.newValue === 'false' ? 'false' : 'true';
        syncAllControls();
      } else if (event.key === STORAGE_KEYS.mathPreview && event.newValue) {
        root.dataset.studioMathPreview = event.newValue === 'false' ? 'false' : 'true';
        if (root.dataset.studioMathPreview === 'false') {
          hideMathPreview();
        }
        syncAllControls();
      } else if (event.key === STORAGE_KEYS.focusMode && root.dataset.studioPage === 'editor') {
        root.dataset.studioFocus = event.newValue === 'true' ? 'true' : 'false';
        syncAllControls();
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Pure-JS Uncompressed (STORE) ZIP Builder with IEEE 802.3 CRC32
  // ---------------------------------------------------------------------------

  var CRC32_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var c = i;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function computeCrc32(bytes) {
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function encodeUtf8(text) {
    if (typeof TextEncoder === 'function') {
      return new TextEncoder().encode(text);
    }
    var utf8 = unescape(encodeURIComponent(text));
    var out = new Uint8Array(utf8.length);
    for (var i = 0; i < utf8.length; i++) {
      out[i] = utf8.charCodeAt(i);
    }
    return out;
  }

  function buildStoreZip(files) {
    var dosTime = 0x0000;
    var dosDate = 0x5c21;
    var utf8Flag = 0x0800;

    var entries = [];
    var localSizeTotal = 0;
    var centralSizeTotal = 0;

    for (var i = 0; i < files.length; i++) {
      var nameBytes = encodeUtf8(files[i].name);
      var dataBytes = encodeUtf8(files[i].content);
      var crc = computeCrc32(dataBytes);
      var offset = localSizeTotal;
      entries.push({
        nameBytes: nameBytes,
        dataBytes: dataBytes,
        crc: crc,
        offset: offset
      });
      localSizeTotal += 30 + nameBytes.length + dataBytes.length;
      centralSizeTotal += 46 + nameBytes.length;
    }

    var totalBytes = localSizeTotal + centralSizeTotal + 22;
    var buffer = new ArrayBuffer(totalBytes);
    var view = new DataView(buffer);
    var out = new Uint8Array(buffer);
    var pos = 0;

    for (var j = 0; j < entries.length; j++) {
      var e = entries[j];
      view.setUint32(pos, 0x04034b50, true); pos += 4;
      view.setUint16(pos, 20, true); pos += 2;
      view.setUint16(pos, utf8Flag, true); pos += 2;
      view.setUint16(pos, 0, true); pos += 2;
      view.setUint16(pos, dosTime, true); pos += 2;
      view.setUint16(pos, dosDate, true); pos += 2;
      view.setUint32(pos, e.crc, true); pos += 4;
      view.setUint32(pos, e.dataBytes.length, true); pos += 4;
      view.setUint32(pos, e.dataBytes.length, true); pos += 4;
      view.setUint16(pos, e.nameBytes.length, true); pos += 2;
      view.setUint16(pos, 0, true); pos += 2;
      out.set(e.nameBytes, pos); pos += e.nameBytes.length;
      out.set(e.dataBytes, pos); pos += e.dataBytes.length;
    }

    var centralStart = pos;
    for (var k = 0; k < entries.length; k++) {
      var c = entries[k];
      view.setUint32(pos, 0x02014b50, true); pos += 4;
      view.setUint16(pos, 20, true); pos += 2;
      view.setUint16(pos, 20, true); pos += 2;
      view.setUint16(pos, utf8Flag, true); pos += 2;
      view.setUint16(pos, 0, true); pos += 2;
      view.setUint16(pos, dosTime, true); pos += 2;
      view.setUint16(pos, dosDate, true); pos += 2;
      view.setUint32(pos, c.crc, true); pos += 4;
      view.setUint32(pos, c.dataBytes.length, true); pos += 4;
      view.setUint32(pos, c.dataBytes.length, true); pos += 4;
      view.setUint16(pos, c.nameBytes.length, true); pos += 2;
      view.setUint16(pos, 0, true); pos += 2;
      view.setUint16(pos, 0, true); pos += 2;
      view.setUint16(pos, 0, true); pos += 2;
      view.setUint16(pos, 0, true); pos += 2;
      view.setUint32(pos, 0, true); pos += 4;
      view.setUint32(pos, c.offset, true); pos += 4;
      out.set(c.nameBytes, pos); pos += c.nameBytes.length;
    }

    view.setUint32(pos, 0x06054b50, true); pos += 4;
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint16(pos, 0, true); pos += 2;
    view.setUint16(pos, entries.length, true); pos += 2;
    view.setUint16(pos, entries.length, true); pos += 2;
    view.setUint32(pos, centralSizeTotal, true); pos += 4;
    view.setUint32(pos, centralStart, true); pos += 4;
    view.setUint16(pos, 0, true);

    return new Blob([out], { type: 'application/zip' });
  }

  // ---------------------------------------------------------------------------
  // Page A: Editorial Letterpress Login (/login)
  // ---------------------------------------------------------------------------

  function initLoginPage() {
    enhanceNavbar();

    var main = document.getElementById('main-content');
    if (!main || main.querySelector('.studio-login-stage')) {
      return;
    }

    var nativeCard = main.querySelector('.card');
    var nativeContainer = main.querySelector(':scope > .container') || main.querySelector('.container');

    var specRows = [
      {
        term: '排版引擎',
        desc: 'XeLaTeX 与 LuaLaTeX，预置 ctex、amsmath、booktabs、gbt7714'
      },
      {
        term: '辅助编辑',
        desc: '斜杠命令插入、可视化三线表、数学符号速查与实时字数'
      },
      {
        term: '本地环境',
        desc: '纯离线容器运行，文稿与字体本地留存，支持 PDF 护眼视图'
      }
    ];

    var dlChildren = [];
    for (var i = 0; i < specRows.length; i++) {
      dlChildren.push(
        el('div', { className: 'studio-spec-row' }, [
          el('dt', { className: 'studio-spec-term', textContent: specRows[i].term }),
          el('dd', { className: 'studio-spec-desc', textContent: specRows[i].desc })
        ])
      );
    }

    var editorial = el('section', { className: 'studio-login-editorial' }, [
      el('h1', {
        className: 'studio-login-title',
        textContent: '本地中文学术写作与排版'
      }),
      el('p', {
        className: 'studio-login-subtitle',
        textContent: '内置 XeLaTeX 与中文学术宏包，在浏览器中编写论文、公式与国标文献，离线实时编译 PDF。'
      }),
      el('dl', { className: 'studio-login-spec' }, dlChildren)
    ]);

    var divider = el('div', { className: 'studio-login-divider', 'aria-hidden': 'true' });
    var dock = el('div', { className: 'studio-login-dock' });

    var stage = el('div', { className: 'studio-login-stage' }, [
      editorial,
      divider,
      dock
    ]);

    main.insertBefore(stage, main.firstChild);

    if (nativeCard) {
      dock.appendChild(nativeCard);
      if (nativeContainer && !nativeContainer.contains(nativeCard)) {
        nativeContainer.classList.add('studio-native-shell-empty');
        nativeContainer.hidden = true;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Page B: Dense iA-Writer / Linear Project Dashboard (/project)
  // ---------------------------------------------------------------------------

  var templateCreating = false;

  function isHiddenDashboardRoute() {
    return /^\/project\/(?:trashed|archived)(?:\/|$)/i.test(window.location.pathname || '');
  }

  function createTemplateStrip() {
    var statusEl = el('span', {
      id: 'studio-tpl-status',
      className: 'studio-tpl-status',
      role: 'status',
      'aria-live': 'polite',
      textContent: '自动配置 XeLaTeX'
    });

    var strip = el('div', { className: 'studio-tpl-strip' });

    function setItemsBusy(activeItem) {
      var items = strip.querySelectorAll('.studio-tpl-item');
      for (var i = 0; i < items.length; i++) {
        items[i].disabled = Boolean(activeItem);
        items[i].classList.toggle('is-loading', items[i] === activeItem);
      }
    }

    async function handleCreateTemplate(tpl, itemBtn) {
      if (templateCreating) {
        return;
      }
      var csrf = getCsrfToken();
      if (!csrf) {
        statusEl.classList.add('is-error');
        statusEl.textContent = '未能获取安全令牌，请刷新页面后重试。';
        return;
      }

      templateCreating = true;
      setItemsBusy(itemBtn);
      statusEl.classList.remove('is-error');
      statusEl.textContent = '正在创建「' + tpl.name + '」并配置 XeLaTeX…';

      try {
        var zipBlob = buildStoreZip(tpl.files);
        var formData = new FormData();
        formData.append('name', tpl.zipName);
        formData.append('qqfile', zipBlob, tpl.zipName);

        var uploadRes = await fetch('/project/new/upload', {
          method: 'POST',
          headers: { 'X-CSRF-TOKEN': csrf },
          credentials: 'same-origin',
          body: formData
        });

        var uploadJson = null;
        try {
          uploadJson = await uploadRes.json();
        } catch (parseErr) {
          uploadJson = null;
        }

        if (!uploadRes.ok || !uploadJson || !uploadJson.success || !uploadJson.project_id) {
          throw new Error(uploadJson && uploadJson.error ? String(uploadJson.error) : ('HTTP ' + uploadRes.status));
        }

        var projectId = String(uploadJson.project_id);

        // Configure both XeLaTeX compiler and disable English Hunspell squiggles natively
        var settingsRes = await fetch('/project/' + encodeURIComponent(projectId) + '/settings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': csrf
          },
          credentials: 'same-origin',
          body: JSON.stringify({
            compiler: 'xelatex',
            spellCheckLanguage: ''
          })
        });

        statusEl.textContent = settingsRes.ok
          ? '已配置 XeLaTeX，正在打开编辑器…'
          : '项目已创建，正在打开编辑器…';

        window.location.assign('/project/' + encodeURIComponent(projectId));
      } catch (err) {
        templateCreating = false;
        setItemsBusy(null);
        statusEl.classList.add('is-error');
        statusEl.textContent = '创建文稿失败，请稍后重试。';
      }
    }

    for (var j = 0; j < TEMPLATES.length; j++) {
      (function (tpl) {
        var btn = el(
          'button',
          {
            type: 'button',
            className: 'studio-tpl-item',
            'data-template-id': tpl.id
          },
          [
            el('span', { className: 'studio-tpl-item-top' }, [
              el('span', { className: 'studio-tpl-name', textContent: tpl.name }),
              el('span', { className: 'studio-tpl-plus', 'aria-hidden': 'true', textContent: '+' })
            ]),
            el('span', { className: 'studio-tpl-desc', textContent: tpl.desc })
          ]
        );
        btn.addEventListener('click', function () {
          handleCreateTemplate(tpl, btn);
        });
        strip.appendChild(btn);
      })(TEMPLATES[j]);
    }

    return el(
      'section',
      {
        id: 'studio-template-strip',
        className: 'studio-template-strip',
        'aria-label': '新建中文文稿',
        hidden: isHiddenDashboardRoute()
      },
      [
        el('div', { className: 'studio-tpl-header' }, [
          el('h2', { className: 'studio-tpl-heading', textContent: '新建中文文稿' }),
          statusEl
        ]),
        strip
      ]
    );
  }

  function initDashboardPage() {
    var scheduled = false;

    function ensureDashboardUI() {
      scheduled = false;
      enhanceNavbar();

      var mainEl = document.querySelector('.project-ds-nav-main > main');
      if (!mainEl) {
        return;
      }
      var headerRow = mainEl.querySelector('.project-list-header-row');
      if (!headerRow) {
        return;
      }

      var stripSection = document.getElementById('studio-template-strip');
      var shouldHide = isHiddenDashboardRoute();

      if (!stripSection) {
        stripSection = createTemplateStrip();
        headerRow.insertAdjacentElement('afterend', stripSection);
      } else {
        if (stripSection.parentElement !== mainEl || stripSection.previousElementSibling !== headerRow) {
          headerRow.insertAdjacentElement('afterend', stripSection);
        }
        stripSection.hidden = shouldHide;
      }
    }

    function scheduleEnsure() {
      if (scheduled) {
        return;
      }
      scheduled = true;
      window.requestAnimationFrame(ensureDashboardUI);
    }

    ensureDashboardUI();

    var observeTarget = document.getElementById('project-list-root') || document.body;
    if (observeTarget && typeof MutationObserver === 'function') {
      var observer = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var target = mutations[i].target;
          if (target && target.closest && target.closest('#studio-template-strip, #studio-theme-menu')) {
            continue;
          }
          scheduleEnsure();
          break;
        }
      });
      observer.observe(observeTarget, { childList: true, subtree: true });
    }

    window.addEventListener('popstate', scheduleEnsure);
    document.addEventListener('click', function (event) {
      var link = event.target && event.target.closest
        ? event.target.closest('.project-list-sidebar-wrapper-react a, .project-list-sidebar-wrapper-react button')
        : null;
      if (link) {
        setTimeout(scheduleEnsure, 60);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Page C: CodeMirror 6 Core Editing Primitives
  // ---------------------------------------------------------------------------

  function getCmView() {
    var content = document.querySelector('#ide-redesign-panel-source-editor .cm-content') ||
      document.querySelector('.cm-content');
    if (content && content.cmView && content.cmView.view && typeof content.cmView.view.dispatch === 'function') {
      return content.cmView.view;
    }
    return null;
  }

  function stripLatexComments(source) {
    return source.replace(/(^|[^\\])%[^\n]*/g, '$1');
  }

  function hasPackageInDoc(docText, pkgName) {
    var clean = stripLatexComments(docText);
    var re = new RegExp('\\\\usepackage(?:\\[[^\\]]*\\])?\\{[^}]*\\b' + escapeRegExp(pkgName) + '\\b[^}]*\\}');
    return re.test(clean);
  }

  function findBeginDocumentOffset(docText) {
    var lines = docText.split('\n');
    var offset = 0;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var codePart = line.replace(/(^|[^\\])%.*/, '$1');
      var idx = codePart.indexOf('\\begin{document}');
      if (idx >= 0) {
        return offset + idx;
      }
      offset += line.length + 1;
    }
    return -1;
  }

  var CJK_CHAR_RE = /[\u4e00-\u9fff\u3400-\u4dbf]/;
  var CJK_DOC_CLASS_RE = /\\documentclass(?:\[[^\]]*\])?\{[^}]*\b(?:ctexart|ctexrep|ctexbook|ctexbeamer)\b[^}]*\}/;
  var CJK_PACKAGE_RE = /\\(?:usepackage|RequirePackage)(?:\[[^\]]*\])?\{[^}]*\b(?:ctex|xeCJK|CJK|CJKutf8|luatexja|luatexja-fontspec|zhnumber)\b[^}]*\}/;
  var CJK_FONT_SETUP_RE = /\\(?:setCJKmainfont|XeTeXintercharclass|XeTeXcharclass)\b/;

  function hasChinesePreambleSupport(docText) {
    if (!docText) {
      return false;
    }
    var beginPos = findBeginDocumentOffset(docText);
    var preamble = beginPos >= 0 ? docText.slice(0, beginPos) : docText;
    var cleanPreamble = stripLatexComments(preamble);
    return (
      CJK_DOC_CLASS_RE.test(cleanPreamble) ||
      CJK_PACKAGE_RE.test(cleanPreamble) ||
      CJK_FONT_SETUP_RE.test(cleanPreamble)
    );
  }

  function docLacksChinesePreamble(docText) {
    if (!docText) {
      return false;
    }
    var beginPos = findBeginDocumentOffset(docText);
    if (beginPos < 0) {
      return false;
    }
    var cleanPreamble = stripLatexComments(docText.slice(0, beginPos));
    if (!/\\documentclass\b/.test(cleanPreamble)) {
      return false;
    }
    return !hasChinesePreambleSupport(docText);
  }

  function detectMissingChinesePreamble(docText) {
    if (!docLacksChinesePreamble(docText)) {
      return false;
    }
    var cleanAll = stripLatexComments(docText);
    return CJK_CHAR_RE.test(cleanAll);
  }

  function ensureChinesePreambleInEditor(viewArg) {
    var view = viewArg || getCmView();
    if (!view) {
      return { inserted: false, reason: 'no-editor' };
    }
    var docText = view.state.doc.toString();
    if (!docLacksChinesePreamble(docText)) {
      return { inserted: false, alreadyPresent: true };
    }
    var insertPos = findBeginDocumentOffset(docText);
    if (insertPos < 0) {
      return { inserted: false, reason: 'no-preamble' };
    }
    var needsLeadingNewline = insertPos > 0 && docText.charAt(insertPos - 1) !== '\n';
    var insertion = (needsLeadingNewline ? '\n' : '') + '\\usepackage[UTF8]{ctex}\n';
    view.dispatch({
      changes: { from: insertPos, to: insertPos, insert: insertion },
      userEvent: 'input.studio-fix'
    });
    return { inserted: true };
  }

  function ensureProjectXeLaTeXSettingsSilent() {
    var projectId = getProjectId();
    var csrf = getCsrfToken();
    if (!projectId || !csrf) {
      return;
    }
    fetch('/project/' + encodeURIComponent(projectId) + '/settings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': csrf
      },
      credentials: 'same-origin',
      body: JSON.stringify({
        compiler: 'xelatex',
        spellCheckLanguage: ''
      })
    }).catch(function () {
      // Ignore silent background settings failure
    });
  }

  function addPackageToPreamble(pkgName, extraSnippet) {
    var view = getCmView();
    if (!view) {
      return { ok: false, reason: 'no-editor' };
    }
    var docText = view.state.doc.toString();
    if (hasPackageInDoc(docText, pkgName)) {
      return { ok: true, alreadyPresent: true };
    }
    var insertPos = findBeginDocumentOffset(docText);
    if (insertPos < 0) {
      return { ok: false, reason: 'no-preamble' };
    }

    var insertion = '\\usepackage{' + pkgName + '}\n';
    if (extraSnippet && docText.indexOf(extraSnippet.trim()) < 0) {
      insertion += extraSnippet;
    }

    view.dispatch({
      changes: { from: insertPos, to: insertPos, insert: insertion },
      userEvent: 'input.studio-package'
    });
    view.focus();
    return { ok: true, alreadyPresent: false };
  }

  function jumpToEditorLine(lineNum) {
    var view = getCmView();
    if (!view || !lineNum || lineNum < 1) {
      return false;
    }
    var doc = view.state.doc;
    var clamped = Math.max(1, Math.min(lineNum, doc.lines));
    var line = doc.line(clamped);
    var scrollEffect =
      view.constructor && typeof view.constructor.scrollIntoView === 'function'
        ? view.constructor.scrollIntoView(line.from, { y: 'center' })
        : null;
    if (scrollEffect) {
      view.dispatch({
        selection: { anchor: line.from },
        effects: scrollEffect
      });
    } else {
      view.dispatch({
        selection: { anchor: line.from },
        scrollIntoView: true
      });
    }
    view.focus();
    return true;
  }

  function insertCodeIntoEditor(rawCode, options) {
    var opts = options || {};
    var view = getCmView();
    var marker = '|$|';

    if (!view) {
      return false;
    }

    var sel = view.state.selection.main;
    var replaceFrom = opts.replaceRange ? opts.replaceRange.from : sel.from;
    var replaceTo = opts.replaceRange ? opts.replaceRange.to : sel.to;
    var docLen = view.state.doc.length;
    replaceFrom = Math.max(0, Math.min(replaceFrom, docLen));
    replaceTo = Math.max(replaceFrom, Math.min(replaceTo, docLen));

    var selectedText = (!opts.replaceRange && replaceFrom !== replaceTo)
      ? view.state.doc.sliceString(replaceFrom, replaceTo)
      : '';

    var finalTemplate = rawCode;
    if (selectedText && (opts.wrapBefore !== undefined || opts.wrapAfter !== undefined)) {
      finalTemplate = (opts.wrapBefore || '') + selectedText + (opts.wrapAfter || '');
    }

    var markerIdx = finalTemplate.indexOf(marker);
    var cleanCode = markerIdx >= 0 ? finalTemplate.replace(marker, '') : finalTemplate;
    var anchor = markerIdx >= 0 ? replaceFrom + markerIdx : replaceFrom + cleanCode.length;

    var changes = [{ from: replaceFrom, to: replaceTo, insert: cleanCode }];

    // Optional atomic preamble injection (supports single package or multiple preamble lines)
    var preambleAdditions = '';
    var docTextForPreamble = (opts.autoAddPkg || (opts.autoAddPreambleLines && opts.autoAddPreambleLines.length))
      ? view.state.doc.toString()
      : '';
    var preamblePos = docTextForPreamble ? findBeginDocumentOffset(docTextForPreamble) : -1;

    if (preamblePos >= 0 && preamblePos <= replaceFrom) {
      if (opts.autoAddPkg && !hasPackageInDoc(docTextForPreamble, opts.autoAddPkg)) {
        preambleAdditions += '\\usepackage{' + opts.autoAddPkg + '}\n';
      }
      if (opts.autoAddPreambleLines && opts.autoAddPreambleLines.length) {
        for (var p = 0; p < opts.autoAddPreambleLines.length; p++) {
          var entryLine = opts.autoAddPreambleLines[p];
          if (entryLine && entryLine.line) {
            if (entryLine.pkg && hasPackageInDoc(docTextForPreamble, entryLine.pkg)) {
              continue;
            }
            if (entryLine.isCtex && hasChinesePreambleSupport(docTextForPreamble)) {
              continue;
            }
            preambleAdditions += entryLine.line;
          }
        }
      }
      if (preambleAdditions) {
        var needsPrefixNl = preamblePos > 0 && docTextForPreamble.charAt(preamblePos - 1) !== '\n';
        var fullPreambleInsert = (needsPrefixNl ? '\n' : '') + preambleAdditions;
        changes.unshift({ from: preamblePos, to: preamblePos, insert: fullPreambleInsert });
        anchor += fullPreambleInsert.length;
      }
    }

    view.dispatch({
      changes: changes,
      selection: { anchor: anchor },
      scrollIntoView: true,
      userEvent: 'input.studio-insert'
    });
    view.focus();

    if (opts.checkPkg && !opts.autoAddPkg) {
      var updatedDoc = view.state.doc.toString();
      if (findBeginDocumentOffset(updatedDoc) >= 0 && !hasPackageInDoc(updatedDoc, opts.checkPkg)) {
        showPackageToast(opts.checkPkg, opts.extraPreamble || '');
      }
    }

    return true;
  }

  // ---------------------------------------------------------------------------
  // Subtle Bottom-Right Missing Package Toast (#studio-pkg-toast)
  // ---------------------------------------------------------------------------

  var pkgToastTimer = null;
  var pkgToastPending = null;

  function ensurePackageToast() {
    var existing = document.getElementById('studio-pkg-toast');
    if (existing) {
      return existing;
    }
    var msgEl = el('span', { className: 'studio-pkg-toast-msg' });
    var addBtn = el('button', { type: 'button', className: 'studio-pkg-toast-add' });
    var closeBtn = el('button', {
      type: 'button',
      className: 'studio-pkg-toast-close',
      'aria-label': '关闭',
      textContent: '×'
    });

    addBtn.addEventListener('click', function () {
      if (!pkgToastPending) {
        return;
      }
      var res = addPackageToPreamble(pkgToastPending.pkg, pkgToastPending.extra);
      if (res.ok) {
        hidePackageToast();
      }
    });

    closeBtn.addEventListener('click', hidePackageToast);

    var toast = el(
      'div',
      {
        id: 'studio-pkg-toast',
        className: 'studio-pkg-toast',
        role: 'status',
        'aria-live': 'polite',
        hidden: true
      },
      [msgEl, addBtn, closeBtn]
    );
    document.body.appendChild(toast);
    return toast;
  }

  function showPackageToast(pkgName, extraPreamble) {
    var toast = ensurePackageToast();
    pkgToastPending = { pkg: pkgName, extra: extraPreamble || '' };
    var msgEl = toast.querySelector('.studio-pkg-toast-msg');
    var addBtn = toast.querySelector('.studio-pkg-toast-add');
    if (msgEl) msgEl.textContent = '当前文档未引入 ' + pkgName + ' 宏包';
    if (addBtn) addBtn.textContent = '补全 \\usepackage{' + pkgName + '}';
    toast.hidden = false;

    if (pkgToastTimer) {
      clearTimeout(pkgToastTimer);
    }
    pkgToastTimer = setTimeout(hidePackageToast, 10000);
  }

  function hidePackageToast() {
    if (pkgToastTimer) {
      clearTimeout(pkgToastTimer);
      pkgToastTimer = null;
    }
    pkgToastPending = null;
    var toast = document.getElementById('studio-pkg-toast');
    if (toast) {
      toast.hidden = true;
    }
  }

  // ---------------------------------------------------------------------------
  // Live Chinese Character & Word Count (#studio-word-count)
  // ---------------------------------------------------------------------------

  function countLatexProse(rawDoc) {
    if (!rawDoc || typeof rawDoc !== 'string') {
      return { zh: 0, words: 0 };
    }

    var text = rawDoc;
    var beginPos = findBeginDocumentOffset(text);
    if (beginPos >= 0) {
      text = text.slice(beginPos + '\\begin{document}'.length);
      var endIdx = text.indexOf('\\end{document}');
      if (endIdx >= 0) {
        text = text.slice(0, endIdx);
      }
    }

    // 1. Strip unescaped % comments
    text = stripLatexComments(text);

    // 2. Strip code/verbatim and math environments
    text = text.replace(/\\begin\{(lstlisting|verbatim|minted)\}(?:\[[^\]]*\])?[\s\S]*?\\end\{\1\}/g, ' ');
    text = text.replace(/\\begin\{(equation|align|gather|multline|eqnarray|flalign|math|displaymath)\*?\}[\s\S]*?\\end\{\1\*?\}/g, ' ');
    text = text.replace(/\$\$[\s\S]*?\$\$/g, ' ');
    text = text.replace(/\\\[[\s\S]*?\\\]/g, ' ');
    text = text.replace(/\\\([\s\S]*?\\\)/g, ' ');
    text = text.replace(/(^|[^\\])\$(?:\\.|[^$\\])+\$/g, '$1 ');

    // 3. Strip tabular column specifiers & non-prose commands with args
    text = text.replace(/\\begin\{(?:tabular|array|tabularx)\}(?:\[[^\]]*\])?\{[^}]*\}/g, ' ');
    text = text.replace(
      /\\(?:usepackage|documentclass|label|ref|eqref|pageref|autoref|cref|Cref|cite|citep|citet|parencite|textcite|bibliography|bibliographystyle|includegraphics|definecolor|color|lstset|hypersetup|newtheorem|setlength|setlist|pagestyle|thispagestyle|vspace|hspace|input|include|url)\*?(?:\[[^\]]*\])?(?:\{[^}]*\})*/g,
      ' '
    );
    text = text.replace(/\\(?:begin|end)\{[^}]*\}(?:\[[^\]]*\])?/g, ' ');

    // 4. Iteratively unwrap prose-bearing commands \cmd[opt]{inner} -> inner
    for (var pass = 0; pass < 6; pass++) {
      var next = text.replace(/\\[A-Za-z@]+\*?(?:\[[^\]]*\])?\{([^{}]*)\}/g, ' $1 ');
      if (next === text) {
        break;
      }
      text = next;
    }

    // 5. Remove residual commands, escaped punctuation & syntax delimiters
    text = text.replace(/\\[A-Za-z@]+\*?/g, ' ');
    text = text.replace(/\\[^A-Za-z\s]/g, ' ');
    text = text.replace(/[{}\[\]&~]/g, ' ');

    var zhMatches = text.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g);
    var zhCount = zhMatches ? zhMatches.length : 0;

    var withoutZh = text.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ');
    var wordMatches = withoutZh.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
    var wordCount = wordMatches ? wordMatches.length : 0;

    return { zh: zhCount, words: wordCount };
  }

  // ---------------------------------------------------------------------------
  // Interactive Visual Table Builder (#studio-table-modal)
  // ---------------------------------------------------------------------------

  function parseCsvRow(line) {
    var cols = [];
    var cur = '';
    var inQuotes = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      if (inQuotes) {
        if (ch === '"' && line.charAt(i + 1) === '"') {
          cur += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        cols.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cols.push(cur.trim());
    return cols;
  }

  function isMarkdownSepRow(cells) {
    if (!cells || !cells.length) return false;
    for (var i = 0; i < cells.length; i++) {
      if (!/^:?-{2,}:?$/.test(cells[i].trim())) {
        return false;
      }
    }
    return true;
  }

  function parseMarkdownAlign(cell) {
    var t = cell.trim();
    var left = t.charAt(0) === ':';
    var right = t.charAt(t.length - 1) === ':';
    if (left && right) return 'c';
    if (right) return 'r';
    return 'l';
  }

  function parseDelimitedOrMarkdownTable(rawText) {
    if (!rawText || !rawText.trim()) {
      return null;
    }
    var rawLines = rawText.replace(/\r\n?/g, '\n').split('\n').filter(function (l) {
      return l.trim().length > 0;
    });
    if (rawLines.length < 2) {
      return null;
    }

    var parsedRows = [];
    var alignments = null;

    var looksLikePipe = rawLines[0].indexOf('|') >= 0 && rawLines[1].indexOf('|') >= 0;
    var looksLikeTsv = !looksLikePipe && rawLines[0].indexOf('\t') >= 0;

    if (looksLikePipe) {
      for (var i = 0; i < rawLines.length; i++) {
        var trimmed = rawLines[i].trim().replace(/^\|/, '').replace(/\|$/, '');
        var cells = trimmed.split('|').map(function (c) {
          return c.trim();
        });
        if (i === 1 && isMarkdownSepRow(cells)) {
          alignments = cells.map(parseMarkdownAlign);
          continue;
        }
        parsedRows.push(cells);
      }
    } else if (looksLikeTsv) {
      for (var j = 0; j < rawLines.length; j++) {
        parsedRows.push(
          rawLines[j].split('\t').map(function (c) {
            return c.trim();
          })
        );
      }
    } else {
      for (var k = 0; k < rawLines.length; k++) {
        parsedRows.push(parseCsvRow(rawLines[k]));
      }
    }

    if (parsedRows.length < 2) {
      return null;
    }

    var maxCols = 0;
    for (var r = 0; r < parsedRows.length; r++) {
      if (parsedRows[r].length > maxCols) {
        maxCols = parsedRows[r].length;
      }
    }
    if (maxCols < 2) {
      return null;
    }

    var clampedRows = Math.max(2, Math.min(8, parsedRows.length));
    var clampedCols = Math.max(2, Math.min(6, maxCols));
    var outCells = [];
    for (var ri = 0; ri < clampedRows; ri++) {
      var rowOut = [];
      for (var ci = 0; ci < clampedCols; ci++) {
        rowOut.push((parsedRows[ri] && parsedRows[ri][ci] !== undefined) ? parsedRows[ri][ci] : '');
      }
      outCells.push(rowOut);
    }

    var outAligns = [];
    for (var ai = 0; ai < clampedCols; ai++) {
      outAligns.push(alignments && alignments[ai] ? alignments[ai] : (ai === 0 ? 'l' : 'c'));
    }

    return {
      rows: clampedRows,
      cols: clampedCols,
      alignments: outAligns,
      cells: outCells
    };
  }

  function generateTableLatex(state) {
    var rows = state.rows;
    var cols = state.cols;
    var isBooktabs = state.style === 'booktabs';
    var aligns = [];
    for (var c = 0; c < cols; c++) {
      aligns.push(state.alignments[c] || (c === 0 ? 'l' : 'c'));
    }
    var colSpec = isBooktabs ? aligns.join('') : ('|' + aligns.join('|') + '|');

    var lines = [
      '\\begin{table}[htbp]',
      '  \\centering'
    ];
    if (state.caption && state.caption.trim()) {
      lines.push('  \\caption{' + state.caption.trim() + '}');
    }
    if (state.label && state.label.trim()) {
      lines.push('  \\label{' + state.label.trim() + '}');
    }
    lines.push('  \\begin{tabular}{' + colSpec + '}');
    lines.push(isBooktabs ? '    \\toprule' : '    \\hline');

    for (var r = 0; r < rows; r++) {
      var rowCells = [];
      for (var k = 0; k < cols; k++) {
        var val = (state.cells[r] && state.cells[r][k] !== undefined) ? state.cells[r][k] : '';
        rowCells.push(val.trim());
      }
      lines.push('    ' + rowCells.join(' & ') + ' \\\\');
      if (isBooktabs) {
        if (r === 0) {
          lines.push('    \\midrule');
        }
      } else {
        lines.push('    \\hline');
      }
    }

    if (isBooktabs) {
      lines.push('    \\bottomrule');
    }
    lines.push('  \\end{tabular}');
    lines.push('\\end{table}');
    lines.push('');
    return lines.join('\n');
  }

  var tableState = {
    rows: 4,
    cols: 3,
    style: 'booktabs',
    alignments: ['l', 'c', 'c', 'c', 'c', 'c'],
    caption: '实验结果对比',
    label: 'tab:results',
    autoAddBooktabs: true,
    autoAddCtex: true,
    ctexTouched: false,
    cells: [
      ['方法', '指标一', '指标二', '指标三', '指标四', '备注'],
      ['基准方法', '0.842', '12.4', '1.00', '0.78', ''],
      ['改进方法', '0.901', '9.6', '0.82', '0.85', ''],
      ['本文方法', '0.936', '8.1', '0.68', '0.91', ''],
      ['对比方案 A', '', '', '', '', ''],
      ['对比方案 B', '', '', '', '', ''],
      ['对比方案 C', '', '', '', '', ''],
      ['对比方案 D', '', '', '', '', '']
    ],
    replaceRange: null
  };

  function ensureTableModal() {
    var existing = document.getElementById('studio-table-modal');
    if (existing) {
      return existing;
    }

    var closeBtn = el('button', {
      type: 'button',
      className: 'studio-modal-close',
      'aria-label': '关闭',
      textContent: '×'
    });

    var rowsValEl = el('span', { className: 'studio-step-val', textContent: String(tableState.rows) });
    var rowsDec = el('button', { type: 'button', className: 'studio-step-btn', 'aria-label': '减少行数', textContent: '−' });
    var rowsInc = el('button', { type: 'button', className: 'studio-step-btn', 'aria-label': '增加行数', textContent: '+' });

    var colsValEl = el('span', { className: 'studio-step-val', textContent: String(tableState.cols) });
    var colsDec = el('button', { type: 'button', className: 'studio-step-btn', 'aria-label': '减少列数', textContent: '−' });
    var colsInc = el('button', { type: 'button', className: 'studio-step-btn', 'aria-label': '增加列数', textContent: '+' });

    var styleBooktabsBtn = el('button', {
      type: 'button',
      role: 'radio',
      className: 'studio-seg-opt',
      'aria-checked': 'true',
      textContent: '学术三线表 (booktabs)'
    });
    var styleGridBtn = el('button', {
      type: 'button',
      role: 'radio',
      className: 'studio-seg-opt',
      'aria-checked': 'false',
      textContent: '标准网格表'
    });
    var styleSeg = el('div', { className: 'studio-seg', role: 'radiogroup', 'aria-label': '表格样式' }, [
      styleBooktabsBtn,
      styleGridBtn
    ]);

    var captionInput = el('input', {
      type: 'text',
      id: 'studio-tbl-caption',
      className: 'studio-input',
      value: tableState.caption,
      placeholder: '输入表格标题'
    });

    var labelInput = el('input', {
      type: 'text',
      id: 'studio-tbl-label',
      className: 'studio-input studio-input-mono',
      value: tableState.label,
      placeholder: 'tab:results'
    });

    var autoPkgCheck = el('input', {
      type: 'checkbox',
      id: 'studio-tbl-autopkg',
      checked: tableState.autoAddBooktabs
    });

    var autoCtexCheck = el('input', {
      type: 'checkbox',
      id: 'studio-table-ctex',
      checked: tableState.autoAddCtex
    });

    var autoCtexWrap = el(
      'label',
      {
        className: 'studio-check',
        id: 'studio-tbl-ctex-wrap',
        hidden: true
      },
      [
        autoCtexCheck,
        el('span', { textContent: '自动补全中文支持 \\usepackage[UTF8]{ctex}' })
      ]
    );

    var importToggleBtn = el('button', {
      type: 'button',
      id: 'studio-tbl-import-toggle',
      className: 'studio-tbl-import-toggle',
      'aria-expanded': 'false',
      textContent: '导入 CSV / Markdown 表格'
    });
    var importStatusEl = el('span', {
      id: 'studio-tbl-import-status',
      className: 'studio-tbl-import-status',
      role: 'status'
    });
    var importArea = el('textarea', {
      id: 'studio-tbl-import-input',
      className: 'studio-table-import-area',
      rows: '4',
      placeholder: '粘贴 CSV、Excel 制表符文本或 Markdown 管道表格（| 列1 | 列2 |）…'
    });
    var importApplyBtn = el('button', {
      type: 'button',
      id: 'studio-tbl-import-apply',
      className: 'studio-btn-secondary',
      textContent: '解析并填充表格'
    });
    var importBox = el(
      'div',
      {
        id: 'studio-tbl-import-box',
        className: 'studio-table-import-box',
        hidden: true
      },
      [
        importArea,
        el('div', { className: 'studio-table-import-actions' }, [importApplyBtn])
      ]
    );

    importToggleBtn.addEventListener('click', function () {
      var nextOpen = importBox.hidden;
      importBox.hidden = !nextOpen;
      importToggleBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      if (nextOpen) {
        importArea.focus();
      }
    });

    importApplyBtn.addEventListener('click', function () {
      var parsed = parseDelimitedOrMarkdownTable(importArea.value);
      if (!parsed) {
        importStatusEl.classList.add('is-error');
        importStatusEl.textContent = '未能识别有效表格（至少需要 2 行 × 2 列）';
        return;
      }
      tableState.rows = parsed.rows;
      tableState.cols = parsed.cols;
      for (var ai = 0; ai < parsed.cols; ai++) {
        tableState.alignments[ai] = parsed.alignments[ai];
      }
      for (var ri = 0; ri < parsed.rows; ri++) {
        if (!tableState.cells[ri]) tableState.cells[ri] = [];
        for (var ci = 0; ci < parsed.cols; ci++) {
          tableState.cells[ri][ci] = parsed.cells[ri][ci];
        }
      }
      importStatusEl.classList.remove('is-error');
      importStatusEl.textContent = '已导入 ' + parsed.rows + ' 行 × ' + parsed.cols + ' 列';
      importBox.hidden = true;
      importToggleBtn.setAttribute('aria-expanded', 'false');
      renderGrid();
    });

    var gridWrap = el('div', { className: 'studio-table-grid-wrap' });
    var previewEl = el('pre', { id: 'studio-table-preview', className: 'studio-table-preview' });

    var cancelBtn = el('button', {
      type: 'button',
      id: 'studio-tbl-cancel',
      className: 'studio-btn-secondary',
      textContent: '取消'
    });
    var insertBtn = el('button', {
      type: 'button',
      id: 'studio-tbl-insert',
      className: 'studio-btn-primary',
      textContent: '插入表格代码'
    });

    function syncCtexOption(latexStr) {
      var view = getCmView();
      var docText = view ? view.state.doc.toString() : '';
      var lacksCjk = docLacksChinesePreamble(docText);
      var needsCjk = lacksCjk && (detectMissingChinesePreamble(docText) || CJK_CHAR_RE.test(latexStr || ''));
      autoCtexWrap.hidden = !needsCjk;
      if (needsCjk && !tableState.ctexTouched) {
        tableState.autoAddCtex = true;
        autoCtexCheck.checked = true;
      }
    }

    function updatePreview() {
      var latex = generateTableLatex(tableState);
      previewEl.textContent = latex;
      syncCtexOption(latex);
    }

    function alignLabel(code) {
      if (code === 'l') return '左 l';
      if (code === 'r') return '右 r';
      return '中 c';
    }

    function nextAlign(code) {
      if (code === 'l') return 'c';
      if (code === 'c') return 'r';
      return 'l';
    }

    function renderGrid() {
      rowsValEl.textContent = String(tableState.rows);
      colsValEl.textContent = String(tableState.cols);
      rowsDec.disabled = tableState.rows <= 2;
      rowsInc.disabled = tableState.rows >= 8;
      colsDec.disabled = tableState.cols <= 2;
      colsInc.disabled = tableState.cols >= 6;

      styleBooktabsBtn.setAttribute('aria-checked', tableState.style === 'booktabs' ? 'true' : 'false');
      styleGridBtn.setAttribute('aria-checked', tableState.style === 'grid' ? 'true' : 'false');
      autoPkgCheck.disabled = tableState.style !== 'booktabs';

      while (tableState.cells.length < tableState.rows) {
        tableState.cells.push([]);
      }
      for (var r = 0; r < tableState.rows; r++) {
        while (tableState.cells[r].length < tableState.cols) {
          tableState.cells[r].push('');
        }
      }

      var tableEl = el('table', { className: 'studio-table-editor' });
      var tbody = el('tbody');

      // Alignment row
      var alignTr = el('tr', { className: 'studio-tbl-align-row' });
      for (var c = 0; c < tableState.cols; c++) {
        (function (colIdx) {
          var code = tableState.alignments[colIdx] || (colIdx === 0 ? 'l' : 'c');
          var btn = el('button', {
            type: 'button',
            className: 'studio-tbl-align-btn',
            textContent: alignLabel(code),
            title: '点击切换列对齐方式'
          });
          btn.addEventListener('click', function () {
            var next = nextAlign(tableState.alignments[colIdx] || 'c');
            tableState.alignments[colIdx] = next;
            btn.textContent = alignLabel(next);
            updatePreview();
          });
          alignTr.appendChild(el('td', null, [btn]));
        })(c);
      }
      tbody.appendChild(alignTr);

      // Header & data rows
      for (var rowIdx = 0; rowIdx < tableState.rows; rowIdx++) {
        var isHeader = rowIdx === 0;
        var tr = el('tr', { className: isHeader ? 'studio-tbl-head-row' : 'studio-tbl-data-row' });
        for (var col = 0; col < tableState.cols; col++) {
          (function (ri, ci, headerRow) {
            var input = el('input', {
              type: 'text',
              className: headerRow ? 'studio-tbl-cell is-header' : 'studio-tbl-cell',
              value: tableState.cells[ri][ci] || '',
              placeholder: headerRow ? ('列 ' + (ci + 1)) : ''
            });
            input.addEventListener('input', function () {
              tableState.cells[ri][ci] = input.value;
              updatePreview();
            });
            tr.appendChild(el('td', null, [input]));
          })(rowIdx, col, isHeader);
        }
        tbody.appendChild(tr);
      }

      tableEl.appendChild(tbody);
      gridWrap.textContent = '';
      gridWrap.appendChild(tableEl);
      updatePreview();
    }

    rowsDec.addEventListener('click', function () {
      if (tableState.rows > 2) {
        tableState.rows -= 1;
        renderGrid();
      }
    });
    rowsInc.addEventListener('click', function () {
      if (tableState.rows < 8) {
        tableState.rows += 1;
        renderGrid();
      }
    });
    colsDec.addEventListener('click', function () {
      if (tableState.cols > 2) {
        tableState.cols -= 1;
        renderGrid();
      }
    });
    colsInc.addEventListener('click', function () {
      if (tableState.cols < 6) {
        tableState.cols += 1;
        renderGrid();
      }
    });
    styleBooktabsBtn.addEventListener('click', function () {
      tableState.style = 'booktabs';
      renderGrid();
    });
    styleGridBtn.addEventListener('click', function () {
      tableState.style = 'grid';
      renderGrid();
    });
    captionInput.addEventListener('input', function () {
      tableState.caption = captionInput.value;
      updatePreview();
    });
    labelInput.addEventListener('input', function () {
      tableState.label = labelInput.value;
      updatePreview();
    });
    autoPkgCheck.addEventListener('change', function () {
      tableState.autoAddBooktabs = autoPkgCheck.checked;
    });
    autoCtexCheck.addEventListener('change', function () {
      tableState.ctexTouched = true;
      tableState.autoAddCtex = autoCtexCheck.checked;
    });

    function closeModal() {
      backdrop.hidden = true;
      tableState.replaceRange = null;
    }

    closeBtn.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);

    insertBtn.addEventListener('click', function () {
      var latex = generateTableLatex(tableState);
      var range = tableState.replaceRange;
      var shouldAddBooktabs = tableState.style === 'booktabs' && tableState.autoAddBooktabs;
      var shouldAddCtex = !autoCtexWrap.hidden && autoCtexCheck.checked;
      var preambleLines = [];
      if (shouldAddBooktabs) {
        preambleLines.push({ pkg: 'booktabs', line: '\\usepackage{booktabs}\n' });
      }
      if (shouldAddCtex) {
        preambleLines.push({ isCtex: true, line: '\\usepackage[UTF8]{ctex}\n' });
      }
      closeModal();
      insertCodeIntoEditor(latex, {
        replaceRange: range,
        autoAddPreambleLines: preambleLines
      });
      if (shouldAddCtex) {
        ensureProjectXeLaTeXSettingsSilent();
      }
    });

    var dialog = el('div', { className: 'studio-table-dialog' }, [
      el('div', { className: 'studio-modal-head' }, [
        el('h3', { className: 'studio-modal-title', textContent: '可视化三线表生成器' }),
        closeBtn
      ]),
      el('div', { className: 'studio-table-toolbar' }, [
        el('div', { className: 'studio-table-dim' }, [
          el('span', { className: 'studio-pref-label', textContent: '行数' }),
          el('div', { className: 'studio-stepper' }, [rowsDec, rowsValEl, rowsInc])
        ]),
        el('div', { className: 'studio-table-dim' }, [
          el('span', { className: 'studio-pref-label', textContent: '列数' }),
          el('div', { className: 'studio-stepper' }, [colsDec, colsValEl, colsInc])
        ]),
        styleSeg
      ]),
      el('div', { className: 'studio-table-meta' }, [
        el('label', { className: 'studio-field' }, [
          el('span', { textContent: '表标题' }),
          captionInput
        ]),
        el('label', { className: 'studio-field' }, [
          el('span', { textContent: '引用标签' }),
          labelInput
        ]),
        el('div', { className: 'studio-table-checks' }, [
          el('label', { className: 'studio-check' }, [
            autoPkgCheck,
            el('span', { textContent: '自动补全 \\usepackage{booktabs}' })
          ]),
          autoCtexWrap
        ])
      ]),
      el('div', { className: 'studio-table-import-bar' }, [importToggleBtn, importStatusEl]),
      importBox,
      gridWrap,
      el('div', { className: 'studio-table-preview-wrap' }, [
        el('div', { className: 'studio-table-preview-label', textContent: 'LaTeX 预览' }),
        previewEl
      ]),
      el('div', { className: 'studio-modal-foot' }, [cancelBtn, insertBtn])
    ]);

    var backdrop = el(
      'div',
      {
        id: 'studio-table-modal',
        className: 'studio-modal-backdrop',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': '可视化三线表生成器',
        hidden: true
      },
      [dialog]
    );

    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop) {
        closeModal();
      }
    });

    backdrop._renderGrid = renderGrid;
    document.body.appendChild(backdrop);
    renderGrid();
    return backdrop;
  }

  function openTableModal(replaceRange) {
    closeAllFloatingPopovers('table');
    tableState.ctexTouched = false;
    var modal = ensureTableModal();
    tableState.replaceRange = replaceRange || null;
    if (typeof modal._renderGrid === 'function') {
      modal._renderGrid();
    }
    modal.hidden = false;
    var firstCell = modal.querySelector('.studio-tbl-cell');
    if (firstCell) {
      firstCell.focus();
      firstCell.select();
    }
  }

  // ---------------------------------------------------------------------------
  // Interactive Math & Symbol Popover (#studio-math-popover)
  // ---------------------------------------------------------------------------

  function ensureMathPopover() {
    var existing = document.getElementById('studio-math-popover');
    if (existing) {
      return existing;
    }

    var activeTab = 'greek';
    var tabsEl = el('div', { className: 'studio-math-tabs', role: 'tablist', 'aria-label': '数学符号分类' });
    var closeBtn = el('button', {
      type: 'button',
      className: 'studio-modal-close',
      'aria-label': '关闭',
      textContent: '×'
    });
    var gridEl = el('div', {
      id: 'studio-math-grid',
      className: 'studio-math-grid',
      'data-tab': activeTab,
      role: 'tabpanel'
    });
    var statusEl = el('span', {
      className: 'studio-math-status',
      role: 'status',
      textContent: '选中文本后点击公式结构可自动包裹'
    });

    var tabDefs = [
      { id: 'greek', label: '希腊字母' },
      { id: 'ops', label: '关系与运算' },
      { id: 'struct', label: '公式结构' }
    ];

    function renderTab(tabId) {
      activeTab = tabId;
      gridEl.setAttribute('data-tab', tabId);

      var tabBtns = tabsEl.querySelectorAll('.studio-math-tab');
      for (var i = 0; i < tabBtns.length; i++) {
        var sel = tabBtns[i].getAttribute('data-math-tab') === tabId;
        tabBtns[i].setAttribute('aria-selected', sel ? 'true' : 'false');
        tabBtns[i].setAttribute('tabindex', sel ? '0' : '-1');
      }

      gridEl.textContent = '';

      if (tabId === 'greek' || tabId === 'ops') {
        var list = tabId === 'greek' ? MATH_GREEK : MATH_OPS;
        for (var j = 0; j < list.length; j++) {
          (function (sym) {
            var btn = el(
              'button',
              {
                type: 'button',
                className: 'studio-sym-btn',
                title: sym.tex
              },
              [el('span', { className: 'studio-sym-glyph', textContent: sym.glyph })]
            );
            btn.addEventListener('mousedown', function (e) {
              e.preventDefault();
            });
            btn.addEventListener('click', function () {
              insertCodeIntoEditor(sym.tex + ' ');
              statusEl.textContent = '已插入 ' + sym.tex;
            });
            gridEl.appendChild(btn);
          })(list[j]);
        }
      } else {
        for (var k = 0; k < MATH_STRUCTS.length; k++) {
          (function (st) {
            var btn = el(
              'button',
              {
                type: 'button',
                className: 'studio-struct-btn',
                title: st.preview
              },
              [
                el('span', { className: 'studio-struct-name', textContent: st.name }),
                el('code', { className: 'studio-struct-tex', textContent: st.preview })
              ]
            );
            btn.addEventListener('mousedown', function (e) {
              e.preventDefault();
            });
            btn.addEventListener('click', function () {
              insertCodeIntoEditor(st.empty, {
                wrapBefore: st.wrapBefore,
                wrapAfter: st.wrapAfter,
                checkPkg: st.pkg || ''
              });
              statusEl.textContent = '已插入「' + st.name + '」';
            });
            gridEl.appendChild(btn);
          })(MATH_STRUCTS[k]);
        }
      }
    }

    for (var t = 0; t < tabDefs.length; t++) {
      (function (td) {
        var btn = el('button', {
          type: 'button',
          role: 'tab',
          className: 'studio-math-tab',
          'data-math-tab': td.id,
          'aria-selected': td.id === activeTab ? 'true' : 'false',
          tabindex: td.id === activeTab ? '0' : '-1',
          textContent: td.label
        });
        btn.addEventListener('mousedown', function (e) {
          e.preventDefault();
        });
        btn.addEventListener('click', function () {
          renderTab(td.id);
        });
        tabsEl.appendChild(btn);
      })(tabDefs[t]);
    }

    bindRadioGroupKeys(tabsEl, '.studio-math-tab', function (target) {
      var id = target.getAttribute('data-math-tab');
      if (id) renderTab(id);
    });

    closeBtn.addEventListener('click', function () {
      popover.hidden = true;
    });

    var popover = el(
      'div',
      {
        id: 'studio-math-popover',
        className: 'studio-math-popover',
        role: 'dialog',
        'aria-label': '数学符号与公式结构',
        hidden: true
      },
      [
        el('div', { className: 'studio-math-head' }, [tabsEl, closeBtn]),
        gridEl,
        el('div', { className: 'studio-math-foot' }, [statusEl])
      ]
    );

    document.body.appendChild(popover);
    popover._renderTab = renderTab;
    renderTab(activeTab);
    return popover;
  }

  function openMathPopover(replaceRange, initialTab) {
    closeAllFloatingPopovers('math');
    if (replaceRange) {
      insertCodeIntoEditor('', { replaceRange: replaceRange });
    }
    var popover = ensureMathPopover();
    if (initialTab && typeof popover._renderTab === 'function') {
      popover._renderTab(initialTab);
    }
    popover.hidden = false;

    // Position near top-right of the editor panel (non-blocking)
    var editorPanel = document.getElementById('ide-redesign-editor-panel');
    var width = 384;
    var left = window.innerWidth - width - 20;
    var top = 92;
    if (editorPanel) {
      var rect = editorPanel.getBoundingClientRect();
      left = Math.max(12, Math.min(rect.right - width - 12, window.innerWidth - width - 12));
      top = Math.max(54, Math.min(rect.top + 48, window.innerHeight - 360));
    }
    popover.style.left = left + 'px';
    popover.style.top = top + 'px';
  }

  // ---------------------------------------------------------------------------
  // Fuzzy Search Helper (Bilingual Chinese + English)
  // ---------------------------------------------------------------------------

  function matchItemScore(query, item) {
    var q = (query || '').trim().toLowerCase();
    if (!q) {
      return 1;
    }
    var title = (item.title || '').toLowerCase();
    var desc = (item.desc || '').toLowerCase();
    var alias = (item.alias || '').replace(/^\//, '').toLowerCase();
    var kws = item.keywords || [];

    if (alias === q) return 100;
    if (alias.indexOf(q) === 0) return 90;
    for (var i = 0; i < kws.length; i++) {
      var kw = kws[i].toLowerCase();
      if (kw === q) return 95;
      if (kw.indexOf(q) === 0) return 85;
      if (kw.indexOf(q) >= 0) return 70;
    }
    if (title.indexOf(q) >= 0) return 65;
    if (desc.indexOf(q) >= 0) return 50;
    return 0;
  }

  function filterSlashItems(query) {
    var scored = [];
    for (var i = 0; i < SLASH_ITEMS.length; i++) {
      var score = matchItemScore(query, SLASH_ITEMS[i]);
      if (score > 0) {
        scored.push({ item: SLASH_ITEMS[i], score: score, order: i });
      }
    }
    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.order - b.order;
    });
    return scored.map(function (entry) {
      return entry.item;
    });
  }

  function executeSlashItem(item, replaceRange) {
    if (!item) {
      return;
    }
    if (item.id === 'tool-table') {
      openTableModal(replaceRange);
      return;
    }
    if (item.id === 'tool-math') {
      openMathPopover(replaceRange);
      return;
    }
    if (item.id === 'tool-cite-picker') {
      openCitationPalette(replaceRange);
      return;
    }
    if (item.id === 'tool-md-paste') {
      triggerSmartMarkdownPaste(replaceRange, true);
      return;
    }
    insertCodeIntoEditor(item.code, {
      replaceRange: replaceRange,
      wrapBefore: item.wrapBefore,
      wrapAfter: item.wrapAfter,
      checkPkg: item.pkg || '',
      extraPreamble: item.extraPreamble || ''
    });
  }

  // ---------------------------------------------------------------------------
  // Upload & Action Status Toast (#studio-upload-toast) + Clipboard Image Paste
  // ---------------------------------------------------------------------------

  var uploadToastTimer = null;

  function ensureUploadToast() {
    var existing = document.getElementById('studio-upload-toast');
    if (existing) {
      return existing;
    }
    var msgEl = el('span', { className: 'studio-upload-toast-msg' });
    var closeBtn = el('button', {
      type: 'button',
      className: 'studio-upload-toast-close',
      'aria-label': '关闭',
      textContent: '×'
    });
    closeBtn.addEventListener('click', hideUploadToast);

    var toast = el(
      'div',
      {
        id: 'studio-upload-toast',
        className: 'studio-upload-toast',
        role: 'status',
        'aria-live': 'polite',
        hidden: true
      },
      [msgEl, closeBtn]
    );
    document.body.appendChild(toast);
    return toast;
  }

  function showUploadToast(message, isError, autoHideMs) {
    var toast = ensureUploadToast();
    var msgEl = toast.querySelector('.studio-upload-toast-msg');
    if (msgEl) {
      msgEl.textContent = message;
    }
    toast.classList.toggle('is-error', Boolean(isError));
    toast.hidden = false;
    if (uploadToastTimer) {
      clearTimeout(uploadToastTimer);
      uploadToastTimer = null;
    }
    if (autoHideMs && autoHideMs > 0) {
      uploadToastTimer = setTimeout(hideUploadToast, autoHideMs);
    }
  }

  function hideUploadToast() {
    if (uploadToastTimer) {
      clearTimeout(uploadToastTimer);
      uploadToastTimer = null;
    }
    var toast = document.getElementById('studio-upload-toast');
    if (toast) {
      toast.hidden = true;
    }
  }

  function pad2(n) {
    return n < 10 ? ('0' + n) : String(n);
  }

  function buildPasteFilename(mime) {
    var d = new Date();
    var stamp =
      String(d.getFullYear()) +
      pad2(d.getMonth() + 1) +
      pad2(d.getDate()) + '-' +
      pad2(d.getHours()) +
      pad2(d.getMinutes()) +
      pad2(d.getSeconds());
    var ext = 'png';
    if (/jpeg|jpg/i.test(mime)) ext = 'jpg';
    else if (/webp/i.test(mime)) ext = 'webp';
    else if (/gif/i.test(mime)) ext = 'gif';
    return {
      slug: 'paste-' + stamp,
      filename: 'paste-' + stamp + '.' + ext,
      mime: mime || 'image/png'
    };
  }

  function resolveRootFolderId() {
    var seeds = [
      document.querySelector('[data-testid="file-tree-list-root"]'),
      document.querySelector('[data-testid="file-tree"]'),
      document.getElementById('ide-redesign-editor-panel'),
      document.querySelector('.cm-content')
    ];
    var hexRe = /^[a-f0-9]{24}$/i;

    for (var s = 0; s < seeds.length; s++) {
      var node = seeds[s];
      if (!node) continue;
      var keys = Object.keys(node);
      var fiberKey = '';
      for (var k = 0; k < keys.length; k++) {
        if (keys[k].indexOf('__reactFiber$') === 0 || keys[k].indexOf('__reactInternalInstance$') === 0) {
          fiberKey = keys[k];
          break;
        }
      }
      if (!fiberKey) continue;

      var fiber = node[fiberKey];
      var steps = 0;
      while (fiber && steps < 200) {
        var props = fiber.memoizedProps;
        if (props && props.value && typeof props.value === 'object') {
          var val = props.value;
          if (val.fileTreeData && typeof val.fileTreeData._id === 'string' && hexRe.test(val.fileTreeData._id)) {
            return val.fileTreeData._id;
          }
          if (val.rootFolder && Array.isArray(val.rootFolder) && val.rootFolder[0] && hexRe.test(val.rootFolder[0]._id || '')) {
            return val.rootFolder[0]._id;
          }
          if (val.project && Array.isArray(val.project.rootFolder) && val.project.rootFolder[0] && hexRe.test(val.project.rootFolder[0]._id || '')) {
            return val.project.rootFolder[0]._id;
          }
        }
        if (props && props.folder && typeof props.folder._id === 'string' && hexRe.test(props.folder._id)) {
          if (props.folder.name === 'rootFolder') {
            return props.folder._id;
          }
        }
        fiber = fiber.return;
        steps += 1;
      }
    }
    return '';
  }

  async function handleClipboardImagePaste(file) {
    var projectId = getProjectId();
    var csrf = getCsrfToken();
    if (!projectId || !csrf || !file) {
      showUploadToast('未能获取项目信息或安全令牌，无法上传图片。', true, 4500);
      return false;
    }

    var rootFolderId = resolveRootFolderId();
    var meta = buildPasteFilename(file.type || 'image/png');
    showUploadToast('正在上传剪贴板图片 ' + meta.filename + '…', false, 0);

    try {
      var fd = new FormData();
      fd.append('name', meta.filename);
      fd.append('type', meta.mime);
      fd.append('qqfile', file, meta.filename);

      var uploadUrl = '/project/' + encodeURIComponent(projectId) + '/upload' +
        (rootFolderId ? ('?folder_id=' + encodeURIComponent(rootFolderId)) : '');

      var res = await fetch(uploadUrl, {
        method: 'POST',
        headers: { 'X-CSRF-TOKEN': csrf },
        credentials: 'same-origin',
        body: fd
      });

      var json = null;
      try {
        json = await res.json();
      } catch (parseErr) {
        json = null;
      }

      if (!res.ok || !json || !json.success) {
        throw new Error(json && json.error ? String(json.error) : ('HTTP ' + res.status));
      }

      var figLatex = [
        '\\begin{figure}[htbp]',
        '  \\centering',
        '  \\includegraphics[width=0.75\\linewidth]{' + meta.filename + '}',
        '  \\caption{|$|}',
        '  \\label{fig:' + meta.slug + '}',
        '\\end{figure}',
        ''
      ].join('\n');

      insertCodeIntoEditor(figLatex, {
        autoAddPreambleLines: [{ pkg: 'graphicx', line: '\\usepackage{graphicx}\n' }]
      });

      showUploadToast('已上传 ' + meta.filename + ' 并插入插图环境', false, 4000);
      return true;
    } catch (err) {
      showUploadToast('上传剪贴板图片失败，请稍后重试。', true, 5000);
      return false;
    }
  }

  // ---------------------------------------------------------------------------
  // Markdown -> LaTeX Smart Paste & Modal (#studio-md-paste-modal)
  // ---------------------------------------------------------------------------

  function escapeLatexInlineCode(str) {
    return str
      .replace(/\\/g, '\\textbackslash{}')
      .replace(/([%&_#{}])/g, '\\$1');
  }

  function escapeLatexProseSpecials(str) {
    return str.replace(/(\\*)(%|#|&)/g, function (match, bs, ch) {
      return (bs.length % 2 === 1) ? match : (bs + '\\' + ch);
    });
  }

  function convertMarkdownInline(line, pkgSet) {
    // Protect inline math spans $...$ before transforming emphasis/links/code
    var mathSlots = [];
    var protectedStr = line.replace(/(^|[^\\])(\$(?:\\.|[^$\\])+\$)/g, function (full, prefix, mathSeg) {
      var token = '@@MATHSLOT' + mathSlots.length + '@@';
      mathSlots.push(mathSeg);
      return prefix + token;
    });

    // Inline code `...`
    var codeSlots = [];
    protectedStr = protectedStr.replace(/`([^`]+)`/g, function (m, inner) {
      var token = '@@CODESLOT' + codeSlots.length + '@@';
      codeSlots.push('\\texttt{' + escapeLatexInlineCode(inner) + '}');
      return token;
    });

    // Links [text](url): protect URL from prose escaping while escaping visible label
    var linkSlots = [];
    protectedStr = protectedStr.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, function (m, label, url) {
      pkgSet.hyperref = true;
      var token = '@@LINKSLOT' + linkSlots.length + '@@';
      linkSlots.push('\\href{' + url + '}{' + escapeLatexProseSpecials(label) + '}');
      return token;
    });

    // Escape unescaped %, #, & in prose & table cells outside math/code/URLs
    protectedStr = escapeLatexProseSpecials(protectedStr);

    // Bold **...** or __...__
    protectedStr = protectedStr.replace(/\*\*([^*]+)\*\*/g, '\\textbf{$1}');
    protectedStr = protectedStr.replace(/__([^_]+)__/g, '\\textbf{$1}');

    // Italic *...* (avoid breaking snake_case or bullet syntax)
    protectedStr = protectedStr.replace(/(^|[^*\\])\*([^*\n]+)\*/g, '$1\\textit{$2}');

    // Strikethrough ~~...~~
    protectedStr = protectedStr.replace(/~~([^~]+)~~/g, '$1');

    // Restore links, code & math slots
    for (var l = 0; l < linkSlots.length; l++) {
      protectedStr = protectedStr.replace('@@LINKSLOT' + l + '@@', linkSlots[l]);
    }
    for (var c = 0; c < codeSlots.length; c++) {
      protectedStr = protectedStr.replace('@@CODESLOT' + c + '@@', codeSlots[c]);
    }
    for (var k = 0; k < mathSlots.length; k++) {
      protectedStr = protectedStr.replace('@@MATHSLOT' + k + '@@', mathSlots[k]);
    }
    return protectedStr;
  }

  function markdownToLatex(mdRaw) {
    var src = (mdRaw || '').replace(/\r\n?/g, '\n');
    var lines = src.split('\n');
    var out = [];
    var pkgSet = {};
    var i = 0;

    while (i < lines.length) {
      var line = lines[i];
      var trimmed = line.trim();

      // 1. Fenced code block ```lang
      var fenceMatch = /^```([A-Za-z0-9_+-]*)\s*$/.exec(trimmed);
      if (fenceMatch) {
        pkgSet.listings = true;
        var lang = fenceMatch[1] || '';
        var codeLines = [];
        i += 1;
        while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) {
          codeLines.push(lines[i]);
          i += 1;
        }
        i += 1;
        var opt = lang ? ('[language=' + lang + ', frame=single]') : '[frame=single]';
        out.push('\\begin{lstlisting}' + opt);
        for (var cl = 0; cl < codeLines.length; cl++) {
          out.push(codeLines[cl]);
        }
        out.push('\\end{lstlisting}');
        continue;
      }

      // 2. Display math block $$ ... $$
      if (trimmed.indexOf('$$') === 0) {
        if (trimmed.length > 2 && trimmed.slice(-2) === '$$') {
          out.push(line);
          i += 1;
          continue;
        }
        out.push(line);
        i += 1;
        while (i < lines.length) {
          out.push(lines[i]);
          if (lines[i].trim().slice(-2) === '$$') {
            i += 1;
            break;
          }
          i += 1;
        }
        continue;
      }

      // 3. Headings # .. ####
      var headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
      if (headingMatch) {
        var lvl = headingMatch[1].length;
        var hText = convertMarkdownInline(headingMatch[2].trim(), pkgSet);
        var hCmd = lvl === 1 ? '\\section' : (lvl === 2 ? '\\subsection' : (lvl === 3 ? '\\subsubsection' : '\\paragraph'));
        out.push(hCmd + '{' + hText + '}');
        i += 1;
        continue;
      }

      // 4. GFM Pipe Table
      if (
        line.indexOf('|') >= 0 &&
        i + 1 < lines.length &&
        lines[i + 1].indexOf('|') >= 0 &&
        isMarkdownSepRow(
          lines[i + 1].trim().replace(/^\|/, '').replace(/\|$/, '').split('|')
        )
      ) {
        pkgSet.booktabs = true;
        var headerCells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) {
          return convertMarkdownInline(c.trim(), pkgSet);
        });
        var sepCells = lines[i + 1].trim().replace(/^\|/, '').replace(/\|$/, '').split('|');
        var aligns = sepCells.map(parseMarkdownAlign);
        var bodyRows = [];
        i += 2;
        while (i < lines.length && lines[i].trim() && lines[i].indexOf('|') >= 0) {
          var rowCells = lines[i].trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) {
            return convertMarkdownInline(c.trim(), pkgSet);
          });
          bodyRows.push(rowCells);
          i += 1;
        }
        var colCount = Math.max(headerCells.length, aligns.length);
        var colSpec = '';
        for (var ac = 0; ac < colCount; ac++) {
          colSpec += aligns[ac] || 'l';
        }
        out.push('\\begin{table}[htbp]');
        out.push('  \\centering');
        out.push('  \\begin{tabular}{' + colSpec + '}');
        out.push('    \\toprule');
        out.push('    ' + headerCells.join(' & ') + ' \\\\');
        out.push('    \\midrule');
        for (var br = 0; br < bodyRows.length; br++) {
          out.push('    ' + bodyRows[br].join(' & ') + ' \\\\');
        }
        out.push('    \\bottomrule');
        out.push('  \\end{tabular}');
        out.push('\\end{table}');
        continue;
      }

      // 5. Blockquote > ...
      if (/^>\s?/.test(trimmed)) {
        var qLines = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          qLines.push('  ' + convertMarkdownInline(lines[i].trim().replace(/^>\s?/, ''), pkgSet));
          i += 1;
        }
        out.push('\\begin{quote}');
        for (var ql = 0; ql < qLines.length; ql++) {
          out.push(qLines[ql]);
        }
        out.push('\\end{quote}');
        continue;
      }

      // 6. Unordered list (- / * / +)
      if (/^[-*+]\s+/.test(trimmed)) {
        out.push('\\begin{itemize}');
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          out.push('  \\item ' + convertMarkdownInline(lines[i].trim().replace(/^[-*+]\s+/, ''), pkgSet));
          i += 1;
        }
        out.push('\\end{itemize}');
        continue;
      }

      // 7. Ordered list (1. )
      if (/^\d+\.\s+/.test(trimmed)) {
        out.push('\\begin{enumerate}');
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          out.push('  \\item ' + convertMarkdownInline(lines[i].trim().replace(/^\d+\.\s+/, ''), pkgSet));
          i += 1;
        }
        out.push('\\end{enumerate}');
        continue;
      }

      // 8. Normal paragraph or empty line
      out.push(trimmed ? convertMarkdownInline(line, pkgSet) : '');
      i += 1;
    }

    var packages = Object.keys(pkgSet);
    var latexOut = out.join('\n');
    if (latexOut && (out.length > 1 || /\\end\{[^}]+\}$/.test(latexOut)) && !/\n$/.test(latexOut)) {
      latexOut += '\n';
    }
    return {
      latex: latexOut,
      packages: packages
    };
  }

  var mdModalReplaceRange = null;

  function ensureMdPasteModal() {
    var existing = document.getElementById('studio-md-paste-modal');
    if (existing) {
      return existing;
    }

    var closeBtn = el('button', {
      type: 'button',
      className: 'studio-modal-close',
      'aria-label': '关闭',
      textContent: '×'
    });
    var textarea = el('textarea', {
      id: 'studio-md-input',
      className: 'studio-md-textarea',
      rows: '6',
      placeholder: '在此粘贴 Markdown 内容（支持标题、粗斜体、列表、管道表格、代码块与 $公式$）…'
    });
    var previewEl = el('pre', {
      id: 'studio-md-preview',
      className: 'studio-table-preview'
    });
    var cancelBtn = el('button', {
      type: 'button',
      id: 'studio-md-cancel',
      className: 'studio-btn-secondary',
      textContent: '取消'
    });
    var insertBtn = el('button', {
      type: 'button',
      id: 'studio-md-insert',
      className: 'studio-btn-primary',
      textContent: '插入 LaTeX'
    });

    function updateMdPreview() {
      var conv = markdownToLatex(textarea.value);
      previewEl.textContent = conv.latex;
    }

    function closeMdModal() {
      backdrop.hidden = true;
      mdModalReplaceRange = null;
    }

    textarea.addEventListener('input', updateMdPreview);
    closeBtn.addEventListener('click', closeMdModal);
    cancelBtn.addEventListener('click', closeMdModal);

    insertBtn.addEventListener('click', function () {
      var raw = textarea.value;
      if (!raw || !raw.trim()) {
        closeMdModal();
        return;
      }
      var conv = markdownToLatex(raw);
      var range = mdModalReplaceRange;
      closeMdModal();
      applyConvertedMarkdown(conv, range);
    });

    var dialog = el('div', { className: 'studio-md-dialog' }, [
      el('div', { className: 'studio-modal-head' }, [
        el('h3', { className: 'studio-modal-title', textContent: '粘贴 Markdown 转 LaTeX' }),
        closeBtn
      ]),
      textarea,
      el('div', { className: 'studio-table-preview-wrap' }, [
        el('div', { className: 'studio-table-preview-label', textContent: 'LaTeX 转换预览' }),
        previewEl
      ]),
      el('div', { className: 'studio-modal-foot' }, [cancelBtn, insertBtn])
    ]);

    var backdrop = el(
      'div',
      {
        id: 'studio-md-paste-modal',
        className: 'studio-modal-backdrop',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': '粘贴 Markdown 转 LaTeX',
        hidden: true
      },
      [dialog]
    );

    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop) {
        closeMdModal();
      }
    });

    backdrop._textarea = textarea;
    backdrop._updatePreview = updateMdPreview;
    document.body.appendChild(backdrop);
    return backdrop;
  }

  function applyConvertedMarkdown(conv, replaceRange) {
    if (!conv || !conv.latex) {
      return;
    }
    insertCodeIntoEditor(conv.latex, { replaceRange: replaceRange });
    var view = getCmView();
    if (view && conv.packages && conv.packages.length) {
      var docText = view.state.doc.toString();
      if (findBeginDocumentOffset(docText) >= 0) {
        for (var p = 0; p < conv.packages.length; p++) {
          if (!hasPackageInDoc(docText, conv.packages[p])) {
            showPackageToast(conv.packages[p], '');
            break;
          }
        }
      }
    }
    showUploadToast('已将 Markdown 转换为 LaTeX 并插入', false, 3200);
  }

  function openMdPasteModal(replaceRange, initialText) {
    closeAllFloatingPopovers('md');
    var modal = ensureMdPasteModal();
    mdModalReplaceRange = replaceRange || null;
    modal._textarea.value = initialText || '';
    modal._updatePreview();
    modal.hidden = false;
    modal._textarea.focus();
  }

  function triggerSmartMarkdownPaste(replaceRange, preferModalIfEmpty) {
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      navigator.clipboard.readText().then(function (clipText) {
        if (clipText && clipText.trim()) {
          applyConvertedMarkdown(markdownToLatex(clipText), replaceRange);
        } else if (preferModalIfEmpty) {
          openMdPasteModal(replaceRange, '');
        } else {
          openMdPasteModal(replaceRange, '');
        }
      }).catch(function () {
        openMdPasteModal(replaceRange, '');
      });
    } else {
      openMdPasteModal(replaceRange, '');
    }
  }

  // ---------------------------------------------------------------------------
  // Inline MathJax 4.1.2 Live Preview Strip (#studio-math-preview)
  // ---------------------------------------------------------------------------

  var mathJaxLoadPromise = null;
  var mathPreviewState = {
    lastTex: '',
    lastDisplay: false,
    renderSeq: 0
  };

  function loadStudioMathJax() {
    if (
      window.MathJax &&
      (typeof window.MathJax.tex2svgPromise === 'function' || typeof window.MathJax.tex2svg === 'function')
    ) {
      return Promise.resolve(window.MathJax);
    }
    if (mathJaxLoadPromise) {
      return mathJaxLoadPromise;
    }

    mathJaxLoadPromise = new Promise(function (resolve, reject) {
      var meta = document.querySelector('meta[name="ol-mathJaxPath"]');
      var srcPath = (meta && meta.content) ? meta.content : '/js/libs/mathjax-4.1.2/tex-svg.js';

      if (!window.MathJax) {
        window.MathJax = {
          startup: { typeset: false },
          tex: {
            inlineMath: [['$', '$'], ['\\(', '\\)']],
            displayMath: [['$$', '$$'], ['\\[', '\\]']]
          },
          svg: { fontCache: 'none' }
        };
      }

      var script = document.createElement('script');
      script.src = srcPath;
      script.async = true;

      // Copy per-request CSP3 nonce so strict-dynamic + nonce verification pass cleanly
      var nonceHost = document.querySelector('script[nonce]');
      if (nonceHost) {
        var nonceVal = nonceHost.nonce || nonceHost.getAttribute('nonce');
        if (nonceVal) {
          script.setAttribute('nonce', nonceVal);
        }
      }

      script.addEventListener('load', function () {
        var ready = window.MathJax && window.MathJax.startup && window.MathJax.startup.promise
          ? window.MathJax.startup.promise
          : Promise.resolve();
        ready.then(function () {
          if (window.MathJax && typeof window.MathJax.svgStylesheet === 'function' && !document.getElementById('studio-mjx-styles')) {
            var sheet = window.MathJax.svgStylesheet();
            if (sheet) {
              sheet.id = 'studio-mjx-styles';
              document.head.appendChild(sheet);
            }
          }
          resolve(window.MathJax);
        }).catch(reject);
      });
      script.addEventListener('error', function () {
        mathJaxLoadPromise = null;
        reject(new Error('MathJax load failed'));
      });
      document.head.appendChild(script);
    });

    return mathJaxLoadPromise;
  }

  function extractMathAtOffset(docText, pos) {
    if (!docText || pos < 0 || pos > docText.length) {
      return null;
    }
    var winRadius = 2000;
    var winStart = Math.max(0, pos - winRadius);
    var winEnd = Math.min(docText.length, pos + winRadius);
    var slice = docText.slice(winStart, winEnd);
    var relPos = pos - winStart;

    // 1. Balanced LaTeX math environments (prefer outermost enclosing env)
    var envRe = /\\begin\{(equation|equation\*|align|align\*|gather|gather\*|multline|multline\*|cases|bmatrix|pmatrix|vmatrix|aligned)\}([\s\S]*?)\\end\{\1\}/g;
    var bestEnv = null;
    var envMatch;
    while ((envMatch = envRe.exec(slice)) !== null) {
      var mStart = envMatch.index;
      var mEnd = envMatch.index + envMatch[0].length;
      if (mStart <= relPos && relPos <= mEnd) {
        if (!bestEnv || (mEnd - mStart) > (bestEnv.to - bestEnv.from)) {
          bestEnv = {
            tex: envMatch[0].trim(),
            display: true,
            from: winStart + mStart,
            to: winStart + mEnd
          };
        }
      }
    }
    if (bestEnv && bestEnv.tex.length > 0 && bestEnv.tex.length <= 1500) {
      return bestEnv;
    }

    // 2. \[ ... \] and \( ... \)
    var bracketRe = /\\\[([\s\S]*?)\\\]|\\\(([\s\S]*?)\\\)/g;
    var brMatch;
    while ((brMatch = bracketRe.exec(slice)) !== null) {
      var bStart = brMatch.index;
      var bEnd = brMatch.index + brMatch[0].length;
      if (bStart <= relPos && relPos <= bEnd) {
        var isDisplay = brMatch[1] !== undefined;
        var innerTex = (isDisplay ? brMatch[1] : brMatch[2]).trim();
        if (innerTex && innerTex.length <= 1200) {
          return {
            tex: innerTex,
            display: isDisplay,
            from: winStart + bStart,
            to: winStart + bEnd
          };
        }
      }
    }

    // 3. Linear unescaped $...$ and $$...$$ scanner (ignoring \% comments & \$)
    var mode = 0; // 0 = outside, 1 = $, 2 = $$
    var startIdx = -1;
    var inComment = false;
    for (var i = 0; i < slice.length; i++) {
      var ch = slice.charAt(i);
      if (ch === '\n') {
        inComment = false;
        continue;
      }
      if (inComment) {
        continue;
      }
      if (ch === '\\') {
        i += 1;
        continue;
      }
      if (ch === '%') {
        inComment = true;
        continue;
      }
      if (ch === '$') {
        var isDouble = slice.charAt(i + 1) === '$';
        var delim = isDouble ? 2 : 1;
        if (mode === 0) {
          mode = delim;
          startIdx = i;
          if (isDouble) i += 1;
        } else if (mode === delim) {
          var endIdx = i + delim;
          if (startIdx <= relPos && relPos <= endIdx) {
            var texBody = slice.slice(startIdx + mode, i).trim();
            if (texBody && texBody.length <= 1200) {
              return {
                tex: texBody,
                display: mode === 2,
                from: winStart + startIdx,
                to: winStart + endIdx
              };
            }
          }
          mode = 0;
          startIdx = -1;
          if (isDouble) i += 1;
        }
      }
    }

    return null;
  }

  function ensureMathPreviewStrip() {
    var existing = document.getElementById('studio-math-preview');
    if (existing) {
      return existing;
    }
    var strip = el(
      'div',
      {
        id: 'studio-math-preview',
        className: 'studio-math-preview',
        role: 'region',
        'aria-label': '公式实时预览',
        hidden: true
      },
      [el('div', { className: 'studio-math-preview-inner' })]
    );
    document.body.appendChild(strip);
    return strip;
  }

  function hideMathPreview() {
    mathPreviewState.lastTex = '';
    var strip = document.getElementById('studio-math-preview');
    if (strip) {
      strip.hidden = true;
    }
  }

  function hasBlockingOverlayOpen() {
    if (slashState.open) return true;
    var ids = ['studio-prefs-popover', 'studio-cmd-palette', 'studio-table-modal', 'studio-math-popover', 'studio-md-paste-modal'];
    for (var i = 0; i < ids.length; i++) {
      var node = document.getElementById(ids[i]);
      if (node && !node.hidden) {
        return true;
      }
    }
    return false;
  }

  function positionMathPreview(view, mathMatch) {
    var strip = ensureMathPreviewStrip();
    var coords = typeof view.coordsAtPos === 'function' ? view.coordsAtPos(mathMatch.from) : null;
    var endCoords = typeof view.coordsAtPos === 'function' ? view.coordsAtPos(mathMatch.to) : coords;
    if (!coords) {
      strip.hidden = true;
      return;
    }
    strip.hidden = false;
    var rect = strip.getBoundingClientRect();
    var w = rect.width || 240;
    var h = rect.height || 44;

    var left = Math.max(10, Math.min(coords.left, window.innerWidth - w - 10));
    var anchorBottom = endCoords ? Math.max(coords.bottom, endCoords.bottom) : coords.bottom;
    var top;
    if (window.innerHeight - anchorBottom >= h + 14) {
      top = anchorBottom + 8;
    } else {
      top = Math.max(52, coords.top - h - 8);
    }
    strip.style.left = left + 'px';
    strip.style.top = top + 'px';
  }

  function evaluateMathPreview() {
    if (!getMathPreview() || hasBlockingOverlayOpen()) {
      hideMathPreview();
      return;
    }
    var view = getCmView();
    if (!view) {
      hideMathPreview();
      return;
    }
    var cmContent = view.contentDOM || document.querySelector('.cm-content');
    if (cmContent && !cmContent.contains(document.activeElement)) {
      hideMathPreview();
      return;
    }

    var sel = view.state.selection.main;
    var docText = view.state.doc.toString();
    var match = extractMathAtOffset(docText, sel.head);
    if (!match) {
      hideMathPreview();
      return;
    }

    var strip = ensureMathPreviewStrip();
    if (match.tex === mathPreviewState.lastTex && match.display === mathPreviewState.lastDisplay && !strip.hidden) {
      positionMathPreview(view, match);
      return;
    }

    var seq = ++mathPreviewState.renderSeq;
    loadStudioMathJax().then(function (MJ) {
      if (seq !== mathPreviewState.renderSeq || !getMathPreview() || hasBlockingOverlayOpen()) {
        return;
      }
      var renderPromise = typeof MJ.tex2svgPromise === 'function'
        ? MJ.tex2svgPromise(match.tex, { display: match.display })
        : Promise.resolve(MJ.tex2svg(match.tex, { display: match.display }));
      return renderPromise.then(function (container) {
        if (seq !== mathPreviewState.renderSeq || !container) {
          return;
        }
        if (container.querySelector && container.querySelector('[data-mjx-error], merror')) {
          hideMathPreview();
          return;
        }
        var hasSvg = container.querySelector ? Boolean(container.querySelector('svg')) : false;
        if (!hasSvg) {
          hideMathPreview();
          return;
        }
        var inner = strip.querySelector('.studio-math-preview-inner');
        inner.textContent = '';
        // Append full <mjx-container> so multi-<svg> breakable inline MathJax 4.1.2 formulas render completely
        inner.appendChild(container);
        mathPreviewState.lastTex = match.tex;
        mathPreviewState.lastDisplay = match.display;
        positionMathPreview(view, match);
      });
    }).catch(function () {
      if (seq === mathPreviewState.renderSeq) {
        hideMathPreview();
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Floating Selection Mini-Bar (#studio-selection-bar)
  // ---------------------------------------------------------------------------

  function ensureSelectionBar() {
    var existing = document.getElementById('studio-selection-bar');
    if (existing) {
      return existing;
    }

    var actions = [
      { id: 'bold', label: 'B', title: '加粗 \\textbf{...}', before: '\\textbf{', after: '}' },
      { id: 'italic', label: 'I', title: '斜体 \\textit{...}', before: '\\textit{', after: '}' },
      { id: 'heiti', label: '黑', title: '黑体 {\\heiti ...} (Alt+Shift+H)', before: '{\\heiti ', after: '}' },
      { id: 'kaishu', label: '楷', title: '楷体 {\\kaishu ...} (Alt+Shift+K)', before: '{\\kaishu ', after: '}' },
      { id: 'math', label: '$', title: '行内公式 $...$ (Cmd/Ctrl+Shift+M)', before: '$', after: '$' },
      { id: 'cite', label: '引', title: '文献引用 \\cite{...}', before: '\\cite{', after: '}' },
      { id: 'struct', label: '∑', title: '用公式结构包裹选中内容 (Alt+M)' }
    ];

    var bar = el('div', {
      id: 'studio-selection-bar',
      className: 'studio-selection-bar',
      role: 'toolbar',
      'aria-label': '选中文本快捷格式',
      hidden: true
    });

    for (var i = 0; i < actions.length; i++) {
      (function (act) {
        var btn = el('button', {
          type: 'button',
          className: 'studio-sel-btn',
          'data-sel-act': act.id,
          title: act.title,
          textContent: act.label
        });
        btn.addEventListener('mousedown', function (e) {
          e.preventDefault();
        });
        btn.addEventListener('click', function () {
          hideSelectionBar();
          if (act.id === 'struct') {
            openMathPopover(null, 'struct');
          } else {
            insertCodeIntoEditor(act.before + '|$|' + act.after, {
              wrapBefore: act.before,
              wrapAfter: act.after
            });
          }
        });
        bar.appendChild(btn);
      })(actions[i]);
    }

    document.body.appendChild(bar);
    return bar;
  }

  function hideSelectionBar() {
    var bar = document.getElementById('studio-selection-bar');
    if (bar) {
      bar.hidden = true;
    }
  }

  function evaluateSelectionBar() {
    if (hasBlockingOverlayOpen()) {
      hideSelectionBar();
      return;
    }
    var view = getCmView();
    if (!view) {
      hideSelectionBar();
      return;
    }
    var cmContent = view.contentDOM || document.querySelector('.cm-content');
    if (cmContent && !cmContent.contains(document.activeElement)) {
      hideSelectionBar();
      return;
    }
    var sel = view.state.selection.main;
    var len = sel.to - sel.from;
    if (len < 1 || len > 500) {
      hideSelectionBar();
      return;
    }
    var coords = typeof view.coordsAtPos === 'function' ? view.coordsAtPos(sel.from) : null;
    if (!coords) {
      hideSelectionBar();
      return;
    }
    var bar = ensureSelectionBar();
    bar.hidden = false;
    var rect = bar.getBoundingClientRect();
    var w = rect.width || 220;
    var h = rect.height || 30;
    var left = Math.max(8, Math.min(coords.left, window.innerWidth - w - 8));
    var top = coords.top - h - 8;
    if (top < 50) {
      var endCoords = typeof view.coordsAtPos === 'function' ? view.coordsAtPos(sel.to) : coords;
      top = Math.min(window.innerHeight - h - 8, (endCoords ? endCoords.bottom : coords.bottom) + 8);
    }
    bar.style.left = left + 'px';
    bar.style.top = top + 'px';
  }

  // ---------------------------------------------------------------------------
  // Project Switcher & BibTeX Citation Discovery (for Command Palette & /引用)
  // ---------------------------------------------------------------------------

  var projectsCache = { ts: 0, list: [] };
  var citationsCache = { ts: 0, list: [] };

  function fetchUserProjectsCached() {
    var now = Date.now();
    if (projectsCache.ts && (now - projectsCache.ts) < 60000) {
      return Promise.resolve(projectsCache.list);
    }
    return fetch('/user/projects', { credentials: 'same-origin' })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (data) {
        var currentId = getProjectId();
        var rawList = (data && Array.isArray(data.projects)) ? data.projects : [];
        var filtered = [];
        for (var i = 0; i < rawList.length; i++) {
          var p = rawList[i];
          var pid = p._id || p.id;
          if (pid && String(pid) !== currentId) {
            filtered.push({ id: String(pid), name: p.name || '未命名项目' });
          }
        }
        projectsCache = { ts: Date.now(), list: filtered };
        return filtered;
      })
      .catch(function () {
        return projectsCache.list;
      });
  }

  function extractBibField(body, fieldName) {
    var re = new RegExp('\\b' + fieldName + '\\s*=\\s*', 'i');
    var m = re.exec(body);
    if (!m) return '';
    var i = m.index + m[0].length;
    var ch = body.charAt(i);
    if (ch === '{') {
      var depth = 0;
      var start = i + 1;
      for (; i < body.length; i++) {
        if (body.charAt(i) === '{') depth += 1;
        else if (body.charAt(i) === '}') {
          depth -= 1;
          if (depth === 0) {
            return body.slice(start, i).replace(/[{}]/g, '').replace(/\s+/g, ' ').trim();
          }
        }
      }
      return '';
    }
    if (ch === '"') {
      var endQ = body.indexOf('"', i + 1);
      return endQ > i ? body.slice(i + 1, endQ).replace(/[{}]/g, '').replace(/\s+/g, ' ').trim() : '';
    }
    var bare = /^([^,\r\n}]+)/.exec(body.slice(i));
    return bare ? bare[1].trim() : '';
  }

  function parseBibtexEntries(rawBib) {
    if (!rawBib || typeof rawBib !== 'string') {
      return [];
    }
    var results = [];
    var seen = {};
    var headerRe = /@([A-Za-z]+)\s*\{\s*([^,\s{}]+)\s*,/g;
    var match;
    while ((match = headerRe.exec(rawBib)) !== null) {
      var entryType = match[1].toLowerCase();
      if (entryType === 'comment' || entryType === 'preamble' || entryType === 'string') {
        continue;
      }
      var key = match[2].trim();
      var startPos = match.index + match[0].length;
      var depth = 1;
      var pos = startPos;
      while (pos < rawBib.length && depth > 0) {
        var ch = rawBib.charAt(pos);
        if (ch === '{') depth += 1;
        else if (ch === '}') depth -= 1;
        pos += 1;
      }
      var body = rawBib.slice(startPos, Math.max(startPos, pos - 1));
      if (!seen[key]) {
        seen[key] = true;
        results.push({
          key: key,
          type: entryType,
          title: extractBibField(body, 'title') || key,
          author: extractBibField(body, 'author') || extractBibField(body, 'editor') || '',
          year: extractBibField(body, 'year') || ''
        });
      }
      headerRe.lastIndex = pos;
    }
    return results;
  }

  function parseInlineBibitems(docText) {
    if (!docText) return [];
    var out = [];
    var re = /\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}\s*([^\n]*)/g;
    var m;
    while ((m = re.exec(docText)) !== null) {
      out.push({
        key: m[1].trim(),
        type: 'bibitem',
        title: (m[2] || m[1]).trim(),
        author: '',
        year: ''
      });
    }
    return out;
  }

  async function fetchProjectCitationsCached() {
    var now = Date.now();
    if (citationsCache.ts && (now - citationsCache.ts) < 30000) {
      return citationsCache.list;
    }
    var projectId = getProjectId();
    if (!projectId) {
      return [];
    }

    var candidateIds = [];
    var seenIds = {};
    function pushId(id) {
      if (id && !seenIds[id]) {
        seenIds[id] = true;
        candidateIds.push(id);
      }
    }

    // 1. Direct lookup from file tree DOM for visible .bib entries
    var fileNodes = document.querySelectorAll('#ide-redesign-file-tree [data-file-id]');
    for (var i = 0; i < fileNodes.length; i++) {
      var labelText = (fileNodes[i].textContent || '').trim();
      if (/\.bib\b/i.test(labelText)) {
        pushId(fileNodes[i].getAttribute('data-file-id'));
      }
    }

    // 2. Fallback via /project/:id/metadata for .bib docs inside collapsed folders or focus mode
    try {
      var metaRes = await fetch('/project/' + encodeURIComponent(projectId) + '/metadata', {
        credentials: 'same-origin'
      });
      if (metaRes.ok) {
        var metaJson = await metaRes.json();
        var pm = metaJson && metaJson.projectMeta ? metaJson.projectMeta : {};
        var docIds = Object.keys(pm);
        for (var d = 0; d < docIds.length && candidateIds.length < 8; d++) {
          var dm = pm[docIds[d]];
          if (dm && !dm.documentClass && (!dm.packageNames || !dm.packageNames.length)) {
            pushId(docIds[d]);
          }
        }
      }
    } catch (metaErr) {
      // Ignore metadata lookup error
    }

    var allEntries = [];
    var seenKeys = {};

    for (var k = 0; k < candidateIds.length; k++) {
      try {
        var docRes = await fetch(
          '/Project/' + encodeURIComponent(projectId) + '/doc/' + encodeURIComponent(candidateIds[k]) + '/download',
          { credentials: 'same-origin' }
        );
        if (!docRes.ok) continue;
        var text = await docRes.text();
        if (/@[A-Za-z]+\s*\{/.test(text)) {
          var parsed = parseBibtexEntries(text);
          for (var p = 0; p < parsed.length; p++) {
            if (!seenKeys[parsed[p].key]) {
              seenKeys[parsed[p].key] = true;
              allEntries.push(parsed[p]);
            }
          }
        }
      } catch (docErr) {
        // Ignore single doc download error
      }
    }

    // 3. Also inspect active editor buffer for \bibitem{} or direct .bib buffer
    var view = getCmView();
    if (view) {
      var activeText = view.state.doc.toString();
      var extras = /@[A-Za-z]+\s*\{/.test(activeText)
        ? parseBibtexEntries(activeText)
        : parseInlineBibitems(activeText);
      for (var e = 0; e < extras.length; e++) {
        if (!seenKeys[extras[e].key]) {
          seenKeys[extras[e].key] = true;
          allEntries.push(extras[e]);
        }
      }
    }

    citationsCache = { ts: Date.now(), list: allEntries };
    return allEntries;
  }

  // ---------------------------------------------------------------------------
  // IME-Safe Slash Command Menu (#studio-slash-menu)
  // ---------------------------------------------------------------------------

  var slashState = {
    open: false,
    from: 0,
    to: 0,
    query: '',
    items: [],
    activeIndex: 0
  };

  function ensureSlashMenu() {
    var existing = document.getElementById('studio-slash-menu');
    if (existing) {
      return existing;
    }
    var menu = el(
      'div',
      {
        id: 'studio-slash-menu',
        className: 'studio-slash-menu',
        role: 'listbox',
        'aria-label': '斜杠命令',
        hidden: true
      },
      [
        el('div', { className: 'studio-slash-head' }, [
          el('span', { className: 'studio-slash-query', textContent: '/' }),
          el('span', { className: 'studio-slash-hint', textContent: '↑↓ 选择 · Enter 插入 · Esc 关闭' })
        ]),
        el('div', { className: 'studio-slash-list' }),
        el('div', { className: 'studio-slash-empty', hidden: true, textContent: '未找到匹配命令' })
      ]
    );
    document.body.appendChild(menu);
    return menu;
  }

  function closeSlashMenu() {
    slashState.open = false;
    var menu = document.getElementById('studio-slash-menu');
    if (menu) {
      menu.hidden = true;
    }
  }

  function renderSlashMenu() {
    var menu = ensureSlashMenu();
    var queryEl = menu.querySelector('.studio-slash-query');
    var listEl = menu.querySelector('.studio-slash-list');
    var emptyEl = menu.querySelector('.studio-slash-empty');

    if (queryEl) {
      queryEl.textContent = '/' + slashState.query;
    }

    listEl.textContent = '';
    if (!slashState.items.length) {
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;

    if (slashState.activeIndex >= slashState.items.length) {
      slashState.activeIndex = 0;
    }

    for (var i = 0; i < slashState.items.length; i++) {
      (function (item, idx) {
        var isActive = idx === slashState.activeIndex;
        var row = el(
          'button',
          {
            type: 'button',
            role: 'option',
            className: 'studio-slash-item' + (isActive ? ' is-active' : ''),
            'aria-selected': isActive ? 'true' : 'false'
          },
          [
            el('span', { className: 'studio-slash-main' }, [
              el('span', { className: 'studio-slash-title', textContent: item.title }),
              el('span', { className: 'studio-slash-desc', textContent: item.desc })
            ]),
            el('code', { className: 'studio-slash-alias', textContent: item.alias })
          ]
        );
        row.addEventListener('mousedown', function (e) {
          e.preventDefault();
        });
        row.addEventListener('mouseenter', function () {
          setSlashActiveIndex(idx);
        });
        row.addEventListener('click', function () {
          var range = { from: slashState.from, to: slashState.to };
          closeSlashMenu();
          executeSlashItem(item, range);
        });
        listEl.appendChild(row);
      })(slashState.items[i], i);
    }
  }

  function setSlashActiveIndex(nextIdx) {
    if (!slashState.items.length) {
      return;
    }
    var count = slashState.items.length;
    slashState.activeIndex = ((nextIdx % count) + count) % count;
    var menu = document.getElementById('studio-slash-menu');
    if (!menu) return;
    var rows = menu.querySelectorAll('.studio-slash-item');
    for (var i = 0; i < rows.length; i++) {
      var active = i === slashState.activeIndex;
      rows[i].classList.toggle('is-active', active);
      rows[i].setAttribute('aria-selected', active ? 'true' : 'false');
      if (active && typeof rows[i].scrollIntoView === 'function') {
        rows[i].scrollIntoView({ block: 'nearest' });
      }
    }
  }

  function positionSlashMenu(view, slashFrom) {
    var menu = ensureSlashMenu();
    var coords = typeof view.coordsAtPos === 'function' ? view.coordsAtPos(slashFrom) : null;
    if (!coords) {
      closeSlashMenu();
      return;
    }
    menu.hidden = false;
    var rect = menu.getBoundingClientRect();
    var menuW = rect.width || 324;
    var menuH = rect.height || 260;

    var left = Math.max(8, Math.min(coords.left, window.innerWidth - menuW - 8));
    var spaceBelow = window.innerHeight - coords.bottom;
    var top;
    if (spaceBelow < Math.min(menuH + 12, 260) && coords.top > 220) {
      top = Math.max(8, coords.top - menuH - 6);
    } else {
      top = Math.min(window.innerHeight - menuH - 8, coords.bottom + 6);
    }

    menu.style.left = left + 'px';
    menu.style.top = Math.max(8, top) + 'px';
  }

  function detectSlashMatch(lineText, cursorInLine) {
    var beforeCaret = lineText.slice(0, cursorInLine);
    var match = /(?:^|\s)\/([^\s\\{}]*)$/.exec(beforeCaret);
    if (!match) {
      return null;
    }
    var slashIdx = beforeCaret.lastIndexOf('/');
    if (slashIdx < 0) {
      return null;
    }
    return {
      slashIdx: slashIdx,
      query: match[1]
    };
  }

  function evaluateSlashMenu() {
    var view = getCmView();
    if (!view) {
      closeSlashMenu();
      return;
    }
    var cmContent = view.contentDOM || document.querySelector('.cm-content');
    if (cmContent && !cmContent.contains(document.activeElement)) {
      closeSlashMenu();
      return;
    }

    var sel = view.state.selection.main;
    if (sel.from !== sel.to) {
      closeSlashMenu();
      return;
    }

    var line = view.state.doc.lineAt(sel.head);
    var parsed = detectSlashMatch(line.text, sel.head - line.from);
    if (!parsed) {
      closeSlashMenu();
      return;
    }

    var nextFrom = line.from + parsed.slashIdx;
    var nextTo = sel.head;
    var filtered = filterSlashItems(parsed.query);

    var queryChanged = slashState.query !== parsed.query;
    slashState.open = true;
    slashState.from = nextFrom;
    slashState.to = nextTo;
    slashState.query = parsed.query;
    slashState.items = filtered;
    if (queryChanged) {
      slashState.activeIndex = 0;
    }

    renderSlashMenu();
    positionSlashMenu(view, nextFrom);
  }

  // ---------------------------------------------------------------------------
  // Command Palette (Cmd/Ctrl + K, #studio-cmd-palette)
  // ---------------------------------------------------------------------------

  function buildPaletteCommands() {
    var list = [];

    for (var i = 0; i < SLASH_ITEMS.length; i++) {
      (function (item) {
        list.push({
          id: item.id,
          group: item.group,
          title: item.title,
          desc: item.desc,
          alias: item.alias,
          shortcut: item.shortcut || item.alias,
          keywords: item.keywords,
          run: function () {
            executeSlashItem(item, null);
          }
        });
      })(SLASH_ITEMS[i]);
    }

    list.push({
      id: 'act-kaishu',
      group: '章节与中文',
      title: '楷体 (\\kaishu)',
      desc: '包裹选中文本为楷体',
      shortcut: 'Alt+Shift+K',
      keywords: ['楷体', 'kaishu', '字体'],
      run: function () {
        insertCodeIntoEditor('{\\kaishu |$|}', { wrapBefore: '{\\kaishu ', wrapAfter: '}' });
      }
    });

    list.push({
      id: 'act-songti',
      group: '章节与中文',
      title: '宋体 (\\songti)',
      desc: '包裹选中文本为宋体',
      shortcut: '',
      keywords: ['宋体', 'songti', '字体'],
      run: function () {
        insertCodeIntoEditor('{\\songti |$|}', { wrapBefore: '{\\songti ', wrapAfter: '}' });
      }
    });

    list.push({
      id: 'act-xelatex',
      group: '编辑与环境',
      title: '切换为 XeLaTeX 并重新编译',
      desc: '清理旧缓存并将当前项目设为 XeLaTeX 编译器',
      shortcut: '',
      keywords: ['xelatex', '编译', '中文', 'compiler'],
      run: function () {
        switchToXeLaTeXAndRecompile(null);
      }
    });

    list.push({
      id: 'act-focus',
      group: '编辑与环境',
      title: getFocusMode() ? '退出专注模式' : '进入专注模式',
      desc: '隐藏左侧栏以扩展源码与 PDF 空间',
      shortcut: 'Alt+Shift+F',
      keywords: ['focus', '专注', '全屏', '侧栏'],
      run: function () {
        setFocusMode(!getFocusMode());
      }
    });

    list.push({
      id: 'act-spell',
      group: '编辑与环境',
      title: getHideSpellcheck() ? '显示拼写红线' : '隐藏拼写红线',
      desc: '切换编辑器内英文拼写检查红线显示',
      shortcut: '',
      keywords: ['拼写', '红线', 'spellcheck', 'underline'],
      run: function () {
        setHideSpellcheck(!getHideSpellcheck());
      }
    });

    for (var t = 0; t < THEMES.length; t++) {
      (function (th) {
        list.push({
          id: 'act-theme-' + th.id,
          group: '主题与护眼',
          title: '切换主题：' + th.label,
          desc: '立即切换整个工作区外观配色',
          shortcut: '',
          keywords: ['主题', 'theme', th.id, th.label],
          run: function () {
            setTheme(th.id);
          }
        });
      })(THEMES[t]);
    }

    for (var f = 0; f < PDF_FILTERS.length; f++) {
      (function (pf) {
        list.push({
          id: 'act-pdf-' + pf.id,
          group: '主题与护眼',
          title: 'PDF 护眼模式：' + pf.label,
          desc: '仅调整右侧 PDF 预览画布色温',
          shortcut: '',
          keywords: ['pdf', '护眼', 'filter', pf.id, pf.label],
          run: function () {
            setPdfFilter(pf.id, true);
          }
        });
      })(PDF_FILTERS[f]);
    }

    return list;
  }

  var paletteState = {
    mode: 'all',
    replaceRange: null,
    items: [],
    activeIndex: 0
  };

  function buildCitationCommands(replaceRange) {
    var list = [];
    for (var i = 0; i < citationsCache.list.length; i++) {
      (function (entry) {
        var metaParts = [];
        if (entry.author) metaParts.push(entry.author);
        if (entry.year) metaParts.push(entry.year);
        list.push({
          id: 'cite-' + entry.key,
          group: '文献引用 (.bib)',
          title: entry.title,
          desc: metaParts.length ? metaParts.join(' · ') : ('类型：' + entry.type),
          keyTag: entry.key,
          keywords: [entry.key, entry.title, entry.author, entry.year, 'bib', 'cite', '引用', '文献'],
          run: function () {
            insertCodeIntoEditor('\\cite{' + entry.key + '}', { replaceRange: replaceRange });
          }
        });
      })(citationsCache.list[i]);
    }
    return list;
  }

  function buildProjectSwitchCommands() {
    var list = [];
    for (var i = 0; i < projectsCache.list.length; i++) {
      (function (proj) {
        list.push({
          id: 'proj-' + proj.id,
          group: '切换项目',
          title: proj.name,
          desc: '打开项目编辑器',
          keyTag: '项目',
          keywords: [proj.name, 'project', '项目', '切换', 'open'],
          run: function () {
            window.location.assign('/project/' + encodeURIComponent(proj.id));
          }
        });
      })(projectsCache.list[i]);
    }
    return list;
  }

  function ensureCommandPalette() {
    var existing = document.getElementById('studio-cmd-palette');
    if (existing) {
      return existing;
    }

    var input = el('input', {
      type: 'text',
      id: 'studio-palette-input',
      className: 'studio-palette-input',
      placeholder: '输入中文或命令名称（如 三线表、公式、引用、项目、XeLaTeX）…',
      autocomplete: 'off',
      spellcheck: 'false'
    });

    var listEl = el('div', {
      id: 'studio-palette-list',
      className: 'studio-palette-list',
      role: 'listbox'
    });

    function closePalette() {
      backdrop.hidden = true;
      paletteState.mode = 'all';
      paletteState.replaceRange = null;
    }

    function setActive(nextIdx) {
      if (!paletteState.items.length) return;
      var count = paletteState.items.length;
      paletteState.activeIndex = ((nextIdx % count) + count) % count;
      var rows = listEl.querySelectorAll('.studio-palette-item');
      for (var i = 0; i < rows.length; i++) {
        var active = i === paletteState.activeIndex;
        rows[i].classList.toggle('is-active', active);
        rows[i].setAttribute('aria-selected', active ? 'true' : 'false');
        if (active && typeof rows[i].scrollIntoView === 'function') {
          rows[i].scrollIntoView({ block: 'nearest' });
        }
      }
    }

    function runActive() {
      var target = paletteState.items[paletteState.activeIndex];
      if (!target) return;
      closePalette();
      target.run();
    }

    function renderList(query) {
      var all = paletteState.mode === 'citations'
        ? buildCitationCommands(paletteState.replaceRange)
        : buildPaletteCommands()
            .concat(buildCitationCommands(null))
            .concat(buildProjectSwitchCommands());

      var scored = [];
      for (var i = 0; i < all.length; i++) {
        var sc = matchItemScore(query, all[i]);
        if (sc > 0) {
          scored.push({ cmd: all[i], score: sc, order: i });
        }
      }
      if (query && query.trim()) {
        scored.sort(function (a, b) {
          if (b.score !== a.score) return b.score - a.score;
          return a.order - b.order;
        });
      }

      paletteState.items = scored.map(function (s) {
        return s.cmd;
      });
      paletteState.activeIndex = 0;
      listEl.textContent = '';

      if (!paletteState.items.length) {
        var emptyText = paletteState.mode === 'citations'
          ? '当前项目未找到 .bib 文献条目（可在 references.bib 中添加）'
          : '未找到匹配命令';
        listEl.appendChild(
          el('div', { className: 'studio-slash-empty', textContent: emptyText })
        );
        return;
      }

      var lastGroup = '';
      var showGroups = !query || !query.trim();

      for (var k = 0; k < paletteState.items.length; k++) {
        (function (cmd, idx) {
          if (showGroups && cmd.group !== lastGroup) {
            lastGroup = cmd.group;
            listEl.appendChild(el('div', { className: 'studio-palette-group', textContent: cmd.group }));
          }
          var isActive = idx === 0;
          var rightNode = null;
          if (cmd.keyTag) {
            rightNode = el('span', { className: 'studio-palette-item-right' }, [
              el('code', { className: 'studio-palette-key', textContent: cmd.keyTag })
            ]);
          } else if (cmd.shortcut) {
            rightNode = el('span', { className: 'studio-palette-item-right' }, [
              el('kbd', { className: 'studio-kbd', textContent: cmd.shortcut })
            ]);
          }
          var row = el(
            'button',
            {
              type: 'button',
              role: 'option',
              className: 'studio-palette-item' + (isActive ? ' is-active' : ''),
              'aria-selected': isActive ? 'true' : 'false'
            },
            [
              el('span', { className: 'studio-palette-item-main' }, [
                el('span', { className: 'studio-palette-item-title', textContent: cmd.title }),
                el('span', { className: 'studio-palette-item-desc', textContent: cmd.desc })
              ]),
              rightNode
            ]
          );
          row.addEventListener('mouseenter', function () {
            setActive(idx);
          });
          row.addEventListener('click', function () {
            closePalette();
            cmd.run();
          });
          listEl.appendChild(row);
        })(paletteState.items[k], k);
      }
    }

    input.addEventListener('input', function () {
      renderList(input.value);
    });

    input.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive(paletteState.activeIndex + 1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive(paletteState.activeIndex - 1);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        runActive();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closePalette();
      }
    });

    var dialog = el('div', { className: 'studio-palette-dialog' }, [
      el('div', { className: 'studio-palette-search' }, [input]),
      listEl,
      el('div', { className: 'studio-palette-foot' }, [
        el('span', { textContent: '↑↓ 移动 · Enter 执行 · Esc 关闭' }),
        el('span', { textContent: '正文输入 / 亦可快速唤起' })
      ])
    ]);

    var backdrop = el(
      'div',
      {
        id: 'studio-cmd-palette',
        className: 'studio-modal-backdrop',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': '命令与插入面板',
        hidden: true
      },
      [dialog]
    );

    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop) {
        closePalette();
      }
    });

    backdrop._renderList = renderList;
    backdrop._input = input;
    document.body.appendChild(backdrop);
    return backdrop;
  }

  function openCommandPalette() {
    closeAllFloatingPopovers('palette');
    var palette = ensureCommandPalette();
    paletteState.mode = 'all';
    paletteState.replaceRange = null;
    palette._input.placeholder = '输入中文或命令名称（如 三线表、公式、引用、项目、XeLaTeX）…';
    palette._input.value = '';
    palette._renderList('');
    palette.hidden = false;
    palette._input.focus();

    Promise.all([fetchUserProjectsCached(), fetchProjectCitationsCached()]).then(function () {
      if (!palette.hidden && paletteState.mode === 'all') {
        palette._renderList(palette._input.value);
      }
    });
  }

  function openCitationPalette(replaceRange) {
    closeAllFloatingPopovers('palette');
    var palette = ensureCommandPalette();
    paletteState.mode = 'citations';
    paletteState.replaceRange = replaceRange || null;
    palette._input.placeholder = '检索 .bib 文献（标题、作者、年份或 BibTeX key）…';
    palette._input.value = '';
    palette._renderList('');
    palette.hidden = false;
    palette._input.focus();

    fetchProjectCitationsCached().then(function () {
      if (!palette.hidden && paletteState.mode === 'citations') {
        palette._renderList(palette._input.value);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Unified "排版" Popover (#studio-prefs-popover)
  // ---------------------------------------------------------------------------

  function ensurePrefsPopover() {
    var existing = document.getElementById('studio-prefs-popover');
    if (existing) {
      return existing;
    }

    function buildSegmented(prefName, optionsList, ariaLabel, onPick) {
      var group = el('div', {
        className: 'studio-seg',
        role: 'radiogroup',
        'aria-label': ariaLabel
      });
      for (var i = 0; i < optionsList.length; i++) {
        (function (opt) {
          var btn = el('button', {
            type: 'button',
            role: 'radio',
            className: 'studio-seg-opt',
            'data-pref': prefName,
            'data-val': opt.id,
            'aria-checked': 'false',
            tabindex: '-1',
            textContent: opt.label
          });
          btn.addEventListener('click', function () {
            onPick(opt.id);
          });
          group.appendChild(btn);
        })(optionsList[i]);
      }
      bindRadioGroupKeys(group, '.studio-seg-opt', function (target) {
        var v = target.getAttribute('data-val');
        if (v) onPick(v);
      });
      return group;
    }

    var decBtn = el('button', {
      type: 'button',
      className: 'studio-step-btn',
      'data-step': '-1',
      'aria-label': '减小字号',
      textContent: '−'
    });
    var sizeVal = el('span', {
      id: 'studio-size-val',
      className: 'studio-step-val',
      textContent: getEditorSize() + 'px'
    });
    var incBtn = el('button', {
      type: 'button',
      className: 'studio-step-btn',
      'data-step': '1',
      'aria-label': '增大字号',
      textContent: '+'
    });
    decBtn.addEventListener('click', function () {
      setEditorSize(getEditorSize() - 1);
    });
    incBtn.addEventListener('click', function () {
      setEditorSize(getEditorSize() + 1);
    });

    var spellSwitch = el(
      'button',
      {
        type: 'button',
        id: 'studio-spellcheck-switch',
        className: 'studio-switch',
        role: 'switch',
        'aria-checked': getHideSpellcheck() ? 'true' : 'false',
        'aria-label': '隐藏拼写红线'
      },
      [el('span', { className: 'studio-switch-thumb', 'aria-hidden': 'true' })]
    );
    spellSwitch.addEventListener('click', function () {
      setHideSpellcheck(!getHideSpellcheck());
    });

    var mathPrevSwitch = el(
      'button',
      {
        type: 'button',
        id: 'studio-math-preview-switch',
        className: 'studio-switch',
        role: 'switch',
        'aria-checked': getMathPreview() ? 'true' : 'false',
        'aria-label': '公式实时预览'
      },
      [el('span', { className: 'studio-switch-thumb', 'aria-hidden': 'true' })]
    );
    mathPrevSwitch.addEventListener('click', function () {
      setMathPreview(!getMathPreview());
    });

    var popover = el(
      'div',
      {
        id: 'studio-prefs-popover',
        className: 'studio-prefs-popover',
        role: 'dialog',
        'aria-label': '排版与外观设置',
        hidden: true
      },
      [
        el('div', { className: 'studio-pref-row' }, [
          el('span', { className: 'studio-pref-label', textContent: '界面主题' }),
          buildSegmented('theme', THEMES, '界面主题', function (v) {
            setTheme(v);
          })
        ]),
        el('div', { className: 'studio-pref-row' }, [
          el('span', { className: 'studio-pref-label', textContent: '编辑器字体' }),
          buildSegmented('editorFont', EDITOR_FONTS, '编辑器字体', function (v) {
            setEditorFont(v);
          })
        ]),
        el('div', { className: 'studio-pref-row' }, [
          el('span', { className: 'studio-pref-label', textContent: '字号' }),
          el('div', { className: 'studio-stepper' }, [decBtn, sizeVal, incBtn])
        ]),
        el('div', { className: 'studio-pref-row' }, [
          el('span', { className: 'studio-pref-label', textContent: '行距' }),
          buildSegmented('editorLh', EDITOR_LHS, '行距', function (v) {
            setEditorLh(v);
          })
        ]),
        el('div', { className: 'studio-pref-row' }, [
          el('span', { className: 'studio-pref-label', textContent: 'PDF 护眼' }),
          buildSegmented('pdfFilter', PDF_FILTERS, 'PDF 护眼', function (v) {
            setPdfFilter(v, true);
          })
        ]),
        el('div', { className: 'studio-pref-row' }, [
          el('span', { className: 'studio-pref-label', textContent: '隐藏拼写红线' }),
          spellSwitch
        ]),
        el('div', { className: 'studio-pref-row' }, [
          el('span', { className: 'studio-pref-label', textContent: '公式实时预览' }),
          mathPrevSwitch
        ])
      ]
    );

    document.body.appendChild(popover);
    syncAllControls();
    return popover;
  }

  function setPrefsPopoverOpen(open) {
    var popover = ensurePrefsPopover();
    var btn = document.getElementById('studio-prefs-btn');
    var next = Boolean(open);
    if (next) {
      closeAllFloatingPopovers('prefs');
    }
    popover.hidden = !next;
    if (btn) {
      btn.setAttribute('aria-expanded', next ? 'true' : 'false');
      btn.classList.toggle('is-active', next);
    }
    if (next && btn) {
      var rect = btn.getBoundingClientRect();
      var popRect = popover.getBoundingClientRect();
      var width = popRect.width || 344;
      var left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
      popover.style.left = left + 'px';
      popover.style.top = (rect.bottom + 6) + 'px';
      syncAllControls();
    }
  }

  function closeAllFloatingPopovers(except) {
    if (except !== 'slash') {
      closeSlashMenu();
    }
    hideMathPreview();
    hideSelectionBar();
    if (except !== 'prefs') {
      var prefs = document.getElementById('studio-prefs-popover');
      var prefsBtn = document.getElementById('studio-prefs-btn');
      if (prefs) prefs.hidden = true;
      if (prefsBtn) {
        prefsBtn.setAttribute('aria-expanded', 'false');
        prefsBtn.classList.remove('is-active');
      }
    }
    if (except !== 'palette') {
      var pal = document.getElementById('studio-cmd-palette');
      if (pal) pal.hidden = true;
    }
    if (except !== 'table') {
      var tbl = document.getElementById('studio-table-modal');
      if (tbl) tbl.hidden = true;
    }
    if (except !== 'math') {
      var math = document.getElementById('studio-math-popover');
      if (math) math.hidden = true;
    }
    if (except !== 'md') {
      var md = document.getElementById('studio-md-paste-modal');
      if (md) md.hidden = true;
    }
  }

  // ---------------------------------------------------------------------------
  // Click-to-Jump Chinese LaTeX Error Diagnostic Assistant
  // ---------------------------------------------------------------------------

  function triggerRecompileWhenReady(delayMs) {
    var startedAt = Date.now();
    var maxWaitMs = 4000;

    function attempt() {
      var compileBtn = document.querySelector('.compile-button');
      if (compileBtn && !compileBtn.disabled && compileBtn.getAttribute('aria-disabled') !== 'true') {
        compileBtn.click();
        return;
      }
      if (Date.now() - startedAt < maxWaitMs) {
        setTimeout(attempt, 180);
      }
    }

    setTimeout(attempt, delayMs);
  }

  async function switchToXeLaTeXAndRecompile(triggerBtn) {
    var projectId = getProjectId();
    var csrf = getCsrfToken();
    if (!projectId || !csrf) {
      if (triggerBtn) {
        triggerBtn.textContent = '缺少项目信息，请在左上角菜单切换 XeLaTeX';
      }
      return false;
    }

    var originalLabel = triggerBtn ? triggerBtn.textContent : '';
    var view = getCmView();
    var addedCtex = false;

    if (view && detectMissingChinesePreamble(view.state.doc.toString())) {
      var ctexRes = ensureChinesePreambleInEditor(view);
      addedCtex = Boolean(ctexRes && ctexRes.inserted);
    }

    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = addedCtex
        ? '正在添加中文宏包并切换 XeLaTeX…'
        : '正在切换为 XeLaTeX…';
    }

    try {
      var res = await fetch('/project/' + encodeURIComponent(projectId) + '/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN': csrf
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          compiler: 'xelatex',
          spellCheckLanguage: ''
        })
      });

      if (!res.ok) {
        throw new Error('HTTP ' + res.status);
      }

      try {
        await fetch('/project/' + encodeURIComponent(projectId) + '/output', {
          method: 'DELETE',
          headers: { 'X-CSRF-TOKEN': csrf },
          credentials: 'same-origin'
        });
      } catch (clearErr) {
        // Ignore non-fatal cache clear errors
      }

      if (triggerBtn) {
        triggerBtn.textContent = addedCtex
          ? '已添加中文宏包并切换 XeLaTeX，正在编译…'
          : '已切换为 XeLaTeX，正在重新编译…';
      }

      // Allow ShareDB OT to persist the preamble edit + Socket.IO compilerUpdated to propagate
      triggerRecompileWhenReady(addedCtex ? 780 : 520);
      return true;
    } catch (err) {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = originalLabel || '一键切换为 XeLaTeX 并重新编译';
      }
      return false;
    }
  }

  function extractLineNumber(locText) {
    if (!locText) {
      return 0;
    }
    var m = /(?:,\s*(?:line\s+)?|第\s*)(\d+)/i.exec(locText);
    return m ? parseInt(m[1], 10) : 0;
  }

  function isLocalProjectTexLocation(locText) {
    if (!locText) {
      return false;
    }
    if (/^\/usr\//i.test(locText.trim())) {
      return false;
    }
    return /\.tex\b/i.test(locText);
  }

  function formatLogLocation(locText) {
    var clean = (locText || '').replace(/\s+/g, ' ').trim();
    if (!clean) {
      return '';
    }
    if (/,\s*line\s+(\d+)/i.test(clean)) {
      return clean.replace(/,\s*line\s+(\d+)/i, ' · 第 $1 行');
    }
    if (/,\s*(\d+)$/.test(clean)) {
      return clean.replace(/,\s*(\d+)$/, ' · 第 $1 行');
    }
    return clean;
  }

  function extractLastMacroOnLine(lineStr) {
    if (!lineStr) {
      return '';
    }
    var matches = lineStr.match(/\\([A-Za-z@]+)/g);
    if (!matches || !matches.length) {
      return '';
    }
    for (var i = matches.length - 1; i >= 0; i--) {
      var name = matches[i].slice(1);
      if (!BOILERPLATE_MACROS[name]) {
        return name;
      }
    }
    return '';
  }

  function extractUndefinedMacro(rawTex, locText, context) {
    var src = rawTex || '';

    // 1. Authoritative TeX "<recently read> \macro" marker
    var recentMatch = /<recently read>\s*\\([A-Za-z@]+)/.exec(src);
    if (recentMatch && !BOILERPLATE_MACROS[recentMatch[1]]) {
      return recentMatch[1];
    }

    // 2. TeX "l.<num> ..." line (failing control sequence is last non-boilerplate macro on that line)
    var lineMatch = /^l\.\d+([^\n]*)/m.exec(src);
    if (lineMatch) {
      var lineMacro = extractLastMacroOnLine(lineMatch[1]);
      if (lineMacro) {
        return lineMacro;
      }
    }

    // 3. Remaining raw TeX log lines only (never Overleaf boilerplate prose)
    if (src) {
      var rawMacros = src.match(/\\([A-Za-z@]+)/g);
      if (rawMacros) {
        for (var i = 0; i < rawMacros.length; i++) {
          var candidate = rawMacros[i].slice(1);
          if (!BOILERPLATE_MACROS[candidate] && (CTEX_FONT_CMD_RE.test(candidate) || MACRO_TO_PACKAGE[candidate])) {
            return candidate;
          }
        }
        for (var j = 0; j < rawMacros.length; j++) {
          var fallbackName = rawMacros[j].slice(1);
          if (!BOILERPLATE_MACROS[fallbackName]) {
            return fallbackName;
          }
        }
      }
    }

    // 4. Collapsed-card fallback: inspect active CM6 source line directly
    if (context && context.docText && isLocalProjectTexLocation(locText)) {
      var lineNum = extractLineNumber(locText);
      if (lineNum > 0) {
        var docLines = context.docText.split('\n');
        var srcLine = docLines[lineNum - 1];
        if (srcLine) {
          var docMacros = srcLine.match(/\\([A-Za-z@]+)/g);
          if (docMacros) {
            for (var k = 0; k < docMacros.length; k++) {
              var docMacro = docMacros[k].slice(1);
              if (!BOILERPLATE_MACROS[docMacro] && (CTEX_FONT_CMD_RE.test(docMacro) || MACRO_TO_PACKAGE[docMacro])) {
                return docMacro;
              }
            }
            for (var m = 0; m < docMacros.length; m++) {
              var otherMacro = docMacros[m].slice(1);
              if (!BOILERPLATE_MACROS[otherMacro]) {
                return otherMacro;
              }
            }
          }
        }
      }
    }

    return '';
  }

  function diagnoseLogEntry(entryInfo, context) {
    var combined = entryInfo.combined;
    var loc = formatLogLocation(entryInfo.loc);
    var lineNum = isLocalProjectTexLocation(entryInfo.loc) ? extractLineNumber(entryInfo.loc) : 0;

    if (!entryInfo.isError) {
      if (
        entryInfo.isWarning &&
        /Citation [`']?[^'`\n]+[`']?.*undefined|Reference [`']?[^'`\n]+[`']?.*undefined|There were undefined references|There were undefined citations/i.test(combined)
      ) {
        return {
          ruleId: 'undef-ref-cite',
          severity: 'warning',
          loc: loc,
          lineNum: lineNum,
          title: '交叉引用或文献引用尚未解析',
          explain: '引用的 \\label{...} 标签或 .bib 文献键未找到，或首次编译后还需要再编译一次刷新编号。',
          fix: '请核对 \\cite{...} 与 .bib 文件中的键名是否一致，然后再次点击「重新编译」。',
          action: null
        };
      }
      return null;
    }

    // Rule 1: pdfLaTeX + Chinese / ctex / fontspec / xeCJK / Unicode character
    if (
      /Critical ctex Error|Fatal fontspec error|xeCJK|cannot be compiled with pdfTeX|needs XeLaTeX|requires XeLaTeX|Package inputenc Error|Unicode character [^\n]+ not set up for use with LaTeX|LaTeX Error: Unicode character|Font .+ not loadable: Metric \(TFM\) file not found/i.test(combined) ||
      (context.hasChinese && /pdfTeX|pdflatex|ctex|fontspec|xeCJK|UTF-8/i.test(combined))
    ) {
      return {
        ruleId: 'xelatex-required',
        severity: 'error',
        loc: loc,
        lineNum: lineNum,
        title: '当前编译器不支持中文排版（需切换为 XeLaTeX）',
        explain: '系统当前使用 pdfLaTeX 编译器，无法直接解析中文字符、ctex 宏包或系统中文字体。',
        fix: '点击下方按钮将项目编译器切换为 XeLaTeX 并自动重新编译。',
        action: {
          type: 'switch-xelatex',
          label: '一键切换为 XeLaTeX 并重新编译',
          primary: true
        }
      };
    }

    // Rule 2: Undefined control sequence
    if (/Undefined control sequence/i.test(combined)) {
      var macro = extractUndefinedMacro(entryInfo.rawTex || '', entryInfo.loc, context);
      var mappedPkg = macro && MACRO_TO_PACKAGE[macro] ? MACRO_TO_PACKAGE[macro] : '';
      var isCtexFontCmd = Boolean(macro) && CTEX_FONT_CMD_RE.test(macro);

      if (isCtexFontCmd) {
        return {
          ruleId: 'undef-ctex-macro',
          severity: 'error',
          loc: loc,
          lineNum: lineNum,
          title: '未定义中文排版命令 \\' + macro,
          explain: '该命令由 ctex 宏包提供，通常说明当前文档类不是 ctexart 或尚未切换为 XeLaTeX 编译器。',
          fix: '请将文档类设为 \\documentclass[UTF8]{ctexart}（或引入 ctex 宏包），并确保编译器为 XeLaTeX。',
          action: {
            type: 'switch-xelatex',
            label: '一键切换为 XeLaTeX 并重新编译',
            primary: true
          }
        };
      }

      var canAddPkg = Boolean(mappedPkg) && context.hasPreamble && !hasPackageInDoc(context.docText, mappedPkg);
      return {
        ruleId: 'undef-macro-' + (macro || 'generic'),
        severity: 'error',
        loc: loc,
        lineNum: lineNum,
        title: macro ? ('未定义的命令 \\' + macro) : '存在未定义的 LaTeX 命令',
        explain: '命令名称拼写有误，或使用了某个扩展宏包的命令却尚未在导言区加载对应宏包。',
        fix: mappedPkg
          ? ('检测到该命令来自 ' + mappedPkg + ' 宏包，可点击下方按钮自动补全到导言区。')
          : '请核对命令拼写（区分大小写），或确认导言区已写入对应的 \\usepackage{...}。',
        action: canAddPkg
          ? {
              type: 'add-package',
              pkg: mappedPkg,
              label: '自动补全 \\usepackage{' + mappedPkg + '} 到导言区',
              primary: true
            }
          : null
      };
    }

    // Rule 3: Missing $ inserted / Display math should end
    if (/Missing \$ inserted|Display math should end/i.test(combined)) {
      return {
        ruleId: 'missing-dollar',
        severity: 'error',
        loc: loc,
        lineNum: lineNum,
        title: '数学符号或下划线未放入公式环境',
        explain: '正文中直接出现了下划线 _、上标 ^ 或仅能在数学模式使用的命令，导致排版解析中断。',
        fix: '若是普通文本里的下划线请写作 \\_；若是数学公式，请用 $...$ 将表达式包裹起来。',
        action: null
      };
    }

    // Rule 4: File ... not found
    var fileMatch = /File [`']([^'`\n]+)[`'] not found/i.exec(combined);
    if (fileMatch) {
      return {
        ruleId: 'file-not-found-' + fileMatch[1],
        severity: 'error',
        loc: loc,
        lineNum: lineNum,
        title: '找不到文件「' + fileMatch[1] + '」',
        explain: '编译时未能找到指定的图片、子文档或 .sty 宏包文件。',
        fix: '请核对左侧文件树中的文件名大小写和目录路径；若为宏包文件，请确认宏包名称拼写正确。',
        action: null
      };
    }

    // Rule 5: Extra alignment tab / Misplaced \noalign
    if (/Extra alignment tab has been changed to \\cr|Misplaced \\noalign/i.test(combined)) {
      return {
        ruleId: 'table-alignment',
        severity: 'error',
        loc: loc,
        lineNum: lineNum,
        title: '表格列数不匹配或行尾漏写换行符',
        explain: '表格某一行的 & 分隔符数量超过了列格式定义，或上一行末尾漏写了换行命令 \\\\。',
        fix: '请核对 \\begin{tabular}{...} 中定义的列数，并确保数据行末尾补齐 \\\\（尤其在 \\midrule 或 \\bottomrule 之前）。',
        action: null
      };
    }

    // Rule 6: Runaway argument / Missing } / Too many }'s
    if (/Runaway argument|Missing \} inserted|Too many \}'s|File ended while scanning/i.test(combined)) {
      return {
        ruleId: 'unmatched-braces',
        severity: 'error',
        loc: loc,
        lineNum: lineNum,
        title: '花括号 { } 未成对闭合',
        explain: '某处命令参数漏写了右花括号 }，或多写了多余的 }，导致后续文本范围错乱。',
        fix: '请从报错所在行向上逐行检查，确认每个 { 都有与之配对的 }。',
        action: null
      };
    }

    // Rule 7: \begin{...} ended by \end{...} / Environment ... undefined
    var envMismatch = /\\begin\{([^}]+)\}[^\n]*ended by \\end\{([^}]+)\}/i.exec(combined);
    if (envMismatch) {
      return {
        ruleId: 'env-mismatch-' + envMismatch[1] + '-' + envMismatch[2],
        severity: 'error',
        loc: loc,
        lineNum: lineNum,
        title: '环境不匹配：\\begin{' + envMismatch[1] + '} 遇到 \\end{' + envMismatch[2] + '}',
        explain: '环境的开始标签与结束标签名称不一致，或内层环境忘记闭合。',
        fix: '请检查该区域内所有 \\begin{...} 与 \\end{...} 是否按嵌套顺序一一配对。',
        action: null
      };
    }

    var envUndef = /Environment ([^\s]+) undefined/i.exec(combined);
    if (envUndef) {
      var envName = envUndef[1];
      var envPkg = ENV_TO_PACKAGE[envName] || '';
      var canAddEnvPkg = Boolean(envPkg) && context.hasPreamble && !hasPackageInDoc(context.docText, envPkg);
      return {
        ruleId: 'env-undef-' + envName,
        severity: 'error',
        loc: loc,
        lineNum: lineNum,
        title: '未定义的环境「' + envName + '」',
        explain: '当前文档尚未引入提供该环境的宏包，或环境名称拼写错误。',
        fix: envPkg
          ? ('该环境依赖 ' + envPkg + ' 宏包，可点击下方按钮自动补全到导言区。')
          : '请检查环境名称拼写，或确认导言区已加载 amsmath、amsthm 等对应宏包。',
        action: canAddEnvPkg
          ? {
              type: 'add-package',
              pkg: envPkg,
              label: '自动补全 \\usepackage{' + envPkg + '} 到导言区',
              primary: true
            }
          : null
      };
    }

    // Rule 8: Missing \begin{document}
    if (/Missing \\begin\{document\}/i.test(combined)) {
      return {
        ruleId: 'missing-begin-document',
        severity: 'error',
        loc: loc,
        lineNum: lineNum,
        title: '导言区中出现了正文内容',
        explain: '在 \\begin{document} 之前写入了普通文字或漏写反斜杠的命令，LaTeX 无法将其作为导言区配置解析。',
        fix: '请将所有正文文字移到 \\begin{document} 之后，并检查导言区命令前是否遗漏了 \\。',
        action: null
      };
    }

    // Rule 9: Citation / Reference undefined
    if (/Citation [`']?[^'`\n]+[`']?.*undefined|Reference [`']?[^'`\n]+[`']?.*undefined|There were undefined references|There were undefined citations/i.test(combined)) {
      return {
        ruleId: 'undef-ref-cite',
        severity: 'error',
        loc: loc,
        lineNum: lineNum,
        title: '交叉引用或文献引用尚未解析',
        explain: '引用的 \\label{...} 标签或 .bib 文献键未找到，或首次编译后还需要再编译一次刷新编号。',
        fix: '请核对 \\cite{...} 与 .bib 文件中的键名是否一致，然后再次点击「重新编译」。',
        action: null
      };
    }

    // Rule 10: Emergency stop / Fatal error
    if (/Emergency stop|Fatal error occurred/i.test(combined)) {
      return {
        ruleId: 'emergency-stop',
        severity: 'error',
        loc: loc,
        lineNum: lineNum,
        title: '编译因前序错误提前中止',
        explain: '这是前面更早出现的错误引发的连锁终止，通常并非独立根因。',
        fix: '请优先修复上方第一条报错提示，然后再次点击「重新编译」。',
        action: null
      };
    }

    return null;
  }

  function collectDiagnostics() {
    var view = getCmView();
    var docText = view ? view.state.doc.toString() : '';
    var context = {
      docText: docText,
      hasChinese: /[\u4e00-\u9fff]/.test(docText),
      hasPreamble: findBeginDocumentOffset(docText) >= 0
    };

    var logsContent = document.querySelector('.logs-pane-content');
    var items = [];
    var seen = {};
    var rawErrorCount = 0;

    if (logsContent) {
      var entries = logsContent.querySelectorAll('.log-entry');
      var limit = Math.min(entries.length, 30);
      var singleCardRules = {
        'xelatex-required': true,
        'chinese-compile-hint': true,
        'emergency-stop': true
      };
      var groupedByRule = {};

      for (var i = 0; i < limit; i++) {
        var entry = entries[i];
        if (
          entry.querySelector('.log-entry-header-text-raw, .log-entry-header-text-info, .log-entry-header-text-success')
        ) {
          continue;
        }
        var errHeader = entry.querySelector('.log-entry-header-text-error');
        var warnHeader = entry.querySelector('.log-entry-header-text-warning');
        var isError = Boolean(errHeader) || entry.classList.contains('log-entry-error');
        var isWarning = Boolean(warnHeader) || entry.classList.contains('log-entry-warning');
        if (!isError && !isWarning) {
          continue;
        }
        if (isError) {
          rawErrorCount += 1;
        }

        var headerNode = errHeader || warnHeader;
        var locNode = entry.querySelector('.log-entry-location');
        var rawBodyNode = entry.querySelector('.log-entry-content-raw');
        var bodyNode = entry.querySelector('.log-entry-content');
        var headerText = headerNode ? headerNode.textContent.trim() : '';
        var locText = locNode ? locNode.textContent.trim() : '';
        var rawTex = rawBodyNode ? rawBodyNode.textContent.trim() : '';
        var bodyText = rawTex || (bodyNode ? bodyNode.textContent.trim() : '');
        var combined = (headerText + '\n' + bodyText).trim();
        if (!combined) {
          continue;
        }

        var diag = diagnoseLogEntry(
          {
            isError: isError,
            isWarning: isWarning,
            loc: locText,
            rawTex: rawTex,
            combined: combined
          },
          context
        );

        if (diag) {
          if (singleCardRules[diag.ruleId]) {
            if (!groupedByRule[diag.ruleId]) {
              diag._matchCount = 1;
              groupedByRule[diag.ruleId] = diag;
              items.push(diag);
            } else {
              groupedByRule[diag.ruleId]._matchCount += 1;
              if (!groupedByRule[diag.ruleId].loc && diag.loc) {
                groupedByRule[diag.ruleId].loc = diag.loc;
              }
              if (!groupedByRule[diag.ruleId].lineNum && diag.lineNum) {
                groupedByRule[diag.ruleId].lineNum = diag.lineNum;
              }
            }
          } else {
            var key = diag.ruleId + '|' + diag.loc;
            if (!seen[key]) {
              seen[key] = true;
              items.push(diag);
            }
          }
        }
      }

      var groupedKeys = Object.keys(groupedByRule);
      for (var g = 0; g < groupedKeys.length; g++) {
        var gItem = groupedByRule[groupedKeys[g]];
        if (gItem._matchCount > 1) {
          gItem.loc = gItem.loc
            ? (gItem.loc + ' 等 ' + gItem._matchCount + ' 处')
            : ('共 ' + gItem._matchCount + ' 处报错');
        }
      }

      if (groupedByRule['xelatex-required']) {
        items = items.filter(function (item) {
          return item.ruleId !== 'undef-ctex-macro';
        });
      }
    }

    var pdfMessages = document.querySelector('.pdf-preview-messages');
    var pdfMsgText = '';
    if (pdfMessages) {
      var clone = pdfMessages.cloneNode(true);
      var existingToast = clone.querySelector('#studio-diag-toast');
      if (existingToast) {
        existingToast.remove();
      }
      pdfMsgText = clone.textContent.replace(/\s+/g, ' ').trim();
    }

    var hasPdfErrorMsg = /Compile Error|编译错误|PDF rendering error|timed out|failed to compile/i.test(pdfMsgText);

    var missingCjkPreamble = detectMissingChinesePreamble(docText);
    var hasAnyCompileError = rawErrorCount > 0 || hasPdfErrorMsg;

    if (!items.length && hasAnyCompileError && context.hasChinese && /ctex|xeCJK|fontspec/i.test(docText)) {
      items.push({
        ruleId: 'chinese-compile-hint',
        severity: 'error',
        loc: '',
        lineNum: 0,
        title: '检测到中文文档编译失败（建议使用 XeLaTeX）',
        explain: '文档包含中文内容或 ctex 宏包，若当前编译器为 pdfLaTeX 将无法正常输出 PDF。',
        fix: '可点击下方按钮一键切换为 XeLaTeX 并重新编译，或展开日志查看具体行号。',
        action: {
          type: 'switch-xelatex',
          label: '一键切换为 XeLaTeX 并重新编译',
          primary: true
        }
      });
    }

    // Proactive CJK preamble check (catches silent Missing character warnings swallowed by Overleaf parser)
    if (missingCjkPreamble) {
      var xelatexItem = null;
      for (var xi = 0; xi < items.length; xi++) {
        if (items[xi].ruleId === 'xelatex-required' || items[xi].ruleId === 'chinese-compile-hint') {
          xelatexItem = items[xi];
          break;
        }
      }

      if (xelatexItem) {
        xelatexItem.title = '当前文档缺少中文宏包且需切换为 XeLaTeX';
        xelatexItem.explain = '文档使用标准英文文档类且包含中文，pdfLaTeX 无法编译中文；仅切换 XeLaTeX 仍需在导言区添加 \\usepackage[UTF8]{ctex} 才能显示中文字体。';
        xelatexItem.fix = '点击下方按钮自动补全中文宏包、切换为 XeLaTeX 并重新编译。';
        xelatexItem.action = {
          type: 'switch-xelatex',
          label: '一键添加中文支持并切换 XeLaTeX 编译',
          primary: true
        };
      } else {
        items.unshift({
          ruleId: 'missing-cjk-preamble',
          severity: hasAnyCompileError ? 'error' : 'warning',
          loc: '',
          lineNum: 1,
          title: '未加载中文支持宏包（PDF 中文字将无法显示）',
          explain: '当前文档使用标准英文文档类且正文包含中文。仅切换 XeLaTeX 不足以加载中文字体，必须在导言区添加 \\usepackage[UTF8]{ctex}。',
          fix: '点击下方按钮自动添加中文宏包、切换为 XeLaTeX 并重新编译。',
          action: {
            type: 'switch-xelatex',
            label: '一键添加中文支持并用 XeLaTeX 编译',
            primary: true
          }
        });
      }
    }

    items.sort(function (a, b) {
      var aTop = a.ruleId === 'xelatex-required' || a.ruleId === 'missing-cjk-preamble';
      var bTop = b.ruleId === 'xelatex-required' || b.ruleId === 'missing-cjk-preamble';
      if (aTop && !bTop) return -1;
      if (bTop && !aTop) return 1;
      if (a.severity !== b.severity) return a.severity === 'error' ? -1 : 1;
      return 0;
    });

    return {
      items: items.slice(0, 6),
      rawErrorCount: rawErrorCount,
      hasPdfErrorMsg: hasPdfErrorMsg,
      missingCjkPreamble: missingCjkPreamble
    };
  }

  function renderDiagnosticActionButton(action) {
    var btn = el('button', {
      type: 'button',
      className: 'studio-diag-action-btn' + (action.primary ? ' studio-diag-action-primary' : ''),
      textContent: action.label
    });

    btn.addEventListener('click', function () {
      if (action.type === 'switch-xelatex') {
        switchToXeLaTeXAndRecompile(btn);
      } else if (action.type === 'add-package' && action.pkg) {
        var res = addPackageToPreamble(action.pkg);
        if (res.ok) {
          btn.disabled = true;
          btn.textContent = '已添加 \\usepackage{' + action.pkg + '}，正在重新编译…';
          triggerRecompileWhenReady(260);
        } else {
          btn.textContent = '请先切换到包含 \\begin{document} 的主文档';
        }
      }
    });

    return btn;
  }

  function buildDiagPanel(items) {
    var listItems = [];
    for (var i = 0; i < items.length; i++) {
      (function (item) {
        var locWidget = null;
        if (item.lineNum > 0) {
          var jumpBtn = el('button', {
            type: 'button',
            className: 'studio-diag-jump-btn',
            title: '跳转到编辑器第 ' + item.lineNum + ' 行',
            textContent: (item.loc || ('第 ' + item.lineNum + ' 行')) + ' ↗'
          });
          jumpBtn.addEventListener('click', function () {
            jumpToEditorLine(item.lineNum);
          });
          locWidget = jumpBtn;
        } else if (item.loc) {
          locWidget = el('span', { className: 'studio-diag-item-loc', textContent: item.loc });
        }

        var head = el('div', { className: 'studio-diag-item-head' }, [
          el('span', { className: 'studio-diag-item-title', textContent: item.title }),
          locWidget
        ]);

        var children = [
          head,
          el('p', { className: 'studio-diag-item-explain', textContent: item.explain }),
          el('p', { className: 'studio-diag-item-fix', textContent: item.fix })
        ];

        if (item.action) {
          children.push(
            el('div', { className: 'studio-diag-item-actions' }, [
              renderDiagnosticActionButton(item.action)
            ])
          );
        }

        listItems.push(
          el(
            'li',
            {
              className: 'studio-diag-item',
              'data-severity': item.severity
            },
            children
          )
        );
      })(items[i]);
    }

    return el(
      'section',
      {
        id: 'studio-diag-panel',
        className: 'studio-diag-panel',
        'aria-label': '中文编译诊断'
      },
      [
        el('div', { className: 'studio-diag-head' }, [
          el('h3', { className: 'studio-diag-title', textContent: '中文编译诊断' }),
          el('span', {
            className: 'studio-diag-count',
            textContent: '已解析 ' + items.length + ' 条提示'
          })
        ]),
        el('ul', { className: 'studio-diag-list' }, listItems)
      ]
    );
  }

  function buildDiagToast(primaryItem, isWarningOnly) {
    var actions = [];
    if (primaryItem && primaryItem.action && primaryItem.action.type === 'switch-xelatex') {
      var fixLabel = isWarningOnly
        ? '一键添加中文支持并重编译'
        : (primaryItem.action.label.indexOf('中文支持') >= 0
          ? '一键添加中文支持并切换 XeLaTeX'
          : '一键切换 XeLaTeX');
      var quickFixBtn = el('button', {
        type: 'button',
        className: 'studio-diag-toast-fix',
        textContent: fixLabel
      });
      quickFixBtn.addEventListener('click', function () {
        switchToXeLaTeXAndRecompile(quickFixBtn);
      });
      actions.push(quickFixBtn);
    }

    var openBtn = el('button', {
      type: 'button',
      className: 'studio-diag-toast-open',
      textContent: '查看中文诊断'
    });
    openBtn.addEventListener('click', function () {
      var logBtn = document.querySelector('.log-btn');
      if (logBtn) {
        logBtn.click();
      }
    });
    actions.push(openBtn);

    var summaryText;
    if (isWarningOnly) {
      summaryText = '检测到文档含中文，但导言区未引入 ctex 宏包，PDF 中文字可能不显示';
    } else if (primaryItem) {
      summaryText = '编译遇到错误：' + primaryItem.title;
    } else {
      summaryText = '编译遇到错误，点击查看中文诊断与修复建议';
    }

    return el(
      'div',
      {
        id: 'studio-diag-toast',
        className: 'studio-diag-toast',
        'data-severity': isWarningOnly ? 'warning' : 'error',
        role: 'status',
        'aria-live': 'polite'
      },
      [
        el('span', { className: 'studio-diag-toast-text', textContent: summaryText }),
        el('div', { className: 'studio-diag-toast-actions' }, actions)
      ]
    );
  }

  // ---------------------------------------------------------------------------
  // Quiet Editor Top-Bar Controls (#studio-editor-controls)
  // ---------------------------------------------------------------------------

  function createEditorControls() {
    var wordCountEl = el('span', {
      id: 'studio-word-count',
      className: 'studio-word-count',
      role: 'status',
      title: '正文实时字数统计（已排除导言区与公式）',
      textContent: '中文 0 字 · 0 词'
    });

    var cmdBtn = el(
      'button',
      {
        type: 'button',
        id: 'studio-cmd-btn',
        className: 'studio-tb-btn',
        'aria-haspopup': 'dialog',
        title: '命令与插入面板 (' + (IS_MAC ? 'Cmd+K' : 'Ctrl+K') + ')'
      },
      [
        el('span', { textContent: '插入' }),
        el('kbd', { className: 'studio-kbd', textContent: IS_MAC ? '⌘K' : 'Ctrl K' })
      ]
    );
    cmdBtn.addEventListener('click', openCommandPalette);

    var prefsBtn = el(
      'button',
      {
        type: 'button',
        id: 'studio-prefs-btn',
        className: 'studio-tb-btn',
        'aria-haspopup': 'dialog',
        'aria-expanded': 'false',
        'aria-controls': 'studio-prefs-popover',
        title: '排版、字体与外观设置'
      },
      [
        el('span', { textContent: '排版' }),
        buildChevronSvg()
      ]
    );
    prefsBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      var popover = ensurePrefsPopover();
      setPrefsPopoverOpen(popover.hidden);
    });

    var isFocused = getFocusMode();
    var focusBtn = el(
      'button',
      {
        type: 'button',
        id: 'studio-focus-toggle',
        className: 'studio-tb-btn studio-tb-icon-btn' + (isFocused ? ' is-active' : ''),
        'aria-pressed': isFocused ? 'true' : 'false',
        'aria-label': '专注模式',
        title: '专注模式 (Alt+Shift+F)'
      },
      [
        svgEl(
          '0 0 20 20',
          'studio-tb-icon',
          15,
          15,
          '<path d="M3.5 7.5V4.5a1 1 0 0 1 1-1h3M12.5 3.5h3a1 1 0 0 1 1 1v3M16.5 12.5v3a1 1 0 0 1-1 1h-3M7.5 16.5h-3a1 1 0 0 1-1-1v-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
        )
      ]
    );
    focusBtn.addEventListener('click', function () {
      setFocusMode(!getFocusMode());
    });

    return el('div', { id: 'studio-editor-controls', className: 'studio-editor-controls' }, [
      wordCountEl,
      cmdBtn,
      prefsBtn,
      focusBtn
    ]);
  }

  // ---------------------------------------------------------------------------
  // Editor Workspace Orchestration (/project/:id)
  // ---------------------------------------------------------------------------

  function initEditorPage() {
    var scheduled = false;
    var lastDiagSig = '';
    var observedLogsPane = null;
    var logsAttrObserver = null;
    var isComposing = false;
    var wordCountTimer = null;
    var lastDocSample = null;

    function updateWordCountNow() {
      var counterEl = document.getElementById('studio-word-count');
      if (!counterEl) {
        return;
      }
      var view = getCmView();
      if (!view) {
        return;
      }
      var docStr = view.state.doc.toString();
      if (docStr === lastDocSample) {
        return;
      }
      lastDocSample = docStr;
      var counts = countLatexProse(docStr);
      counterEl.textContent = '中文 ' + counts.zh + ' 字 · ' + counts.words + ' 词';
      counterEl.title = '正文统计（已排除导言区、注释与公式）：中文 ' + counts.zh + ' 字，英文/数字 ' + counts.words + ' 词';
      refreshDiagnostics();
    }

    function scheduleWordCount() {
      if (wordCountTimer) {
        clearTimeout(wordCountTimer);
      }
      wordCountTimer = setTimeout(updateWordCountNow, 350);
    }

    function refreshDiagnostics() {
      var logsPane = document.querySelector('.new-logs-pane');
      var logsContent = document.querySelector('.logs-pane-content');
      var pdfMessages = document.querySelector('.pdf-preview-messages');

      if (logsPane && logsPane !== observedLogsPane && typeof MutationObserver === 'function') {
        if (logsAttrObserver) {
          logsAttrObserver.disconnect();
        }
        observedLogsPane = logsPane;
        logsAttrObserver = new MutationObserver(scheduleEnsure);
        logsAttrObserver.observe(logsPane, { attributes: true, attributeFilter: ['class', 'hidden'] });
      }

      var result = collectDiagnostics();
      var items = result.items;
      var logsHidden = !logsPane || logsPane.classList.contains('hidden') || logsPane.hidden;
      var firstError = null;
      var missingCjkItem = null;
      for (var i = 0; i < items.length; i++) {
        if (!firstError && items[i].severity === 'error') {
          firstError = items[i];
        }
        if (!missingCjkItem && items[i].ruleId === 'missing-cjk-preamble') {
          missingCjkItem = items[i];
        }
      }

      var hasErrors = Boolean(firstError) || result.rawErrorCount > 0 || result.hasPdfErrorMsg;
      var isWarningOnlyToast = !hasErrors && Boolean(missingCjkItem);
      var primaryToastItem = firstError || missingCjkItem;
      var showPanel = Boolean(logsContent) && items.length > 0;
      var showToast = Boolean(pdfMessages) && logsHidden && (hasErrors || Boolean(missingCjkItem));

      var sig = JSON.stringify({
        showPanel: showPanel,
        showToast: showToast,
        isWarningOnlyToast: isWarningOnlyToast,
        items: items.map(function (d) {
          return d.ruleId + ':' + d.severity + '@' + d.loc + '#' + d.lineNum + ':' + (d.action ? d.action.type + (d.action.pkg || '') + d.action.label : '');
        })
      });

      var existingPanel = document.getElementById('studio-diag-panel');
      var existingToast = document.getElementById('studio-diag-toast');

      if (
        sig === lastDiagSig &&
        Boolean(existingPanel) === showPanel &&
        Boolean(existingToast) === showToast
      ) {
        return;
      }
      lastDiagSig = sig;

      if (showPanel && logsContent) {
        var nextPanel = buildDiagPanel(items);
        if (existingPanel && existingPanel.parentElement === logsContent) {
          existingPanel.replaceWith(nextPanel);
        } else {
          if (existingPanel) {
            existingPanel.remove();
          }
          logsContent.insertBefore(nextPanel, logsContent.firstChild);
        }
      } else if (existingPanel) {
        existingPanel.remove();
      }

      if (showToast && pdfMessages) {
        var nextToast = buildDiagToast(primaryToastItem, isWarningOnlyToast);
        if (existingToast && existingToast.parentElement === pdfMessages) {
          existingToast.replaceWith(nextToast);
        } else {
          if (existingToast) {
            existingToast.remove();
          }
          pdfMessages.appendChild(nextToast);
        }
      } else if (existingToast) {
        existingToast.remove();
      }
    }

    function ensureEditorUI() {
      scheduled = false;

      var toolbarActions = document.querySelector('.ide-redesign-toolbar-actions');
      if (toolbarActions && !document.getElementById('studio-editor-controls')) {
        toolbarActions.insertBefore(createEditorControls(), toolbarActions.firstChild);
      }

      syncAllControls();
      refreshDiagnostics();
      scheduleWordCount();
    }

    function scheduleEnsure() {
      if (scheduled) {
        return;
      }
      scheduled = true;
      window.requestAnimationFrame(ensureEditorUI);
    }

    // IME composition tracking (safe for Chinese/CJK input methods)
    document.addEventListener('compositionstart', function () {
      isComposing = true;
    }, true);

    document.addEventListener('compositionend', function () {
      isComposing = false;
      window.requestAnimationFrame(function () {
        evaluateSlashMenu();
        scheduleWordCount();
      });
    }, true);

    // Capture-phase keydown handler for Slash Menu + Editor Shortcuts
    document.addEventListener('keydown', function (event) {
      if (event.isComposing || isComposing || event.keyCode === 229) {
        return;
      }

      // 1. Intercept navigation keys while Slash Menu is open
      if (slashState.open) {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          event.stopPropagation();
          setSlashActiveIndex(slashState.activeIndex + 1);
          return;
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          event.stopPropagation();
          setSlashActiveIndex(slashState.activeIndex - 1);
          return;
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          if (slashState.items.length > 0) {
            event.preventDefault();
            event.stopPropagation();
            var chosen = slashState.items[slashState.activeIndex];
            var range = { from: slashState.from, to: slashState.to };
            closeSlashMenu();
            executeSlashItem(chosen, range);
            return;
          }
          closeSlashMenu();
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          closeSlashMenu();
          return;
        }
      }

      var mod = IS_MAC ? event.metaKey : event.ctrlKey;

      // 2. Global Escape closes active popovers/modals
      if (event.key === 'Escape') {
        var prefs = document.getElementById('studio-prefs-popover');
        var math = document.getElementById('studio-math-popover');
        var tbl = document.getElementById('studio-table-modal');
        var pal = document.getElementById('studio-cmd-palette');
        var md = document.getElementById('studio-md-paste-modal');
        if (
          (prefs && !prefs.hidden) ||
          (math && !math.hidden) ||
          (tbl && !tbl.hidden) ||
          (pal && !pal.hidden) ||
          (md && !md.hidden)
        ) {
          event.preventDefault();
          closeAllFloatingPopovers(null);
          return;
        }
      }

      // 3. Cmd/Ctrl + K -> Command Palette
      if (mod && !event.altKey && !event.shiftKey && event.code === 'KeyK') {
        event.preventDefault();
        event.stopPropagation();
        var palEl = document.getElementById('studio-cmd-palette');
        if (palEl && !palEl.hidden) {
          palEl.hidden = true;
        } else {
          openCommandPalette();
        }
        return;
      }

      // 3b. Cmd/Ctrl + Shift + V -> Smart Markdown -> LaTeX Paste
      if (mod && event.shiftKey && !event.altKey && event.code === 'KeyV') {
        var activeEl = document.activeElement;
        if (activeEl && activeEl.closest && activeEl.closest('.cm-content')) {
          event.preventDefault();
          event.stopPropagation();
          triggerSmartMarkdownPaste(null, true);
          return;
        }
      }

      // 4. Cmd/Ctrl + Shift + T -> Visual Table Builder
      if (mod && event.shiftKey && !event.altKey && event.code === 'KeyT') {
        event.preventDefault();
        event.stopPropagation();
        openTableModal(null);
        return;
      }

      // 5. Alt + M -> Math & Symbol Popover
      if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.code === 'KeyM') {
        event.preventDefault();
        event.stopPropagation();
        var mathEl = document.getElementById('studio-math-popover');
        if (mathEl && !mathEl.hidden) {
          mathEl.hidden = true;
        } else {
          openMathPopover(null);
        }
        return;
      }

      // 6. Cmd/Ctrl + Shift + M -> Wrap selection in $...$
      if (mod && event.shiftKey && !event.altKey && event.code === 'KeyM') {
        event.preventDefault();
        event.stopPropagation();
        insertCodeIntoEditor('$|$|$', { wrapBefore: '$', wrapAfter: '$' });
        return;
      }

      // 7. Alt + Shift + H -> Wrap selection in {\heiti ...}
      if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyH') {
        event.preventDefault();
        event.stopPropagation();
        insertCodeIntoEditor('{\\heiti |$|}', { wrapBefore: '{\\heiti ', wrapAfter: '}' });
        return;
      }

      // 8. Alt + Shift + K -> Wrap selection in {\kaishu ...}
      if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyK') {
        event.preventDefault();
        event.stopPropagation();
        insertCodeIntoEditor('{\\kaishu |$|}', { wrapBefore: '{\\kaishu ', wrapAfter: '}' });
        return;
      }

      // 9. Alt + Shift + F -> Toggle Focus Mode
      if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyF') {
        event.preventDefault();
        event.stopPropagation();
        setFocusMode(!getFocusMode());
      }
    }, true);

    var mathPreviewTimer = null;
    function scheduleMathAndSelection() {
      if (mathPreviewTimer) {
        clearTimeout(mathPreviewTimer);
      }
      mathPreviewTimer = setTimeout(function () {
        evaluateMathPreview();
        evaluateSelectionBar();
      }, 180);
    }

    // Clipboard screenshot paste -> auto-upload & insert figure
    document.addEventListener('paste', function (event) {
      var target = event.target;
      if (!target || !target.closest || !target.closest('.cm-content')) {
        return;
      }
      var cd = event.clipboardData;
      if (!cd || !cd.items) {
        return;
      }
      for (var i = 0; i < cd.items.length; i++) {
        var item = cd.items[i];
        if (item && item.kind === 'file' && /^image\//i.test(item.type || '')) {
          var imgFile = item.getAsFile();
          if (imgFile) {
            event.preventDefault();
            event.stopPropagation();
            handleClipboardImagePaste(imgFile);
            return;
          }
        }
      }
    }, true);

    // Input & keyup listeners for Slash Menu, live word count, math preview & selection bar
    document.addEventListener('input', function (event) {
      var target = event.target;
      if (target && target.closest && target.closest('.cm-content')) {
        if (!isComposing && !event.isComposing) {
          window.requestAnimationFrame(evaluateSlashMenu);
        }
        scheduleWordCount();
        scheduleMathAndSelection();
      }
    }, true);

    document.addEventListener('keyup', function (event) {
      if (isComposing || event.isComposing) {
        return;
      }
      var target = event.target;
      if (target && target.closest && target.closest('.cm-content')) {
        scheduleMathAndSelection();
        if (
          event.key === 'ArrowUp' ||
          event.key === 'ArrowDown' ||
          event.key === 'Enter' ||
          event.key === 'Tab' ||
          event.key === 'Escape'
        ) {
          return;
        }
        window.requestAnimationFrame(evaluateSlashMenu);
      }
    }, true);

    // Update slash menu, math preview & selection bar on mouse release inside editor
    document.addEventListener('mouseup', function (event) {
      var t = event.target;
      if (t && t.closest && t.closest('.cm-content')) {
        if (slashState.open) {
          window.requestAnimationFrame(evaluateSlashMenu);
        }
        scheduleMathAndSelection();
      }
    });

    // Hide floating preview & selection bar while scrolling editor
    document.addEventListener('scroll', function (event) {
      var t = event.target;
      if (t && t.classList && t.classList.contains('cm-scroller')) {
        hideMathPreview();
        hideSelectionBar();
      }
    }, true);

    // Close popovers on outside click
    document.addEventListener('mousedown', function (event) {
      var t = event.target;
      if (!t || !t.closest) {
        return;
      }
      if (slashState.open && !t.closest('#studio-slash-menu') && !t.closest('.cm-content')) {
        closeSlashMenu();
      }
      if (!t.closest('#studio-selection-bar') && !t.closest('.cm-content')) {
        hideSelectionBar();
      }
      if (!t.closest('#studio-math-preview') && !t.closest('.cm-content')) {
        hideMathPreview();
      }
      var prefs = document.getElementById('studio-prefs-popover');
      if (prefs && !prefs.hidden && !t.closest('#studio-prefs-popover') && !t.closest('#studio-prefs-btn')) {
        setPrefsPopoverOpen(false);
      }
    });

    ensureEditorUI();
    setTimeout(updateWordCountNow, 600);

    if (document.body && typeof MutationObserver === 'function') {
      var editorObserver = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var target = mutations[i].target;
          if (
            target &&
            target.closest &&
            target.closest(
              '#studio-editor-controls, #studio-prefs-popover, #studio-slash-menu, #studio-cmd-palette, #studio-table-modal, #studio-math-popover, #studio-pkg-toast, #studio-diag-panel, #studio-diag-toast, #studio-math-preview, #studio-selection-bar, #studio-upload-toast, #studio-md-paste-modal'
            )
          ) {
            continue;
          }
          scheduleEnsure();
          break;
        }
      });
      editorObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  // ---------------------------------------------------------------------------
  // Bootstrap
  // ---------------------------------------------------------------------------

  function bootstrap() {
    var page = root.dataset.studioPage || detectPage(window.location ? window.location.pathname : '/');
    root.dataset.studioPage = page;

    installBodyThemeGuard();
    installStorageSync();

    if (page === 'login') {
      initLoginPage();
    } else if (page === 'dashboard') {
      initDashboardPage();
    } else if (page === 'editor') {
      initEditorPage();
    } else {
      enhanceNavbar();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();
