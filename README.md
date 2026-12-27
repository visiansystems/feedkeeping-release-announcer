# Feedkeeping Release Announcer

A GitHub Action that announces each new release of your project on LinkedIn, X, Bluesky, Mastodon, Discord, Telegram, Slack and Dev.to, through [Feedkeeping](https://feedkeeping.com).

```
widget v2.1.0 is out: Faster exports

• Exports are 3x faster
• Fixed csv quoting

https://github.com/acme/widget/releases/tag/v2.1.0
```

## Usage

1. Sign up at [feedkeeping.com](https://feedkeeping.com) (free plan: 2 brands, 10 posts a month), connect your accounts, and create an API key under **Agents and API**.
2. Add it to your repo as the secret `FEEDKEEPING_KEY` (**Settings → Secrets and variables → Actions**).
3. Add `.github/workflows/announce-releases.yml`:

```yaml
name: Announce releases

on:
  release:
    types: [published]

jobs:
  announce:
    runs-on: ubuntu-latest
    steps:
      - uses: visiansystems/feedkeeping-release-announcer@v1
        with:
          api-key: ${{ secrets.FEEDKEEPING_KEY }}
          platforms: linkedin,x,bluesky,mastodon
```

Publish a release and it is posted to every network you listed. The job summary shows a link to each live post.

## Inputs

| Input | Default | |
|---|---|---|
| `api-key` | | **Required.** Your Feedkeeping API key, from a secret. |
| `platforms` | | **Required.** Comma-separated: `linkedin`, `x`, `bluesky`, `mastodon`, `discord`, `telegram`, `slack`, `devto` (`threads` and `facebook` are waiting for the networks' approval, so most accounts can't connect them yet) |
| `message` | `{repo} {tag} is out: {name}\n\n{url}` | The post text. Placeholders: `{repo}`, `{name}`, `{tag}`, `{url}`, `{notes}`. |
| `profile` | `default` | Which Feedkeeping brand posts it. |
| `options` | | Per-network settings as JSON (placeholders work here too), e.g. `{"linkedin": {"first_comment": "Docs: https://…"}, "x": {"caption": "Shorter text for X"}}`. [All fields](https://feedkeeping.com/docs#per-network-fields). |
| `require-approval` | `false` | `true` holds the post in your Feedkeeping dashboard until someone approves it. |
| `skip-prereleases` | `true` | Don't announce pre-releases. |
| `dry-run` | `false` | Print the post instead of sending it. |

`{notes}` is the release body as plain text: Markdown removed, list items as bullets, trimmed to 400 characters. `@handles` lose their `@`, since a GitHub username is usually someone else on X or Threads.

## Outputs

| Output | |
|---|---|
| `post-id` | The Feedkeeping post id. |
| `status` | `published`, `partial`, `failed`, `pending_approval`, `skipped` or `dry_run`. |

The step fails when the API rejects the request or every network fails, so you notice. If only some networks fail (`partial`), the step passes and the summary says which ones failed and why.

## A fuller example

```yaml
- uses: visiansystems/feedkeeping-release-announcer@v1
  with:
    api-key: ${{ secrets.FEEDKEEPING_KEY }}
    platforms: linkedin,x,bluesky,mastodon,discord
    profile: acme
    message: "{repo} {tag}: {name}\n\n{notes}\n\n{url}"
    options: |
      {
        "x": { "caption": "{repo} {tag} is out. Release notes: {url}" },
        "linkedin": { "first_comment": "Changelog: https://github.com/${{ github.repository }}/releases" }
      }
```

The placeholders work in `message` and in every text value of `options`.

## More

- [feedkeeping-examples](https://github.com/visiansystems/feedkeeping-examples): the API in curl, Node, Python, PHP, Go and Ruby
- [feedkeeping-rss-to-social](https://github.com/visiansystems/feedkeeping-rss-to-social): post new blog articles automatically
- [feedkeeping-bulk-scheduler](https://github.com/visiansystems/feedkeeping-bulk-scheduler): schedule a folder of videos from a spreadsheet
- [API docs](https://feedkeeping.com/docs) · support@feedkeeping.com

MIT licensed. Feedkeeping is a hosted service by Visian Systems Ltd.
