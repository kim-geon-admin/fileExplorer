# File Shortcut Manager Design

## Goal

Build a lightweight, polished Windows installable application for managing file shortcuts in multiple resizable list frames. Users can add files by dragging from Desktop/File Explorer or by using a file picker, reorder files and frames by drag and drop, and launch files by double-clicking them.

The first version should be useful quickly. Details such as visual polish, sorting rules, and small interaction changes can be adjusted during implementation.

## Recommended Platform

Use WPF on .NET 8 for the first implementation.

Reasons:

- Windows-native drag and drop support is strong for files, paths, and app launch behavior.
- It is lighter than Electron and produces a conventional installable Windows app.
- Native file icons can be added through Windows shell APIs after the core UI works.
- A simple MVVM structure keeps the app maintainable without adding a heavy framework.

Alternatives considered:

- Electron: fastest web-style UI development, but heavier runtime and less aligned with the lightweight goal.
- Tauri: lighter than Electron, but Windows shell integration would likely require more Rust-side implementation.

## Main Window

The app opens directly into the workspace. There is no landing page.

Top-level controls:

- Add work document frame.
- Delete selected work document frame.

The content area is a horizontal set of resizable frames. Frames stay inside the window. When one frame grows, adjacent frames shrink, with minimum widths enforced so controls remain usable.

## Frame Types

### Frequently Used Apps Frame

This frame is created by default.

It represents executed files/apps, not a manually managed shortcut list.

Behavior:

- No file add button.
- No selected-file delete button.
- Shows recently executed items from the app.
- First version will sort by most recent execution.
- Later versions can add frequency-based sorting if desired.

The default frame can use the `Frequently Used Apps` label in code, while the visible UI label can be localized.

### Work Document Frames

Users can create multiple work document frames.

Behavior:

- Created from the top-level add-frame button.
- User chooses the frame title during creation.
- Existing frame titles can be edited by double-clicking the title text.
- A drag handle near the title is used to reorder frames.
- Each frame has a file add button and selected-file delete button.
- Files can be added by file picker or by dropping files/folders from Desktop/File Explorer.
- Files inside a frame can be reordered by drag and drop.

To avoid interaction conflicts:

- The title text handles double-click editing.
- A small handle next to the title handles frame dragging.

## File Items

Each file item stores:

- Display name.
- Absolute path.
- Item type, inferred from path when needed.
- Last executed timestamp.
- Execution count.

Display:

- Show a file icon before the name.
- First version may use temporary colored placeholder icons.
- Native Windows file icons should be added after the core UI and persistence work.

Interaction:

- Single click selects the item.
- Double click launches the file with the Windows default application.
- Drag within the same frame reorders the item.
- Drag from File Explorer/Desktop into a frame adds the file or folder.
- Dragging an item out to Explorer/Desktop is a later enhancement unless it is straightforward during implementation.

## Persistence

Store user layout and shortcuts as JSON under the user's local app data directory.

Suggested path:

`%LOCALAPPDATA%\FileShortcutManager\settings.json`

Stored data:

- Frame list and order.
- Frame widths or proportional sizes.
- Work document frame titles.
- Files in each work document frame and their order.
- Frequently used apps execution metadata.

The app saves after meaningful changes, such as adding/removing/reordering frames, adding/removing/reordering files, renaming frames, resizing frames, and launching files.

## Error Handling

If a saved file path no longer exists:

- Keep the item in the list.
- Mark it visually as missing.
- Show a friendly error if the user tries to launch it.

If a file launch fails:

- Do not remove the item.
- Show a small error message.

If settings JSON is corrupt:

- Back it up with a timestamp.
- Start with the default layout containing only the frequently used apps frame.

## Testing

Core tests should focus on logic that can be tested without a running UI:

- Loading and saving settings.
- Reordering frames.
- Reordering files inside a frame.
- Adding dropped paths while avoiding duplicates in the same frame.
- Updating execution history after launching a file.

Manual verification should cover:

- File picker add flow.
- File Explorer/Desktop drag-in.
- Frame resize behavior.
- Frame title rename.
- Double-click launch.
- Installer output.

## First Implementation Scope

Build the first usable desktop version with:

- WPF .NET 8 app scaffold.
- Main window with top toolbar.
- Default frequently used apps frame.
- Add/delete work document frame.
- Frame title creation and rename.
- Resizable horizontal frames.
- File picker add.
- Drag files from Explorer/Desktop into a work document frame.
- Delete selected file from work document frame.
- Double-click launch.
- JSON persistence.
- Placeholder file icons.

Defer unless simple:

- Native Windows file icons.
- Dragging app items out to Explorer/Desktop.
- Frequency-based ranking UI for the frequently used apps frame.
- Advanced context menus.
