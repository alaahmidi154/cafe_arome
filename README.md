<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/logo-white.png">
  <img src="docs/logo-brown.png" width="320" alt="Café Arôme">
</picture>

**Full-stack café website: a searchable menu, table reservations on an interactive floor plan, printable receipts with QR codes, and a complete manager dashboard.**

**[🔗 Live demo](https://alaahmidi154.github.io/cafe_arome/)**

![Angular](https://img.shields.io/badge/Angular_16-DD0031?style=for-the-badge&logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![SCSS](https://img.shields.io/badge/SCSS-CC6699?style=for-the-badge&logo=sass&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap_5-7952B3?style=for-the-badge&logo=bootstrap&logoColor=white)

</div>

---

##  Screenshots

<p align="center"><img src="docs/screenshots/home.jpg" width="100%" alt="Home page"/></p>

| Menu: search, filter, sort | Reservation page |
|---|---|
| <img src="docs/screenshots/menu.jpg" alt="Menu page"/> | <img src="docs/screenshots/reserve-page.jpg" alt="Reservation page"/> |
| **QR receipt check-in at the door** | **Manager dashboard** |
| <img src="docs/screenshots/admin-check-in.jpg" alt="QR check-in with the receipt"/> | <img src="docs/screenshots/admin-overview.jpg" alt="Dashboard overview"/> |

<details>
<summary><b> The reservation flow, step by step</b></summary>

| 1 · Pick your table on the floor plan | 2 · Your details |
|---|---|
| <img src="docs/screenshots/reserve.jpg" alt="Interactive floor plan"/> | <img src="docs/screenshots/reserve-details.jpg" alt="Details form"/> |
| **3 · Request sent, with a reservation code** | **4 · Status page, until the café confirms** |
| <img src="docs/screenshots/reserve-success.jpg" alt="Request sent"/> | <img src="docs/screenshots/receipt.jpg" alt="Reservation awaiting confirmation"/> |

</details>

<details>
<summary><b> More of the dashboard</b></summary>

| Reservations | Live floor plan |
|---|---|
| <img src="docs/screenshots/admin-reservations.jpg" alt="Reservations list"/> | <img src="docs/screenshots/admin-floor-plan.jpg" alt="Live floor plan"/> |
| **Floor-plan editor** | **Products** |
| <img src="docs/screenshots/admin-floor-edit.jpg" alt="Floor-plan editor"/> | <img src="docs/screenshots/admin-products.jpg" alt="Products"/> |
| **Add or edit a product** | **Staff login** |
| <img src="docs/screenshots/admin-product-form.jpg" alt="Product form"/> | <img src="docs/screenshots/login.jpg" alt="Login"/> |

</details>

##  Features

### For customers
- **Full menu page:** live search (accent-insensitive), category filters with counts, sorting by popularity, price or name, "available today" filter and sold-out badges
- **Table reservation in 3 steps:**
  1. pick a date, a 2-hour slot and the group size
  2. choose a table on an **interactive floor plan** (Indoor / Terrace). Booked tables are **locked**, and tables too small for the group are disabled
  3. enter your details and send the request
- **Reservation code** (e.g. `AR-7KQ2XM`) to track the request
- **Printable receipt with a QR code** once the café confirms the booking, to show at the entrance
- Responsive design, with a mobile menu and a swipeable floor plan

### For the manager (`/admin`)
- **Overview:** pending requests, today's bookings and occupancy, a 7-day chart, today's schedule, and one-click confirm or cancel
- **Reservations:** filter by status and date, search by name, e-mail, code or table, and view any receipt
- **QR check-in:** scanning a customer's receipt opens this page and shows *Valid for today / Wrong day / Not confirmed / Cancelled*
- **Floor plan:** a live view of who sits where for any date and slot, plus a **layout editor** to drag tables, add them, rename them, change seats or shape, and hide or delete them
- **Products:** add, edit and delete products, **upload pictures** (Supabase Storage), and mark items as sold out or homepage favourites

##  Security

The database is protected by **Row Level Security**. Visitors never read the reservations table directly. They go through three `SECURITY DEFINER` PostgreSQL functions:

| Function | What a visitor gets |
|---|---|
| `get_taken_tables(date, slot)` | IDs of booked tables only, no personal data |
| `create_reservation(...)` | Validates name, e-mail, date, slot, table size and opening hours, then returns a code. Always creates the booking as *Pending* |
| `get_reservation(code, email)` | One booking, only with the **matching code and e-mail** |

A partial **unique index** on `(table_id, date, slot)` makes double booking impossible, even if two people click at the same second. The whole migration was tested against a local PostgreSQL that reproduces Supabase's roles.

##  Architecture

```
Angular 16 (lazy-loaded standalone pages, signals)
        │
        ├── Supabase Auth ─────── manager login, route guard
        ├── Supabase Postgres ─── products · cafe_tables · reservations (+ RLS, RPC functions)
        └── Supabase Storage ──── product pictures
```

| Folder | Role |
|---|---|
| `src/app/pages` | Menu, reservation flow, "my reservation" lookup |
| `src/app/shared` | Floor plan and receipt components (reused by visitors and the manager) |
| `src/app/admin` | Dashboard layout, overview, check-in, floor-plan editor, products, shared store |
| `src/app/core` | Models and time-slot rules |
| `supabase/upgrade_v2.sql` | Tables, security policies, functions and starter data |

##  Run locally

```bash
git clone https://github.com/alaahmidi154/cafe_arome.git
cd cafe_arome
npm install
npm start            # http://localhost:4200
```

1. Create a Supabase project and put its URL and publishable key in `src/environments/environment.ts`.
2. In Supabase → **SQL Editor**, run `supabase/upgrade_v2.sql` (tables, security, functions and starter menu and floor plan).
3. Create your manager account in **Authentication → Users**, then turn off public sign-ups.

Deploy to GitHub Pages with `npm run deploy`.

## Author

**Alaa Hmidi** · [GitHub](https://github.com/alaahmidi154) · [LinkedIn](https://www.linkedin.com/in/alaa-hmidi/)
