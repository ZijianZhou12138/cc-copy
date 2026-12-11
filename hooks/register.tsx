import type { Register } from 'claude-code'

const COPIED_MS = 2000
const hover = { backgroundColor: '#343b45', color: '#f0f3f7', inverse: false }

const copyGuidance = {
  id: 'cc-copy:copyable-text',
  scope: 'session',
  text: [
    'When replying in this terminal, infer from the request and conversation whether the user is likely to paste some text elsewhere.',
    'For ready-to-use wording such as a message to send, a translation to paste, a replacement paragraph or a reusable prompt, put the exact deliverable in a top-level Markdown fence labeled text, even when the user did not ask for a copy button.',
    'Keep commentary and labels outside. Put separately usable alternatives in separate blocks. Use ordinary prose for explanations, advice and discussion. Keep the usual language fences for code and commands. Follow any explicit output format the user requests.',
  ].join(' '),
} as const

// The terminal accepts tabs and LF. Keep the original string for the clipboard.
function displayText(source: string) {
  return source.replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '�')
}

export const register: Register = (on, options) => {
  const showCopied = options.showCopied !== false
  const pending = new Set<string>()

  on('prompt.compose', async (_, e, next) => {
    const prompt = await next(e)
    if (!e.surfaces.includes('terminal') || e.traits.includes('teammate')) return prompt
    return { ...prompt, sections: [...prompt.sections, copyGuidance] }
  })

  on('ui.render', { component: 'CodeBlock', surface: 'terminal' }, async ($, e, next) => {
    if (!e.props.isClosed) return next(e)

    const { source, language } = e.props
    const state = { plugin: 'cc-copy', key: 'feedback', id: e.requestId } as const
    const isCopied = showCopied && (await $.state.get(state)).value === true

    async function copy() {
      if (pending.has(e.requestId)) return
      pending.add(e.requestId)
      try {
        const success = await $.ui.copy({ text: source, surface: e.surface })
          .then(result => result.isCopied, () => false)
        if (!success) {
          await $.ui.toast('Could not copy here')
          return
        }
        if (showCopied) {
          const { version } = await $.state.set(state, true)
          $.clock.after(COPIED_MS, () => {
            void $.state.set(state, false, { ifVersion: version })
          })
        }
      } finally {
        pending.delete(e.requestId)
      }
    }

    const { Box, Button, Code, Text } = $.ui.resolve(e)
    const label = displayText(language).replace(/[\t\n]/g, ' ').slice(0, 64) || 'text'
    const body = displayText(source)
    return (
      <Box flexDirection="column">
        <Box borderStyle="round" borderDimColor paddingX={1} flexDirection="column">
          {label.toLowerCase() === 'text'
            ? <Text color="#99CCFF">{body}</Text>
            : <Code source={body} language={label} />}
        </Box>
        <Box position="absolute" top={0} left={2} right={2} justifyContent="space-between">
          <Box minWidth={0} flexShrink={1}>
            <Text dimColor wrap="truncate-end">{` ${label} `}</Text>
          </Box>
          <Box key="copy-control" flexShrink={0} hover={isCopied ? undefined : { backgroundColor: hover.backgroundColor }}>
            {isCopied
              ? <Text color={hover.color}> Copied </Text>
              : <Button key="copy" label=" Copy " plain dimColor hover={hover} onPress={copy} />}
          </Box>
        </Box>
      </Box>
    )
  })
}
