const size = 32;
const backgroundPath =
  "M32 16C32 24.8366 24.8366 32 16 32C7.16344 32 0 24.8366 0 16C0 7.16344 7.16344 0 16 0C24.8366 0 32 7.16344 32 16Z";
const markPath =
  "M16 7C11.0294 7 7 11.0294 7 16C7 20.9706 11.0294 25 16 25C20.9706 25 25 20.9706 25 16C25 11.0294 20.9706 7 16 7ZM19.2772 22.5884C18.2904 23.0802 17.1775 23.3568 16 23.3568C12.942 23.3568 10.3197 21.491 9.20956 18.8357L19.2772 22.5884ZM21.7374 20.6053C21.4572 20.9539 21.1458 21.2766 20.8076 21.5688L8.72679 17.1129C8.67171 16.75 8.64315 16.3783 8.64315 16C8.64315 14.766 8.94694 13.603 9.48388 12.5816L21.7374 20.6053ZM23.0643 18.0609C22.9334 18.5102 22.7608 18.9418 22.551 19.3512L10.2867 11.3648C11.2616 10.1646 12.6072 9.27757 14.1489 8.87799L23.0643 18.0609Z";

export const GET = () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32" fill="none"><path d="${backgroundPath}" fill="black"/><path d="${markPath}" fill-rule="evenodd" clip-rule="evenodd" fill="#E5E5E5"/></svg>`;

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
};
