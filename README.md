# n8n-nodes-quicksop

This is an n8n community node for [Quick SOP](https://quicksophq.com), the app teams use to write SOPs (standard operating procedures), get staff to read and sign them, run check sheets and keep a skills matrix and licence register.

It lets you read and act on your Quick SOP Business workspace from n8n workflows, and start workflows the moment something happens in Quick SOP.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Trigger events](#trigger-events) · [Example workflows](#example-workflows) · [Compatibility](#compatibility) · [Resources](#resources)

## Installation

Follow the [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n documentation. In n8n, open **Settings > Community nodes > Install** and enter `n8n-nodes-quicksop`.

## Credentials

You need a Quick SOP Business workspace (Team, Business or Business Plus plan, or the free 14-day trial) and an API key.

1. Sign in to the Quick SOP web dashboard at [app.quicksophq.com](https://app.quicksophq.com) as a workspace owner or manager.
2. Go to **Settings > Connected apps > API and webhooks** and choose **New key**. Give it a name such as "n8n".
3. Copy the key (it starts with `qsk_`). It is shown only once.
4. In n8n, create a **Quick SOP API** credential and paste the key into **API Key**. Leave **API Address** as `https://app.quicksophq.com`.

n8n checks the key when you save the credential. A key can see the same things as the person who made it.

## Operations

The **Quick SOP** node (also usable as an AI agent tool):

| Resource | Operations |
|---|---|
| Assignment | Create (assign an SOP to a person, a job role, a site or everyone, with days to sign), Get Many |
| Check Sheet | Get Many (filter by result and date) |
| Licence | Get Many (filter by valid, expiring within 60 days, expired, doesn't expire) |
| Person | Add, Get Many |
| Sign-Off | Get Many (filter by date) |
| Skill | Get Many (skills matrix entries) |
| SOP | Get (with its steps), Get Many (published SOPs) |

## Trigger events

The **Quick SOP Trigger** node subscribes to your workspace when you activate the workflow and unsubscribes when you deactivate it. Every delivery is signed by Quick SOP, and the node turns away deliveries with a missing, wrong or old signature.

| Event | When it fires |
|---|---|
| Action Raised / Action Closed | A problem is reported, or marked fixed |
| Check Sheet Completed / Failed / Reviewed (QC) | A check sheet is submitted, fails, or a supervisor passes it or sends it back |
| Licence Added / Expiring Soon / Expired | Licence changes, and 60, 30 and 7 days before expiry |
| Person Invited / Joined / Removed | Changes to people |
| Sign-Off Created | Someone reads and signs an SOP |
| Skill Signed Off | An assessor records a skill level |
| SOP Assigned / Published / Reviewed | Training and library changes |
| SOP Waiting for Approval | An SOP change is waiting for a manager to approve |
| Training Overdue | Someone is now overdue to read and sign an SOP |

Each item has the event `id`, `type` and `createdAt`, plus the event's fields, such as `sopTitle`, `personName` and `version`. The full list is in the [Quick SOP API reference](https://app.quicksophq.com/v1/openapi.json).

## Example workflows

**Failed check sheet to a Slack alert.** Quick SOP Trigger (event: Check Sheet Failed) > Slack (Send Message): `{{$json.sopTitle}} check sheet failed, done by {{$json.personName}}`.

**New starter from your HR form.** Webhook or form trigger > Quick SOP (Person: Add, Name and Email from the form, Job Roles "Cook") > Quick SOP (Assignment: Create, Assign To "A Person", Person ID `{{$json.id}}`, Days to Sign 7).

**Weekly licence report.** Schedule Trigger (Mondays) > Quick SOP (Licence: Get Many, Status "Expiring Within 60 Days") > Gmail (Send) with the list.

**Overdue training nudges.** Quick SOP Trigger (event: Training Overdue) > Microsoft Teams or email to the person's manager with `{{$json.personName}}` and `{{$json.sopTitle}}`.

## Compatibility

Tested with n8n 1.x and 2.x. Needs no extra packages.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Quick SOP API reference (OpenAPI)](https://app.quicksophq.com/v1/openapi.json)
- [Quick SOP Business](https://quicksophq.com/business/)
- Support: support@quicksophq.com

## License

[MIT](LICENSE.md)
