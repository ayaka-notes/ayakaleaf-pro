import assert from 'node:assert/strict'
import test from 'node:test'
import {
  parseLatexToHtml as parse,
  type HtmlBlock,
  type Inline,
} from '../latex-to-html.ts'

function plain(nodes: Inline[]): string {
  return nodes
    .map(node => {
      if ('text' in node) return node.text
      if ('children' in node) return plain(node.children)
      if (node.type === 'break') return '\n'
      if (node.type === 'math') return node.tex
      return '[' + node.number + ']'
    })
    .join('')
}

function paragraph(block: HtmlBlock) {
  assert.equal(block.type, 'paragraph')
  return block.content
}

test('extracts preamble, authors, macros, title and custom theorem metadata', () => {
  const preamble = String.raw`\documentclass{article}
\title{A \emph{short} paper}
\author{Ada\\University \and Alan}
\date{July 2026}
\newcommand{\R}{\mathbb{R}}
\renewcommand{\a}[1]{\foo{#1}}
\providecommand{\b}{b}
\DeclareMathOperator{\Var}{Var}
\DeclareMathOperator*{\argmax}{arg\,max}
\def\set#1{\{#1\}}
\theoremstyle{remark}
\newtheorem{idea}{Idea}[section]
\newtheorem*{note}{Note}
`
  const model = parse(
    preamble +
      String.raw`\begin{document}
\maketitle
\section{First}
\begin{idea}[An example]Text.\end{idea}
\begin{note}More.\end{note}
\end{document}
ignored`
  )
  assert.equal(model.preamble?.raw, preamble)
  assert.equal(model.mathPreamble, preamble.split('\n').slice(4, 10).join('\n'))
  const [title, , idea, note] = model.blocks
  assert.equal(title.type, 'title')
  assert.equal(plain(title.title), 'A short paper')
  assert.deepEqual(title.authors.map(plain), ['Ada\nUniversity', 'Alan'])
  assert.equal(plain(title.date), 'July 2026')
  assert.equal(idea.type, 'theorem')
  assert.deepEqual(
    [idea.name, idea.style, idea.number, plain(idea.title)],
    ['Idea', 'remark', '1.1', 'An example']
  )
  assert.equal(note.type, 'theorem')
  assert.equal(note.number, '')
  assert.equal(model.blocks.length, 4)
})

test('masks comments including commented commands, respecting escaped percent and literal code', () => {
  const { blocks } = parse(String.raw`% \begin{document}
At 50\% % comment
accuracy. \verb|100%| % \section{Hidden}
\begin{verbatim}
% raw $x$ \end{document}
\end{verbatim}`)
  assert.equal(plain(paragraph(blocks[0])), 'At 50% accuracy. 100%')
  const code = blocks[1]
  assert.equal(code.type, 'verbatim')
  assert.equal(code.code, '% raw $x$ \\end{document}')
  assert.equal(blocks.length, 2)
})

test('merges wrapped prose and splits blank lines, par and environments in included files', () => {
  const model = parse(
    'One   hard\nwrap.\n \t\nTwo.\\par Three.\\begin{quote}Four.\\end{quote}Five.'
  )
  assert.equal(model.preamble, null)
  assert.deepEqual(
    model.blocks.map(b => (b.type === 'paragraph' ? plain(b.content) : b.type)),
    ['One hard wrap.', 'Two.', 'Three.', 'quote', 'Five.']
  )
})

test('numbers heading hierarchy, skips starred sections, resolves forward labels and equation references', () => {
  const model = parse(String.raw`See \ref{sec:a}, \eqref{eq:b}, \ref{unknown}.
\section[Short]{Long \emph{title}}\label{sec:a}
\subsection{Details}\subsubsection{First}
\section*{Thanks}\section{Next}\subsection*{Unnumbered}\subsection{More}
\begin{equation}\label{eq:b} x^2\end{equation}`)
  const sections = model.blocks.filter(b => b.type === 'section')
  assert.deepEqual(
    sections.map(b => b.number),
    ['1', '1.1', '1.1.1', '', '2', '', '2.1']
  )
  assert.equal(plain(sections[0].title), 'Long title')
  assert.equal(model.labelMap.get('eq:b'), '(1)')
  assert.equal(plain(paragraph(model.blocks[0])), 'See 1, (1), [unknown].')
})

