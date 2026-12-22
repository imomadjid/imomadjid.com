Pick a Gemini model by matching its reasoning depth, response speed, and token price to your task. Every general-purpose Gemini model accepts text, images, audio, video, and PDFs.

![](https://www.gstatic.com/cloud-cms/c70a194a142a4dbf43e823953872079b.png)

Compare [Gemini Helium](/docs/models/gemini-helium), [Gemini Neon](/docs/models/gemini-4-neon), [Gemini Carbon](/docs/models/gemini-4-carbon), and [Gemini 3.5 Flash-Lite](/docs/models/gemini-3.5-flash-lite) in [General-purpose and reasoning models](/docs/choosing-a-model#reasoning-models). For purpose-built endpoints such as [`gemini-decision-2`](/docs/decisions-api) (routing and scoring), [Nano Banana](/docs/image-generation) (images), [Gemini Omni](/docs/omni) (video), and [Gemini Live 1](/docs/live-api) (voice and live video), see [Specialized and media models](/docs/choosing-a-model#specialized-models).

Send a request with the [Interactions API](/docs/interactions-overview), and swap `model` to test any tier on your prompts:

Python

```python
from google import genai

client = genai.Client()

interaction = client.interactions.create(
    model="gemini-helium",  # Or "gemini-4-neon", "gemini-4-carbon", "gemini-3.5-flash-lite"
    input="Design a Postgres schema for multi-tenant webhook delivery with exponential retry.",
)

print(interaction.output_text)
```

JavaScript

```javascript
import { GoogleGenAI } from "@google/genai";
