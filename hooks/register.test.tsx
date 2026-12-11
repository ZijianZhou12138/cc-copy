import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

function block(source: string, language = 'python', isClosed = true) {
  return {
    plugin: 'cc-copy',
    surface: 'terminal',
    component: 'CodeBlock',
    props: { source, language, isClosed },
  } as const
}

function clipboard(on: On) {
  const writes: string[] = []
  on('ui.copy', (_, e) => {
    expect(e.surface).toBe('terminal')
    writes.push(e.text)
    return { value: { isCopied: true } } as const
  })
  return writes
}

const COPY = { key: 'copy' }
const COPIED = { type: 'Text', text: ' Copied ' } as const

test('streaming stays native until the fence closes', async $ => {
  const ui = await $.ui.mount(block('', '', false))
  expect(await ui.keepsBeneath()).toBe(true)
  expect(await ui.find(COPY)).toBeUndefined()
  await ui.redraw(block('a\n  b', '').props)
  expect((await ui.find({ type: 'Text', text: 'a\n  b' }))?.props.color).toBe('#99CCFF')
  expect(await ui.find({ type: 'Text', text: ' text ' })).toBeDefined()
  expect((await ui.find(COPY))?.props.label).toBe(' Copy ')
  await ui.unmount()
})

test('labeled and unlabeled plain-text boxes copy the prose verbatim', async ($, on) => {
  const writes = clipboard(on)
  const clock = mock.clock(on)
  const source = '请复制这段文字。\n\n  保留缩进和末尾换行。\n'
  for (const language of ['text', '']) {
    const ui = await $.ui.mount(block(source, language))
    expect(await ui.find({ type: 'Text', text: ' text ' })).toBeDefined()
    expect((await ui.find({ type: 'Text', text: source }))?.props.color).toBe('#99CCFF')
    await ui.press(COPY)
    expect(await ui.find(COPIED)).toBeDefined()
    await clock.advance(2000)
    await ui.unmount()
  }
  expect(writes).toEqual([source, source])
})

test('the clipboard gets exactly the host source, including whitespace and control characters', { options: { showCopied: false } }, async ($, on) => {
  const writes = clipboard(on)
  const samples = ['', '\n', '\n\n', '  \t中🙂e\u0301\r\n\r\n', '\u0000a\u001b\u007f', '``` inline ```', '    line  \n\n']
  for (const source of samples) {
    const ui = await $.ui.mount(block(source, 'unknown'))
    await ui.press(COPY)
    expect(await ui.find(COPIED)).toBeUndefined()
    expect(await ui.find(COPY)).toBeDefined()
    await ui.unmount()
  }
  expect(writes).toEqual(samples)
})

test('long plain text keeps its color, whitespace and clipboard contents', async ($, on) => {
  const source = ('\t 会议安排\n').repeat(2500)
  const writes = clipboard(on)
  const ui = await $.ui.mount(block(source, 'text'))
  expect((await ui.find({ type: 'Text', text: source }))?.props.color).toBe('#99CCFF')
  await ui.press(COPY)
  expect(writes).toEqual([source])
  await ui.unmount()
})

test('two copy confirmations expire independently at two seconds', async ($, on) => {
  const writes = clipboard(on)
  const clock = mock.clock(on)
  const a = await $.ui.mount(block('a'))
  const b = await $.ui.mount(block('b'))
  await a.press(COPY)
  await clock.advance(1000)
  await b.press(COPY)
  await clock.advance(999)
  expect(await a.find(COPIED)).toBeDefined()
  expect(await b.find(COPIED)).toBeDefined()
  expect(await b.find(COPY)).toBeUndefined()
  await clock.advance(1)
  expect(await a.find(COPY)).toBeDefined()
  expect(await b.find(COPIED)).toBeDefined()
  await clock.advance(1000)
  expect(await b.find(COPY)).toBeDefined()
  await a.press(COPY)
  await a.unmount()
  await clock.advance(2000)
  await b.unmount()
  expect(writes).toEqual(['a', 'b', 'a'])
})

