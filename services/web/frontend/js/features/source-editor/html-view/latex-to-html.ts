// The scanner and the model use CodeMirror's UTF-16 offsets. Ranges are
// half-open. Only the displayed text is normalized, never the source positions.
type Range = { from: number; to: number }
export type SourceSpan = Range & { startLine: number; endLine: number }

type Reference = { type: 'reference'; key: string; text: string }
export type Inline =
  | { type: 'text' | 'code' | 'url' | 'citation'; text: string }
  | { type: 'math'; tex: string }
  | { type: 'break' }
  | { type: 'format'; name: string; children: Inline[]; color?: string }
  | { type: 'link'; url: string; children: Inline[] }
  | { type: 'footnote'; number: number }
  | Reference

export type Graphic = SourceSpan & { path: string; options: string }
export type TableCell = {
  content: Inline[]
  align: 'left' | 'center' | 'right'
  colSpan: number
  rowSpan: number
}
export type TableRow = SourceSpan & { cells: TableCell[] }
type Title = { title: Inline[]; authors: Inline[][]; date: Inline[] }
type Caption = SourceSpan & { content: Inline[] }
type ListItem = SourceSpan & { label: Inline[]; blocks: HtmlBlock[] }
export type HtmlBlock = SourceSpan &
  (
    | ({ type: 'title' } & Title)
    | { type: 'section'; level: number; number: string; title: Inline[] }
    | { type: 'paragraph'; content: Inline[] }
    | { type: 'abstract' | 'quote'; blocks: HtmlBlock[] }
    | {
        type: 'list'
        kind: 'itemize' | 'enumerate' | 'description'
        items: ListItem[]
      }
    | {
        type: 'theorem'
        name: string
        style: string
        number: string
        title: Inline[]
        blocks: HtmlBlock[]
      }
    | { type: 'math-block'; tex: string; number: string }
    | {
        type: 'figure'
        number: string
        graphics: Graphic[]
        captions: Caption[]
        blocks: HtmlBlock[]
      }
    | {
        type: 'table'
        number: string
        captions: Caption[]
        header: TableRow[]
        rows: TableRow[]
      }
    | { type: 'verbatim'; code: string }
    | { type: 'include'; command: string; path: string }
  )

export type HtmlDocumentModel = {
  preamble: (SourceSpan & Title & { raw: string }) | null
  mathPreamble: string
  blocks: HtmlBlock[]
  footnotes: (SourceSpan & { number: number; content: Inline[] })[]
  labelMap: Map<string, string>
}

type Environment = Range & { name: string; body: Range }
type Command = { name: string; end: number }
type Group = Range & { text: string; end: number }
type Theorem = {
  name: string
  style: string
  counter?: string
  within?: string
}

const sections = [
  'part',
  'chapter',
  'section',
  'subsection',
  'subsubsection',
  'paragraph',
  'subparagraph',
]
const mathEnvs = new Set([
  'equation',
  'align',
  'gather',
  'multline',
  'eqnarray',
  'flalign',
  'alignat',
  'displaymath',
])
const codeEnvs = new Set([
  'verbatim',
  'lstlisting',
  'minted',
  'alltt',
  'algorithm',
  'algorithmic',
])
const figureEnvs = new Set(['figure', 'wrapfigure', 'subfigure', 'minipage'])
const tabularEnvs = new Set(['tabular', 'tabularx', 'longtable'])
const quotes = new Set(['quote', 'quotation', 'quoting', 'displayquote'])
const theoremEnvs = [
  'theorem',
  'lemma',
  'proposition',
  'corollary',
  'definition',
  'remark',
  'example',
  'assumption',
  'claim',
  'proof',
]
const includes = new Set([
  'input',
  'include',
  'bibliography',
  'printbibliography',
])
const citations = new Set([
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
])
const references = new Set([
  'ref',
  'eqref',
  'autoref',
  'cref',
  'Cref',
  'pageref',
  'nameref',
])
const formats = new Set([
  'textbf',
  'textit',
  'emph',
  'underline',
  'textsc',
  'textsf',
  'textrm',
  'textnormal',
  'sout',
  'hl',
  'textsuperscript',
  'textsubscript',
  'textcolor',
  'colorbox',
])
const switches = new Map(
  Object.entries({
    bf: 'textbf',
    it: 'textit',
    em: 'emph',
    sc: 'textsc',
    bfseries: 'textbf',
    itshape: 'textit',
  })
)
const layout = new Set([
  'centering',
  'raggedright',
  'raggedleft',
  'noindent',
  'indent',
  'smallskip',
  'medskip',
  'bigskip',
  'hfill',
  'vfill',
  'newpage',
  'clearpage',
  'cleardoublepage',
  'pagebreak',
  'FloatBarrier',
  'phantomsection',
  'tableofcontents',
  'appendix',
  'protect',
  'ignorespaces',
  'xspace',
  'small',
  'large',
  'Large',
  'LARGE',
  'normalsize',
  'footnotesize',
  'scriptsize',
])
const symbols = new Map(
  Object.entries({
    '%': '%',
    '&': '&',
    $: '$',
    '#': '#',
    _: '_',
    '{': '{',
    '}': '}',
    ',': '\u2009',
    ';': '\u2004',
    ':': '\u2005',
    '!': '',
    ' ': ' ',
    quad: '\u2003',
    qquad: '\u2003\u2003',
    LaTeX: 'LaTeX',
    TeX: 'TeX',
    dots: '…',
    ldots: '…',
    cdots: '⋯',
    textbackslash: '\\',
    textemdash: '—',
    textendash: '–',
    textquotedblleft: '“',
    textquotedblright: '”',
    ie: 'i.e.',
    eg: 'e.g.',
    etal: 'et al.',
    etc: 'etc.',
    vs: 'vs.',
    wrt: 'w.r.t.',
    aka: 'a.k.a.',
    ss: 'ß',
    ae: 'æ',
    oe: 'œ',
    o: 'ø',
    l: 'ł',
    AE: 'Æ',
    OE: 'Œ',
    O: 'Ø',
    L: 'Ł',
  })
)
const accents = new Map(
  Object.entries({
    "'": '\u0301',
    '`': '\u0300',
    '^': '\u0302',
    '"': '\u0308',
    '~': '\u0303',
    c: '\u0327',
    v: '\u030c',
    u: '\u0306',
    '=': '\u0304',
    '.': '\u0307',
    H: '\u030b',
    r: '\u030a',
  })
)

