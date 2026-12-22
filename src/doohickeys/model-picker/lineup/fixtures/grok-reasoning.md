### Effort levels

| Setting | Description | Best For |
|---|---|---|
| `"none"` | No reasoning. Available only on `grok-4.3` | Simple prompts where latency and cost matter most. |
| `"low"` | Uses some reasoning tokens, but still fast | Latency-sensitive agentic use and simple tool calling. |
| `"medium"` | More thinking for less-latency sensitive applications | Complex data analysis and long-context reasoning. |
| `"high"` | Uses more reasoning tokens for deeper thinking. Available on `grok-4.5` and later and on `grok-4.20-multi-agent` | Very challenging problems, complex math, multi-step logic, competition-level tasks |
| `"xhigh"` | Maximum reasoning depth, with correspondingly higher latency | The hardest problems, where answer quality matters more than response time |

> [!TIP]
print(response.content)
```

### Multi-agent model

For `grok-4.20-multi-agent`, the `reasoning.effort` parameter controls **how many agents** collaborate on a request rather than reasoning depth. See the [Multi Agent](/developers/model-capabilities/text/multi-agent) documentation for details.

### Summary table

| Model | `reasoning` parameter | Behavior |
|---|---|---|
| `grok-4.7` | `reasoning.effort`: `"low"` / `"medium"` / `"high"` (default) / `"xhigh"` | Controls reasoning depth (cannot be disabled) |
| `grok-4.6` | `reasoning.effort`: `"low"` / `"medium"` / `"high"` (default) / `"xhigh"` | Controls reasoning depth (cannot be disabled) |
| `grok-4.5` | `reasoning.effort`: `"low"` / `"medium"` / `"high"` (default) | Controls reasoning depth (cannot be disabled) |
| `grok-4.3` | `reasoning.effort`: `"none"` / `"low"` (default) / `"medium"` | Controls reasoning depth; `"none"` turns reasoning off |
| `grok-4.20-multi-agent` | `reasoning.effort`: `"low"` / `"medium"` / `"high"` / `"xhigh"` | Controls agent count (4 or 16) |

## Summarized reasoning content

For `grok-4.7`, we expose summarizations of the model's internal reasoning. Here's an example of how to stream the reasoning summary deltas alongside the final response:
