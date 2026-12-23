Lilt — Gemini Reader
Chrome desktop 120 or newer  /  Version 1.4.0

QUICK START

Alt+Shift+L  Open or hide the reader
Esc          Close a dialog or pause and return to the original page
Aa           Preview themes, fonts and highlighting
History      Resume from your last highlighted word

INSTALL

1. For an update, follow the next section. For a first install, extract the ZIP. Keep the extracted Lilt folder in a permanent location.
2. Open chrome://extensions in Chrome. Turn on Developer mode.
3. Click Load unpacked and choose the Lilt folder containing manifest.json.
4. Open Chrome’s extensions menu and pin Lilt.

UPDATING FROM AN EARLIER VERSION

Save any open recording and close Lilt. Replace the contents of your
existing unpacked Lilt folder with the contents of the new Lilt folder.
Keep the same path. In chrome://extensions, click Reload on the Lilt card.

HISTORY AND RESUME

• Open Lilt on any page and click the clock in the top toolbar. History
  lists saved readings with the most recent first. You can see the title,
  voices, date, word number and a preview starting at your last word.
  A search box appears once four or more readings have been saved.
• Select Resume to continue from the beginning of your last highlighted
  word. Completed recordings show Replay. You do not need the original tab.
  Lilt saves your place as the highlighted word changes, on pause, when
  switching readings and when the reader closes.
• History restores your selected paragraphs, speaker assignments and
  available timings. Word positions are approximate when timing was
  estimated. Very similar or repeated words may also affect alignment.
• Resume only uses local audio for generated parts. If a saved part is
  unavailable, Lilt stops and tells you. Reconnect your original folder
  instead of generating again. Unheard text without saved audio follows
  the normal 20% and 80% rules as you continue listening.
• Earlier audio lists older cached clips from version 1.2. Those clips
  had no saved text or bookmark. Reopen the original selection with the
  same voice and style to build a new history entry from matching audio.
• History is stored in this Chrome profile on this device. Keep the
  extension installed and update the original folder in place. Clearing
  extension data or removing the extension can erase your history.
• In Settings → History and local audio, uncheck Save listening history to
  stop recording new positions. Use the small × next to a recording and
  confirm Remove to forget its text and position. Audio is kept separately.
  Leave Reuse local audio enabled for reliable local playback. Without
  cached audio or folder auto-save, recordings cannot be restored.

OPEN, HIDE AND RESUME

• On an ordinary website, click the Lilt icon or press Alt+Shift+L. The
  reader fills the current tab. Your original page stays underneath.
  If the shortcut is already taken, assign it in chrome://extensions/shortcuts.
• Esc or × pauses and hides Lilt. Esc closes an open dialog first.
  Click Lilt again on the same page, then press Resume to continue.
  The audio, chosen messages and scroll position stay in the same reader.
  Reloading the page or navigating away removes this view. Use History
  to restore a saved recording after closing or reloading a tab.
• To read a new passage, select it and right-click → Read selection with
  Lilt. To pick up new messages in the same chat, use Refresh in Lilt.
• For restricted pages, or if the page blocks embedding, right-click the
  Lilt toolbar icon → Read in side panel. Paste text there if necessary.
• Aa opens reading preferences. Try Lagoon, Bloom, Mango, Aurora, Paper
  or Night. Click a swatch to preview and Done to keep it. Resizing the
  browser reflows the text and controls. Chrome's toolbar stays available.

FIRST RECORDING

1. Open an article or chat. Select a short paragraph for your first test.
   Click Lilt in the toolbar or right-click the selection and choose
   “Read selection with Lilt”.
2. Open Settings. If the key field is empty, enter your Gemini API key.
   Get a key at https://aistudio.google.com/apikey
   Leave “Remember on device” off for session-only storage.
3. In Settings → Save folder, use Choose to select or create Desktop →
   Music. Folder setup opens a separate setup tab when initiated from the
   in-page reader. Select Choose folder there and grant write access.
   Return to the reader and save your settings. Auto-save turns on when
   you choose a folder. Chrome can ask for permission again later.
4. Review the text. Change the source in the top-left list, or use the
   pencil to edit the recording title and text. Add text also accepts notes.
5. Click the voice or style pill. Pick a preset or choose Custom and write
   a direction such as “Warm, low register, natural pauses after key ideas”.
   For Hindi and English notes, try Charon with the Hinglish preset.
   Style changes delivery. They do not translate or rewrite the passage.
6. Press Read aloud. For chats, choose your messages and press Read selected.
   Keep the source tab open until saving finishes. Hiding the reader
   pauses playback and future requests. An in-flight request may finish.

PICK A CONVERSATION

• Open a chat and click Lilt. Each loaded question and reply has its own
  preview. Press the small play icon for just that message. Tick several
  messages and press Read selected once to hear them in conversation order.
• Expand a message with its arrow to read the full text or pick individual
  paragraphs. Use All, Replies or Clear to change many selections at once.
  Return to Messages to change your selection. If you highlighted page
  text before opening Lilt, that selection opens first.
• Only messages loaded on the webpage can appear. If earlier turns are
  missing, load them on the original page and click Refresh in Lilt. On
  unsupported websites, use a text selection or Add text.
