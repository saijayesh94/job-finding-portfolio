---
name: user-git-preferences
description: User prefers to run git and terminal commands manually — explain what to run, don't execute
metadata:
  type: feedback
---

User prefers to run git/terminal commands themselves. When git commands are needed, explain what to run and why — do not execute them via tools.

**Why:** User rejected a git config command and said "tell me what you are doing I will run the command manually."

**How to apply:** For any git operations (config, add, commit, push, remote), write out the exact commands as code blocks for the user to copy-paste. Do not run them with Bash.
