# Object storage & file uploads

> After this lesson you can build uploads and downloads that are fast, private and safe, without a single file passing
> through your API.

## Why it matters

Customers of Beacon upload a logo for their status page. The first version accepts `multipart/form-data`, holds the file in
memory and writes it to `./uploads`. It works on your laptop. In production there are three servers and the file is on one of
them. The next deploy deletes the disk. And a customer with a 2 GB video brings the process down.

Files belong in **object storage**: S3, Cloudflare R2, Google Cloud Storage and others. Think of it as a huge
`Map<string, Blob>` with an HTTP API, practically unlimited, very durable and cheap. It is not a file system: there are no real
folders, no renames, and you replace whole objects rather than editing them.

The database keeps the *facts* about a file (owner, name, size, status). The bucket keeps the bytes.

## Upload directly from the browser

The API does not need to touch the bytes. It hands out a **presigned URL**: a normal URL with a signature that permits exactly one
operation, on one key, for a few minutes.

```ts
// 1. POST /v1/uploads { filename, size, type }
const id = randomUUID()
const key = `org/${ctx.orgId}/logos/${id}`       // our name, never the user's
await db.uploads.insert({ id, orgId: ctx.orgId, key, status: 'pending', filename, size, type })
const url = await presignPut({ key, contentType: type, contentLength: size, expiresIn: 300 })
return { id, url }
```

```ts
// 2. the browser sends the file straight to the bucket
await fetch(url, { method: 'PUT', body: file, headers: { 'content-type': file.type } })
// 3. POST /v1/uploads/:id/complete
```

Step 3 is where trust begins. Until then you have only *claims* by the client about what it would upload.

::: tip 🌉 Frontend bridge
`fetch` has no upload progress events in most browsers, so progress bars still use `XMLHttpRequest` with `upload.onprogress`.
For very large files use multipart upload: split the file, upload the parts in parallel, and retry only the part that failed. The
bucket also needs a CORS rule that allows `PUT` from your app's origin.
:::

## Never trust the file

On `complete`, a job looks at what was really uploaded:

1. **Exists, and the size matches?** Ask the bucket (`HEAD`).
2. **Is it what it claims to be?** Read the first bytes. A PNG begins with `89 50 4E 47`. The file name and the `Content-Type` prove
   nothing.
3. **Re-encode images.** Decode and write a fresh WebP in the sizes you need. This removes hidden payloads and metadata such as
   GPS coordinates.
4. **Scan** documents for malware if other people will download them.
5. Set the status to `ready`. Only then does anyone else see it.

**SVG** needs special care: it is a document that can contain scripts. Convert it to a bitmap, sanitize it, or serve it only
from a separate domain, and always through `<img>`.

## Serving files

**Public files** such as logos: put the CDN in front of the bucket, with long cache times and a new key for each version.

**Private files** such as exports and invoices: keep the bucket private. The API checks permission and then redirects to a presigned
`GET` that is valid for a minute or so:

```ts
app.get('/v1/exports/:id/download', allow('export:read'), async (c) => {
  const file = await files.find(c.var.ctx, c.req.param('id'))   // tenant-scoped → 404 if not theirs
  return c.redirect(await presignGet({ key: file.key, expiresIn: 60, downloadName: file.filename }))
})
```

A presigned URL is a **bearer token**: whoever has it can use it until it expires. Keep the lifetime short, and stay away from
logging it.

**User content on its own domain.** An HTML file opened from `files.beacon.example` runs in the context of your site family. Serve
uploads from a separate registrable domain, as in [module 01](/modules/01-edge/01-surfaces), with `Content-Disposition: attachment` and
`X-Content-Type-Options: nosniff`.

## Tenancy, cost and cleanup

- **Prefix keys with the organization**: `org/<id>/…`. It makes per-tenant exports, deletion and usage reports simple. The prefix
  is an aid and not a protection. The permission check remains the API's job.
- **Lifecycle rules** delete `tmp/` and abandoned multipart uploads automatically. Abandoned uploads are invisible in most consoles,
  but you pay for them.
- **Egress is the expensive part.** Storage costs cents, while sending data to the internet may not. Compare providers on egress prices;
  some charge nothing for it.