function typography(text: string) {
  return text
    .replace(/\s+/g, ' ')
    .replace(/``/g, '“')
    .replace(/''/g, '”')
    .replace(/`/g, '‘')
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/~/g, '\u00a0')
}

function unescapeLiteral(value: string) {
  return value.replace(/\\([%&$#_{}])/g, '$1')
}

function commandAt(text: string, at: number): Command {
  const token = /\\([a-zA-Z@]+|[\s\S])/y
  token.lastIndex = at
  const match = token.exec(text)
  return match
    ? { name: match[1], end: token.lastIndex }
    : { name: '', end: at + 1 }
}

function skipSpace(text: string, at: number, limit: number) {
  while (at < limit && /\s/.test(text[at])) at++
  return at
}

// Index verbatim delimiters by line. Distinct, unterminated \verb tokens
// otherwise each search the entire remaining line.
function indexVerbs(text: string) {
  const ends = new Map<number, number>()
  if (text.includes('\\verb')) {
    const next = new Map<string, number>()
    for (let i = text.length - 1; i >= 0; i--) {
      const ch = text[i]
      if (ch === '\n' || ch === '\r') {
        next.clear()
        continue
      }
      const commandEnd = text[i - 1] === '*' ? i - 1 : i
      if (commandEnd >= 5 && text.startsWith('\\verb', commandEnd - 5)) {
        const close = next.get(ch)
        if (close !== undefined && !/\s/.test(ch)) ends.set(i, close)
      }
      next.set(ch, i)
    }
  }
  return (end: number, limit: number) => {
    const start = text[end] === '*' ? end + 1 : end
    const close = ends.get(start)
    if (close !== undefined && close < limit)
      return { text: text.slice(start + 1, close), end: close + 1 }
  }
}

// Keep the original length even for comments containing surrogate pairs.
// Literal environments and inline verbatim tokens are opaque to the scanner.
function scanSource(source: string, verbAt: ReturnType<typeof indexVerbs>) {
  const tokens =
    /%[^\r\n]*|\\(?:begin|end)\s*\{([^{}\s]+)\}|\\verb(?![a-zA-Z])|\\[\s\S]/g
  const environments = new Map<number, Environment>()
  const commentLines = new Set<number>()
  const stack: Environment[] = []
  const unclosed = new Set<string>()
  const parts: string[] = []
  let copied = 0
  let document: Environment | undefined
  let match: RegExpExecArray | null
  while ((match = tokens.exec(source))) {
    const [token, name] = match
    if (token.startsWith('%')) {
      let lineStart = match.index
      while (lineStart > copied && !/[\r\n]/.test(source[lineStart - 1]))
        lineStart--
      if (!source.slice(lineStart, match.index).trim())
        commentLines.add(lineStart)
      parts.push(source.slice(copied, match.index), ' '.repeat(token.length))
      copied = tokens.lastIndex
    } else if (token === '\\verb') {
      tokens.lastIndex =
        verbAt(tokens.lastIndex, source.length)?.end ?? tokens.lastIndex
    } else if (name && token.startsWith('\\begin')) {
      const env = {
        name,
        from: match.index,
        to: source.length,
        body: { from: tokens.lastIndex, to: source.length },
      }
      if (name === 'document') document = env
      if (codeEnvs.has(name.replace(/\*$/, ''))) {
        const close = '\\end{' + name + '}'
        if (unclosed.has(name)) continue
        const at = source.indexOf(close, env.body.from)
        if (at === -1) unclosed.add(name)
        if (at !== -1) {
          env.body.to = at
          env.to = tokens.lastIndex = at + close.length
          environments.set(env.from, env)
        }
      } else {
        stack.push(env)
      }
    } else if (name) {
      const env = stack.at(-1)
      if (env?.name === name) {
        stack.pop()
        env.body.to = match.index
        env.to = tokens.lastIndex
        environments.set(env.from, env)
      }
    }
  }
  parts.push(source.slice(copied))
  return { text: parts.join(''), environments, document, commentLines }
}

// Match each delimiter once. Even a paragraph containing thousands of
// unmatched openers must not rescan the rest of the paragraph per opener.
function indexDelimiters(text: string, verbAt: ReturnType<typeof indexVerbs>) {
  const stack: number[] = []
  const groupEnds = new Map<number, number>()
  const singles: number[] = []
  const doubles: number[] = []
  const inlineEnds: number[] = []
  const displayEnds: number[] = []
  const token = /\\verb(?![a-zA-Z])|\\[\s\S]|[{}[\]$]/g
  let match: RegExpExecArray | null
  while ((match = token.exec(text))) {
    const at = match.index
    switch (match[0]) {
      case '\\verb':
        token.lastIndex =
          verbAt(token.lastIndex, text.length)?.end ?? token.lastIndex
        break
      case '{':
      case '[':
        stack.push(at)
        break
      case '}':
        // Brackets within braces are literal for the surrounding option.
        while (stack.length && text[stack[stack.length - 1]] === '[')
          stack.pop()
        if (stack.length) groupEnds.set(stack.pop()!, at)
        break
      case ']':
        if (text[stack[stack.length - 1]] === '[')
          groupEnds.set(stack.pop()!, at)
        break
      case '$':
        singles.push(at)
        if (text[at + 1] === '$') doubles.push(at)
        break
      case '\\)':
        inlineEnds.push(at)
        break
      case '\\]':
        displayEnds.push(at)
        break
    }
  }

  function groupAt(
    at: number,
    open: '{' | '[',
    limit: number
  ): Group | undefined {
    const start = skipSpace(text, at, limit)
    if (start >= limit || text[start] !== open) return
    const to = groupEnds.get(start)
    if (to === undefined || to >= limit) return
    return { from: start + 1, to, end: to + 1, text: text.slice(start + 1, to) }
  }

  function mathAt(at: number, limit: number) {
    let ends: number[]
    if (text[at] === '$') ends = text[at + 1] === '$' ? doubles : singles
    else if (text.startsWith('\\(', at)) ends = inlineEnds
    else if (text.startsWith('\\[', at)) ends = displayEnds
    else return
    const width = ends === singles ? 1 : 2
    const start = at + width
    const close = ends[upperBound(ends, start - 1)]
    if (close === undefined || close + width > limit) return
    return {
      tex: text.slice(start, close).trim(),
      display: ends === doubles || ends === displayEnds,
      end: close + width,
    }
  }

  return { text, groupAt, mathAt, verbAt }
}

type Scanner = ReturnType<typeof indexDelimiters>

function upperBound(values: number[], at: number) {
  let low = 0
  let high = values.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (values[middle] <= at) low = middle + 1
    else high = middle
  }
  return low
}

function lineLookup(text: string) {
  const starts = [0]
  for (
    let at = text.indexOf('\n');
    at !== -1;
    at = text.indexOf('\n', at + 1)
  ) {
    starts.push(at + 1)
  }
  return (at: number) => upperBound(starts, at)
}

function trimRange(text: string, from: number, to: number): Range {
  while (from < to && /\s/.test(text[from])) from++
  while (from < to && /\s/.test(text[to - 1])) to--
  return { from, to }
}

function skipLayout(
  { text, groupAt }: Scanner,
  { name, end }: Command,
  limit: number
) {
  if (name === 'pagebreak') return groupAt(end, '[', limit)?.end ?? end
  if (layout.has(name)) return end
  if (
    name === 'vspace' ||
    name === 'hspace' ||
    name === 'label' ||
    name === 'bibliographystyle' ||
    name === 'addcontentsline'
  ) {
    if (text[end] === '*') end++
    const count = name === 'addcontentsline' ? 3 : 1
    for (let i = 0; i < count; i++) end = groupAt(end, '{', limit)?.end ?? end
    return end
  }
}

function parsePreamble({ text, groupAt }: Scanner, limit: number) {
  const theorems = new Map<string, Theorem>()
  for (const env of theoremEnvs) {
    theorems.set(env, {
      name: env[0].toUpperCase() + env.slice(1),
      counter: env === 'proof' ? undefined : env,
      style: ['proof', 'remark', 'example', 'definition'].includes(env)
        ? 'definition'
        : 'plain',
    })
  }
  const macros: string[] = []
  const authors: Group[] = []
  let title: Group | undefined
  let date: Group | undefined
  let style = 'plain'
  const pattern =
    /\\(title|author|date|theoremstyle|newtheorem|newcommand|renewcommand|providecommand|DeclareMathOperator|def)\b(\*?)/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text)) && match.index < limit) {
    const [, name, star] = match
    let cursor = pattern.lastIndex
    const first = groupAt(cursor, '{', limit)
    if (name === 'newtheorem' && first) {
      const shared = groupAt(first.end, '[', limit)
      const heading = groupAt(shared?.end ?? first.end, '{', limit)
      if (!heading) continue
      const within = groupAt(heading.end, '[', limit)
      theorems.set(first.text, {
        name: heading.text,
        style,
        counter: star ? undefined : (shared?.text ?? first.text),
        within: within?.text,
      })
      pattern.lastIndex = within?.end ?? heading.end
    } else if (
      name === 'title' ||
      name === 'author' ||
      name === 'date' ||
      name === 'theoremstyle'
    ) {
      const arg =
        first ?? groupAt(groupAt(cursor, '[', limit)?.end ?? cursor, '{', limit)
      if (!arg) continue
      if (name === 'title') title = arg
      if (name === 'date') date = arg
      if (name === 'author') authors.push(arg)
      if (name === 'theoremstyle') style = arg.text
      pattern.lastIndex = arg.end
    } else {
      if (name === 'def') {
        cursor = text.indexOf('{', cursor)
        if (cursor === -1 || cursor >= limit) break
      } else {
        cursor =
          first?.end ?? commandAt(text, skipSpace(text, cursor, limit)).end
        for (let i = 0; i < 2; i++)
          cursor = groupAt(cursor, '[', limit)?.end ?? cursor
      }
      const body = groupAt(cursor, '{', limit)
      if (body && body.end <= limit) {
        macros.push(
          text
            .slice(match.index, body.end)
            .replace(/^(\\(?:newcommand|renewcommand|providecommand))\*/, '$1')
        )
        pattern.lastIndex = body.end
      }
    }
  }
  return { theorems, mathPreamble: macros.join('\n'), title, authors, date }
}

function inlineParser(
  scanner: Scanner,
  model: HtmlDocumentModel,
  span: (from: number, to: number) => SourceSpan
) {
  const { text, groupAt, mathAt, verbAt } = scanner
  const pending: { node: Reference; equation: boolean }[] = []

  function inline(range?: Range, depth = 0): Inline[] {
    if (!range || depth > 64) return []
    const nodes: Inline[] = []
    const { from, to } = range
    const nested = (arg: Range) => inline(arg, depth + 1)
    let endsInSpace = false
    function append(value: string) {
      if (!value) return
      const previous = nodes.at(-1)
      if (previous?.type === 'text') {
        previous.text += endsInSpace ? value.replace(/^ /, '') : value
      } else {
        nodes.push({ type: 'text', text: value })
      }
      endsInSpace = value.endsWith(' ')
    }

    let cursor = from
    while (cursor < to) {
      const start = cursor
      const ch = text[cursor]
      const math = mathAt(cursor, to)
      if (math) {
        nodes.push({ type: 'math', tex: math.tex })
        cursor = math.end
        continue
      }
      if (ch === '{') {
        const arg = groupAt(cursor, '{', to)
        if (arg && arg.end <= to) {
          const first = skipSpace(text, arg.from, arg.to)
          const command = commandAt(text, first)
          const name = switches.get(command.name)
          if (name)
            nodes.push({
              type: 'format',
              name,
              children: nested({
                from: skipSpace(text, command.end, arg.to),
                to: arg.to,
              }),
            })
          else
            for (const node of nested(arg)) {
              if (node.type === 'text') append(node.text)
              else nodes.push(node)
            }
          cursor = arg.end
        } else cursor++
        continue
      }
      if (ch !== '\\') {
        cursor++
        while (cursor < to && !'\\{}$'.includes(text[cursor])) cursor++
        append(typography(text.slice(start, cursor).replace(/^}/, '')))
        continue
      }
      const cmd = commandAt(text, cursor)
      const { name } = cmd
      cursor = cmd.end
      const skipped = skipLayout(scanner, cmd, to)
      if (skipped) {
        cursor = skipped
      } else if (
        name === '\\' ||
        name === 'newline' ||
        name === 'linebreak' ||
        name === 'and'
      ) {
        nodes.push({ type: 'break' })
        cursor = groupAt(cursor, '[', to)?.end ?? cursor
      } else if (symbols.has(name)) {
        const value = symbols.get(name)!
        append(value)
        if (value.endsWith('.') && text[cursor] === '.') cursor++
      } else if (accents.has(name)) {
        const arg = groupAt(cursor, '{', to)
        const first = skipSpace(text, cursor, to)
        const base = arg?.text ?? text[first] ?? ''
        append(
          (base.replace(/^\\([ij])$/, '$1') + accents.get(name)).normalize(
            'NFC'
          )
        )
        cursor = arg?.end ?? first + 1
      } else if (name === 'verb') {
        const verb = verbAt(cursor, to)
        if (verb) {
          nodes.push({ type: 'code', text: verb.text })
          cursor = verb.end
        }
      } else {
        if (text[cursor] === '*') cursor++
        for (let n = 0; n < 2; n++)
          cursor = groupAt(cursor, '[', to)?.end ?? cursor
        const arg = groupAt(cursor, '{', to)
        if (!arg || arg.end > to) continue
        cursor = arg.end
        if (name === 'ensuremath') nodes.push({ type: 'math', tex: arg.text })
        else if (name === 'texttt' || name === 'url') {
          nodes.push({
            type: name === 'url' ? 'url' : 'code',
            text: unescapeLiteral(arg.text),
          })
        } else if (citations.has(name)) {
          const keys = arg.text
            .split(',')
            .map(key => unescapeLiteral(key.trim()))
          nodes.push({ type: 'citation', text: '[' + keys.join(', ') + ']' })
        } else if (references.has(name)) {
          const node: Reference = {
            type: 'reference',
            key: arg.text.trim(),
            text: '',
          }
          pending.push({ node, equation: name === 'eqref' })
          nodes.push(node)
        } else if (name === 'footnote' || name === 'thanks') {
          const number = model.footnotes.length + 1
          const note = {
            ...span(start, cursor),
            number,
            content: [] as Inline[],
          }
          model.footnotes.push(note)
          note.content = nested(arg)
          nodes.push({ type: 'footnote', number })
        } else if (
          name === 'href' ||
          name === 'textcolor' ||
          name === 'colorbox'
        ) {
          const second = groupAt(cursor, '{', to)
          if (!second || second.end > to) continue
          cursor = second.end
          const children = nested(second)
          if (name === 'href')
            nodes.push({
              type: 'link',
              url: unescapeLiteral(arg.text),
              children,
            })
          else nodes.push({ type: 'format', name, color: arg.text, children })
        } else if (formats.has(name)) {
          nodes.push({ type: 'format', name, children: nested(arg) })
        } else if (name !== 'begin' && name !== 'end' && name !== 'color') {
          // Preserve prose in user-defined formatting macros.
          for (const node of nested(arg)) {
            if (node.type === 'text') append(node.text)
            else nodes.push(node)
          }
        }
      }
    }
    return nodes
  }

  function resolveReferences() {
    for (const { node, equation } of pending) {
      node.text = node.key
        .split(',')
        .map(key => {
          const number = model.labelMap.get(key.trim())
          if (!number) return '[' + key.trim() + ']'
          return equation && !number.startsWith('(')
            ? '(' + number + ')'
            : number
        })
        .join(', ')
    }
  }

  return { inline, resolveReferences }
}

function alignment(code: string): TableCell['align'] {
  if (code.includes('r')) return 'right'
  if (code.includes('c')) return 'center'
  return 'left'
}

function parseTable(
  { text, groupAt, mathAt, verbAt }: Scanner,
  env: Environment,
  inline: (range: Range) => Inline[],
  span: (from: number, to: number) => SourceSpan
) {
  const { to } = env.body
  let cursor = env.body.from
  if (env.name === 'tabular*' || env.name === 'tabularx') {
    cursor = groupAt(cursor, '{', to)?.end ?? cursor
  }
  cursor = groupAt(cursor, '[', to)?.end ?? cursor
  const spec = groupAt(cursor, '{', to)
  cursor = spec?.end ?? cursor
  const columns =
    spec?.text.replace(/\{[^{}]*\}/g, '').match(/[lcrXpmb]/g) ?? []
  const rows: TableRow[] = []
  const occupied: number[] = []
  let headerSize = 0
  let rowStart = cursor
  let cellStart = cursor
  let column = 0
  let cells: TableCell[] = []

  function cell(end: number) {
    let range = trimRange(text, cellStart, end)
    let colSpan = 1
    let rowSpan = 1
    let align = alignment(columns[column] ?? 'l')
    const cmd = commandAt(text, range.from)
    if (cmd.name === 'multicolumn' || cmd.name === 'multirow') {
      const count = groupAt(
        groupAt(cmd.end, '[', range.to)?.end ?? cmd.end,
        '{',
        range.to
      )
      const format = count && groupAt(count.end, '{', range.to)
      const contents =
        format &&
        groupAt(
          groupAt(format.end, '[', range.to)?.end ?? format.end,
          '{',
          range.to
        )
      if (count && format && contents) {
        const n = Math.max(1, Math.min(1000, parseInt(count.text, 10) || 1))
        if (cmd.name === 'multicolumn') {
          colSpan = n
          align = alignment(format.text)
        } else rowSpan = n
        range = contents
      }
    }
    // A multirow leaves an empty placeholder in subsequent LaTeX rows.
    if (range.from !== range.to || !(occupied[column] > rows.length)) {
      cells.push({ content: inline(range), align, colSpan, rowSpan })
      if (rowSpan > 1) occupied[column] = rows.length + rowSpan
    }
    column += colSpan
  }

  function row(end: number, after: number) {
    const range = trimRange(text, rowStart, end)
    if (range.from !== range.to || column) {
      cell(end)
      rows.push({ ...span(range.from, after), cells })
    }
    cells = []
    column = 0
    rowStart = cellStart = after
  }

  while (cursor < to) {
    const at = cursor
    const math = mathAt(at, to)
    if (math) {
      cursor = math.end
      continue
    }
    if (text[at] === '{') {
      cursor = groupAt(at, '{', to)?.end ?? at + 1
    } else if (text[at] === '&') {
      cell(at)
      cellStart = ++cursor
    } else if (text[at] === '\\') {
      const { name, end } = commandAt(text, at)
      cursor = end
      if (name === '\\' || name === 'tabularnewline') {
        cursor = groupAt(cursor, '[', to)?.end ?? cursor
        row(at, cursor)
      } else if (
        [
          'toprule',
          'midrule',
          'bottomrule',
          'hline',
          'cline',
          'cmidrule',
          'endhead',
          'caption',
          'label',
        ].includes(name)
      ) {
        if ((name === 'midrule' || name === 'endhead') && !headerSize)
          headerSize = rows.length
        cursor = groupAt(cursor, '[', to)?.end ?? cursor
        if (name === 'cmidrule' && text[cursor] === '(') {
          const trim = /\([^()\\]*\)/y
          trim.lastIndex = cursor
          if (trim.test(text) && trim.lastIndex <= to) cursor = trim.lastIndex
        }
        if (['cline', 'cmidrule', 'caption', 'label'].includes(name)) {
          cursor = groupAt(cursor, '{', to)?.end ?? cursor
        }
        if (!column) {
          rowStart = skipSpace(text, rowStart, at)
          if (rowStart === at) rowStart = cellStart = cursor
        }
      } else if (name === 'verb') cursor = verbAt(end, to)?.end ?? end
    } else cursor++
  }
  row(to, to)
  return { header: rows.slice(0, headerSize), rows: rows.slice(headerSize) }
}

export function parseLatexToHtml(source: string): HtmlDocumentModel {
  const verbAt = indexVerbs(source)
  const { text, environments, document, commentLines } = scanSource(
    source,
    verbAt
  )
  const scanner = indexDelimiters(text, verbAt)
  const { groupAt, mathAt } = scanner
  const line = lineLookup(source)
  function span(from: number, to: number): SourceSpan {
    return {
      from,
      to,
      startLine: line(from),
      endLine: line(Math.max(from, to - 1)),
    }
  }

  const metadata = parsePreamble(scanner, document?.from ?? 0)
  const model: HtmlDocumentModel = {
    preamble: null,
    mathPreamble: metadata.mathPreamble,
    blocks: [],
    footnotes: [],
    labelMap: new Map(),
  }
  const { inline, resolveReferences } = inlineParser(scanner, model, span)
  if (document) {
    const title = inline(metadata.title)
    const authors: Inline[][] = []
    for (const author of metadata.authors) {
      let from = author.from
      for (const separator of author.text.matchAll(/\\and\b/g)) {
        const at = author.from + separator.index
        authors.push(inline(trimRange(text, from, at)))
        from = at + separator[0].length
      }
      authors.push(inline(trimRange(text, from, author.to)))
    }
    model.preamble = {
      ...span(0, document.from),
      raw: source.slice(0, document.from),
      title,
      authors,
      date: inline(metadata.date),
    }
  }

  const headings: number[] = []
  const counts = new Map<string, number>()
  let currentNumber = ''
  function increment(counter: string) {
    const next = (counts.get(counter) ?? 0) + 1
    counts.set(counter, next)
    return String(next)
  }

  function registerLabels(content: string, number: string) {
    if (!number) return
    for (const match of content.matchAll(/\\label\s*\{([^{}]+)\}/g)) {
      model.labelMap.set(match[1].trim(), number)
    }
  }

  function labels(range: Range, number: string) {
    registerLabels(text.slice(range.from, range.to), number)
  }

  function equationNumber(tex: string, numbered: boolean) {
    const tag = tex.match(/\\tag\*?\s*\{([^{}]+)\}/)?.[1]
    const auto =
      (numbered || /\\label\s*\{/.test(tex)) &&
      !/\\(?:nonumber|notag)\b/.test(tex)
    const value = tag ?? (auto ? increment('equation') : '')
    currentNumber = value && '(' + value + ')'
    registerLabels(tex, currentNumber)
    return tag ? '' : currentNumber
  }

  function display(
    from: number,
    to: number,
    tex: string,
    numbered: boolean
  ): HtmlBlock {
    const number = equationNumber(tex, numbered)
    return {
      ...span(from, to),
      type: 'math-block',
      number,
      tex: tex.replace(/\\label\s*\{[^{}]*\}/g, '').trim(),
    }
  }

  function graphicOrTable(
    env: Environment,
    isTable: boolean,
    depth: number
  ): HtmlBlock {
    const { from, to } = env.body
    const graphics: Graphic[] = []
    const captions: Caption[] = []
    const tokens = /\\(caption|includegraphics|begin)\*?\b|\\./g
    tokens.lastIndex = from
    let tabular = tabularEnvs.has(env.name.replace(/\*$/, '')) ? env : undefined
    let match: RegExpExecArray | null
    while ((match = tokens.exec(text)) && match.index < to) {
      const command = match[1]
      if (command === 'begin') {
        const nested = environments.get(match.index)
        if (nested && tabularEnvs.has(nested.name.replace(/\*$/, '')))
          tabular = nested
      } else if (command === 'caption' || command === 'includegraphics') {
        const cursor =
          text[tokens.lastIndex] === '*'
            ? tokens.lastIndex + 1
            : tokens.lastIndex
        const options = groupAt(cursor, '[', to)
        const arg = groupAt(options?.end ?? cursor, '{', to)
        if (!arg || arg.end > to) continue
        const location = span(match.index, arg.end)
        if (command === 'caption')
          captions.push({ ...location, content: inline(arg) })
        else
          graphics.push({
            ...location,
            path: unescapeLiteral(arg.text.trim()),
            options: options?.text ?? '',
          })
        tokens.lastIndex = arg.end
      }
    }
    const location = span(env.from, env.to)
    const numbered =
      captions.length || /\\label\s*\{/.test(text.slice(from, to))
    const number = numbered ? increment(isTable ? 'table' : 'figure') : ''
    currentNumber = number
    labels(env.body, number)
    if (isTable) {
      const table = tabular
        ? parseTable(scanner, tabular, inline, span)
        : { header: [], rows: [] }
      return { ...location, type: 'table', number, captions, ...table }
    }
    let bodyStart = groupAt(from, '[', to)?.end ?? from
    if (
      env.name === 'minipage' ||
      env.name === 'subfigure' ||
      env.name === 'wrapfigure'
    ) {
      bodyStart = groupAt(bodyStart, '{', to)?.end ?? bodyStart
    }
    const blocks =
      graphics.length || captions.length
        ? []
        : parseBlocks(bodyStart, to, depth + 1)
    return { ...location, type: 'figure', number, graphics, captions, blocks }
  }

  function list(
    env: Environment,
    kind: 'itemize' | 'description' | 'enumerate',
    depth: number
  ): HtmlBlock {
    const items: ListItem[] = []
    let item: { start: number; label?: Group; body: number } | undefined
    function finish(end: number) {
      if (!item) return
      const { to } = trimRange(text, item.start, end)
      items.push({
        ...span(item.start, to),
        label: inline(item.label),
        blocks: parseBlocks(item.body, to, depth + 1),
      })
    }
    let cursor = env.body.from
    while (cursor < env.body.to) {
      const nested = environments.get(cursor)
      if (nested) cursor = nested.to
      else if (text[cursor] === '{')
        cursor = groupAt(cursor, '{', env.body.to)?.end ?? cursor + 1
      else if (text[cursor] === '\\') {
        const cmd = commandAt(text, cursor)
        if (cmd.name === 'item') {
          finish(cursor)
          const label = groupAt(cmd.end, '[', env.body.to)
          item = { start: cursor, label, body: label?.end ?? cmd.end }
          cursor = item.body
        } else if (cmd.name === 'verb')
          cursor = verbAt(cmd.end, env.body.to)?.end ?? cmd.end
        else cursor = cmd.end
      } else cursor++
    }
    finish(env.body.to)
    return { ...span(env.from, env.to), type: 'list', kind, items }
  }

  function environment(env: Environment, depth: number): HtmlBlock[] {
    const location = span(env.from, env.to)
    const name = env.name.replace(/\*$/, '')
    const { from, to } = env.body
    if (mathEnvs.has(name)) {
      // AMS numbers each row of align/gather separately. Leave nested
      // matrices and split environments intact for MathJax.
      if (
        ['align', 'alignat', 'gather', 'flalign', 'eqnarray'].includes(env.name)
      ) {
        const body = text.slice(from, to)
        if (body.includes('\\\\') && !body.includes('\\begin')) {
          const rows = body.split(/(\\\\(?:\[(?:[^\]\\]|\\(?!\\))*\])?)/)
          for (let i = 0; i < rows.length; i += 2) {
            if (!rows[i].trim()) continue
            const number = equationNumber(rows[i], true)
            if (number) rows[i] += '\\tag{' + number.slice(1, -1) + '}'
          }
          const tex =
            text.slice(env.from, from) + rows.join('') + text.slice(to, env.to)
          return [
            {
              ...location,
              type: 'math-block',
              tex: tex.replace(/\\label\s*\{[^{}]*\}/g, ''),
              number: '',
            },
          ]
        }
      }
      const tex =
        name === 'displaymath' || name === 'equation'
          ? text.slice(from, to)
          : text.slice(env.from, env.to)
      return [
        display(
          env.from,
          env.to,
          tex,
          name !== 'displaymath' && name === env.name
        ),
      ]
    }
    if (codeEnvs.has(name)) {
      let start =
        name === 'verbatim' || name === 'alltt'
          ? from
          : (groupAt(from, '[', to)?.end ?? from)
      if (name === 'minted') start = groupAt(start, '{', to)?.end ?? start
      const raw = source.slice(start, to).replace(/^\r?\n/, '')
      const newline = raw.indexOf('\n', raw.trimEnd().length)
      const code = newline < 0 ? raw : raw.slice(0, newline).replace(/\r$/, '')
      return [{ ...location, type: 'verbatim', code }]
    }
    if (figureEnvs.has(name)) return [graphicOrTable(env, false, depth)]
    if (name === 'table' || tabularEnvs.has(name))
      return [graphicOrTable(env, true, depth)]
    if (name === 'itemize' || name === 'description' || name === 'enumerate')
      return [list(env, name, depth)]
    const theorem = metadata.theorems.get(name)
    if (theorem) {
      const title = groupAt(from, '[', to)
      const counter = theorem.counter
      const within =
        theorem.within ?? (counter && metadata.theorems.get(counter)?.within)
      const prefix = within
        ? headings
            .slice(0, sections.indexOf(within) + 1)
            .filter(Boolean)
            .join('.')
        : ''
      const number =
        counter && name === env.name
          ? [prefix, increment(counter + ':' + prefix)]
              .filter(Boolean)
              .join('.')
          : ''
      currentNumber = number
      labels(env.body, number)
      return [
        {
          ...location,
          type: 'theorem',
          name: theorem.name,
          style: theorem.style,
          number,
          title: inline(title),
          blocks: parseBlocks(title?.end ?? from, to, depth + 1),
        },
      ]
    }
    const blocks = parseBlocks(from, to, depth + 1)
    if (name === 'abstract') return [{ ...location, type: 'abstract', blocks }]
    if (quotes.has(name)) return [{ ...location, type: 'quote', blocks }]
    return blocks
  }

  function parseBlocks(from: number, to: number, depth: number): HtmlBlock[] {
    const blocks: HtmlBlock[] = []
    if (depth > 64) return blocks
    let start = from
    let cursor = from

    function flush(end: number) {
      const range = trimRange(text, start, end)
      if (range.from >= range.to) return
      const content = inline(range)
      if (content.some(node => node.type !== 'text' || node.text.trim())) {
        blocks.push({
          ...span(range.from, range.to),
          type: 'paragraph',
          content,
        })
      }
    }

    while (cursor < to) {
      const at = cursor
      const ch = text[cursor]
      if (ch === '\n') {
        const next = skipSpace(text, cursor + 1, to)
        // An entire commented line does not break a paragraph in TeX.
        let lineStart = cursor + 1
        for (let i = lineStart; i < next; i++) {
          if (text[i] !== '\n') continue
          if (!commentLines.has(lineStart)) {
            flush(at)
            start = next
            break
          }
          lineStart = i + 1
        }
        cursor = next
        continue
      }
      if (ch === '{') {
        cursor = groupAt(cursor, '{', to)?.end ?? cursor + 1
        continue
      }
      if (ch !== '\\' && ch !== '$') {
        cursor++
        continue
      }
      const math = mathAt(at, to)
      if (math) {
        cursor = math.end
        if (math.display) {
          flush(at)
          blocks.push(display(at, cursor, math.tex, false))
          start = cursor
        }
        continue
      }
      const env = environments.get(at)
      if (env && env.to <= to) {
        flush(at)
        for (const block of environment(env, depth)) blocks.push(block)
        start = cursor = env.to
        continue
      }
      const command = commandAt(text, at)
      const { name, end } = command
      cursor = end
      const section = sections.indexOf(name)
      if (section !== -1) {
        const star = text[end] === '*'
        const after = star ? end + 1 : end
        const title = groupAt(groupAt(after, '[', to)?.end ?? after, '{', to)
        if (!title || title.end > to) continue
        flush(at)
        if (!star) {
          headings[section] = (headings[section] ?? 0) + 1
          headings.length = section + 1
        }
        currentNumber = star ? '' : headings.filter(Boolean).join('.')
        labels(title, currentNumber)
        blocks.push({
          ...span(at, title.end),
          type: 'section',
          level: Math.min(5, Math.max(1, section)),
          number: currentNumber,
          title: inline(title),
        })
        start = cursor = title.end
      } else if (name === 'par' || name === 'maketitle') {
        flush(at)
        if (name === 'maketitle' && model.preamble) {
          const { title, authors, date } = model.preamble
          blocks.push({ ...span(at, end), type: 'title', title, authors, date })
        }
        start = cursor
      } else if (includes.has(name)) {
        flush(at)
        const arg =
          name === 'printbibliography'
            ? groupAt(end, '[', to)
            : groupAt(end, '{', to)
        start = cursor = arg?.end ?? end
        blocks.push({
          ...span(at, cursor),
          type: 'include',
          command: name,
          path: arg?.text ?? '',
        })
      } else if (name === 'verb') {
        cursor = verbAt(end, to)?.end ?? end
      } else if (name === 'includegraphics') {
        const arg = groupAt(groupAt(end, '[', to)?.end ?? end, '{', to)
        if (!arg) continue
        flush(at)
        const range = { from: at, to: arg.end }
        blocks.push(
          graphicOrTable(
            { ...range, name: 'figure', body: range },
            false,
            depth
          )
        )
        start = cursor = arg.end
      } else {
        const skipped = skipLayout(scanner, command, to)
        if (skipped) {
          if (name === 'label') labels({ from: at, to: skipped }, currentNumber)
          start = skipSpace(text, start, at)
          if (start === at) start = skipped
          cursor = skipped
        }
      }
    }
    flush(to)
    return blocks
  }

  model.blocks = parseBlocks(
    document?.body.from ?? 0,
    document?.body.to ?? text.length,
    0
  )
  resolveReferences()
  return model
}
