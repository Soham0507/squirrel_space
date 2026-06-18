const express = require("express");
const compression = require("compression");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 5000;
const PUBLIC_DIR = path.join(__dirname, "public");

app.use(compression());

app.use(
  express.static(PUBLIC_DIR, {
    extensions: ["html"],
    setHeaders: (res) => {
      if (process.env.NODE_ENV !== "production") {
        res.setHeader("Cache-Control", "no-store");
      }
    },
  })
);

app.use((req, res) => {
  if (req.accepts("html")) {
    return res.status(404).sendFile(path.join(PUBLIC_DIR, "home.html"));
  }
  res.status(404).type("txt").send("Not found");
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Squirrel Space site running on http://0.0.0.0:${PORT}`);
});
