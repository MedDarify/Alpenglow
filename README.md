# Alpenglow

A place for customers, deals, mail and quotes that shows which customer goes cold. Every customer has a warmth from 0 to 100,
counted from what really happened: the last talk, how fast they answer, how often you met.

![The list of people, with one of them open on the right](docs/screens/people.webp)

The idea starts from [Mo CRM](https://www.instagram.com/p/DhI4y1sCE4R/), a template by mamdism. The name, the look, the code and
the sample company are Alpenglow’s own. It is a practice project: the people, the customers and the numbers are made up, and no
mail ever leaves the computer.

## What it does

| View | What you do there |
| --- | --- |
| **Front page** | Before you sign in: pull a slider and watch the light leave the mountains while nobody talks to a customer. One press opens the sample company. |
| **Today** | See the quarter, who waits for an answer, who goes cold and what is planned next. |
| **People** and **Companies** | Go through a list with `J` and `K`. The person stands on the right: the warmth and its reason, what to know before you talk, and all that happened. |
| **Deals** | Drag deals from stage to stage, or to “Won” and “Lost”. Every deal says what helps it now. As a list and as a forecast, too. |
| **Quotes** | Write a quote, give up to 10% off, and send a link. The customer reads and signs it in the browser. When both sides have signed, the deal is won. |
| **Mail** | Answer, give a star, put a mail to sleep. A sequence writes, calls and reminds by itself, compares two subjects, and stops for everybody who answers. |
| **Calendar** and **Tasks** | Drag an event to another day. Tick a task off, or move it to Monday. |
| **Reports** | See what was won month by month, at which stage deals end, how customers find you and why they say no. |

Search is on `Ctrl K` or `⌘ K`. What one person changes is on the screen of all the others at once. Day and night mode follow the
computer until you press the sun or the moon. All times are UTC, the time of the server, so everybody reads the same hour.

![The front page: a customer who goes cold while the light leaves the mountains](docs/screens/front.webp)

| Deals | Night |
| --- | --- |
| ![The board with four stages](docs/screens/deals.webp) | ![The day by night](docs/screens/today-night.webp) |

| A quote to sign | Forecast |
| --- | --- |
| ![The page a customer reads and signs](docs/screens/sign.webp) | ![How high the quarter can climb](docs/screens/forecast.webp) |

| Mail | Reports |
| --- | --- |
| ![A mail beside the inbox](docs/screens/mail.webp) | ![Where deals end](docs/screens/reports.webp) |

| Calendar | Phone |
| --- | --- |
| ![The week of the whole team](docs/screens/calendar.webp) | ![People, a deal and a quote on a phone](docs/screens/phone.webp) |

## Tech stack

**Front end**, in `frontend/`

<table>
  <tr>
    <td align="center" valign="top" width="120"><a href="https://nextjs.org"><img src="docs/logos/nextjs.svg" width="64" height="64" alt="" /></a><br /><b>Next.js</b><br />16</td>
    <td align="center" valign="top" width="120"><a href="https://react.dev"><img src="docs/logos/react.svg" width="64" height="64" alt="" /></a><br /><b>React</b><br />19</td>
    <td align="center" valign="top" width="120"><a href="https://www.typescriptlang.org"><img src="docs/logos/typescript.svg" width="64" height="64" alt="" /></a><br /><b>TypeScript</b><br />5</td>
    <td align="center" valign="top" width="120"><a href="https://tailwindcss.com"><img src="docs/logos/tailwind-css.svg" width="64" height="64" alt="" /></a><br /><b>Tailwind CSS</b><br />4</td>
    <td align="center" valign="top" width="120"><a href="https://ui.shadcn.com"><img src="docs/logos/shadcn-ui.svg" width="64" height="64" alt="" /></a><br /><b>shadcn/ui</b><br />on Base UI</td>
    <td align="center" valign="top" width="120"><a href="https://redux-toolkit.js.org/rtk-query/overview"><img src="docs/logos/redux.svg" width="64" height="64" alt="" /></a><br /><b>RTK Query</b><br />Redux Toolkit 2</td>
  </tr>
  <tr>
    <td align="center" valign="top" width="120"><a href="https://motion.dev"><img src="docs/logos/motion.svg" width="64" height="64" alt="" /></a><br /><b>Motion</b><br />movement</td>
    <td align="center" valign="top" width="120"><a href="https://recharts.org"><img src="docs/logos/recharts.svg" width="64" height="64" alt="" /></a><br /><b>Recharts</b><br />3</td>
    <td align="center" valign="top" width="120"><a href="https://vitest.dev"><img src="docs/logos/vitest.svg" width="64" height="64" alt="" /></a><br /><b>Vitest</b><br />5</td>
  </tr>
</table>

The segment control, the check boxes, the hold button, the discount field and the sparks come from
[React Bits](https://reactbits.dev), icons from [Hugeicons](https://hugeicons.com). Numbers roll with
[NumberFlow](https://number-flow.barvian.me), cards are dragged with [dnd kit](https://dndkit.com), and day turns into night after
the theme toggler of [Magic UI](https://magicui.design). Faces are drawn by [DiceBear](https://www.dicebear.com) after the
[Avatar Illustration System](https://www.figma.com/community/file/829741575478342595) by Micah Lanier,
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The company logos and the mountains are drawn in code.

**Back end**, in `backend/`. One program, no microservices.

<table>
  <tr>
    <td align="center" valign="top" width="120"><a href="https://www.rust-lang.org"><img src="docs/logos/rust.svg" width="64" height="64" alt="" /></a><br /><b>Rust</b><br />edition 2024</td>
    <td align="center" valign="top" width="120"><a href="https://github.com/tokio-rs/axum"><img src="docs/logos/axum.svg" width="64" height="64" alt="" /></a><br /><b>Axum</b><br />0.8, one server</td>
    <td align="center" valign="top" width="120"><a href="https://www.sea-ql.org/SeaORM"><img src="docs/logos/seaorm.svg" width="64" height="64" alt="" /></a><br /><b>SeaORM</b><br />2</td>
    <td align="center" valign="top" width="120"><a href="https://www.postgresql.org"><img src="docs/logos/postgresql.svg" width="64" height="64" alt="" /></a><br /><b>PostgreSQL</b><br />18</td>
  </tr>
</table>

**Running it**, in `k8s/`

<table>
  <tr>
    <td align="center" valign="top" width="120"><a href="https://www.docker.com"><img src="docs/logos/docker.svg" width="64" height="64" alt="" /></a><br /><b>Docker</b><br />two images</td>
    <td align="center" valign="top" width="120"><a href="https://kubernetes.io"><img src="docs/logos/kubernetes.svg" width="64" height="64" alt="" /></a><br /><b>Kubernetes</b><br />1.36, with kind</td>
  </tr>
</table>

## Start it

You need Docker and `kubectl`. The script fetches [kind](https://kind.sigs.k8s.io), which makes a cluster inside Docker.

```bash
bash k8s/run.sh up
```

The first time takes some minutes. Then open **http://localhost:3700** and press “Look around in a sample company”, or sign in:

| Email | Password | Who |
| --- | --- | --- |
| `maya@saltmere.test` | `alpenglow-demo` | Head of sales, may change everything |
| `idris@saltmere.test` | `alpenglow-demo` | Seller, changes only their own customers and deals |

`clara@`, `mateo@`, `yuki@` and `owen@saltmere.test` are sellers with the same password.

The sample company is made around the day of the first start. When it looks old, sign in as Maya, press the name at the bottom
left and choose “Start the sample again”.

| Command | What it does |
| --- | --- |
| `bash k8s/run.sh update` | Build again and roll out. Add `backend` or `frontend` for one of them. |
| `bash k8s/run.sh status` | Show the deployments, services, pods and the disk. |
| `bash k8s/run.sh down` | Remove the cluster, with the database in it. |

## Kubernetes

Everything is plain YAML, in one folder for each kind of thing:

```
k8s/
├── namespace.yaml        the room everything lives in
├── deployment/           what runs: backend (2 pods), frontend (2 pods), database (1 pod), headlamp (1 pod)
├── service/              how it is reached: frontend on port 3700, headlamp on 3710, the others only inside
├── config/               settings, an example of the secret, and what Headlamp may look at
├── storage/              the disk of the database
├── cluster/kind.yaml     the cluster on this computer
└── run.sh                does all the steps
```

```
browser ──> service/frontend :3700 ──> Next.js (2 pods) ──/api──> service/backend :5300 ──> Axum (2 pods) ──> service/database :5432 ──> PostgreSQL
```

See the cluster in the browser at **http://localhost:3710**. The page is [Headlamp](https://headlamp.dev), made by the Kubernetes
project. It shows deployments, services, pods, their logs and a map of how they hang together. It has no sign-in, because it can
only look, never change anything, and it cannot read the secrets.

![The map of the cluster in Headlamp](docs/screens/cluster.webp)

Or look at it with `kubectl`:

```bash
kubectl config use-context kind-alpenglow     # run.sh has set the namespace, so -n alpenglow can be left out

kubectl get all                                 # deployments, services and pods together
kubectl get deployments
kubectl get services
kubectl get pods -o wide
kubectl get pods --watch                        # stop with Ctrl C

kubectl describe deployment backend
kubectl describe pod -l app=backend             # the reason, when a pod does not start
kubectl logs -f deployment/backend
kubectl get events --sort-by=.lastTimestamp

kubectl scale deployment/backend --replicas=3
kubectl rollout status deployment/backend
kubectl rollout restart deployment/backend
kubectl rollout undo deployment/backend         # back to the version before

kubectl port-forward service/backend 5300:5300  # then: curl localhost:5300/api/health
kubectl exec -it deployment/database -- psql -U alpenglow alpenglow
```

Without the script, in a cluster you have already (Docker Desktop has one):

```bash
docker build -t alpenglow-backend:dev backend
docker build -t alpenglow-frontend:dev frontend
kubectl apply -f k8s/namespace.yaml
kubectl create secret generic secrets -n alpenglow \
  --from-literal=DB_PASSWORD="$(openssl rand -hex 24)" --from-literal=DEMO_PASSWORD=alpenglow-demo
kubectl apply -f k8s/config/settings.yaml -f k8s/config/headlamp.yaml -f k8s/storage -f k8s/service -f k8s/deployment
```

There the front end is on http://localhost:30370 and Headlamp on http://localhost:30371. In a cluster you share with others, leave
the three `headlamp.yaml` files out: everybody who reaches the page could look at the whole cluster. The cluster must see the images of your Docker: a cluster of several nodes needs
a registry, or `kind load docker-image`.

## Without Kubernetes

For work on the code. You need a current stable Rust, Node.js 24 and Docker.

```bash
docker run -d --name alpenglow-dev-db -p 127.0.0.1:5475:5432 -e POSTGRES_PASSWORD=dev-only postgres:18-alpine

cd backend && DEMO_PASSWORD=alpenglow-demo \
  DATABASE_URL=postgres://postgres:dev-only@127.0.0.1:5475/postgres cargo run

cd frontend && npm ci && npm run dev -- -p 3701   # in a second terminal, then http://localhost:3701
```

Checks:

```bash
(cd backend && cargo fmt --check && cargo clippy --all-targets -- -D warnings)
(cd backend && DATABASE_URL=postgres://postgres:dev-only@127.0.0.1:5475/postgres cargo test)
(cd frontend && npm run check)   # lint, types and tests
```

The tests of the web API make a database of their own and remove it. Without `DATABASE_URL` they are skipped.

## The code

```
backend/src/
├── core/          the rules without a database: warmth, advice, forecast, discounts, sequences
├── entities/      the tables, for SeaORM
├── migrations/    how the tables are made
├── routes/        the web API, one file for each view
├── paper/         a quote as PDF
├── robot.rs       takes the next steps of the sequences
├── live.rs        news to the browsers, through LISTEN and NOTIFY of PostgreSQL
├── seed/          the sample company
└── tests.rs       the whole API against an empty database

frontend/src/
├── app/           addresses, colours for day and night, the drawn faces
├── components/    small parts; ui/ is shadcn, bits/ is React Bits
├── features/      one folder for each view
├── lib/           money, days, words and the record beside a list; types.ts is written by the back end
└── store/         RTK Query
```

Money is counted in whole cents, on the server. A seller can give up to 10% off; more waits for the head of sales, and nobody can
give more than 30%. The server checks this again, whatever the page allows. A customer needs no account to sign: whoever
has the long random link to a quote can read and sign it.