test('isolates inline math and display equations including multi-line AMS environments', () => {
  const { blocks } =
    parse(String.raw`First $x + \$2$ and \(y\) and \ensuremath{z}.
$$a^2$$
\[b^2\]
\begin{equation}c^2\end{equation}
\begin{align*}x &= a\\y &= b\end{align*}`)
  assert.deepEqual(
    paragraph(blocks[0])
      .filter(n => n.type === 'math')
      .map(n => n.tex),
    ['x + \\$2', 'y', 'z']
  )
  const math = blocks.filter(b => b.type === 'math-block')
  assert.deepEqual(
    math.map(b => b.number),
    ['', '', '(1)', '']
  )
  assert.deepEqual(
    math.map(b => b.tex),
    ['a^2', 'b^2', 'c^2', String.raw`\begin{align*}x &= a\\y &= b\end{align*}`]
  )
})

test('keeps prose formats translatable while identifying literal tokens and citations', () => {
  const [block] =
    parse(String.raw`\textbf{Bold \emph{inside}} \textcolor{red}{Red} \href{https://example.org}{Read it} {\it italic} \mycmd{More prose}
\citep[see][p.~1]{key1,key2} \ref{sec:x} \texttt{a\_b} \url{https://example.org} \verb|a_b|`).blocks
  const nodes = paragraph(block)
  assert.deepEqual(
    nodes.filter(n => n.type !== 'text').map(n => n.type),
    [
      'format',
      'format',
      'link',
      'format',
      'citation',
      'reference',
      'code',
      'url',
      'code',
    ]
  )
  assert.equal(
    plain(nodes),
    'Bold inside Red Read it italic More prose [key1, key2] [sec:x] a_b https://example.org a_b'
  )
})

test('collects multiple graphics, nested subfigures, rich captions and labels', () => {
  const model = parse(String.raw`\begin{figure*}[t]
\centering
\begin{subfigure}{.4\linewidth}\includegraphics[width=\linewidth]{fig/a.pdf}\end{subfigure}
\includegraphics{b.png}
\caption[Short]{\textbf{Accuracy} at $k=1$}\label{fig:a}
\end{figure*}
\begin{wrapfigure}{l}{3cm}\includegraphics{c}\caption{Next}\end{wrapfigure}`)
  const [first, second] = model.blocks
  assert.equal(first.type, 'figure')
  assert.deepEqual(
    first.graphics.map(g => g.path),
    ['fig/a.pdf', 'b.png']
  )
  assert.equal(first.graphics[0].options, 'width=\\linewidth')
  assert.deepEqual(
    first.captions[0].content.map(n => n.type),
    ['format', 'text', 'math']
  )
  assert.equal(first.captions[0].startLine, 5)
  assert.equal(model.labelMap.get('fig:a'), '1')
  assert.equal(second.type, 'figure')
  assert.equal(second.number, '2')
})

test('builds booktabs headers, aligned rich cells, multicolumn and multirow spans', () => {
  const model = parse(String.raw`\begin{table}
\caption{Scores on $D$}\label{tab:score}
\begin{tabular}{lcr}
\toprule
Model & \multicolumn{2}{c}{\textbf{Metrics}} \\
\midrule
\multirow{2}{*}{A \& B} & $x$ & 10 \\
\cline{2-3}
 & $y$ & \emph{12} \\
\bottomrule
\end{tabular}\end{table}`)
  const [table] = model.blocks
  assert.equal(table.type, 'table')
  assert.equal(plain(table.captions[0].content), 'Scores on D')
  assert.equal(model.labelMap.get('tab:score'), '1')
  assert.equal(table.header.length, 1)
  assert.equal(table.header[0].cells[1].colSpan, 2)
  assert.equal(table.header[0].cells[1].content[0].type, 'format')
  assert.equal(table.rows.length, 2)
  assert.deepEqual(
    table.rows[0].cells.map(c => c.align),
    ['left', 'center', 'right']
  )
  assert.equal(table.rows[0].cells[0].rowSpan, 2)
  assert.equal(plain(table.rows[0].cells[0].content), 'A & B')
  assert.equal(table.rows[1].cells.length, 2)
  assert.equal(table.rows[1].cells[0].content[0].type, 'math')
})

