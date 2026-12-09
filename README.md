# Artist website

Plain HTML, CSS and JavaScript. No build step, nothing to install.

```
index.html     home: sidebar, hero image, about text, random grid of works
contact.html   contact details
css/style.css  all styling
js/works.js    YOUR ARTWORKS: the only file you edit to add or change work
js/main.js     grid shuffle and the carousel
images/        your images (currently placeholders)
```

## Replacing the placeholders

1. **Your name:** search for `Artist Name` in `index.html` and `contact.html`.
2. **Hero image:** put your photo in `images/` and change `images/hero.svg` in `index.html`. Update its `alt` text and the `width` and `height` to match the image.
3. **About text:** edit the paragraphs in the `about` section of `index.html` and delete the "Placeholder text" line.
4. **Contact:** edit the email, Instagram and studio lines in `contact.html`.
5. **Artworks:** put your images in `images/` and edit `js/works.js`. The first image of each work is its thumbnail on the grid, and all of its images appear in the carousel. Then delete the placeholder `work-*.svg` files and `hero.svg`.

Tip: export images as JPEG, about 2000px on the long side, so pages load quickly.

## Previewing locally

Open `index.html` in a browser, or run a small local server from this folder:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000.

## Hosting on AWS (S3 + CloudFront + Route 53)

1. Create an S3 bucket and upload the contents of this folder, keeping the folder structure.
2. Create a CloudFront distribution with the bucket as its origin (Origin Access Control) and set the default root object to `index.html`.
3. Request a free certificate in AWS Certificate Manager (in **us-east-1**) for your domain and `www.` subdomain, and attach it to the distribution.
4. In Route 53, add A/AAAA alias records for the domain pointing to the distribution.

When you update the site, upload the changed files and create a CloudFront invalidation (`/*`) so visitors see the new version.
