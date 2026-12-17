NEW TAB ORGANIZER
=================

A powerful, highly customizable, and aesthetically premium startpage to replace your browser's default new tab page. Organize your digital life with a dynamic system of interactive panels for notes, bookmarks, and more, all within a beautiful glassmorphic multi-view layout.


1. KEY FEATURES
---------------

PREMIUM UNIFIED UI & CUSTOMIZABLE LAYOUT
  - Unified Glassmorphic Design: A modern, consistent visual language across all modals and settings panels, featuring backdrop blur effects and a centered layout.
  - Drag & Drop Layout: Intuitively arrange panels by dragging and dropping them into any order. The layout supports multiple rows and wraps automatically to fit your screen.
  - Editable Titles: All panel titles can be edited directly on the page. Just click the title, make your changes, and it saves automatically.
  - Panel Actions: Every panel header has a ⋮ menu for Move, Sort and Delete. Right-clicking the header opens the same menu, and every action is reachable by keyboard.
  - Real-Time Updates: Settings take effect instantly as you change them. Colors, fonts, themes and ordering are applied live; the footer offers Done and Close.
  - Accessible Dialogs: Dialogs announce themselves as dialogs, keep focus inside while open, close on Escape or a backdrop click, and return focus to where you were.
  - Dark Theme: Switch between a clean light mode and a sleek dark mode at any time.

MULTIPLE INDEPENDENT VIEWS (ORGANIZERS)
  - Configurable Workspaces: To prevent clutter and keep workflows separate, the extension supports 1 to 26 independent views. Six is the default and you can change it in Settings.
  - Separate Data: Each view maintains its own unique set of panels and data, allowing you to organize different projects or contexts.
  - Smart Navigation: Use the lettered links in the sidebar (A, B, C, …) to switch between views. The extension intelligently focuses an existing view's tab if it's already open, preventing duplicates.
  - Swap & Move:
      * Swap Organizers: Swap the entire contents of two organizers from the Settings menu.
      * Move Panels: Move individual panels from one organizer to another.
  - Non-Destructive: Lowering the organizer count hides the extra views but never deletes their panels, bookmarks or Chrome folders.

ORDERING & SORTING
  - Manual or Alphabetical: Choose independently for the sidebar and for each organizer whether items keep the order you set by dragging or are sorted A–Z on every render.
  - Your Panel Order Is Yours: Sorting affects the display and, if you enable it, the order Chrome's own bookmark manager shows. Your stored manual panel order is never overwritten.
  - Sort Now: Apply the chosen Chrome-folder ordering on demand from Settings.

BOOKMARK PANELS & ADVANCED FOLDER LOGIC
  - Live Bookmark Folders: Display and manage links from any of your browser's bookmark folders.
  - Searchable Folder Picker: Existing folders appear in a hierarchical, alphabetically sorted tree with a search box, so you no longer have to scroll a flat list.
  - Intelligent Folder Creation: Create brand new Chrome bookmark folders directly from the "Add Bookmark" modal. New folders are placed in the currently active panel's folder, or in the current organizer's folder, or in your chosen root folder.
  - Organizer + Sidebar Management: A single checkbox controls automatic placement of the organizer folders and your Sidebar folder in Chrome bookmarks. When active, they are kept in sync with your selected root folder (Bookmark Bar or Other Bookmarks). When disabled, existing folders are preserved. The same setting is available in Settings and in the modal.
  - Full Bookmark Management:
      * Edit: Hover over any bookmark to reveal an "edit" (e) button to modify its title and URL.
      * Delete: Remove bookmarks with a confirmation step.
      * Reorder: Drag and drop bookmarks to reorder them within a panel.
      * Move: Drag bookmarks to other panels or the sidebar to move them between folders.
  - Automatic Naming: Bookmark panels automatically use the folder name as a default title if you leave it blank.

SIMULTANEOUS LINK OPENING
  - Named Link Lists: Bundle any set of links into a named list (for example "Morning routine") and open them all at once with a single click.
  - Build by Drag & Drop or URL: Open the link modal from the sidebar, create a list, and drag links from any bookmark panel or the sidebar into the dropzone. You can also paste one or more URLs (separated by whitespace or new lines) directly into the list — no bookmark card or organizer panel is needed for those links. Reorder or remove them before saving.
  - Movable Modal: Drag the modal by its header to pull it aside so panels and cards underneath stay reachable. Double-click the header to recenter it.
  - One Click, Many Tabs: Clicking a list name opens every link in that list in background tabs, so your organizer stays in front.
  - Edit & Delete: Rename, extend or delete lists at any time. Lists are included in the Export/Import backup.

NOTES PANELS
  - Rich-Text Notes: Jot down quick notes, to-do lists, or ideas in text-based cards.
  - Image Support: Paste images directly from your clipboard into a notes panel to create an image card.
  - Drag & Drop Cards: Reorder cards within a panel or move them between different notes panels.
  - Add & Delete: Add new cards with a single click or remove them when no longer needed.

EFFICIENT WORKFLOW & SETTINGS
  - Quick Actions: Instantly create new notes (+ N) or bookmark (+ B) panels from the sidebar.
  - Undo & Redo: Accidentally deleted a panel or a card? Press Ctrl+Z to restore it, Ctrl+Y to redo.
  - Customizable Sidebar: Choose a specific bookmark folder to display in the persistent sidebar. When Organizer Folders mode is active, the sidebar folder is automatically placed alongside the organizer folders.
  - Open on Startup: Choose which organizers open automatically when you launch your browser.
  - Data Portability: Use Import and Export in Settings to back up or restore your entire setup via JSON, including link lists.
  - Bulk Bookmark Import: Quickly populate a view by creating panels for all your bookmark folders at once.

ADVANCED THEME ENGINE
  - Light & Dark Themes: Seamlessly switch between a clean light mode and a sleek dark mode.
  - Five-Way Color Customization:
      * Background Color: The main page background.
      * Text Color: Global text color.
      * Button Color: Primary action buttons and toggles.
      * Border/Line Color: Panel borders and separators.
      * Input/Dropdown Background: Specific control for text boxes and selection menus for maximum legibility.
  - Date & Clock:
      * Toggle display of the clock, date, year, and day of week.
      * Date and time follow your browser's regional formatting.
      * Adjustable Size: Use a slider in Settings to change the date and header font size in real-time.


2. HOW TO INSTALL AND USE
-------------------------

  1. Download or clone this repository to your local machine.
  2. Open your Chrome-based browser and navigate to chrome://extensions
  3. Enable "Developer mode" in the top right corner.
  4. Click "Load unpacked".
  5. Select the `new-tab-organizer` folder inside the repository (the folder that contains `manifest.json`).
  6. The extension is now active. Open a new tab to see your custom startpage!


3. DATA STORAGE
---------------

Everything is stored locally in your browser with chrome.storage.local: your panel layout, notes, settings, link lists and pasted images. Nothing is sent anywhere, and nothing is stored outside your browser profile. The extension does not use chrome.storage.sync, so your setup does not automatically follow you to another device — use Export and Import in Settings to move it.

Settings are applied live. If you have two organizers open side by side, a change in one tab is picked up by the other, so the two views do not drift apart.


---


For maximum productivity gain use in combination with
 
- Very Practical Clock & Notepad extension 
https://chromewebstore.google.com/detail/very-practical-clock-note/ncooonkkjoeikgkbbljefnmhldpgdpdn?authuser=0&hl=en


- Battery Percentage extension 
https://chromewebstore.google.com/detail/battery-percentage/bcknfhofonlfillmlonppglflhgdbeoa?authuser=0&hl=en
