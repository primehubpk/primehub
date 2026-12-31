# Taiyar posts

Naye products yahan tayyar rakhe jate hain. Site par tab aate hain jab admin mein
Products > "Taiyar posts" > "Site par lagayein" dabaya jaye.

1. Photo `public/posts/` mein rakhein (poori photo, crop ke baghair).
2. `posts.json` mein ek hissa likhein:

```json
{
  "id": "2027-01-lal-kaanch",
  "title": "Lal Kaanch Ki Choorian, 2 Dozen",
  "category": "Glass bangles",
  "price": 550,
  "oldPrice": 0,
  "stock": 30,
  "sizes": ["2.2", "2.4", "2.6", "2.8"],
  "description": "",
  "photos": ["lal-kaanch-1.webp"]
}
```

`id` har post ka alag ho aur baad mein na badle. Wohi id dobara lagane se product naya nahi
banta, purana theek hota hai. Lagate waqt photo khud choti ho kar photo store mein chali jati hai.
Sizes: ladies 2.2 2.4 2.6 2.8, bachi 8 10 12, jewellery ke liye khali `[]`.
