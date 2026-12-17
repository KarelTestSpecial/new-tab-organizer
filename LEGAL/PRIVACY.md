# Privacy Policy for New Tab Organizer

**Last updated:** 2026-12-17

This Privacy Policy describes how the "NewTab Startpage Organizer Dashboard" (New Tab Organizer) browser extension handles your data.

## 1. Data Collection and Usage

This extension is designed with your privacy in mind. We believe that your data should be your own.

**This extension does not collect, transmit, sell, or share any of your personal information or browsing activity.**

Everything you create and use within this extension — panel layouts, notes, settings, link lists (including links added directly by URL), and pasted images — is stored locally in your browser profile with `chrome.storage.local`. This data never leaves your device, is not accessible to the developer, and is removed when you uninstall the extension. The extension makes no network requests and includes no analytics or tracking.

## 2. Browser Sync

The extension does not use `chrome.storage.sync`, so your setup does not automatically sync between devices. Use **Export** and **Import** in Settings to move a backup as a JSON file that you control.

## 3. Permissions

This extension requires the following permissions to function:

- **`bookmarks`**: To read, display, create, edit, reorder, move, and delete bookmarks and bookmark folders. This permission is essential for the extension's core features, including sidebar and bookmark-panel display, bookmark management, and creating or sorting Organizer folders. Your bookmark data is not collected or shared.
- **`storage`**: To save your personalized layout and settings locally with `chrome.storage.local`. This includes panels, notes, settings, link lists, and pasted images, so your startpage persists between sessions. No data is collected by or sent to the developer, and `chrome.storage.sync` is not used.
- **`tabs`**: To manage tabs for navigation features only. This includes: 1) opening bookmarks, link-list links, and directly entered URLs in new tabs; 2) opening the browser's history and bookmark-manager pages from the sidebar; and 3) finding, focusing, and reloading already-open Organizer tabs (1 to 26 views) to avoid duplicates. For these features, the extension locally reads tab URLs to recognize its own Organizer tabs. It does not inspect page content, is not used to read or collect your browsing history, and sends no tab data anywhere.

## 4. Changes to This Privacy Policy

We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page.

## 5. Contact Us

If you have any questions about this Privacy Policy, you can raise an issue on the project's GitHub page.