test('a clipboard refusal reports the failure and allows an immediate retry', async ($, on) => {
  const notices: string[] = []
  let calls = 0
  on('ui.copy', () => ++calls === 1
    ? { value: { isCopied: false, reason: 'no-clipboard' } } as const
    : { value: { isCopied: true } } as const)
  on('ui.toast', (_, e) => {
    notices.push(e.text)
    return { value: undefined }
  })
  const clock = mock.clock(on)
  const ui = await $.ui.mount(block('retry'))
  await ui.press(COPY)
  expect(await ui.find(COPY)).toBeDefined()
  expect(await ui.find(COPIED)).toBeUndefined()
  await ui.press(COPY)
  expect(await ui.find(COPIED)).toBeDefined()
  expect(calls).toBe(2)
  expect(notices).toEqual(['Could not copy here'])
  await clock.advance(2000)
  await ui.unmount()
})

test('the largest closed fences use a single code element and copy intact', { options: { showCopied: false } }, async ($, on) => {
  const writes = clipboard(on)
  const samples = ['x'.repeat(20000), 'x\n'.repeat(10000)]
  for (const source of samples) {
    const ui = await $.ui.mount({ ...block(source, 'z'.repeat(500)), viewport: { columns: 24, rows: 12 } })
    expect(await ui.findAll({ type: 'Code' })).toHaveLength(1)
    expect((await ui.find({ type: 'Code' }))?.props.source).toBe(source)
    await ui.press(COPY)
    await ui.unmount()
  }
  expect(writes).toEqual(samples)
})

test('many mounted blocks copy concurrently and release their confirmations', { timeoutMs: 20000 }, async ($, on) => {
  const clock = mock.clock(on)
  const writes = clipboard(on)
  const samples = Array.from({ length: 64 }, (_, i) => `block ${i}\n`)
  const blocks = await Promise.all(samples.map(source => $.ui.mount(block(source))))
  await Promise.all(blocks.map(ui => ui.press(COPY)))
  expect(writes.sort()).toEqual([...samples].sort())
  for (const ui of blocks) expect(await ui.find(COPIED)).toBeDefined()
  await clock.advance(2000)
  for (const ui of blocks) expect(await ui.find(COPY)).toBeDefined()
  await Promise.all(blocks.map(ui => ui.unmount()))
})

test('rapid presses share one in-flight clipboard write and can retry once it settles', { options: { showCopied: false } }, async ($, on) => {
  let started!: () => void
  let release!: () => void
  const firstWrite = new Promise<void>(resolve => { started = resolve })
  const clipboardReady = new Promise<void>(resolve => { release = resolve })
  let calls = 0
  on('ui.copy', async () => {
    calls++
    started()
    await clipboardReady
    return { value: { isCopied: true } } as const
  })
  const ui = await $.ui.mount(block('same block'))
  const firstPress = ui.press(COPY)
  await firstWrite
  try {
    await Promise.all(Array.from({ length: 32 }, () => ui.press(COPY)))
    expect(calls).toBe(1)
  } finally {
    release()
  }
  await firstPress
  await ui.press(COPY)
  expect(calls).toBe(2)
  await ui.unmount()
})

test('copy formatting guidance augments the interactive terminal prompt only', async ($, on) => {
  const base = { id: 'intro', scope: 'shared', text: 'Original instructions' } as const
  on('prompt.compose', () => ({ sections: [base] }))
  const input = {
    model: 'test', promptModel: 'test', tools: [], outputStyle: null,
    surfaces: ['terminal'], traits: [],
  } as const
  const { sections } = await $.prompt.compose(input)
  expect(sections).toHaveLength(2)
  expect(sections[0]).toEqual(base)
  expect(sections[1]).toMatchObject({ id: 'cc-copy:copyable-text', scope: 'session' })
  expect((await $.prompt.compose({ ...input, surfaces: [], traits: ['print'] })).sections).toEqual([base])
  expect((await $.prompt.compose({ ...input, traits: ['teammate'] })).sections).toEqual([base])
})
