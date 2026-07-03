# File Shortcut Manager Design

## Goal

Build a lightweight, polished Windows installable application for managing file shortcuts in multiple resizable list frames. Users can add files by dragging from Desktop/File Explorer or by using a file picker, reorder files and frames by drag and drop, and launch files by double-clicking them.

The first version should be useful quickly. Details such as visual polish, sorting rules, and small interaction changes can be adjusted during implementation.

## Recommended Platform

Use Tauri 2 with React, TypeScript, Vite, and small Rust commands for native OS operations.

Reasons:

- Tauri produces a lighter installable desktop app than Electron while still allowing a polished web-based UI.
- React and TypeScript make the frame/list interactions easier to iterate on while the design is still evolving.
- Pointer-event based drag sorting can support frame reordering and file reordering without depending on browser HTML5 drag behavior.
- Tauri can receive native file drop events from Desktop/File Explorer and can build Windows installers.
- Rust commands can handle local settings persistence and default-app file launching without making the UI layer too native-specific.

Alternatives considered:

- WPF/.NET: strong Windows-native integration and direct shell access, but UI iteration and styling are less flexible.
- Electron: fastest web-style desktop development, but heavier runtime and less aligned with the lightweight goal.

## Main Window

The app opens directly into the workspace. There is no landing page.

Top-level controls:

- Add work document frame.
- Delete selected work document frame.

The content area is a horizontal set of resizable frames. Frames stay inside the window. When one frame grows, adjacent frames shrink, with minimum widths enforced so controls remain usable.

The UI uses a web layout inside Tauri. Frame resizing is implemented with pointer events and proportional widths, not by opening additional native windows.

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

Frame drag sorting uses pointer-based frontend interaction. It does not use the browser HTML5 drag/drop API so native file drops from the OS can remain available.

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

Internal file sorting uses pointer-based frontend interaction. External file drops use Tauri's native drag-drop event and map the drop position to the target frame.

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

Persistence is handled through Rust commands:

- `load_settings`
- `save_settings`
- `open_path`

The React app owns interactive state and calls these commands for disk and OS operations.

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

Frontend tests use Vitest for state reducers and interaction helpers. Rust tests cover settings file behavior and path launch command validation where practical.

Manual verification should cover:

- File picker add flow.
- File Explorer/Desktop drag-in.
- Frame resize behavior.
- Frame title rename.
- Double-click launch.
- Installer output.

## First Implementation Scope

Build the first usable desktop version with:

- Tauri 2 app scaffold with React, TypeScript, and Vite.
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
