# ROBE

A small wardrobe styling MVP built with plain HTML, CSS and JavaScript. There are no package installs or API keys to configure.

## Run it

Open `index.html` in a modern browser, or serve this folder with any static file server. Add photos of clothes you own in **My wardrobe**, then open **Today's fits** to see combinations made only from those saved pieces. Change an item's details with the pencil button, or remove it with ×. Flat lay and mannequin preview modes use the same selected outfit; the mannequin preview is a simple styling mock-up, not generated product photography.

## Current storage and integrations

- Wardrobe photos are saved in this browser's IndexedDB; profile details use local storage. Clearing browser data removes them.
- This MVP has no sign-up, login, password reset, cloud sync, or server-side privacy boundary. It is intended for local evaluation, not as a secure multi-user service. Avoid adding private photos on a shared device.
- Clothing recognition, live weather, and generated outfit images are not connected. Category, colour and pattern are entered by the user. Recommendations are deterministic combinations of the wardrobe items, not claimed AI results.
- The profile location is saved for future weather integration; no weather is fetched yet.

The next production phase would add a server, user authentication, private object storage, and API-backed weather or image recognition before offering multi-user accounts.







































Practicing Git and GitHub workflows.
