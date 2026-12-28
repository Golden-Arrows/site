# Golden Arrows

The site of Golden Arrows, Hack Club's CTF team. A project by the community of Hack Club.

## Run it

Needs Node 20.12 or newer. There is nothing to install.

```
npm run dev
```

Open http://localhost:4560.

The first run makes an admin password and saves it in `.env`. Sign in at `/admin` to add writeups, members and results. They are saved in `data/content.json`. Both files stay out of git.

## Settings

| Name | What it does | Default |
| --- | --- | --- |
| `PORT` | Port to listen on | `4560` |
| `HOST` | Address to listen on | `127.0.0.1` |
| `DATA_FILE` | Where content is saved | `data/content.json` |
| `ADMIN_PASSWORD` | Password for `/admin` | made on first run |

## The 3D arrow and wings

The frames in `public/frames` and `public/wings` are rendered from the scenes in `render/`.
