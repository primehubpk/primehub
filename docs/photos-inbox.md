# Photos that the owner sent in a chat

They wait on the branch `photos-inbox`, never in this one. Vercel builds nothing from it (its own
`vercel.json` says so), so no photo lands in a deployment or passes through a function.

1. On `photos-inbox`, put the whole photos in `photos/` under a name of their own (`2027-01-02-lal-01.jpg`).
2. Write one entry for each in `inbox.json`:

```json
[{ "id": "2027-01-02-lal-01", "title": "Lal Velvet Metal Bangles", "category": "Metal bangles", "price": 330, "oldPrice": 0,
   "stock": 30, "sizes": ["2.2", "2.4", "2.6", "2.8"], "description": "", "photos": ["2027-01-02-lal-01.jpg"] }]
```

3. Push. In the admin, Products shows "nayi posts taiyar hain" with one button, **Site par lagayein**. That
   browser, signed in as the owner, makes the two sizes and sends them straight to Cloudflare.

The product gets the id `post-<id>`, so the same entry can never be added twice. Take old entries and
photos off the branch in a new commit once they are on the site. The branch is as public as the repo; if
the repo becomes private, the admin page can no longer read it and photos go through "Bohat si photos".
