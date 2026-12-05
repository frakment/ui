const frakmentMarkFaviconPaths = [
  "M31.8974 14.1783C31.9652 14.7762 32 15.384 32 16C32 16.1973 31.9964 16.3937 31.9893 16.5893L16.5893 31.9893C16.3937 31.9964 16.1973 32 16 32C15.384 32 14.7762 31.9652 14.1783 31.8974L31.8974 14.1783Z",
  "M16 0C23.1679 0 29.2349 4.71347 31.2706 11.21L11.21 31.2706C4.71347 29.2349 0 23.1679 0 16C0 7.16344 7.16344 0 16 0Z",
  "M31.2176 20.9562C29.639 25.8063 25.8063 29.639 20.9562 31.2176L31.2176 20.9562Z",
];

const size = 32;
const viewBox = "0 0 32 32";
const padding = 2;
const markScale = (size - padding * 2) / size;
const lightModeColor = "#000000";
const darkModeColor = "#E5E5E5";

export const GET = () => {
  const paths = frakmentMarkFaviconPaths
    .map((d) => `<path d="${d}" fill="${lightModeColor}"/>`)
    .join("");

  const style = `<style>:root{color-scheme:light dark}path{fill:${lightModeColor}}@media (prefers-color-scheme:dark){path{fill:${darkModeColor}}}</style>`;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}" fill="none">${style}<g transform="translate(${padding} ${padding}) scale(${markScale})">${paths}</g></svg>`;

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
};