• Click 1 speaker to choose another mode. In Alternate paragraphs, the
  selected paragraphs alternate between the two voices in order. In You
  and assistant, each role keeps its own voice. Pasted text without chat
  roles uses paragraph switching. Choose two different voices and Apply.
  Lilt reads the selected words as written. Voice labels are silent.

PLAYBACK AND COST CONTROL

• Lilt divides the whole selection into five parts by word count. The first
  part is roughly 20%. At 80% playback of the current part, the next part
  becomes eligible. A long part may need several shorter Gemini requests.
  Fewer than five words are read in one-word parts. Small sections may
  have audible pauses while Gemini prepares the next part.
• Browsing and ticking boxes makes no Gemini requests. Pause prevents new
  parts from starting. A request already sent may finish and incur cost.
  The Stop label cancels active generation. Press Play to resume.
  Generate first part prepares the opening portion without playing it.
• Click a generated word or drag the waveform to seek in available audio.
  The arrows skip ten seconds. Playing after a forward seek counts toward
  the 80% threshold. Speed only affects playback, not saved audio.
• Aa changes text size, theme, typeface, highlighting and auto-scroll.
  Manual scrolling temporarily suspends following.

LOCAL AUDIO AND REPLAY

• Leave Reuse local audio enabled. Before requesting speech, Lilt checks
  the local cache using the text, voice, model, style and speaker turns.
  A match skips both Gemini speech and transcription. Speed and display
  preferences can change freely. Changing the voice, model, style or
  selection can require new speech.
• During generation, Lilt keeps unfinished audio in Chrome. As soon as
  the last piece is ready, Lilt combines the WAV and generates matching
  SRT subtitles. The local cache now holds that pair plus small timing
  and location records. Playback reads the correct ranges of the WAV.
• With auto-save enabled, each finished recording gets a folder, for example
  Music / LeetCode / 2104. Sum of Subarray Ranges - 7d31ae6c /
      2104. Sum of Subarray Ranges.wav
      2104. Sum of Subarray Ranges.srt
  The short ID distinguishes recordings with similar titles. Replaying a
  matching saved recording reuses it. Older files are left untouched.
• Folder groups include LeetCode, Programming, Databases, Study, Chats,
  Articles and Other. Local rules use the site, title and keywords.
  They can misclassify mixed topics. No model request is made for sorting.
• Use Save WAV + SRT to save a complete recording if you chose the Music
  folder after listening. A manual partial export saves a separate copy
  only when requested. Individual WAV or subtitle exports are available.
  Without folder access, Chrome may send these exports to Downloads and
  may ask you to allow multiple downloads.
• Clear browser cache removes Chrome's cached audio and subtitle files.
  History, folder references and files in Music remain. Keep the original
  files, paths, extension and Chrome profile to allow recovery. A missing
  linked WAV is reported before a replacement request. If needed, select
  the original Music folder again. Lilt can also read older matching
  files in the Lilt parts folder. New recordings never write to that folder.
• WAV files take about 2.9 MB per minute per copy. Allow room in Chrome
  and your selected Music folder. A disk-full or interrupted save may
  leave incomplete files. Use Save again once space is available.

OPTIONAL CHROME READING MODE VOICE

Both Lilt views include all playback and export controls. To try
Chrome’s own Reading Mode, listen until the article is fully generated. Save a copy, then click
the download button and choose Enable Reading Mode voice. Open Chrome’s
Reading Mode on the same page and select Lilt Gemini if listed. Try English
(US or India) or Hindi (India) in the voice menu.

This local playback voice is experimental. Chrome may filter extension
voices, change the text or split it differently. Only matching passages from
the recording can play. No speech client can generate new audio using your
key. The shared copy is available to Chrome speech clients for up to 30
minutes. Disable it early in Settings → Chrome Reading Mode. Use Lilt’s
own player if you cannot see the voice or passages are skipped.

COST AND PRIVACY

• Lilt uses Gemini 3.8 Flash TTS by default. Flash-Lite is also available.
  Precise sync sends each generated WAV section to Gemini Transcribe 1
  for word timings. Both services use your own Google API quota.
  Turn off Precise sync before generation to use local timing estimates.
  Check current prices at https://aistudio.google.com/docs/pricing
• Speech uses only the selected reading text and your voice directions. The recording
  title is not added to the spoken text. Requests go directly to Google
  with interaction storage disabled. Google’s API data terms still apply.
  Review private text before generating. A remembered key is stored
  unencrypted in this Chrome profile. Clear the key and save to remove it.
• The in-page capture passes through Chrome session storage and is
  removed on handoff. The side panel keeps its latest capture for the window.
  History stores selected text, the speaking style, voice choices, timings
  and progress locally. It does not store the API key or unselected chat
  messages. The History list is unavailable in incognito windows.
  Folder access and preferences are saved locally. Enabling the optional
  voice creates a temporary recording in the extension’s local database.
• Word sync matches recognized words to the original text. Unmatched
  numbers, punctuation or changed words can have approximate timing.
  If transcription fails, the reader estimates timing from audio activity.
• If a quota, key or access error appears, check the Google AI Studio
  project and billing settings, then resume. An interrupted API request
  may already count toward your quota.

No build, Node installation or external server is needed.
