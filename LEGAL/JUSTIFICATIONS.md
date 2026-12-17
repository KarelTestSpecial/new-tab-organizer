# Chrome Web Store Permission Justifications

Hieronder staan de teksten voor het CWS Developer Dashboard: eerst de single purpose-omschrijving op het tabblad Privacy, daarna de rechtvaardigingen per permissie.

## Single purpose (tabblad Privacy)

**Single purpose description:**
New Tab Organizer replaces the browser's default new tab page with a customizable startpage for organizing bookmarks, notes, and link lists. Users arrange bookmarks and notes in panels across multiple independent Organizer views, and can save named lists of links to open together. All data is stored locally in the browser.

## 1. `bookmarks`

**Justification String:**
Deze permissie is essentieel voor de kernfunctionaliteit. De extensie stelt gebruikers in staat om hun bladwijzers direct vanaf de startpagina te bekijken, te organiseren, te bewerken en te verwijderen via speciale 'bookmark panels' en een configureerbare zijbalk.

## 2. `storage`

**Justification String:**
Deze permissie is noodzakelijk om de persoonlijke lay-out, notities, instellingen, linklijsten en geplakte afbeeldingen lokaal op te slaan met chrome.storage.local. Zonder deze permissie zouden aanpassingen verloren gaan bij het openen van een nieuw tabblad. Er wordt geen chrome.storage.sync gebruikt en er worden geen gegevens verzonden.

## 3. `tabs`

**Justification String:**
Deze permissie wordt uitsluitend gebruikt voor gebruiksvriendelijke navigatiefuncties: 1) Om bladwijzers, linklijsten en rechtstreeks ingevoerde URL's in nieuwe tabbladen te openen, evenals de geschiedenis- en bladwijzerbeheerpagina. 2) Om de Organizer-weergaven (1–26) te beheren door reeds geopende weergaven te vinden, te focussen of te herladen en dubbele tabbladen te voorkomen. De extensie gebruikt hiervoor lokaal de URL's van open tabbladen, maar leest geen pagina-inhoud en gebruikt de permissie niet om de browsegeschiedenis te lezen of te verzamelen.
