<p align="center"><img src="media/icon.png" alt="" width="96"></p>

<h1 align="center">Tikko <sup><sub>beta</sub></sup></h1>

<h3 align="center">How long did you really work on that today?</h3>

<p align="center">
  Tikko counts the time you spend in each program, by itself. No start button.<br>
  <b>Only the program in front counts, and your times stay on your PC unless you sign in.</b>
</p>

<p align="center">
  <a href="../../releases/latest"><img src="media/download.png" alt="Download Tikko" width="320"></a>
</p>

<p align="center"><b>Free · Windows · <a href="#-the-code">code you can check</a></b> · in English and Portuguese · no account needed</p>
<p align="center"><sub>Windows may show a blue "protected your PC" screen, because the installer has no paid signature yet.<br>Click <b>More info → Run anyway</b>, or <a href="#-is-it-safe">check the file first</a>.</sub></p>

<br>

<p align="center"><img src="media/tikko-count.gif" alt="Counts by itself: the time goes to the program in front" width="100%"></p>
<p align="center"><img src="media/tikko-idle.gif" alt="Active and idle time, kept apart" width="100%"></p>

<p align="center"><img src="media/highlights-110.png" alt="Counts by itself, active and idle time, week month and year, a small bar on your screen, stays on your PC, free." width="100%"></p>


<p align="center"><img src="media/tikko-summary-102.gif" alt="Week, month and year, program by program" width="100%"></p>
<p align="center"><img src="media/tikko-bar-121.gif" alt="A small bar with today's time stays on your screen while you work in Notepad" width="100%"></p>

<p align="center"><sub>Recorded with the app's real interface and sample data. Some clips are sped up.</sub></p>

<p align="center"><b>✦ New in 1.3:</b> every program counted by itself, a timeline of your day, time in games, time per project and a focus timer.</p>

## ✦ What it does

- **Counts by itself.** Your drawing app, your editor, your browser, whatever you use. When it's in front, the time goes to it. Switch away and it stops. Prefer to count only a few? Pick them in **Settings**.
- **Your day in a line.** See the hours at which you used each program, and how long the PC was on, in use and idle.
- **Games.** Hours, sessions and cover of each game, how long it has been open, and a daily limit that lets you know.
- **Projects.** Time on each After Effects, Premiere and Photoshop project, with clients, hourly rate and a PDF or Excel report. Off until you turn it on.
- **Time per site.** In Chrome and Edge, only the site's name. Off until you turn it on.
- **Focus.** Pick a time, start, and follow it on the bar. With a break reminder, if you want one.
- **Active and idle.** Stop using the mouse and keyboard for a minute and the time goes to **idle** instead. A render shows up apart, not mixed with your hands-on time. You can make it 15 seconds or 5 minutes instead.
- **Week, month and year.** A chart with active and idle time, your average, and how much went to each program. Each one gets its own color, in the chart and in the list. Click the color to change it, or click a day to open it. This week is compared with the last one, and your year fits in an image.
- **A small bar on your screen.** Shows the program you're in and its time today, on top of everything. It doesn't take focus from the program you're using. Drag it anywhere, pick the size and how see-through it is. Off until you turn it on.
- **Goals.** Pick how many hours you want to do per day, in total or for each program. Tikko tells you when you get there.
- **Welcome back.** When you return to the PC, a notice says how long you were away. You can turn it off.
- **Pause and shortcuts.** Pause when you want, and set a key for it if you like. Shortcuts are off until you pick one.

## ✦ Get started

1. Download the `.exe` from **[Releases](../../releases/latest)** and open it. Pick English or Portuguese, then install. No admin needed.
2. Tikko asks if you want to count every program or only the ones you pick.
3. Work. Check **Today** or **Summary** whenever you're curious.

Tikko asks once if you want it to open with Windows, so it keeps counting after a restart. Closing the window keeps it counting in the tray. To quit for good, use **Settings**.

**Need:** Windows 10 or 11 (64-bit).

## ✦ Good to know

- **Only the program in front counts.** Music playing in the background doesn't add time. Games also show how long they have been open.
- **It can't see the past.** Time starts counting when you install it.
- **Don't want a program counted?** Open it in the list and press **Stop counting**. You can also rename it or reset its time there.
- **Not sure what something does?** Rest the mouse on it, or hold the click, and a short note explains it.
- **Something broke?** Open the installer again: it can also repair, do a clean install or uninstall.
- **Uninstalling** keeps your history unless you tick the box to delete it too.

## ✦ Is it safe?

