# Workbench chat sessions

Open **AI assistant** and select the history icon to revisit conversations in the current project. Search matches a title or its latest preview. Use the pencil to rename a session and the trash button to delete it after confirmation.

<img src="docs/ai-sessions.png" width="382" alt="Five example sessions. Two are running, and Review the outline is the one currently being viewed.">

## Working on two questions at once

1. Ask the assistant to check the terminology in your abstract.
2. While it replies, select **New chat** and ask a second question.
3. Open **AI sessions**. **Viewing** marks the selected chat. **Running** means a response or a browser tool is still in progress.
4. Select either conversation to follow its progress. **Stop** affects only that conversation. Wait for its last save before renaming or deleting it.

Keep the project tab open while work is running. Switching chats preserves the live streams in that tab. Reloading or leaving the project ends them. Reopening a chat restores its saved messages and context summary and does not restart tools.

## Storage and recovery

History is saved automatically to MongoDB in `workbenchAiSessions`, scoped to the signed-in user and project. Reading and writing require Workbench AI access and permission to read the project. The browser remembers the most recently viewed session ID for each user and project.

Saved messages can contain selected source text, attachments, and tool results. Treat database backups accordingly. There is no automatic expiry. Deleting a chat removes its content and retains a deletion marker so a late write cannot recreate it.

During a reply, the client periodically saves the latest snapshot. A snapshot over 8 MiB leaves the previous version intact. If a different tab has saved a newer version, copy any unsaved text before selecting **Reload saved chat**.
