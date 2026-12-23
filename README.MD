![Lilt — Gemini Reader. Listen to the parts you pick.](docs/assets/lilt.png)

# Lilt · Gemini TTS for Chrome

Turn a long chat into a conversation you can listen to. Pick the questions and answers you want, give each speaker a voice, and follow the highlighted words in the same tab. Press **Esc** to return to the page. Open **History** later to pick up where you left off.

**v1.4.0** · Chrome desktop 120+ · Manifest V3 · Bring your own Gemini API key · No build step

[Install](#install) · [Try a conversation](#try-a-conversation) · [Controls](#controls) · [API usage](#api-usage) · [Recordings](#recordings) · [Troubleshooting](#troubleshooting)

![Aurora reader preview showing Charon asking about binary search, Kore answering, the highlighted word “target” and the playback controls.](docs/assets/reader.png)

**Try the [interactive demo](docs/Lilt-Demo.html)** by downloading the HTML file and opening it in Chrome. Press **Resume** to watch the highlight move. Choose **Messages** to change the selection, or **Aa** to try a theme. The demo is silent and makes no API calls.

*The images in this guide are UI illustrations based on Lilt’s controls and colours. The demo uses the extension’s HTML, CSS and reading controls with sample data and simulated playback.*

## Install

1. Download the project with **Code → Download ZIP** and extract it to a permanent folder. If you already have the extension ZIP, extract that instead.
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the folder that directly contains `manifest.json`. In the packaged extension, that folder is `Lilt/`.
4. Pin **Lilt** from Chrome’s extensions menu. Open an article or chat and click the icon, or press <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>L</kbd>.
5. Open **Settings** using the sliders icon. Paste a [Gemini API key](https://aistudio.google.com/apikey) and click **Save settings**. Leave **Remember on device** off to keep the key for this browser session only.

**First listen** — Highlight one paragraph on a webpage, right-click it, choose **Read selection with Lilt**, then press **Read aloud**. A short passage lets you check the voice before generating a longer recording.

<details>
<summary><strong>See Settings and set up automatic saving</strong></summary>

<p align="center"><img src="docs/assets/setup.png" width="420" alt="Settings showing the empty API key field, model selector, Precise sync and Save folder controls"></p>

Under **Save folder**, click **Choose**. From the in-page reader, this opens a temporary setup tab. Click **Choose folder**, select or create a folder such as `Desktop/Music`, and allow write access. Return to Lilt, confirm **Auto-save completed recordings** is checked, and click **Save settings**.

</details>

## Try a conversation

Suppose you want to review binary search on a walk. The first four messages explain the idea and give an example. The fifth asks for Python code. Leave that last message unchecked and Lilt will read the explanation without the code request.

![Message picker preview with four of five messages selected, the code request unchecked, and the Read selected button.](docs/assets/messages.png)

1. **Choose the text.** Open a chat without highlighting any text first. Check individual messages, expand a message to select paragraphs, or choose **Replies** for assistant answers only. Lilt keeps the original order.
2. **Assign the voices.** Click **1 speaker** and choose **2 speakers · You and assistant**. Try **Charon** for your questions and **Kore** for answers. Pick **Professor** and click **Apply**.
3. **Start listening.** Click **Read selected (4)**. Click a word in the generated audio to hear that part again. To hear just one message, use the play icon beside it.
4. **Make it comfortable.** Open **Aa** and choose a theme, text size and typeface. Select word or sentence highlighting, or turn it off. **Follow the spoken text** scrolls as you listen.

| Voice & style | Reading view |
|:---:|:---:|
| ![Two voices assigned by chat role with Professor selected](docs/assets/voices.png) | ![Mango theme with word highlighting and automatic scrolling enabled](docs/assets/appearance.png) |

**For pasted notes**, click **Add text** and separate each speaker’s turn with a blank line. Choose **2 speakers · Alternate paragraphs**. Each paragraph changes voice, even when there are no chat roles.

**For a lecture**, try **1 speaker** with the **Hinglish** preset or select **Custom** and enter a direction such as *“Speak like a patient teacher. Pause after each question. Keep English technical terms clear.”* Style changes delivery. Lilt reads the words you provide without translating them.

## Controls

| Action | Control |
| --- | --- |
| Show or hide Lilt in the current tab | <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>L</kbd> or the toolbar icon |
| Close a dialog, then pause and return to the page | <kbd>Esc</kbd> once per step |
| Play or pause | <kbd>Space</kbd> with focus in the reading area |
| Skip ten seconds | <kbd>←</kbd> or <kbd>→</kbd> with focus in the reading area |
| Jump within generated audio | Click a word or drag the waveform |
| Change playback speed | Click **1×** and choose 0.5× to 2×. The saved WAV keeps its original pace. |
| Read alongside the original page | Right-click the extension icon and choose **Read in side panel** |

## API usage

Lilt divides the selection by word count into up to five parts. For a **1,000-word selection**, it starts with **200 words**. When playback reaches **80% of the first part’s duration**, Lilt can start preparing the next 200 words. The same rule applies to each following part.

![Five parts of 200 words each. At 80 percent playback of part one, preparation of part two begins. The final three parts wait.](docs/assets/progress.png)

- **Previewing and selecting messages** uses no Gemini quota. A long part can require several requests.
- **Pausing** stops new parts from starting. A request already in flight can finish and count toward your quota. Use **Stop** to cancel active generation.
- **Precise sync** is on by default. It sends new audio to Gemini Transcribe 1 for word timings and may cost extra. Turn it off before generating to use local estimates. Lilt also estimates timing when transcription fails.
- **Reuse local audio** checks for matching speech before making a request. Cached matches skip both speech and transcription. Changing the text, voice, speaking style or model can require new audio. Changing the theme or playback speed does not.

The model menu in v1.4.0 lists **Gemini 3.8 Flash TTS** and **Gemini 3.8 Flash-Lite TTS**. Check [Google’s pricing](https://aistudio.google.com/docs/pricing) and model access for your project before a long reading.

## Recordings

### Resume from History

Open **History** and choose **Resume** to restart at the beginning of the last highlighted word. Finished readings show **Replay**. Search appears after four saved readings. You can close the original chat and return from another tab in the same Chrome profile.

<p align="center"><img src="docs/assets/history.png" width="580" alt="History preview with Resume for binary search at word 20 of 66 and Replay for a completed LeetCode reading"></p>

A fully cached recording can play without a key. An unfinished reading may need a key when it reaches new text. If a previously saved part is missing, History stops and asks you to reconnect the original folder. Estimated timings can place the highlight slightly ahead of or behind the voice.

### Save audio and subtitles

With caching enabled, unfinished parts stay in Chrome. Once the final part is ready, Lilt combines the recording. With auto-save on, each completed reading gets its own folder with **one WAV and one SRT**. Keep the tab open until the save finishes.

For example, a recording titled *Binary search* could appear in `Music/Programming/Binary search - 7d31ae6c/` with `Binary search.wav` and `Binary search.srt`. The short ID distinguishes similar recordings. Lilt groups files locally under **LeetCode**, **Programming**, **Databases**, **Study**, **Chats**, **Articles** or **Other**.

<details>
<summary><strong>See export options and Chrome Reading Mode support</strong></summary>

<p align="center"><img src="docs/assets/export.png" width="420" alt="Save recording dialog with WAV, SRT and optional Chrome Reading Mode voice controls"></p>

Click the download icon to **Save WAV + SRT**. For an unfinished recording, **Save partial WAV** exports only the available audio. You can also export subtitles separately.

**Enable Reading Mode voice** makes a completed recording available to Chrome speech clients for up to 30 minutes. Choose **Lilt Gemini** in Chrome’s Reading Mode if listed. This experimental option can replay matching passages only. The main Lilt reader works independently.

</details>

## Privacy and storage

- Lilt sends selected text and speaking directions directly to Google for speech generation. With Precise sync enabled, it also sends the newly generated audio. Review sensitive passages before pressing Play.
- **Remember on device** stores the API key **unencrypted** in this Chrome profile. To remove it, clear the key field and save settings. Keep keys out of source files, screenshots and commits.
- **History** stores selected text, voices, timing information and progress locally. Removing a history entry leaves the audio intact. **Clear browser cache** removes cached audio and subtitles while keeping History and files in your chosen folder. Keep a disk copy of important recordings.

## Troubleshooting

| Problem | What to try |
| --- | --- |
| Earlier chat messages are missing | Load those messages on the original page, then use **Refresh** in Lilt. If the site’s layout is unsupported, select text manually or use **Add text**. |
| The shortcut does nothing | Check `chrome://extensions/shortcuts`. On a restricted page, try **Read in side panel** and paste the text. |
| The highlight drifts | Check **Precise sync** before generating new speech. Numbers, repeated words and punctuation can still affect alignment. |
| Resume reports missing audio | Reconnect the original save folder and restore any renamed or moved WAV. Keep the same Chrome profile. |
| A request fails | Check the API key, model access and quota. After the issue is resolved, choose **Retry part**. |

**Updating an unpacked installation** — Save any open recording, replace the files in the existing extension folder, and click **Reload** at `chrome://extensions`. Keep the original folder path. Uninstalling can erase local history and cached audio.

[Back to top](#lilt--gemini-tts-for-chrome)
