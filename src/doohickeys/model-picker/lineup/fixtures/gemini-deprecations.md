> ## AI Agent Context
> - Full documentation index: https://aistudio.google.com/llms.txt
> - Gemini Docs MCP server (consistent live info): https://gemini-api-docs-mcp.dev
> - Coding agent skills & setup guide: https://aistudio.google.com/docs/coding-agents.md
> - Step-by-step agent setup instructions: https://aistudio.google.com/docs/agent-setup-prompt.md

# Gemini deprecations

This page lists the known deprecation schedules for [stable
(GA)](/docs/models#stable) and [preview](/docs/models#preview) models and for
managed agents in the Gemini API. A "**deprecation**" is the announcement that
we no longer provide support for a model, and that it will be "**shut down**" in
the near future. Once a model is "**shutdown**", it is completely turned off, and
the endpoint is no longer available.

Deprecation announcements are made on the [Release notes](/docs/changelog) page,
and the announced earliest shutdown dates are tracked on this page. To pick an upgrade target for your workload, see [Choosing a model](/docs/choosing-a-model#upgrade-paths).
Already-shutdown models and agents are listed under the **Deprecated models**
and **Deprecated agents** sections.

> Note: The **shutdown dates listed in the table indicate the *earliest possible
> dates* on which a model might be retired**. We will communicate the exact
> shutdown date to users with advance notice to ensure a smooth transition to a
> replacement model.

## Gemini 4 models {#gemini-4-models}

> **Caution:**
> 
> `gemini-4-argon` is deprecated and is no longer available to select in Google AI
> Studio. Effective December 15, 2026, API requests to `gemini-4-argon` from
> existing projects automatically route to
> [`gemini-4-carbon`](/docs/models/gemini-4-carbon) at
> [Gemini Carbon rates](/docs/pricing#gemini-4-carbon). New projects cannot
> call `gemini-4-argon`. Update your model string to `gemini-4-carbon`, or
> use [`gemini-4-neon`](/docs/models/gemini-4-neon) for faster responses. Review
> the
> [Gemini Carbon migration guide](/docs/whats-new-gemini-4-carbon#migrate-from-gemini-4-argon)
> or the
> [Gemini Neon migration guide](/docs/whats-new-gemini-4-neon#migrate-from-gemini-4).

<table>
<thead>
<tr>
<th>

Model

</th>
<th>

Release date

</th>
<th>

Shutdown date

</th>
<th>

Recommended replacement

</th>
</tr>
</thead>
<tbody>
<tr>
<th>

`gemini-helium`

</th>
<th>

December 18, 2026

</th>
<th>

No shutdown date announced

</th>
<th></th>
</tr>
<tr>
<td>

`gemini-4-live`

</td>
<td>

December 2, 2026

</td>
<td>

No shutdown date announced

</td>
<td></td>
</tr>
<tr>
<td>

`gemini-4-live-translate`

</td>
<td>

December 2, 2026

</td>
<td>

No shutdown date announced

</td>
<td></td>
</tr>
<tr>
<td>

`gemini-4-neon`

</td>
<td>

November 18, 2026

</td>
<td>

No shutdown date announced

</td>
<td></td>
</tr>
<tr>
<td>

`gemini-4-hydrogen`

</td>
<td>

November 12, 2026

</td>
<td>

No shutdown date announced

</td>
<td></td>
</tr>
<tr>
<td>

`gemini-4-carbon`

</td>
<td>

November 10, 2026

</td>
<td>

No shutdown date announced

</td>
<td></td>
</tr>
</tbody>
</table>

### Deprecated models {#gemini-4-deprecated-models}

<table>
<thead>
<tr>
<th>

Model

</th>
<th>

Release date

</th>
<th>

Shutdown date

</th>
<th>

Recommended replacement

</th>
</tr>
</thead>
<tbody>
<tr>
<th>

`gemini-4-argon`

</th>
<th>

October 13, 2026

</th>
<th>

December 15, 2026

</th>
<th>

`gemini-4-carbon` (`gemini-4-argon` is deprecated and is no longer available in Google AI Studio. Effective December 15, 2026, API requests to `gemini-4-argon` from existing projects automatically route to `gemini-4-carbon`. New projects cannot call `gemini-4-argon`. Use `gemini-4-neon` for faster responses.)

</th>
</tr>
</tbody>
</table>

## Gemini 3 models {#gemini-3-models}

<table>
<thead>
<tr>
<th>

Model

</th>
<th>

Release date

</th>
<th>

Shutdown date

</th>
<th>

Recommended replacement

</th>
</tr>
</thead>
<tbody>
<tr>
<th>

`gemini-3.8-flash-tts`

</th>
<th>

September 22, 2026

</th>
<th>

No shutdown date announced

</th>
<th></th>
</tr>
<tr>
<td>

`gemini-3.8-flash-lite-tts`

</td>
<td>

September 22, 2026

</td>
<td>

No shutdown date announced

</td>
<td></td>
</tr>
<tr>
<td>

`gemini-3.8-live`

</td>
<td>

September 15, 2026

</td>
<td>

No shutdown date announced

</td>
<td>

`gemini-live-1`

</td>
</tr>
<tr>
<td>

`gemini-3.8-live-extended-thinking`

</td>
<td>

September 15, 2026

</td>
<td>

No shutdown date announced

</td>
<td>

`gemini-live-1`

</td>
</tr>
<tr>
<td>

`gemini-3.8-flash`

</td>
<td>

September 2, 2026

</td>
<td>

No shutdown date announced

</td>
<td></td>
</tr>
<tr>
<td>

`gemini-3.7-flash`

</td>
<td>

August 13, 2026

</td>
<td>

N/A

</td>
<td>

`gemini-3.8-flash` (`gemini-3.7-flash` is no longer available in Google AI Studio; the endpoint is not shutting down and automatically routes API requests to `gemini-3.8-flash`)

</td>
</tr>
<tr>
<td>

`gemini-3.6-flash`

</td>
<td>

July 21, 2026

</td>
<td>

No shutdown date announced

</td>
<td></td>
</tr>
<tr>
<td>

`gemini-3.5-flash-lite`

</td>
<td>

July 21, 2026

</td>
<td>

No shutdown date announced

</td>
<td></td>
</tr>
<tr>
<td>

`gemini-3.5-flash`

</td>
<td>

May 19, 2026

</td>
<td>

N/A

</td>
<td>

`gemini-3.6-flash` (`gemini-3.5-flash` is no longer available in Google AI Studio; the endpoint is not shutting down and automatically routes API requests to `gemini-3.6-flash`)

</td>
</tr>
<tr>
<td>

`gemini-3.1-flash-lite`

</td>
<td>

May 7, 2026

</td>
<td>

May 7, 2027

</td>
<td>

`gemini-3.5-flash-lite`

</td>
</tr>
</tbody>
</table>

### Preview models {#gemini-3-preview-models}

<table>
<thead>
<tr>
<th>

Model

</th>
<th>

Release date

</th>
<th>

Shutdown date

</th>
<th>

Recommended replacement

</th>
</tr>
</thead>
<tbody>
<tr>
<th>

`gemini-3.1-flash-tts-preview`

</th>
<th>

February 26, 2026

</th>
<th>

January 30, 2027

</th>
<th>

`gemini-3.8-flash-tts` or `gemini-3.8-flash-lite-tts`

</th>
</tr>
<tr>
<td>

`gemini-3.1-pro-preview`

</td>
<td>

February 19, 2026

</td>
<td>

No shutdown date announced

</td>
<td></td>
</tr>
<tr>
<td>

`gemini-3-flash-preview`

</td>
<td>

December 17, 2025

</td>
<td>

No shutdown date announced

</td>
<td>

`gemini-3.6-flash`

</td>
</tr>
</tbody>
</table>

### Deprecated models {#gemini-3-deprecated-models}

<table>
<thead>
<tr>
<th>

Model

</th>
<th>

Release date

</th>
<th>

Shutdown date

</th>
<th>

Recommended replacement

</th>
</tr>
</thead>
<tbody>
<tr>
<th>

`gemini-3-pro-preview`

</th>
<th>

November 18, 2025

</th>
<th>

March 9, 2026

</th>
<th>

`gemini-3.1-pro-preview`

</th>
</tr>
<tr>
<td>

`gemini-3.1-flash-lite-preview`

</td>
<td>

March 3, 2026

</td>
<td>

May 25, 2026

</td>
<td>

`gemini-3.1-flash-lite`

</td>
</tr>
</tbody>
</table>

## Gemini 2.5 Pro models {#gemini-2.5-pro-models}

> **Caution:**
> 
> `gemini-2.5-pro` is deprecated and is no longer available to select in Google AI
> Studio. API requests to `gemini-2.5-pro` automatically route to the replacement
> model, [`gemini-3.8-flash`](/docs/models/gemini-3.8-flash), at
> [Gemini 3.8 Flash rates](/docs/pricing#gemini-3.8-flash).
> Grounding with Google Search and Grounding with Google Maps also switch from
> per-prompt to per-query billing, and one prompt can run several queries. See
> [Counting billed search queries](/docs/google-search#counting-billed-search-queries).
> Update your model string to `gemini-3.8-flash` and review the breaking API
> changes in the
> [Gemini 3.8 Flash migration guide](/docs/whats-new-gemini-3.8#migrate-to-gemini-3-8-flash).

### Deprecated models {#gemini-2.5-pro-deprecated-models}

<table>
<thead>
<tr>
<th>

Model

</th>
<th>

Release date

</th>
<th>

Shutdown date

</th>
<th>

Recommended replacement

</th>
</tr>
</thead>
<tbody>
<tr>
<th>

`gemini-2.5-pro`

</th>
<th>

June 17, 2025

</th>
<th>

December 1, 2026

</th>
<th>

`gemini-3.8-flash` (`gemini-2.5-pro` is deprecated and is no longer available in Google AI Studio. Effective December 1, 2026, the endpoint automatically routes API requests to `gemini-3.8-flash`.)

</th>
</tr>
<tr>
<td>

`gemini-2.5-computer-use-preview-10-2025`

</td>
<td>

October 7, 2025

</td>
<td>

July 28, 2026

</td>
<td>

`gemini-3.8-flash`

</td>
</tr>
<tr>
<td>

`gemini-2.5-pro-preview-03-25`

</td>
<td>

March 3, 2025

</td>
<td>

December 2, 2025

</td>
<td>

`gemini-3.8-flash`

</td>
</tr>
<tr>
<td>

`gemini-2.5-pro-preview-05-06`

</td>
<td>

May 6, 2025

</td>
<td>

December 2, 2025

</td>
<td>

`gemini-3.8-flash`

</td>
</tr>
<tr>
<td>

`gemini-2.5-pro-preview-06-05`

</td>
<td>

June 5, 2025

</td>
<td>

December 2, 2025

</td>
<td>

`gemini-3.8-flash`

</td>
</tr>
</tbody>
</table>

## Gemini 2.5 Flash models {#gemini-2.5-flash-models}

> **Caution:**
> 
> `gemini-2.5-flash` is deprecated and is no longer available to select in Google
> AI Studio. API requests to `gemini-2.5-flash` automatically route to the
> replacement model, [`gemini-3.5-flash-lite`](/docs/models/gemini-3.5-flash-lite),
> at [Gemini 3.5 Flash-Lite rates](/docs/pricing#gemini-3.5-flash-lite).
> Grounding with Google Search and Grounding with Google Maps also switch from
> per-prompt to per-query billing, and one prompt can run several queries. See
> [Counting billed search queries](/docs/google-search#counting-billed-search-queries).
> Update your model string to `gemini-3.5-flash-lite` and review the breaking API
> changes
> in the
> [Gemini 3.5 Flash-Lite migration guide](/docs/whats-new-gemini-3.6#migrate-to-gemini-3-5-flash-lite).
> Access to `gemini-2.5-flash-lite` requires prior Gemini 2.5 model usage.
> `gemini-2.5-flash-lite` is not deprecated and remains available through the API
> until further notice.

<table>
<thead>
<tr>
<th>

Model

</th>
<th>

Release date

</th>
<th>

Shutdown date

</th>
<th>

Recommended replacement

</th>
</tr>
</thead>
<tbody>
<tr>
<th>

`gemini-2.5-flash-lite`

</th>
<th>

July 22, 2025

</th>
<th>

No shutdown date announced

</th>
<th></th>
</tr>
</tbody>
</table>

### Deprecated models {#gemini-2.5-flash-deprecated-models}

<table>
<thead>
<tr>
<th>

Model

</th>
<th>

Release date

</th>
<th>

Shutdown date

</th>
<th>

Recommended replacement

</th>
</tr>
</thead>
<tbody>
<tr>
<th>

`gemini-2.5-flash`

</th>
<th>

June 17, 2025

</th>
<th>

December 1, 2026

</th>
<th>

`gemini-3.5-flash-lite` (`gemini-2.5-flash` is deprecated and is no longer available in Google AI Studio. Effective December 1, 2026, the endpoint automatically routes API requests to `gemini-3.5-flash-lite`.)

</th>
</tr>
<tr>
<td>

`gemini-2.5-flash-lite-preview-09-2025`

</td>
<td>

September 25, 2025

</td>
<td>

March 31, 2026

</td>
<td>

`gemini-3.1-flash-lite`

</td>
</tr>
<tr>
<td>

`gemini-2.5-flash-preview-05-20`

</td>
<td>

May 20, 2025

</td>
<td>

November 18, 2025

</td>
<td>

`gemini-3.6-flash`

</td>
</tr>
<tr>
<td>

`gemini-2.5-flash-preview-09-2025`

</td>
<td>

September 25, 2025

</td>
<td>

February 17, 2026

</td>
<td>

`gemini-3.5-flash-lite`

</td>
</tr>
</tbody>
</table>
