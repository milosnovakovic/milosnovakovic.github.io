/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ["./*.html", "./script/site.js"],
  theme: {
    extend: {
      colors: {
        bg: token("bg"),
        panel: token("panel"),
        line: token("line"),
        ink: token("ink"),
        muted: token("muted"),
        accent: token("accent"),
        "accent-ink": token("accent-ink"),
        "on-accent": token("on-accent")
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', "system-ui", "sans-serif"],
        sans: ['"IBM Plex Sans"', "system-ui", "sans-serif"]
      },
      maxWidth: {
        page: "76rem"
      }
    }
  },
  plugins: []
};
