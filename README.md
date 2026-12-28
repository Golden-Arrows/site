# Golden Arrows

The site of Golden Arrows, the CTF Team of the Hack Club.

## Run it

Needs Node 20.12 or newer. There is nothing to install.

```
npm run dev
```

Open http://localhost:4560.

The first run makes an admin password and saves it in `.env`. Sign in at `/admin` to add writeups, members and results. They are saved in `data/content.json`. Both files stay out of git.

Each save also updates `published.json`, which leaves out drafts. The live site reads that file. To send your changes to the live site:

```
npm run live
```

## Join the team list

Add a line to [`team.txt`](https://github.com/Golden-Arrows/site/edit/main/team.txt) with your name, your link and what you solve:

```
name | https://github.com/you | web, crypto
```

GitHub turns it into a pull request. Your name shows up on the site once it is merged.

## Settings

| Name | What it does | Default |
| --- | --- | --- |
| `PORT` | Port to listen on | `4560` |
| `HOST` | Address to listen on | `127.0.0.1` |
| `DATA_FILE` | Where content is saved | `data/content.json` |
| `ADMIN_PASSWORD` | Password for `/admin` | made on first run |

## The 3D arrow

The frames in `public/flight` are rendered from the scene in `render/`.
