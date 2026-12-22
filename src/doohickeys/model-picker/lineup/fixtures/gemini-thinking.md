delta types:

| Delta type | Contains | When sent |
| --- | --- | --- |
| `thought_summary` | Text or image summary content | One or more deltas with incremental summary |
| `thought_signature` | The cryptographic signature | the last delta before `step.stop` |

Python


event: done
data: [DONE]
```

## Controlling thinking {#thinking-levels}

Gemini models engage in dynamic thinking by default, automatically adjusting
the amount of reasoning effort based on the complexity of the request. You can
control this behavior using the `thinking_level` parameter. To compare models across reasoning depth, speed, and cost, see [Choosing a model](/docs/choosing-a-model).

| Model | Default Thinking | Levels Supported |
| --- | --- | --- |
| gemini-4-carbon | On (medium) | low, medium, high |
| gemini-4-neon | On (high) | low, medium, high, xhigh |
| gemini-helium | On (high) | minimal, low, medium, high, xhigh |
| gemini-4-hydrogen | On (high) | low, medium, high, xhigh |
| gemini-3.8-flash | On (medium) | low, medium, high |
| gemini-3.6-flash | On (medium) | minimal, low, medium, high |
| gemini-3.5-flash-lite | On (minimal) | minimal, low, medium, high |
| gemini-3.1-pro-preview | On (high) | low, medium, high |
| gemini-3.1-flash-lite | On (minimal) | minimal, low, medium, high |
| gemini-nano-banana-3 | On (medium) | minimal, medium, high |
| gemini-nano-banana-2.1 | On (medium) | minimal, medium, high |
| gemini-3.1-flash-lite-image | On (minimal) | minimal, high |
| gemini-3-flash-preview | On (high) | minimal, low, medium, high |
| gemini-3-pro-preview | On (high) | low, high |
| gemini-2.5-flash-lite | Off | low, medium, high |
| gemini-robotics-er-2-preview | On (high) | minimal, low, medium, high |

### Understanding thinking levels {#understanding-thinking-levels}

The `thinking_level` is your main control over quality, latency, and token use in [Gemini Neon](/docs/whats-new-gemini-4-neon), [Gemini Helium](/docs/whats-new-gemini-helium), and [Gemini Hydrogen](/docs/whats-new-gemini-4-hydrogen). All three models default to `high` and support `xhigh`, and Gemini Helium also supports `minimal`:

| Thinking level | Token use | When to use |
| :--- | :--- | :--- |
| `minimal` | Near-off thinking, lowest latency | Matches a near-off setting for most queries on `gemini-helium`, `gemini-3.6-flash`, `gemini-3.5-flash-lite` (default), `gemini-3.1-flash-lite`, `gemini-nano-banana-3`, `gemini-nano-banana-2.1`, `gemini-3-flash-preview`, and `gemini-robotics-er-2-preview`. Not supported on other Gemini 4 models or `gemini-3.8-flash`. |
| `low` | Few tokens, low latency | Cost- and latency-sensitive workloads, such as fast chat and high-throughput processing. Still capable on agentic tasks. |
| `medium` | Lower token use, faster responses | Interactive coding, live UI prototyping, responsive chat, and latency-sensitive tool calls. (Default on `gemini-4-carbon`, `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-nano-banana-3`, and `gemini-nano-banana-2.1`.) |
| `high` (default on `gemini-4-neon`, `gemini-helium`, and `gemini-4-hydrogen`) | Balanced intelligence and speed | Recommended default on `gemini-4-neon`, `gemini-helium`, and `gemini-4-hydrogen` for most tasks, including complex coding, agentic execution, tool calling, and multimodal knowledge work. Maximum reasoning depth on `gemini-4-carbon` and Gemini 3 models. |
| `xhigh` | Most tokens, deepest reasoning | Reserve for hard, multi-step coding and agentic problems where `high` falls short, when you can trade higher latency and token use (supported on `gemini-4-neon`, `gemini-helium`, and `gemini-4-hydrogen`). |

Start with `high` for most complex tasks, and reserve `xhigh` for hard, multi-step problems where `high` falls short. Using `xhigh` increases latency and token use and can cause overthinking or exhaust `max_output_tokens` on simpler prompts such as text or JSON extraction. Run your evaluations across all supported levels (all five levels on `gemini-helium`, or all four on `gemini-4-neon` and `gemini-4-hydrogen`) with a high `max_output_tokens` so the limit doesn't cut answers short, then pick the lowest `thinking_level` that meets your quality bar.
