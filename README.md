# n8n-nodes-vissi

n8n community nodes for [Vissi](https://vissiai.com), the social media planner that publishes to more than 20 networks (Bluesky, LinkedIn, Mastodon, Threads, Pinterest, Telegram, Discord and many more).

- **Vissi**: create posts (publish now, at a set time, at the next free posting time or as a draft), get, list and delete posts, list channels.
- **Vissi Trigger**: starts a workflow when a post is published, fails, is scheduled or is saved as a draft.

## Installation

In n8n, open **Settings → Community Nodes → Install** and enter `n8n-nodes-vissi`.
See the [n8n guide to community nodes](https://docs.n8n.io/integrations/community-nodes/installation/).

## Credentials

1. In Vissi, open **Connect your AI**.
2. Under **Access keys for other AI tools**, click **Create access key** and give it a name, e.g. `n8n`.
3. Choose the level: **Read only**, **Drafts only** or **Full access** (needed to publish and schedule).
4. In n8n, create a **Vissi API** credential and paste the key (it starts with `vsk_`).

Connecting tools is included in Vissi's paid plans.

## Operations

| Resource | Operation | Notes |
| --- | --- | --- |
| Post | Create | Text, channels, when (now, at a set time, next free posting time, draft), images or videos from public URLs, alt text, options for TikTok and Pinterest (YouTube is not available through the Vissi API) |
| Post | Get | By post ID, with status, link and error per channel |
| Post | Get Many | Filter by status (all, drafts, scheduled, published, failed), newest first |
| Post | Delete | Deletes the post in Vissi |
| Channel | Get Many | Connected channels with their maximum text length |

Vissi checks every post like in the app: text length per network, images and videos, the access key's level and warnings before many posts in a short time, posts at night or the same text twice. Turn on **Post Even With Warnings** to post anyway.

## Trigger

The Vissi Trigger polls Vissi and starts the workflow once for every new post with the chosen status. When the workflow is switched on, existing posts do not start it.

## Vissi REST API

The nodes use Vissi's REST API, which you can also call directly:

- Base URL: `https://vissiai.com/api/v1`
- Header: `Authorization: Bearer vsk_…` and `Accept: application/json`

| Method | Path | Body / query |
| --- | --- | --- |
| GET | `/account` | – |
| GET | `/channels` | – |
| GET | `/posts` | `status` (all, drafts, scheduled, published, failed), `limit` (1–50) |
| POST | `/posts` | `text`, `channel_ids`, optional `scheduled_at` (ISO 8601), `draft`, `use_queue`, `media` (`[{ "id": "upload-5" }]`), `platform_options`, `acknowledge_notes` |
| GET | `/posts/{id}` | – |
| PATCH | `/posts/{id}` | `text`, `channel_ids`, `scheduled_at`, `draft` |
| POST | `/posts/{id}/publish` | optional `acknowledge_notes` |
| POST | `/posts/{id}/schedule` | `scheduled_at`, optional `acknowledge_notes` |
| DELETE | `/posts/{id}` | – |
| POST | `/media` | `url` (public https address of an image or video), optional `description` |

Errors: `401` wrong or deleted key, `403` plan without connections, `422` with `error` and `message` when Vissi refuses or the input is incomplete, `429` too many requests (120 per minute).

## Compatibility

Tested with n8n 1.x and 2.x.

## License

[MIT](LICENSE)
