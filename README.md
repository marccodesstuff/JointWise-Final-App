## Appwrite DICOM Conversion

To automatically convert DICOM files to PNG on upload, deploy the `convert_dicom_to_png` Appwrite Function from `appwrite-functions/convert_dicom_to_png`.

Set the function ID in your environment as:

```env
NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID=<your-function-id>
```

This will trigger the conversion function for `.dcm` and `.dicom` files after upload.

## Deploying the web app to Appwrite Sites

If you deploy to Appwrite Sites, Appwrite uses a musl-based runtime. The project previously included a glibc-only SWC binary (`@next/swc-linux-x64-gnu`) that will fail builds on musl. We removed that dependency to allow the proper SWC package to be installed automatically.

Build steps for Appwrite Sites (Console):
- Create a Site -> Choose Next.js
- Install command: `npm ci --legacy-peer-deps`
- Build command: `npm run build`
- Output directory: `./.next`

If a build fails on the site due to binary incompatibilities, rebuild locally and update the site package per the Appwrite Console instructions.

CLI deploy (optional):
If you prefer to deploy using the Appwrite CLI, add an `appwrite.config.json` to your repo (example already added), then run:

```bash
appwrite push sites
```

Or create a manual deployment by uploading `jointwise-web-app-source.tar.gz` under your site in the Appwrite Console.

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
