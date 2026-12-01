# getdima.co.uk

Source code for **getdima.co.uk**, my website for small businesses that need a website. I build quick, affordable websites for businesses in Liverpool and across the UK.

**Live site:** [getdima.co.uk](https://getdima.co.uk)

## What is on the site

The site is one page with these sections:

| Section | Content |
| --- | --- |
| Hero | Short introduction and a call to action |
| Services | Custom design, affordable pricing, domain and hosting, SEO, useful features, support |
| Portfolio | Live client sites: [Da Gurkha](https://dagurkhafinedining.com/) and [Momo's](https://momoslvp.com/), plus the [Hot Honey](https://animated-clafoutis-02aefe.netlify.app/) demo |
| My process | Six steps from first contact to launch: idea, price agreement, content and development, review, hosting and SEO setup, payment and launch |
| Testimonials | Client reviews, with swipe and dot navigation on mobile |
| About | Who I am |
| Contact | Project inquiry form and contact details |

## Features

- **Project inquiry form.** The client selects the business type, service, project size, timeline, budget range and the features they need, and describes the project. The server formats the answers and sends them to my inbox by email (Nodemailer and Gmail), as plain text and HTML. The reply-to address is the client's email.
- **Form protection.** Server-side validation and cleaning of the input (`validator`), a limit of 5 submissions per IP address in 15 minutes (`express-rate-limit`), and a hidden honeypot field against bots.
- **Spam protection for contact details.** The email address and phone number on the page are hidden from simple bots.
- **Security headers.** Helmet sets HTTP security headers and a Content Security Policy.
- **Animations.** Scroll animations with AOS, and the "My process" steps highlight while you scroll.
- **SEO.** Meta description, Open Graph tags, structured data (JSON-LD), `sitemap.xml` and `robots.txt`.

## Tech stack

- Node.js and Express
- HTML, CSS and vanilla JavaScript
- Nodemailer, Helmet, express-rate-limit, validator, dotenv
- AOS (scroll animations, from cdnjs)

## Project structure

```
MyWebPortfolio/
├── server/
│   └── server.js      # Express server: static files, inquiry form, security
├── public/            # index.html, style.css, images, sitemap.xml, robots.txt
├── src/
│   └── script.js      # Animations, testimonials slider, form submit, contact protection
└── package.json
```

## Run locally

1. Install the dependencies:
   ```bash
   npm install
   ```
2. Make a `.env` file in the project root:
   ```
   EMAIL_USER=your-gmail-address
   EMAIL_PASS=your-gmail-app-password
   ```
   `EMAIL_PASS` must be a Gmail App Password, not the normal account password.
3. Start the server:
   ```bash
   npm start
   ```
4. Open http://localhost:3000.

The server uses the `PORT` environment variable if it is set. Otherwise, it uses port 3000.