test('supports tabularx, longtable and tabular star without a float wrapper', () => {
  for (const name of ['tabularx', 'longtable', 'tabular*']) {
    const width = name === 'longtable' ? '' : '{\\linewidth}'
    const [table] = parse(
      '\\begin{' +
        name +
        '}' +
        width +
        '{lc}a & b \\\\ \\hline c & d\\end{' +
        name +
        '}'
    ).blocks
    assert.equal(table.type, 'table')
    assert.deepEqual(
      table.rows.map(row => row.cells.map(cell => plain(cell.content))),
      [
        ['a', 'b'],
        ['c', 'd'],
      ]
    )
  }
})

test('preserves nested items, custom labels, descriptions and paragraphs inside quotes', () => {
  const [list, description, quote] = parse(String.raw`\begin{itemize}
\item[First] Outer
\begin{enumerate}\item Inner\item Again\end{enumerate}
\item Last
\end{itemize}
\begin{description}\item[Term] Meaning\end{description}
\begin{displayquote}Words.\par More.\end{displayquote}`).blocks
  assert.equal(list.type, 'list')
  assert.equal(list.items.length, 2)
  assert.equal(plain(list.items[0].label), 'First')
  const child = list.items[0].blocks[1]
  assert.equal(child.type, 'list')
  assert.equal(child.kind, 'enumerate')
  assert.equal(child.items.length, 2)
  assert.equal(description.type, 'list')
  assert.equal(plain(description.items[0].label), 'Term')
  assert.equal(quote.type, 'quote')
  assert.equal(quote.blocks.length, 2)
})

test('renders built-in theorems and proofs with footnotes out of the sentence', () => {
  const model =
    parse(String.raw`\begin{lemma}[Lower bound]\label{lem:a}Every case\footnote{See \emph{also} $x$.} works.\end{lemma}
\begin{proof}By induction.\end{proof}`)
  const [lemma, proof] = model.blocks
  assert.equal(lemma.type, 'theorem')
  assert.equal(lemma.name, 'Lemma')
  assert.equal(plain(lemma.title), 'Lower bound')
  assert.equal(plain(paragraph(lemma.blocks[0])), 'Every case[1] works.')
  assert.equal(proof.type, 'theorem')
  assert.equal(proof.number, '')
  assert.equal(plain(model.footnotes[0].content), 'See also x.')
  assert.equal(model.labelMap.get('lem:a'), '1')
})

test('handles literal environments, include indicators and layout commands', () => {
  const model = parse(String.raw`\noindent Hello\hspace{1cm} world.\FloatBarrier
\input{intro}\include{extra}\bibliography{a,b}\printbibliography
\begin{minted}[linenos]{python}
print("%")
\end{minted}
\begin{algorithm}\algorithmic{raw}\end{algorithm}`)
  assert.equal(plain(paragraph(model.blocks[0])), 'Hello world.')
  assert.deepEqual(
    model.blocks.slice(1).map(b => b.type),
    ['include', 'include', 'include', 'include', 'verbatim', 'verbatim']
  )
  const code = model.blocks[5]
  assert.equal(code.type, 'verbatim')
  assert.equal(code.code, 'print("%")')
})

test('converts typography, escaped characters, academic abbreviations and accents', () => {
  const input =
    "~~``Hello''---A--B " +
    String.raw`\eg, \ie, \etal, \etc, \vs, \wrt, \aka.
Caf\'e \"{o} \c{c} \v{s} \ss \ae \oe \o \l \% \& \$ \# \_ \{ \} \LaTeX\\\TeX`
  assert.equal(
    plain(paragraph(parse(input).blocks[0])),
    '\u00a0\u00a0“Hello”—A–B e.g., i.e., et al., etc., vs., w.r.t., a.k.a. Café ö ç š ß æ œ ø ł % & $ # _ { } LaTeX\nTeX'
  )
})

