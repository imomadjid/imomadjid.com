# GPT-6.2 Sol

> For the complete documentation index, see [llms.txt](/llms.txt). Markdown versions of documentation pages are available by appending `.md` to the page URL.

> Our go-to model for everyday work, from coding to powering agents at scale.

**Latest** · Price-performance balance

Model ID: `gpt-6.2-sol`

GPT-6.2 Sol accepts text and image inputs and produces text. Use it with the
Responses API to call tools such as web search and computer use, or to delegate
work to subagents with the [Multi-agent beta](/api/docs/guides/responses-multi-agent).

The API rejects requests that set reasoning effort to `none`.

The Responses API supports [discounted background completion windows](/api/docs/guides/background#use-discounted-completion-windows) in public beta.

## Model details

- Input modalities: text, image
- Output modalities: text
- Unsupported modalities: audio, video
- 1,050,000 context window
