;(function () {
  const provider = 'prism'
  // Upstream class to the public hl-* class that Satz themes style.
  // No prototype, so only the names listed here can match.
  const classes = {
    __proto__: null,
    comment: 'comment',
    prolog: 'comment',
    doctype: 'comment',
    cdata: 'comment',
    keyword: 'keyword',
    atrule: 'keyword',
    important: 'keyword',
    directive: 'keyword',
    title: 'keyword',
    deleted: 'keyword',
    'class-name': 'type',
    builtin: 'type',
    string: 'string',
    char: 'string',
    'attr-value': 'string',
    regex: 'string',
    url: 'string',
    inserted: 'string',
    number: 'number',
    boolean: 'constant',
    constant: 'constant',
    symbol: 'constant',
    function: 'function',
    'function-name': 'function',
    macro: 'function',
    tag: 'tag',
    selector: 'tag',
    'attr-name': 'attribute',
    property: 'attribute',
    key: 'attribute',
    annotation: 'attribute',
    attribute: 'attribute',
    variable: 'variable',
    parameter: 'variable',
    operator: 'operator',
    punctuation: 'punctuation',
  }
  // Names Satz's build-time highlighter accepts that Prism does not.
  const aliases = { __proto__: null, rs: 'rust', 'c++': 'cpp', 'c#': 'csharp', zsh: 'bash' }
  function highlight(text, language) {
    const name = aliases[language] || language
    // Prism keeps helper functions beside its grammars, so check the type too.
    if (!Object.hasOwn(Prism.languages, name) || typeof Prism.languages[name] !== 'object') return undefined
    return Prism.highlight(text, Prism.languages[name], name)
  }
  function decorate(code) {
    // Already coloured, by a build-time highlighter or another browser one.
    if (code.childElementCount || code.dataset.satzHighlighted) return
    if (code.closest('[data-satz-highlight="off"]')) return
    const name = [...code.classList].find((c) => c.startsWith('language-'))
    if (!name) return
    const text = code.textContent
    if (!text.trim()) return
    const html = highlight(text, name.slice('language-'.length).toLowerCase())
    if (html === undefined) return
    const { content } = Object.assign(document.createElement('template'), { innerHTML: html })
    // Only accept spans around exactly the text the author wrote.
    if (!content.childElementCount || content.textContent !== text || content.querySelector(':not(span)')) return
    for (const span of content.querySelectorAll('span')) {
      // Keep classes only: Prism, for one, also writes title attributes.
      for (const { name } of [...span.attributes]) if (name !== 'class') span.removeAttribute(name)
      // The last known class is the most specific, as in "hljs-title class_".
      const kind = [...span.classList].map((c) => classes[c]).findLast(Boolean)
      if (kind) span.classList.add(`hl-${kind}`)
    }
    code.replaceChildren(content)
    code.dataset.satzHighlighted = provider
  }
  for (const code of document.querySelectorAll('pre > code[class*="language-"]')) {
    try {
      decorate(code)
    } catch (error) {
      // One bad grammar leaves its block plain and the rest still run.
      console.warn(`${provider}: code block left plain`, error)
    }
  }
})()
