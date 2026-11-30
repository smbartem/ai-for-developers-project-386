# Triage Statuses

The skills speak in terms of five canonical triage roles. This file maps those roles to the values
of the `Status:` line used in this repo's local issue tracker.

| Role in mattpocock/skills | `Status:` value in our tracker | Meaning                                  |
| ------------------------- | ------------------------------ | ---------------------------------------- |
| `needs-triage`            | `needs-triage`                 | Maintainer needs to evaluate this issue  |
| `needs-info`              | `needs-info`                   | Waiting on reporter for more information |
| `ready-for-agent`         | `ready-for-agent`              | Fully specified, ready for an AFK agent  |
| `ready-for-human`         | `ready-for-human`              | Requires human implementation            |
| `wontfix`                 | `wontfix`                      | Will not be actioned                     |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), record the corresponding
value on the issue's `Status:` line. It is a text value, not a GitHub label.

Edit the "`Status:` value in our tracker" column to match whatever vocabulary you actually use.