- **Count storage per organization.** It becomes a plan limit in [module 06](/modules/06-billing/).
- **Deleting a customer** means deleting their files too, including old versions.

## ▶ Walkthrough

<SequencePlayer
  title="A logo upload that never touches the API"
  :actors="[
    { id: 'b', label: 'Browser', icon: '🌐' },
    { id: 'a', label: 'API', icon: '🖥️' },
    { id: 's', label: 'Bucket', icon: '🪣' },
    { id: 'w', label: 'Worker', icon: '⚙️' },
  ]"
  :steps="[
    { from: 'b', to: 'a', label: 'POST /uploads logo.png 240 KB', say: 'The browser announces the upload: name, size and type.' },
    { from: 'a', to: 'a', label: 'role, quota, size limit', say: 'The API checks the role and the plan limits, and records a pending upload under a key it chooses itself.' },
    { from: 'a', to: 'b', label: 'presigned PUT, 5 minutes', kind: 'res', say: 'It returns a signed URL that permits one upload, to one key, for five minutes.' },
    { from: 'b', to: 's', label: 'PUT 240 KB', say: 'The browser sends the bytes directly to the bucket and shows real progress.' },
    { from: 'b', to: 'a', label: 'POST /uploads/7/complete', say: 'When it is finished, the browser tells the API.' },
    { from: 'a', to: 'w', label: 'job: process upload 7', kind: 'event', say: 'The API creates a job and answers right away.' },
    { from: 'w', to: 's', label: 'read, check first bytes', say: 'The worker reads the file and checks whether it really is an image.' },
    { from: 'w', to: 's', label: 'write 64px and 256px webp', say: 'It creates clean copies in the sizes the page needs and deletes the original.' },
    { from: 'w', to: 'b', label: 'event: logo.ready', kind: 'event', say: 'Only now does the logo appear, first in the settings and then on the public page.' },
  ]"
/>

## ⚖️ Build or buy

The bucket is always bought. For images, services such as Cloudflare Images, imgix or Cloudinary replace your resizing worker. Upload
widgets (Uppy, UploadThing) save a week of UI work. The permission model stays yours.

## Common pitfalls

::: warning Public buckets
"Nobody will guess the URL" is how most data leaks through buckets begin. Block public access for the whole account and serve through
the CDN or presigned URLs.
:::

::: warning The user's file name as the key
`../../x`, two files named `logo.png`, or a name containing personal data. Generate the key, and keep the original name as a column.
:::

::: warning Blobs in Postgres
It works for small things, but backups grow, memory suffers, and your most expensive storage holds your least-queried data.
:::

## Quiz

<Quiz :questions="[
  { q: 'What does a presigned PUT URL allow?', options: ['Any operation on the bucket', 'Listing all files of the tenant', 'One specific upload to one key for a limited time', 'Permanent write access'], answer: 2, explain: 'The signature covers the method, the key and the expiry, and may cover type and length as well.' },
  { q: 'How do you find out whether an upload is really a PNG?', options: ['Inspect its first bytes on the server, or decode it', 'Check the file extension', 'Trust the Content-Type header', 'Check the size'], answer: 0, explain: 'Name and header come from the client. The content itself is the only evidence.' },
  { q: 'How should a private export be downloaded?', options: ['From a public bucket with a random name', 'Through the API process, byte by byte', 'As a base64 string in JSON', 'After a permission check, by redirecting to a short-lived presigned URL'], answer: 3, explain: 'The API decides, and storage delivers. A short lifetime limits the damage if the link is shared.' },
  { q: 'Why serve customer uploads from a separate domain?', options: ['It costs less', 'An uploaded HTML or SVG file with a script cannot act within your app domain', 'Buckets require it', 'It avoids CORS'], answer: 1, explain: 'It is the same reasoning as for customer pages: untrusted content must not be same-site with your session.' },
]" />

## Key takeaways

- The database holds **facts** about files, the bucket holds **bytes**.
- Upload with **presigned URLs**, then **verify** in a job before anyone sees the file.
- Private downloads: **check, then redirect** to a short-lived URL.
- Generate keys yourself, with the **organization as prefix**.
- Serve user content from **its own domain**, and clean up with lifecycle rules.