- **Who makes it:** [Neko_Kokutan](https://github.com/nekokokutan), part of [7ZONE](https://7zone.com.br).
- **You can check it yourself.** The [source code](src) is right here.
- **It doesn't spy on you.** Tikko knows which program is in front and when you last moved the mouse or pressed a key. It never reads which keys you press or what's in your windows. Two extras read a little more, only if you turn them on: time per project reads the window title of After Effects, Premiere and Photoshop to save the project's name, and time per site reads the address bar of Chrome and Edge to save the site's name, never the full address.
- **What it saves:** the name of each program you use, where it is, how long you used it and at what hours, and when the PC was turned on and off. It stays on your PC, in `%APPDATA%\Tikko`, unless you sign in to the optional account. You can count only the programs you pick, and turn off or delete the timeline.
- **It goes online for updates,** and for your account if you want one. It reads a version list on GitHub and downloads new versions from GitHub. If you use **Send feedback**, it sends the message you wrote, with the app's name and version. No stats, no error reports.
- **7ZONE account (optional).** Sign in with a code sent to your email, no password, and your settings, your programs with their icons and your times are saved in your account, with the times from all your PCs added up. The timeline, projects, clients, rates and sites never go. They're locked on your PC before they are uploaded, and not even we can read them. Save your recovery code: without it, or another signed-in PC, that copy can't be recovered, not even by us. What is on your PC stays there.
- **Updates are checked twice.** Tikko only opens an update if the version list has our signature and the file's SHA-256 (its fingerprint) matches. It updates itself while your PC is idle. Rather decide each time? Turn off **Update by itself** in **Settings**. What changed in each version is in the [changelog](CHANGELOG.md).
- **It checks itself.** Every time Tikko opens, it checks its own code. If something changed it, it doesn't start.
- **Your data:** what each app keeps, what goes online and how to delete it, in plain words, is in [Privacy](PRIVACY.md#tikko).

> [!CAUTION]
> **Windows may say this app could be a virus. It isn't.** The installer just doesn't have a paid Windows signature yet, so SmartScreen shows a blue "Windows protected your PC" screen.
>
> To open it, click **More info → Run anyway**. Want to check your file first? Its SHA-256 is next to the download on the [release page](../../releases/latest). In PowerShell, run `Get-FileHash` on the file and compare.

<details>
<summary><b>🇧🇷 Em português</b></summary>
<br>

O **Tikko** conta sozinho o tempo que você passa em cada programa. Mostra o seu dia numa linha do tempo, separa o tempo em uso do ocioso, conta os jogos e avisa quando você bate a meta do dia. Tempo por projeto e por site são opcionais e vêm desligados. Seus tempos ficam no seu PC, a não ser que você entre na conta, que é opcional. Grátis, em português, para Windows 10 e 11.

O código está aqui para você conferir se é seguro, já que o app tem login, e para sugerir melhorias no [Discord da 7ZONE](https://dc.7zone.com.br). **Não é permitido copiar para outros projetos, compartilhar nem vender.**

Este é um projeto independente, feito por uma pessoa só. O app é grátis e não tem nada à venda dentro dele. Então, por favor, não copie nem revenda. Se você gosta, apoie quem faz: mande o link da página oficial, dê uma ideia ou só apareça no Discord para dar um oi.

**[Baixar](../../releases/latest)**

</details>

## ✦ The code

The code is here so you can check that it's safe, since the app has a login, and suggest improvements. **You can't copy it into other projects, share it or sell it.** The rules are in the [license](LICENSE). Got an idea for the code? Tell us on the [7ZONE Discord](https://dc.7zone.com.br).

> This is an indie project, made by one person. The app is free and there's nothing to buy inside it. So please don't copy it or resell it. If you like it, support who makes it: share the official page, send an idea, or just say hi on Discord.

The parts made by others keep their own licenses, listed in the [third-party notices](THIRD_PARTY_NOTICES.md).

To run it on your own PC you need Windows and Node.js 24:

```bash
npm install
npm start        # run the app
npm test         # unit tests
npm run dist     # build the Windows installer
```

An installer you build yourself won't be byte for byte the same as the one in the releases.

## ✦ Come say hi

Found a bug? Got an idea for Tikko? Need a hand? Tell us on the **[7ZONE Discord](https://dc.7zone.com.br)**. English and Portuguese are both fine.

## ✦ Our other apps

<p align="center">
<a href="https://github.com/nekokokutan/rittomi"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/rittomi-dark.png"><img src="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/rittomi-light.png" width="96" alt="Rittomi"></picture></a>
<a href="https://github.com/nekokokutan/rittomi"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/rittomi-studio-dark.png"><img src="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/rittomi-studio-light.png" width="96" alt="Rittomi Studio"></picture></a>
<a href="https://github.com/nekokokutan/ae-plugins"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/ae-plugins-dark.png"><img src="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/ae-plugins-light.png" width="96" alt="AE plug-ins"></picture></a>
<a href="https://github.com/nekokokutan/nexus"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/nexus-dark.png"><img src="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/nexus-light.png" width="96" alt="Nexus"></picture></a>
<a href="https://github.com/nekokokutan/flare"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/vigia-dark.png"><img src="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/vigia-light.png" width="96" alt="Flare"></picture></a>
<a href="https://github.com/nekokokutan/nowbar"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/7-widget-dark.png"><img src="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/7-widget-light.png" width="96" alt="Nowbar"></picture></a>
<a href="https://github.com/nekokokutan/whisk"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/whisk-dark.png"><img src="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/whisk-light.png" width="96" alt="Whisk"></picture></a>
<a href="https://github.com/nekokokutan/flow"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/7zone-bot-dark.png"><img src="https://raw.githubusercontent.com/nekokokutan/nekokokutan/main/media/apps/7zone-bot-light.png" width="96" alt="Flow"></picture></a>
</p>

<br>

<p align="center"><sub>Made by <a href="https://github.com/nekokokutan">Neko_Kokutan</a> · part of <a href="https://7zone.com.br">7ZONE</a></sub></p>
