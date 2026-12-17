# Chrome Web Store Permission Justifications

Below are the texts for the Chrome Web Store Developer Dashboard: first the single purpose description on the Privacy tab, then the justification for each permission.

## Single purpose (Privacy tab)

**Single purpose description:**
New Tab Organizer replaces the browser's default new tab page with a customizable startpage for organizing bookmarks, notes, and link lists. Users arrange bookmarks and notes in panels across multiple independent Organizer views, and can save named lists of links to open together. All data is stored locally in the browser.

## 1. `bookmarks`

**Justification String:**
This permission is essential to the extension's core functionality. It lets users view, create, organize, edit, reorder, move, and delete bookmarks and bookmark folders directly from the start page through bookmark panels, a configurable sidebar, and Organizer folders. Bookmark data is not collected or shared.

## 2. `storage`

**Justification String:**
This permission is required to save the user's personalized layout, notes, settings, link lists, and pasted images locally using chrome.storage.local. Without it, changes would be lost when opening a new tab. The extension does not use chrome.storage.sync and does not transmit any data.

## 3. `tabs`

**Justification String:**
This permission is used solely for user-facing navigation features: 1) opening bookmarks, link-list links, directly entered URLs, and the browser's history and bookmark-manager pages in new tabs; 2) managing Organizer views (1–26) by locating, focusing, or reloading already-open views to avoid duplicate tabs. For these features, the extension locally reads tab URLs to recognize its own Organizer tabs. It does not inspect page content and is not used to read or collect browsing history.
