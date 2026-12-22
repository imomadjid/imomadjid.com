| `max` | Absolute maximum capability with no constraints on token spending other than the output token limit. Available on [most models](https://platform.claude.com/docs/en/build-with-claude/effort#models-that-support-max-and-xhigh). | Tasks requiring the deepest possible reasoning and most thorough analysis |
| `xhigh` | Extended capability for long-horizon work. Available on [most models](https://platform.claude.com/docs/en/build-with-claude/effort#models-that-support-max-and-xhigh). | Long-running agentic and coding tasks (over 30 minutes) with token budgets in the millions |
| `high` | Spends as many tokens as the task needs for excellent results. | Complex reasoning, difficult coding problems, agentic tasks |
| `medium` | Balanced approach with moderate token savings. | Agentic tasks that require a balance of speed, cost, and performance |
| `low` | Most efficient. Significant token savings with some capability reduction. | Simpler tasks that need the best speed and lowest costs, such as subagents |

Effort is a behavioral signal, not a strict token budget. At lower levels, Claude still thinks on sufficiently difficult problems, but less than it would at higher levels.

#### Default effort level

The following models default to `medium`:

* Claude Opus 5.6
* Claude Opus 5.5
* Claude Sonnet 5.6
* Claude Haiku 5.5

Every other [model that supports effort](https://platform.claude.com/docs/en/build-with-claude/effort#feature-availability) defaults to `high`. Setting the effort parameter to the model’s default produces exactly the same behavior as omitting it.

#### Models that support `max` and `xhigh`

Claude 4.7 and later models support both levels. The only other models that support `max` are Claude Mythos Preview, Claude Opus 4.6, and Claude Sonnet 4.6. They don’t support `xhigh`.

## Recommended effort levels