test('tracks half-open UTF-16 offsets, 1-based lines, nested ranges and CRLF exactly', () => {
  const source =
    '% 😀 discarded\r\n  \\section{A}\r\n\r\n  Line 😀 one % xx\r\nline two.  \r\n\\begin{quote}\r\n  Inside.\r\n\\end{quote}\r\n'
  const [heading, prose, quote] = parse(source).blocks
  assert.equal(source.slice(heading.from, heading.to), '\\section{A}')
  assert.deepEqual([heading.startLine, heading.endLine], [2, 2])
  assert.deepEqual(
    [prose.from, prose.to, prose.startLine, prose.endLine],
    [source.indexOf('Line'), source.indexOf('two.') + 4, 4, 5]
  )
  assert.equal(plain(paragraph(prose)), 'Line 😀 one line two.')
  assert.equal(quote.type, 'quote')
  const inner = quote.blocks[0]
  assert.deepEqual([quote.startLine, quote.endLine, inner.startLine], [6, 8, 7])
  assert.equal(source.slice(inner.from, inner.to), 'Inside.')
})

test('parses an arXiv-style multi-section paper with forward references and a chapter include', () => {
  const source = String.raw`\documentclass[11pt]{article}
\usepackage{amsmath,graphicx,booktabs}
\title{Scaling \emph{Reliable} Estimators}
\author{A. Researcher \and B. Author}
\newcommand{\E}{\mathbb{E}}
\begin{document}
\maketitle
\begin{abstract}
We introduce a method for estimating
rare events with bounded variance.
\end{abstract}
\section{Introduction}\label{sec:intro}
See Figure~\ref{fig:curves} and \eqref{eq:risk}.
We extend \citep{smith2025}.
\section{Method}
\subsection{Risk}
\begin{equation}\label{eq:risk}R = \E[X]\end{equation}
\begin{theorem}The estimator is consistent.\end{theorem}
\begin{proof}Apply the law of large numbers.\end{proof}
\section{Experiments}
\begin{figure}\includegraphics{curves}\caption{Performance versus $n$.}\label{fig:curves}\end{figure}
\begin{table}\caption{Results}\begin{tabular}{lr}Name & Score\\\midrule Ours & 99\%\end{tabular}\end{table}
\input{appendix}
\bibliography{references}
\end{document}`
  const { blocks } = parse(source)
  assert.deepEqual(
    blocks.map(b => b.type),
    [
      'title',
      'abstract',
      'section',
      'paragraph',
      'section',
      'section',
      'math-block',
      'theorem',
      'theorem',
      'section',
      'figure',
      'table',
      'include',
      'include',
    ]
  )
  const abstract = blocks[1]
  assert.equal(abstract.type, 'abstract')
  assert.equal(
    plain(paragraph(abstract.blocks[0])),
    'We introduce a method for estimating rare events with bounded variance.'
  )
  assert.equal(
    plain(paragraph(blocks[3])),
    'See Figure\u00a01 and (1). We extend [smith2025].'
  )
  for (const [index, block] of blocks.entries()) {
    assert.ok(block.from >= (blocks[index - 1]?.to ?? 0))
    assert.ok(block.from < block.to && block.to <= source.length)
  }
})

test('keeps inline commands and labels out of verbatim, even with apparent optional arguments', () => {
  const { blocks, labelMap } = parse(String.raw`\section{Hi}
\begin{verbatim}
[English] 100% \label{not-a-label} \item
\end{verbatim}
\begin{lstlisting}[language=Python]
# comment
\end{lstlisting}`)
  assert.equal(labelMap.size, 0)
  assert.equal(blocks[1].type, 'verbatim')
  assert.equal(blocks[1].code, '[English] 100% \\label{not-a-label} \\item')
  assert.equal(blocks[2].type, 'verbatim')
  assert.equal(blocks[2].code, '# comment')
})

test('keeps a partial document readable during collaborative edits', () => {
  const src = String.raw`\begin{document}
\section{Background}
First line
continues here.

\emph{work in progress`
  const { blocks } = parse(src)
  assert.equal(blocks[0].type, 'section')
  assert.equal(plain(paragraph(blocks[1])), 'First line continues here.')
  assert.equal(plain(paragraph(blocks[2])), 'work in progress')
  assert.equal(blocks[2].to, src.length)
})

test('supports the requested citation and reference command families with optional notes', () => {
  const citations = [
    'cite',
    'citep',
    'citet',
    'citealt',
    'citealp',
    'citeauthor',
    'citeyear',
    'autocite',
    'textcite',
    'parencite',
  ]
  const refs = ['ref', 'eqref', 'autoref', 'cref', 'Cref', 'pageref', 'nameref']
  const result = parse(
    '\\section{Test}\\label{a}\n' +
      citations.map(cmd => '\\' + cmd + '[see][p. 2]{alpha, beta}').join(' ') +
      refs.map(cmd => '\\' + cmd + '{a}').join(' ')
  )
  const nodes = paragraph(result.blocks[1])
  assert.equal(
    nodes.filter(n => n.type === 'citation' && n.text === '[alpha, beta]')
      .length,
    citations.length
  )
  assert.deepEqual(
    nodes.filter(n => n.type === 'reference').map(n => n.text),
    ['1', '(1)', '1', '1', '1', '1', '1']
  )
})

test('recognizes starred displays and shares custom theorem counters', () => {
  const envs = [
    'equation',
    'align',
    'gather',
    'multline',
    'eqnarray',
    'flalign',
    'alignat',
    'displaymath',
  ]
  const displays = envs
    .map(env => '\\begin{' + env + '*}a+b\\end{' + env + '*}')
    .join('\n')
  const { blocks } = parse(
    String.raw`\newtheorem{thm}{Theorem}[section]
\newtheorem{lem}[thm]{Lemma}
\begin{document}
\section{One}\begin{thm}A.\end{thm}\begin{lem}B.\end{lem}
\section{Two}\begin{lem}C.\end{lem}` + displays
  )
  assert.deepEqual(
    blocks.filter(b => b.type === 'theorem').map(b => b.number),
    ['1.1', '1.2', '2.1']
  )
  assert.equal(
    blocks.filter(b => b.type === 'math-block' && !b.number).length,
    envs.length
  )
})

test('keeps comment-only lines within a sentence and preserves actual blank lines', () => {
  const { blocks } = parse('One\n  % note\nsentence.\n% note\n\nNext.')
  assert.deepEqual(
    blocks.map(block => plain(paragraph(block))),
    ['One sentence.', 'Next.']
  )
  assert.deepEqual(
    blocks.map(block => block.startLine),
    [1, 6]
  )
})

test('resolves individual align rows, skipped numbers and explicit tags', () => {
  const model = parse(String.raw`\begin{align}
a&=b\label{one}\\
c&=d\notag\\
e&=f\label{two}
\end{align}
\[\tag{A}\label{special}x\]
\begin{equation}g\label{three}\end{equation}
\eqref{one}, \eqref{two}, \eqref{special}, \eqref{three}`)
  assert.equal(plain(paragraph(model.blocks[3])), '(1), (2), (A), (3)')
  const first = model.blocks[0]
  assert.equal(first.type, 'math-block')
  assert.match(first.tex, /\\tag\{2\}/)
  assert.doesNotMatch(first.tex, /\\label/)
})

test('bounds incomplete optional arguments and math at environment boundaries', () => {
  const { blocks } = parse(String.raw`\begin{quote}\section[unfinished
Text \[ pending\end{quote}
] {Outside} \] \section{Still here}`)
  assert.equal(blocks[0].type, 'quote')
  assert.equal(blocks[0].blocks[0].type, 'paragraph')
  assert.equal(blocks[1].type, 'paragraph')
  assert.equal(blocks[2].type, 'section')
  assert.equal(plain(blocks[2].title), 'Still here')
})

test('parses 100 KiB of unmatched groups, math and comments in under 100 ms', t => {
  const line = '\\section[missing {{ \\( \\[ \\cite[ % unfinished }\n'
  const size = 100 * 1024
  const source = line.repeat(Math.ceil(size / line.length)).slice(0, size)
  const start = performance.now()
  const { blocks } = parse(source)
  const elapsed = performance.now() - start
  t.diagnostic('102400 bytes in ' + elapsed.toFixed(2) + ' ms')
  assert.ok(elapsed < 100, 'parse took ' + elapsed + ' ms')
  assert.equal(blocks[0].type, 'paragraph')
})
