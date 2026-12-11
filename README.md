# cc-copy

cc-copy adds a **Copy** button to code blocks and ready-to-paste text in the Claude Code terminal.

```sh
claude plugin install cc-copy --marketplace ZijianZhou12138/cc-copy
```

## Example

Start a new Claude Code session (v2.1.332 or later) and ask:

> Write a short Python function that removes duplicates from a list of strings while keeping their original order. Include one print call that shows it working.

The Python code block has a **Copy** button in the top-right corner.

![Python code block with the Copy button](docs/images/python.png)

Hover over **Copy** to highlight the button.

![Mouse pointer over the highlighted Copy button](docs/images/python-hover.png)

Click **Copy**. The button changes to **Copied**.

![Python code block showing Copied after a click](docs/images/python-copied.png)

After two seconds, the button changes back to **Copy**.

![The button showing Copy again after two seconds](docs/images/python.png)
