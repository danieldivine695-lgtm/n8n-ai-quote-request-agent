# AI Quote Request Agent

Reads quote emails, pulls out products and quantities, opens a HubSpot deal and drafts the reply for a sales rep.

Built by Divine Iweajunwa with **Claude Code** and **n8n**.

## How it works

Reads new emails, uses Claude to pull out products, SKUs, quantities, deadline and delivery address, then:
- **complete request**: HubSpot contact + deal, and a Gmail draft for a sales rep to price and send
- **details missing**: contact + deal (waiting stage) and a draft asking the customer only for what is missing
- **unclear, complaint or failed read**: an alert to the sales inbox for a person

Nothing is sent to customers automatically: every reply is a draft. Every email is logged in the **Quote requests** data table.

## Flow

Pink steps start the workflow. Orange steps use AI.

```mermaid
flowchart TD
  n1(["New email"]):::trigger
  n2(["Run by hand"]):::trigger
  n3["Sample emails"]
  n4["Settings"]
  n5["Create log table"]
  n6["Read email"]
  n7["Claude: read the request"]:::ai
  n8["Plan next step"]
  n9{"Which route?"}
  n10["HubSpot: find or create contact"]
  n11["HubSpot: create deal"]
  n12["Gmail: draft reply for the rep"]
  n13["Gmail: alert sales team"]
  n14["Log row"]
  n15["Save to log"]
  n1 --> n4
  n1 --> n6
  n2 --> n3
  n3 --> n4
  n3 --> n6
  n4 --> n5
  n6 --> n7
  n7 --> n8
  n8 --> n9
  n8 --> n14
  n9 --> n10
  n9 --> n10
  n9 --> n13
  n10 --> n11
  n11 --> n12
  n14 --> n15
  classDef trigger fill:#fde8e4,stroke:#ea4b71,color:#1f1f1f
  classDef ai fill:#f6e7d8,stroke:#d97757,color:#1f1f1f
```

## Connections it needs

| Credential | n8n type | Used by |
| --- | --- | --- |
| Gmail (client account) | Gmail OAuth2 | New email, Gmail: draft reply for the rep, Gmail: alert sales team |
| Claude API key (x-api-key) | Header Auth | Claude: read the request |
| HubSpot private app token | HubSpot App Token | HubSpot: find or create contact, HubSpot: create deal |

## Setup

1. Download [`workflow.json`](workflow.json).
2. In n8n, create a new workflow, open the **⋯** menu and choose **Import from file**.
3. Open each step that is missing a credential and choose your own.
4. Open the **Settings** step and replace the sample company details, ids and limits.
5. Use the **Run by hand** trigger to start it with three sample emails.
6. Check the results, then switch the workflow on.

**What to prepare:** Header Auth credential for Claude (name `x-api-key`), Gmail OAuth2, HubSpot private app token (contacts + deals write). Edit company, inbox and deal stages in **Settings**. **Run by hand** uses three sample emails.

The workflow was built on n8n 2.50. It comes switched off, with sample company details and no saved credentials.

## Code and tests

| File | What is in it |
| --- | --- |
| [`workflow.json`](workflow.json) | The importable workflow (15 steps) |
| [`logic.js`](logic.js) | The functions inside the Code steps |
| [`test.js`](test.js) | 8 tests on fictional sample data, with mocked API answers |

```bash
npm test
```
