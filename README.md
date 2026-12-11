# cc-copy

Copy code and ready-to-use text from the Claude Code terminal.

## Install

With Claude Code **2.1.332 or later**, run this in your terminal:

```sh
claude plugin install cc-copy --marketplace ZijianZhou12138/cc-copy
```

Start a new Claude Code session (`claude`) to load the plugin.

## Usage

Claude infers from your request and the conversation when you need wording to paste elsewhere. For example, “Tell the team the meeting moved to Friday” calls for a copyable message, while “Why should I tell the team?” calls for a regular explanation. You can still ask for a specific output format.

Click **Copy** on a fenced block in the Claude Code terminal to copy its contents as plain text. This works for code and for plain-text blocks, either marked `text` or enclosed in triple backticks without a language name. Indentation, tabs, blank lines and any final newline supplied by Claude Code are preserved. The border, language label and Markdown fences stay on screen.

Claude Code draws open fences normally. When a top-level fence closes, cc-copy adds a frame and uses Claude Code’s built-in code renderer. The terminal supplies this hook for blocks up to 20,000 characters. Blocks nested in lists or quotes, tool output and headless sessions use Claude Code’s usual behavior.

## Run locally

From the plugin directory, start an interactive session:

```sh
claude --plugin-dir .
```

Try asking Claude, “Draft a short reminder for my team.” Click **Copy** at the top right of the resulting text box. Use a terminal with mouse support. If your terminal uses the classic renderer, switch with `/tui fullscreen`. Over SSH, clipboard delivery depends on the receiving terminal’s OSC 52 support.

## Install from a checkout

From the root of the checkout:

```sh
claude plugin marketplace add "$PWD"
claude plugin install cc-copy@cc-copy-plugins
```

Start a new Claude Code session. The installed plugin is available from other directories too.

## Copy confirmation

By default the button reads **Copied** for two seconds after Claude Code reports success. A failed copy leaves the button ready to retry. To turn the confirmation off for the installed plugin:

```sh
printf '%s\n' '{"showCopied":"false"}' | claude plugin configure cc-copy@cc-copy-plugins --values-stdin
```

Use `"true"` to turn it back on. Start a new session to load the saved option. For a one-session local run, pass the option directly:

```sh
claude --plugin-dir . --settings '{"pluginConfigs":{"cc-copy":{"options":{"showCopied":false}}}}'
```

## Development

From the plugin directory:

```sh
claude plugin validate --strict --profile directory .
claude plugin test .
```

The tests simulate terminal rendering, clipboard success and failure, rapid clicks, concurrent blocks and the host’s maximum block size. To type-check, first load the checkout once with `claude --plugin-dir .` so Claude Code generates its local declarations. Then run `tsc -p .` with TypeScript installed. When reporting a copy issue, include your Claude Code version, terminal, and a small fenced block that reproduces it.

## License

[MIT](LICENSE).
