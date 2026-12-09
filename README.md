# Blake Bless – artist website

Plain HTML, CSS and JavaScript. No build step, nothing to install.

```
index.html            home: sidebar, hero image, about text, random grid of works
contact.html          contact details
content/works.json    the hero image and every artwork (edited by the admin page)
admin/                the admin page for images and artwork details
images/               all images (admin uploads go in images/works/)
css/style.css         site styling
js/main.js            loads the content, shuffles the grid, runs the carousel
.github/workflows/    automatic deploy to AWS (inactive until AWS is set up)
robots.txt            keeps search engines out of /admin/
```

## What to edit where

| To change…                               | Use                                         |
| ---------------------------------------- | ------------------------------------------- |
| Hero image, artworks, their images       | The admin page, at `yoursite.com/admin/`    |
| Artwork titles and details               | The admin page                              |
| Your name, about text, contact details   | Edit `index.html` / `contact.html` directly |

Every change, whichever way it's made, is a commit to this repository, so it has
history and can be undone from GitHub.

## The admin page

Open `/admin/` on the live site (or locally, see below) and sign in with a GitHub token.

**Making the token (once per device, or when it expires):**

1. GitHub → Settings → Developer settings → **Fine-grained tokens** → **Generate new token**
   (direct link: https://github.com/settings/personal-access-tokens/new).
2. Repository access: **Only select repositories** → `blessb15/blake-eats-paint`.
3. Repository permissions: **Contents → Read and write**. Nothing else is needed.
4. Generate, copy, and paste it into the admin page.

The token stays in that browser only. If a phone is lost, delete the token on GitHub
and make a new one.

**In the admin page you can:**

- Replace the hero image and its description.
- Add a work, edit its title and details, delete it.
- Add images to a work, reorder them with the arrows, remove them. The first image is
  the thumbnail on the home page.

Nothing goes live until you press **Publish**. That makes one commit with all your
changes; **Discard** throws them away. Photos are resized in the browser before upload
(2400px full size, 900px thumbnail, JPEG), so upload straight from your phone.
Images you remove are deleted from the repository too (they stay in its history).

## Previewing locally

The site loads `content/works.json`, so it needs a small local server rather than
opening the file directly:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000 (and http://localhost:8000/admin/ for the admin page,
which works against GitHub the same way as on the live site).

## Deploying

`.github/workflows/deploy.yml` deploys to S3 + CloudFront on every push to `main`,
including each Publish from the admin page, and from the **Actions** tab with
**Run workflow** to redeploy at any time. It stays inactive until AWS is set up and
these repository variables exist (Settings → Secrets and variables → Actions → Variables):
`AWS_ROLE_ARN`, `AWS_REGION`, `S3_BUCKET`, `CLOUDFRONT_DIST_ID`.

AWS setup (to do later): an S3 bucket, a CloudFront distribution in front of it with
`index.html` as the default root object, a certificate for the domain, Route 53 alias
records, and an IAM role that GitHub Actions can assume through OIDC with permission
to sync the bucket and invalidate the distribution.
